<?php

namespace App\Http\Controllers;

use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Etapa;
use App\Models\Negocio;
use App\Models\NegocioMovimiento;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * El tablero de ventas: una columna por etapa del embudo. Los cerrados (ganados y perdidos)
 * sólo se ven los de los últimos 30 días, para que el tablero no crezca sin fin.
 */
class VentasController extends Controller
{
    public const DIAS_CERRADOS = 30;

    public function index(Request $request, ?Negocio $negocio = null): Response
    {
        $q = trim($request->string('q')->toString());
        $mios = $request->boolean('mios');

        $negocios = Negocio::query()
            ->with(['contacto', 'responsable'])
            ->where(fn (Builder $w) => $w->whereNull('cerrado_at')->orWhere('cerrado_at', '>=', now()->subDays(self::DIAS_CERRADOS)))
            ->when($mios, fn (Builder $w) => $w->where('user_id', $request->user()?->id))
            ->when($q !== '', fn (Builder $w) => $w->where(fn (Builder $b) => $b->where('titulo', 'like', "%{$q}%")
                ->orWhereHas('contacto', fn (Builder $c) => $c->where('nombre', 'like', "%{$q}%")->orWhere('empresa', 'like', "%{$q}%"))))
            ->orderBy('posicion')
            ->orderBy('id')
            ->get()
            ->groupBy('etapa_id');

        $etapas = Etapa::query()->enOrden()->get()->map(function (Etapa $e) use ($negocios) {
            $deEsta = $negocios->get($e->id, collect());

            return [
                'id' => $e->id,
                'nombre' => $e->nombre,
                'desenlace' => $e->desenlace->value,
                'suma' => (int) $deEsta->sum('monto'),
                'negocios' => $deEsta->map(fn (Negocio $n) => $this->tarjeta($n))->values(),
            ];
        });

        return Inertia::render('ventas', [
            'filtros' => ['q' => $q, 'mios' => $mios],
            'etapas' => $etapas,
            'equipo' => User::query()->orderBy('name')->get(['id', 'name'])->map(fn (User $u) => ['id' => $u->id, 'nombre' => $u->name]),
            'negocio' => $negocio ? $this->detalle($negocio) : null,
            'diasCerrados' => self::DIAS_CERRADOS,
            'nuevo' => $request->boolean('nuevo') ? $this->borrador($request) : null,
        ]);
    }

    /**
     * Lo que ya se sabe al crear un negocio desde una conversación (?nuevo=1&conversacion=ID) o un contacto (&contacto=ID).
     *
     * @return array<string, mixed>
     */
    private function borrador(Request $request): array
    {
        $conversacion = Conversacion::with('contacto')->find($request->integer('conversacion'));
        $contacto = $conversacion->contacto ?? Contacto::find($request->integer('contacto'));

        return [
            'contacto' => $contacto ? ['id' => $contacto->id, 'nombre' => $contacto->nombre] : null,
            'conversacionId' => $conversacion?->id,
        ];
    }

    /** Contactos para elegir al crear un negocio. */
    public function contactos(Request $request): JsonResponse
    {
        $q = trim($request->string('q')->toString());

        return response()->json(Contacto::query()
            ->when($q !== '', fn (Builder $w) => $w->where(fn (Builder $b) => $b->where('nombre', 'like', "%{$q}%")
                ->orWhere('empresa', 'like', "%{$q}%")->orWhere('correo', 'like', "%{$q}%")->orWhere('telefono', 'like', "%{$q}%")))
            ->orderBy('nombre')
            ->limit(8)
            ->get()
            ->map(fn (Contacto $c) => ['id' => $c->id, 'nombre' => $c->nombre, 'detalle' => $c->empresa ?? $c->correo ?? $c->telefono]));
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'titulo' => ['required', 'string', 'max:120'],
            'monto' => ['nullable', 'integer', 'min:0', 'max:999999999999'],
            'contacto_id' => ['required_without:contacto_nuevo', 'nullable', 'integer', Rule::exists('contactos', 'id')],
            'contacto_nuevo' => ['required_without:contacto_id', 'nullable', 'string', 'max:120'],
            'etapa_id' => ['nullable', 'integer', Rule::exists('etapas', 'id')],
            'user_id' => ['nullable', 'integer', Rule::exists('users', 'id')],
            'conversacion_id' => ['nullable', 'integer', Rule::exists('conversaciones', 'id')],
        ], [
            'contacto_id.required_without' => 'Elige un contacto o escribe uno nuevo.',
            'contacto_nuevo.required_without' => 'Elige un contacto o escribe uno nuevo.',
        ], ['titulo' => 'título', 'monto' => 'monto']);

        $negocio = DB::transaction(function () use ($datos, $request) {
            $contactoId = $datos['contacto_id'] ?? Contacto::create(['nombre' => trim((string) $datos['contacto_nuevo'])])->id;
            $conversacion = isset($datos['conversacion_id']) ? Conversacion::find($datos['conversacion_id']) : null;
            $etapa = isset($datos['etapa_id']) ? Etapa::findOrFail($datos['etapa_id']) : Etapa::query()->enOrden()->firstOrFail();

            $negocio = new Negocio([
                'titulo' => trim($datos['titulo']),
                'monto' => $datos['monto'] ?? 0,
                'contacto_id' => $contactoId,
                'conversacion_id' => $conversacion?->contacto_id === $contactoId ? $conversacion->id : null,
                'user_id' => array_key_exists('user_id', $datos) ? $datos['user_id'] : $request->user()?->id,
                'etapa_id' => $etapa->id,
            ]);
            $negocio->save();
            $negocio->moverA($etapa, $request->user(), 0);
            $negocio->movimientos()->create(['de_etapa_id' => null, 'a_etapa_id' => $etapa->id, 'user_id' => $request->user()?->id]);

            return $negocio;
        });

        return to_route('ventas.show', $negocio);
    }

    public function update(Request $request, Negocio $negocio): RedirectResponse
    {
        $datos = $request->validate([
            'titulo' => ['sometimes', 'required', 'string', 'max:120'],
            'monto' => ['sometimes', 'integer', 'min:0', 'max:999999999999'],
            'user_id' => ['sometimes', 'nullable', 'integer', Rule::exists('users', 'id')],
            'notas' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'motivo_perdida' => ['sometimes', 'nullable', 'string', 'max:200'],
        ], [], ['titulo' => 'título', 'monto' => 'monto']);

        $negocio->update($datos);

        return back();
    }

    public function mover(Request $request, Negocio $negocio): RedirectResponse
    {
        $datos = $request->validate([
            'etapa_id' => ['required', 'integer', Rule::exists('etapas', 'id')],
            'posicion' => ['nullable', 'integer', 'min:0'],
            'motivo_perdida' => ['nullable', 'string', 'max:200'],
        ]);

        DB::transaction(fn () => $negocio->moverA(Etapa::findOrFail($datos['etapa_id']), $request->user(), $datos['posicion'] ?? null, $datos['motivo_perdida'] ?? null));

        return back();
    }

    public function destroy(Negocio $negocio): RedirectResponse
    {
        $negocio->delete();

        return to_route('ventas.index');
    }

    /** @return array<string, mixed> */
    private function tarjeta(Negocio $n): array
    {
        return [
            'id' => $n->id,
            'titulo' => $n->titulo,
            'monto' => $n->monto,
            'contacto' => ['id' => $n->contacto_id, 'nombre' => $n->contacto->nombre, 'empresa' => $n->contacto->empresa],
            'responsable' => $n->responsable ? ['id' => $n->responsable->id, 'nombre' => $n->responsable->name] : null,
            'actualizado' => $n->updated_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function detalle(Negocio $n): array
    {
        $n->load(['contacto', 'responsable', 'etapa', 'conversacion', 'movimientos' => fn ($q) => $q->with(['de', 'a', 'usuario'])->latest('created_at')->latest('id')]);

        return $this->tarjeta($n) + [
            'etapaId' => $n->etapa_id,
            'desenlace' => $n->etapa->desenlace->value,
            'notas' => $n->notas,
            'motivoPerdida' => $n->motivo_perdida,
            'cerrado' => $n->cerrado_at?->toIso8601String(),
            'creado' => $n->created_at?->toIso8601String(),
            'conversacion' => $n->conversacion ? ['id' => $n->conversacion->id, 'canal' => $n->conversacion->canal->value, 'estado' => $n->conversacion->estado->value] : null,
            'contactoDetalle' => ['correo' => $n->contacto->correo, 'telefono' => $n->contacto->telefono],
            'actividades' => $n->actividades()->orderByRaw('hecha_at is not null')->orderBy('vence_at')->limit(30)->get()->map->paraLaVista(),
            'historial' => $n->movimientos->map(fn (NegocioMovimiento $m) => [
                'id' => $m->id,
                'de' => $m->de?->nombre,
                'a' => $m->a?->nombre,
                'quien' => $m->usuario?->name,
                'cuando' => $m->created_at?->toIso8601String(),
            ]),
        ];
    }
}
