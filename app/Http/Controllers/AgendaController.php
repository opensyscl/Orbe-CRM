<?php

namespace App\Http\Controllers;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Ajuste;
use App\Models\Negocio;
use App\Models\Profesional;
use App\Models\Servicio;
use App\Support\Agendador;
use App\Support\Citas;
use App\Support\Disponibilidad;
use App\Support\GoogleCalendar;
use App\Support\Reservas;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * La agenda: el calendario de un mes (semanas completas, de lunes a domingo) y la lista de lo pendiente
 * (atrasado, hoy, mañana, después) con lo hecho en la última semana.
 */
class AgendaController extends Controller
{
    public function index(Request $request): Response
    {
        $todos = $request->boolean('todos');
        $vista = in_array($request->query('vista'), ['dia', 'semana', 'mes', 'lista'], true) ? $request->query('vista') : 'semana';
        $fecha = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query('fecha')) === 1
            ? Carbon::createFromFormat('Y-m-d', (string) $request->query('fecha'), config('app.timezone'))->startOfDay()
            : now()->startOfDay();
        [$desde, $hasta] = match ($vista) {
            'dia' => [$fecha->copy(), $fecha->copy()->endOfDay()],
            'mes' => [$fecha->copy()->startOfMonth()->startOfWeek(Carbon::MONDAY), $fecha->copy()->endOfMonth()->endOfWeek(Carbon::SUNDAY)],
            default => [$fecha->copy()->startOfWeek(Carbon::MONDAY), $fecha->copy()->endOfWeek(Carbon::SUNDAY)],
        };
        $base = fn () => Actividad::query()
            ->with(['negocio', 'contacto', 'responsable'])
            ->when(! $todos, fn (Builder $q) => $q->where('user_id', $request->user()?->id));

        $usuario = $request->user();
        $conectado = GoogleCalendar::conectado($usuario);

        return Inertia::render('agenda', [
            'todos' => $todos,
            'vista' => $vista,
            'fecha' => $fecha->format('Y-m-d'),
            'calendario' => $base()->whereBetween('vence_at', [$desde, $hasta])->orderBy('vence_at')->limit(500)->get()->map->paraLaVista(),
            'pendientes' => $vista === 'lista' ? $base()->whereNull('hecha_at')->orderBy('vence_at')->limit(200)->get()->map->paraLaVista() : [],
            'hechas' => $vista === 'lista' ? $base()->where('hecha_at', '>=', now()->subDays(7))->latest('hecha_at')->limit(50)->get()->map->paraLaVista() : [],
            // Los eventos del Google Calendar propio, para ver la agenda completa (sólo lectura).
            'google' => [
                'disponible' => GoogleCalendar::disponible(),
                'conectado' => $conectado,
                'correo' => $conectado ? ($usuario->google_calendar['correo'] ?? null) : null,
                'eventos' => $conectado && $vista !== 'lista' ? array_map(fn (array $e) => [
                    ...$e,
                    'vence' => $e['vence']->toIso8601String(),
                    'termina' => $e['termina']->toIso8601String(),
                ], GoogleCalendar::eventos($usuario, $desde, $hasta)) : [],
            ],
            'horario' => Disponibilidad::horario(),
            // Para agendar citas de Reservas, si la empresa lo tiene prendido.
            'reservas' => Reservas::activo() ? [
                'servicios' => Servicio::query()->where('activo', true)->with('profesionales:id')->orderBy('orden')->orderBy('nombre')
                    ->get(['id', 'nombre', 'tipo', 'precio', 'duracion', 'capacidad', 'sesiones', 'paquete_modo'])
                    ->map(fn (Servicio $s) => [...$s->only(['id', 'nombre', 'tipo', 'precio', 'duracion', 'capacidad', 'sesiones']), 'profesionales' => $s->profesionales->pluck('id')]),
                'profesionales' => Profesional::query()->where('activo', true)->orderBy('orden')->orderBy('nombre')->get()
                    ->map(fn (Profesional $p) => ['id' => $p->id, 'nombre' => $p->nombre, 'foto' => $p->foto_url]),
            ] : null,
            'tipos' => array_map(fn (TipoActividad $t) => ['value' => $t->value, 'label' => $t->etiqueta()], TipoActividad::cases()),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validar($request, nuevo: true);
        // Si viene de un negocio, también queda en su contacto.
        if (! empty($datos['negocio_id'])) {
            $datos['contacto_id'] ??= Negocio::query()->whereKey($datos['negocio_id'])->value('contacto_id');
        }
        $datos['termina_at'] ??= $datos['vence_at']->copy()->addMinutes(30);
        Actividad::create($datos + ['user_id' => $request->user()?->id]);

        return back();
    }

    public function update(Request $request, Actividad $actividad): RedirectResponse
    {
        $datos = $this->validar($request, nuevo: false);
        // Una cita que se arrastra pasa por el Agendador: dura lo del servicio y solo cae en una hora libre.
        if ($actividad->tipo === TipoActividad::Cita && isset($datos['vence_at'])) {
            // Se soltó en un momento; para el Agendador es la hora en el reloj del local de quien atiende.
            $local = $datos['vence_at']->copy()->setTimezone(Agendador::zonaDe($actividad->profesional));
            Citas::reprogramar($actividad, $local->format('Y-m-d'), $local->format('H:i'), $actividad->profesional);
            unset($datos['vence_at'], $datos['termina_at']);
        }
        if ($actividad->tipo === TipoActividad::Cita) {
            // El tipo de una cita no cambia, y lo que dura lo pone su servicio.
            unset($datos['tipo'], $datos['termina_at']);
        }
        if (array_key_exists('hecha', $datos)) {
            $datos['hecha_at'] = $datos['hecha'] ? ($actividad->hecha_at ?? now()) : null;
            unset($datos['hecha']);
        }
        // Si cambia el inicio y no el término, conserva lo que dura.
        if (isset($datos['vence_at']) && ! array_key_exists('termina_at', $datos) && $actividad->termina_at) {
            $datos['termina_at'] = $datos['vence_at']->copy()->addSeconds((int) $actividad->vence_at->diffInSeconds($actividad->termina_at));
        }
        $actividad->update($datos);

        return back();
    }

    /** Una cita de un paquete se borra con el resto del paquete. */
    public function destroy(Actividad $actividad): RedirectResponse
    {
        if ($actividad->grupo) {
            Actividad::query()->where('grupo', $actividad->grupo)->get()->each->delete();

            return back();
        }
        $actividad->delete();

        return back();
    }

    /** El horario en que el agente IA puede agendar reuniones. */
    public function horario(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'dias' => ['required', 'array', 'min:1'],
            'dias.*' => ['integer', 'between:1,7'],
            'desde' => ['required', 'date_format:H:i'],
            'hasta' => ['required', 'date_format:H:i', 'after:desde'],
            'duracion' => ['required', 'integer', Rule::in([15, 30, 45, 60])],
        ], ['dias.required' => 'Elige al menos un día.', 'hasta.after' => 'Tiene que cerrar después de abrir.']);
        $datos['dias'] = array_values(array_unique(array_map('intval', $datos['dias'])));
        sort($datos['dias']);
        Ajuste::guardar(Disponibilidad::AJUSTE, $datos);

        return back()->with('estado', 'Horario guardado.');
    }

    /** @return array<string, mixed> */
    private function validar(Request $request, bool $nuevo): array
    {
        $requerido = $nuevo ? 'required' : 'sometimes';
        $datos = $request->validate([
            'titulo' => [$requerido, 'string', 'max:160'],
            'tipo' => ['sometimes', Rule::enum(TipoActividad::class)->except(TipoActividad::Cita)],
            'notas' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'vence' => [$requerido, 'date'],
            'termina' => ['sometimes', 'nullable', 'date', 'after:vence'],
            'hecha' => ['sometimes', 'boolean'],
            'user_id' => ['sometimes', 'nullable', 'integer', Rule::exists('users', 'id')],
            'negocio_id' => ['sometimes', 'nullable', 'integer', Rule::exists('negocios', 'id')],
            'contacto_id' => ['sometimes', 'nullable', 'integer', Rule::exists('contactos', 'id')],
        ], ['vence.required' => 'Elige cuándo.', 'vence.date' => 'Esa fecha no se entiende.', 'termina.after' => 'Tiene que terminar después de empezar.'], ['titulo' => 'qué hay que hacer']);

        if (isset($datos['vence'])) {
            // El navegador manda la hora local sin zona: es la de la app.
            $datos['vence_at'] = Carbon::parse($datos['vence'], config('app.timezone'));
            unset($datos['vence']);
        }
        if (array_key_exists('termina', $datos)) {
            $datos['termina_at'] = $datos['termina'] ? Carbon::parse($datos['termina'], config('app.timezone')) : null;
            unset($datos['termina']);
        }

        return $datos;
    }
}
