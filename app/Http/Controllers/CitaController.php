<?php

namespace App\Http\Controllers;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Contacto;
use App\Models\Profesional;
use App\Models\Servicio;
use App\Support\Agendador;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Las citas de Reservas en la Agenda: las horas libres de un servicio, agendar, reprogramar y cambiar en qué va
 * (confirmada, cancelada, no vino). Quién y cuándo lo decide el Agendador.
 */
class CitaController extends Controller
{
    public function horas(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'servicio_id' => ['required', 'integer', Rule::exists('servicios', 'id')],
            'profesional_id' => ['nullable', 'integer', Rule::exists('profesionales', 'id')],
            'fecha' => ['required', 'date_format:Y-m-d'],
            'ignorar' => ['nullable', 'integer'],
        ]);
        $servicio = Servicio::query()->with('recursos')->findOrFail($datos['servicio_id']);
        $profesional = isset($datos['profesional_id']) ? Profesional::query()->with('servicios:id')->findOrFail($datos['profesional_id']) : null;
        $ignorada = isset($datos['ignorar']) ? Actividad::query()->find($datos['ignorar']) : null;

        return response()->json(['horas' => (new Agendador($datos['fecha'], $ignorada?->id, $ignorada?->grupo))->libres($servicio, $profesional)]);
    }

    /** Los clientes que calzan con lo que se escribe, para elegir a quién se le agenda. */
    public function clientes(Request $request): JsonResponse
    {
        $q = trim($request->string('q')->toString());
        $patron = '%'.addcslashes($q, '\\%_').'%';

        return response()->json(Contacto::query()
            ->when($q !== '', fn ($w) => $w->where(fn ($b) => $b->where('nombre', 'like', $patron)
                ->orWhere('correo', 'like', $patron)->orWhere('telefono', 'like', $patron)))
            ->orderBy('nombre')->limit(8)->get()
            ->map(fn (Contacto $c) => ['id' => $c->id, 'nombre' => $c->nombre, 'detalle' => $c->telefono ?? $c->correo]));
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'servicio_id' => ['required', 'integer', Rule::exists('servicios', 'id')],
            'profesional_id' => ['nullable', 'integer', Rule::exists('profesionales', 'id')],
            'fecha' => ['required', 'date_format:Y-m-d'],
            'hora' => ['required', 'date_format:H:i'],
            'contacto_id' => ['required_without:contacto_nuevo', 'nullable', 'integer', Rule::exists('contactos', 'id')],
            'contacto_nuevo' => ['required_without:contacto_id', 'nullable', 'string', 'max:120'],
            'telefono' => ['nullable', 'string', 'max:40'],
            'correo' => ['nullable', 'email', 'max:160'],
            'notas' => ['nullable', 'string', 'max:2000'],
        ], [
            'servicio_id.required' => 'Elige qué servicio.',
            'hora.required' => 'Elige una hora.',
            'contacto_id.required_without' => 'Elige el cliente o escribe uno nuevo.',
            'contacto_nuevo.required_without' => 'Elige el cliente o escribe uno nuevo.',
        ]);

        $servicio = Servicio::query()->with('recursos')->findOrFail($datos['servicio_id']);
        $profesional = isset($datos['profesional_id']) ? Profesional::query()->with('servicios:id')->findOrFail($datos['profesional_id']) : null;
        $plan = $this->planOFalla($servicio, $profesional, $datos['fecha'], $datos['hora']);

        DB::transaction(function () use ($datos, $servicio, $plan) {
            $contacto = isset($datos['contacto_id'])
                ? Contacto::query()->findOrFail($datos['contacto_id'])
                : Contacto::create(['nombre' => trim($datos['contacto_nuevo']), 'telefono' => $datos['telefono'] ?? null, 'correo' => $datos['correo'] ?? null]);
            $grupo = count($plan) > 1 ? (string) Str::uuid() : null;
            foreach ($plan as $parte) {
                $this->crear($parte, $contacto, $servicio->tipo === 'paquete' ? $servicio : null, $grupo, $datos['notas'] ?? null);
            }
        });

        return back()->with('estado', "Agendaste {$servicio->nombre} el {$this->dia($datos['fecha'])} a las {$datos['hora']}.");
    }

    /** Cambia en qué va o la reprograma: otro día, otra hora u otro profesional. Un paquete se mueve entero. */
    public function update(Request $request, Actividad $actividad): RedirectResponse
    {
        abort_unless($actividad->tipo === TipoActividad::Cita, 404);
        $datos = $request->validate([
            'estado' => ['sometimes', Rule::in(Actividad::ESTADOS)],
            'fecha' => ['required_with:hora', 'date_format:Y-m-d'],
            'hora' => ['required_with:fecha', 'date_format:H:i'],
            'profesional_id' => ['nullable', 'integer', Rule::exists('profesionales', 'id')],
        ]);
        $grupo = $actividad->grupo ? Actividad::query()->where('grupo', $actividad->grupo)->orderBy('vence_at')->get() : collect([$actividad]);

        if (isset($datos['estado'])) {
            $grupo->each(fn (Actividad $a) => $a->update(['estado' => $datos['estado']]));
        }

        if (isset($datos['fecha'])) {
            $profesional = array_key_exists('profesional_id', $datos)
                ? ($datos['profesional_id'] ? Profesional::query()->with('servicios:id')->findOrFail($datos['profesional_id']) : null)
                : $actividad->profesional;
            $this->reprogramar($actividad, $datos['fecha'], $datos['hora'], $profesional);

            return back()->with('estado', "Quedó para el {$this->dia($datos['fecha'])} a las {$datos['hora']}.");
        }

        return back();
    }

    /**
     * La mueve a otra hora (y otro profesional, si se dice) solo si el Agendador la deja: dura lo del servicio y vuelve a
     * quedar reservada. La fecha y la hora son las del reloj del local. También la usa la Agenda al arrastrar una cita.
     */
    public function reprogramar(Actividad $actividad, string $fecha, string $hora, ?Profesional $profesional): void
    {
        $servicio = $actividad->paquete ?? $actividad->servicio;
        if (! $servicio) {
            throw ValidationException::withMessages(['hora' => 'El servicio de esta cita ya no existe: no se puede mover.']);
        }
        $servicio->load('recursos');
        $grupo = $actividad->grupo ? Actividad::query()->where('grupo', $actividad->grupo)->orderBy('vence_at')->get() : collect([$actividad]);
        $plan = $this->planOFalla($servicio, $profesional, $fecha, $hora, $actividad);
        DB::transaction(function () use ($grupo, $plan) {
            foreach ($plan as $i => $parte) {
                $grupo->get($i)?->update([
                    'vence_at' => $parte['inicio'], 'termina_at' => $parte['fin'],
                    'profesional_id' => $parte['profesional']->id, 'local_id' => $parte['profesional']->local_id,
                    'user_id' => $parte['profesional']->user_id, 'estado' => 'reservada',
                ]);
            }
        });
    }

    /** @return list<array{servicio: Servicio, profesional: Profesional, inicio: Carbon, fin: Carbon, precio: int}> */
    private function planOFalla(Servicio $servicio, ?Profesional $profesional, string $fecha, string $hora, ?Actividad $ignorar = null): array
    {
        $porQue = null;
        $plan = (new Agendador($fecha, $ignorar?->id, $ignorar?->grupo))->plan($servicio, $profesional, $hora, $porQue);
        if ($plan === null) {
            throw ValidationException::withMessages(['hora' => $porQue ?? 'Esa hora no está libre.']);
        }

        return $plan;
    }

    private function dia(string $fecha): string
    {
        return Carbon::createFromFormat('Y-m-d', $fecha)->translatedFormat('l j \\d\\e F');
    }

    /** @param  array{servicio: Servicio, profesional: Profesional, inicio: Carbon, fin: Carbon, precio: int}  $parte */
    private function crear(array $parte, Contacto $contacto, ?Servicio $paquete, ?string $grupo, ?string $notas): Actividad
    {
        $s = $parte['servicio'];
        // En un servicio con sesiones, cuál le toca: al terminar un pack, parte otro.
        $sesion = null;
        if ($s->tipo === 'sesiones' && $s->sesiones) {
            $previas = Actividad::query()->where('servicio_id', $s->id)->where('contacto_id', $contacto->id)
                ->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', '!=', 'cancelada'))->count();
            $sesion = $previas % $s->sesiones + 1;
        }

        return Actividad::create([
            'titulo' => "{$s->nombre} · {$contacto->nombre}",
            'tipo' => TipoActividad::Cita,
            'notas' => $notas ? trim($notas) : null,
            'vence_at' => $parte['inicio'],
            'termina_at' => $parte['fin'],
            'user_id' => $parte['profesional']->user_id,
            'contacto_id' => $contacto->id,
            'servicio_id' => $s->id,
            'profesional_id' => $parte['profesional']->id,
            'local_id' => $parte['profesional']->local_id,
            'paquete_id' => $paquete?->id,
            'grupo' => $grupo,
            // El pack de sesiones se cobra en la primera.
            'precio' => $sesion > 1 ? 0 : $parte['precio'],
            'sesion' => $sesion,
            'estado' => 'reservada',
        ]);
    }
}
