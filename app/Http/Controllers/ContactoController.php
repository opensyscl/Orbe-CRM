<?php

namespace App\Http\Controllers;

use App\Events\BandejaCambio;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Negocio;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** La libreta de contactos: lista con búsqueda, la ficha de cada uno (editable) y crear o borrar. */
class ContactoController extends Controller
{
    public function index(Request $request): Response
    {
        return $this->pagina($request, null);
    }

    public function show(Request $request, Contacto $contacto): Response
    {
        return $this->pagina($request, $contacto);
    }

    public function store(Request $request): RedirectResponse
    {
        $contacto = Contacto::create($this->validados($request));

        return to_route('contactos.show', $contacto)->with('estado', 'Contacto creado.');
    }

    public function update(Request $request, Contacto $contacto): RedirectResponse
    {
        $contacto->update($this->validados($request));

        // La bandeja muestra el nombre: que se entere.
        $contacto->conversaciones()->pluck('id')->each(fn (int $id) => BandejaCambio::dispatch($id, 'datos', $request->user()?->id));

        return back()->with('estado', 'Contacto guardado.');
    }

    /** Borra el contacto con sus conversaciones, negocios y actividades (las llaves van en cascada). */
    public function destroy(Request $request, Contacto $contacto): RedirectResponse
    {
        $conversaciones = $contacto->conversaciones()->pluck('id');
        $contacto->delete();
        $conversaciones->each(fn (int $id) => BandejaCambio::dispatch($id, 'estado', $request->user()?->id));

        return to_route('contactos.index')->with('estado', "Contacto «{$contacto->nombre}» eliminado.");
    }

    /** @return array<string, string|null> Los datos del formulario, recortados y con los vacíos en null. */
    private function validados(Request $request): array
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'cargo' => ['nullable', 'string', 'max:120'],
            'empresa' => ['nullable', 'string', 'max:120'],
            'correo' => ['nullable', 'email', 'max:180'],
            'telefono' => ['nullable', 'string', 'max:40', 'regex:/^[+\d][\d\s()-]*$/'],
            'ubicacion' => ['nullable', 'string', 'max:120'],
        ], [], [
            'telefono' => 'teléfono',
            'ubicacion' => 'ubicación',
        ]);

        return array_map(fn ($v) => is_string($v) ? (trim($v) === '' ? null : trim($v)) : $v, $datos);
    }

    private function pagina(Request $request, ?Contacto $abierto): Response
    {
        $texto = trim((string) $request->query('q'));
        $patron = '%'.addcslashes($texto, '\\%_').'%';

        $contactos = Contacto::query()
            ->when($texto !== '', fn (Builder $q) => $q->where(fn (Builder $w) => $w
                ->where('nombre', 'like', $patron)
                ->orWhere('correo', 'like', $patron)
                ->orWhere('telefono', 'like', $patron)
                ->orWhere('empresa', 'like', $patron)))
            ->withCount('conversaciones')
            ->withMax('conversaciones', 'ultimo_mensaje_at')
            ->orderByDesc('conversaciones_max_ultimo_mensaje_at')
            ->orderBy('nombre')
            ->paginate(50)
            ->withQueryString();

        return Inertia::render('contactos/index', [
            'q' => $texto,
            'contactos' => [
                'datos' => collect($contactos->items())->map(fn (Contacto $c) => [
                    'id' => $c->id,
                    'nombre' => $c->nombre,
                    'empresa' => $c->empresa,
                    'correo' => $c->correo,
                    'telefono' => $c->telefono,
                    'conversaciones' => $c->conversaciones_count,
                    'ultimaActividad' => $c->conversaciones_max_ultimo_mensaje_at ? (string) $c->conversaciones_max_ultimo_mensaje_at : null,
                ])->values(),
                'total' => $contactos->total(),
                'siguiente' => $contactos->nextPageUrl(),
                'anterior' => $contactos->previousPageUrl(),
            ],
            'contacto' => $abierto ? $this->detalle($abierto) : null,
        ]);
    }

    /** @return array<string, mixed> */
    private function detalle(Contacto $c): array
    {
        return [
            'id' => $c->id,
            'nombre' => $c->nombre,
            'cargo' => $c->cargo,
            'empresa' => $c->empresa,
            'correo' => $c->correo,
            'telefono' => $c->telefono,
            'ubicacion' => $c->ubicacion,
            'atributos' => (object) ($c->atributos ?? []),
            'creado' => $c->created_at?->toIso8601String(),
            'totales' => ['conversaciones' => $c->conversaciones()->count(), 'negocios' => $c->negocios()->count()],
            'conversaciones' => $c->conversaciones()
                ->with('ultimoMensaje')
                ->latest('ultimo_mensaje_at')
                ->limit(20)
                ->get()
                ->map(fn (Conversacion $v) => [
                    'id' => $v->id,
                    'canal' => $v->canal->value,
                    'estado' => $v->estado->value,
                    'ultimoMensajeAt' => $v->ultimo_mensaje_at?->toIso8601String(),
                    'ultimoMensaje' => $v->ultimoMensaje?->cuerpo,
                ]),
            'negocios' => Negocio::delContacto($c->id),
        ];
    }
}
