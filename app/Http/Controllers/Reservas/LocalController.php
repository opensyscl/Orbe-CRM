<?php

namespace App\Http\Controllers\Reservas;

use App\Http\Controllers\Controller;
use App\Models\JornadaEspecial;
use App\Models\Local;
use App\Support\Direcciones;
use App\Support\EmpresaActual;
use App\Support\JornadasEspeciales;
use App\Support\Plan;
use App\Support\Semana;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Reservas › Locales: dónde se atiende, con su dirección, contacto, horario y lo que ve el cliente en línea. */
class LocalController extends Controller
{
    /** Las zonas horarias que se ofrecen: Chile y los vecinos donde se usa Orbe. */
    public const ZONAS = [
        'America/Santiago', 'Pacific/Easter', 'America/Punta_Arenas', 'America/Argentina/Buenos_Aires', 'America/Lima',
        'America/Bogota', 'America/Mexico_City', 'America/Montevideo', 'America/Asuncion', 'America/La_Paz',
        'America/Caracas', 'Europe/Madrid',
    ];

    /** Lunes a sábado de 09:00 a 20:00, como propone AgendaPro, para el local que todavía no tiene horario. */
    public const SEMANA_BASE = [
        ['dia' => 1, 'activo' => true, 'desde' => '09:00', 'hasta' => '20:00'],
        ['dia' => 2, 'activo' => true, 'desde' => '09:00', 'hasta' => '20:00'],
        ['dia' => 3, 'activo' => true, 'desde' => '09:00', 'hasta' => '20:00'],
        ['dia' => 4, 'activo' => true, 'desde' => '09:00', 'hasta' => '20:00'],
        ['dia' => 5, 'activo' => true, 'desde' => '09:00', 'hasta' => '20:00'],
        ['dia' => 6, 'activo' => true, 'desde' => '09:00', 'hasta' => '20:00'],
        ['dia' => 7, 'activo' => false, 'desde' => '09:00', 'hasta' => '20:00'],
    ];

    public function index(): Response
    {
        return Inertia::render('reservas/locales', [
            'locales' => Local::query()
                ->withCount('profesionales')
                ->with(['jornadas' => fn ($q) => JornadasEspeciales::proximas($q)])
                ->orderBy('nombre')
                ->get()
                ->map(fn (Local $l) => [
                    ...$l->only(['id', 'nombre', 'direccion', 'direccion_extra', 'zona_horaria', 'telefono', 'whatsapp', 'correo', 'activo',
                        'en_linea', 'a_domicilio', 'telefono_secundario', 'descripcion', 'profesionales_count']),
                    'horario' => $l->horario ?? self::SEMANA_BASE,
                    'portada' => $l->portada_url,
                    'jornadas' => $l->jornadas->map(JornadasEspeciales::vista(...)),
                ]),
            'zonas' => self::ZONAS,
            // Para avisar antes de abrir el editor, como AgendaPro: «Has llegado al límite de tu plan».
            'tope' => Plan::lleno('locales') ? ['limite' => Plan::limite('locales'), 'plan' => Plan::datos()['nombre']] : null,
        ]);
    }

    /** Sugerencias para el campo Dirección mientras se escribe. */
    public function direcciones(Request $request): JsonResponse
    {
        return response()->json(Direcciones::buscar((string) $request->query('q', '')));
    }

    public function store(Request $request): RedirectResponse
    {
        if (Plan::lleno('locales')) {
            throw ValidationException::withMessages(['plan' => Plan::avisoDeLimite('locales')]);
        }
        $local = Local::create([
            ...$this->validados($request),
            'portada' => $request->file('portada')?->store('locales', 'public'),
        ]);

        return back()->with('estado', "{$local->nombre} quedó en tus locales.");
    }

    public function update(Request $request, Local $local): RedirectResponse
    {
        $datos = $this->validados($request, $local);
        // Una portada nueva reemplaza a la anterior; `quitar_portada` la borra.
        if ($request->hasFile('portada') || $request->boolean('quitar_portada')) {
            if ($local->portada) {
                Storage::disk('public')->delete($local->portada);
            }
            $datos['portada'] = $request->file('portada')?->store('locales', 'public');
        }
        $local->update($datos);

        return back()->with('estado', "{$local->nombre} quedó guardado.");
    }

    /** Activa o desactiva: el inactivo no recibe reservas, pero se guarda con todo. */
    public function estado(Request $request, Local $local): RedirectResponse
    {
        $activo = $request->boolean('activo');
        if (! $activo && Local::query()->where('activo', true)->whereKeyNot($local->id)->doesntExist()) {
            throw ValidationException::withMessages(['activo' => 'Es tu único local activo: activa otro antes de desactivarlo.']);
        }
        $local->update(['activo' => $activo]);

        return back()->with('estado', $local->activo ? "{$local->nombre} está activo." : "{$local->nombre} quedó inactivo.");
    }

    /** Un día con otro horario o cerrado (un feriado, un inventario). */
    public function jornada(Request $request, Local $local): RedirectResponse
    {
        $j = JornadasEspeciales::guardar($local->jornadas(), $request);

        return back()->with('estado', $j['atiende'] ? "{$local->nombre} abre el {$j['dia']} de {$j['desde']} a {$j['hasta']}." : "{$local->nombre} cierra el {$j['dia']}.");
    }

    public function quitarJornada(Local $local, JornadaEspecial $jornada): RedirectResponse
    {
        $jornada->delete();

        return back()->with('estado', 'El día vuelve a su horario de siempre.');
    }

    /** Sus grupos y profesionales quedan sin local; el último no se borra. */
    public function destroy(Local $local): RedirectResponse
    {
        if (Local::query()->whereKeyNot($local->id)->doesntExist()) {
            throw ValidationException::withMessages(['local' => 'Es tu único local: no se puede eliminar.']);
        }
        if ($local->portada) {
            Storage::disk('public')->delete($local->portada);
        }
        $local->delete();

        return back()->with('estado', "{$local->nombre} salió de tus locales.");
    }

    /** @return array<string, mixed> */
    private function validados(Request $request, ?Local $local = null): array
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:80', Rule::unique('locales', 'nombre')->where('empresa_id', $local?->empresa_id ?? app(EmpresaActual::class)->id())->ignore($local?->id)],
            'direccion' => ['required', 'string', 'max:200'],
            'direccion_extra' => ['nullable', 'string', 'max:120'],
            'zona_horaria' => ['required', Rule::in(self::ZONAS)],
            'telefono' => ['required', 'string', 'max:40'],
            'whatsapp' => ['boolean'],
            'correo' => ['required', 'email', 'max:255'],
            'en_linea' => ['boolean'],
            'a_domicilio' => ['boolean'],
            'telefono_secundario' => ['nullable', 'string', 'max:40'],
            'descripcion' => ['nullable', 'string', 'max:500'],
            'portada' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'quitar_portada' => ['boolean'],
            ...Semana::reglas(),
        ], [
            'nombre.required' => 'Ponle nombre al local.',
            'nombre.unique' => 'Ya tienes un local con ese nombre.',
            'direccion.required' => 'Escribe la dirección: la ven tus clientes al reservar.',
            'telefono.required' => 'Pon un teléfono de contacto.',
            'correo.required' => 'Pon un correo de contacto.',
            'correo.email' => 'Escribe el correo como nombre@empresa.cl.',
            'portada.image' => 'Tiene que ser una imagen.',
            'portada.mimes' => 'Sube un JPG, PNG o WebP.',
            'portada.max' => 'La portada pesa más de 3 MB.',
        ]);

        $nulo = fn (string $campo) => filled($datos[$campo] ?? null) ? trim($datos[$campo]) : null;

        return [
            'nombre' => trim($datos['nombre']),
            'direccion' => trim($datos['direccion']),
            'direccion_extra' => $nulo('direccion_extra'),
            'zona_horaria' => $datos['zona_horaria'],
            'telefono' => trim($datos['telefono']),
            'whatsapp' => $datos['whatsapp'] ?? false,
            'correo' => $datos['correo'],
            'en_linea' => $datos['en_linea'] ?? true,
            'a_domicilio' => $datos['a_domicilio'] ?? false,
            'telefono_secundario' => $nulo('telefono_secundario'),
            'descripcion' => $nulo('descripcion'),
            'horario' => Semana::limpia($datos['horario']),
        ];
    }
}
