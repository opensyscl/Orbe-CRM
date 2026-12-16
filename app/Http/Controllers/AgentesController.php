<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Models\Agente;
use App\Models\CarpetaDeConocimiento;
use App\Models\Conversacion;
use App\Models\Fuente;
use App\Models\Mensaje;
use App\Support\AgenteIa;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Los agentes IA de la empresa: una lista con su estado y sus canales, y la ficha de cada uno, donde se escribe cómo
 * trabaja y se prueba con un chat. Se crean desde una plantilla (recepción de clínica, ventas, soporte o en blanco).
 */
class AgentesController extends Controller
{
    /** Cómo se ve cada canal en la ficha: qué es, si ya recibe conversaciones y dónde se configura. */
    private const CANALES = [
        'web' => ['detalle' => 'El chat en vivo de tu sitio', 'conectado' => true, 'ajustes' => '/settings/canales/chat-en-vivo'],
        'whatsapp' => ['detalle' => 'Tu número de WhatsApp Business', 'conectado' => false, 'ajustes' => '/settings/canales/whatsapp'],
        'prueba' => ['detalle' => 'Escribes tú como cliente desde «Probar como cliente»', 'conectado' => true, 'ajustes' => null],
    ];

    public function index(): Response
    {
        return Inertia::render('agentes/index', [
            'agentes' => Agente::query()->orderBy('id')->get()->map(function (Agente $a) {
                // Sólo uno publicado atiende: el borrador no tiene conversaciones aunque tenga canales.
                $canales = $a->publicado ? ($a->canales ?? []) : [];

                return [
                    'id' => $a->id,
                    'nombre' => $a->nombre,
                    'rol' => $a->rol,
                    'plantilla' => $a->plantilla,
                    'publicado' => $a->publicado,
                    'canales' => $a->canales ?? [],
                    'tono' => $a->tono,
                    'puede_agendar' => $a->puede_agendar,
                    'conversaciones' => $canales ? Conversacion::query()->whereIn('canal', $canales)->count() : 0,
                    'ultimo' => $canales ? Mensaje::query()->where('autor', AutorMensaje::Bot)->where('privado', false)
                        ->whereHas('conversacion', fn ($q) => $q->whereIn('canal', $canales))->latest('id')->value('cuerpo') : null,
                    'editado' => $a->updated_at?->toIso8601String(),
                ];
            }),
            'plantillas' => $this->plantillas(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate(['plantilla' => ['required', Rule::in(array_keys(Agente::PLANTILLAS))]]);
        $base = Agente::PLANTILLAS[$datos['plantilla']];
        $agente = Agente::query()->create([
            ...Agente::desdePlantilla($datos['plantilla']),
            'nombre' => $this->nombreLibre($datos['plantilla'] === 'blanco' ? 'Agente nuevo' : $base['nombre']),
        ]);

        return to_route('agentes.edit', $agente);
    }

    public function edit(Agente $agente): Response
    {
        // Qué canal ya atiende otro agente publicado: al publicar éste con ese canal, se le quita al otro.
        $ocupados = Agente::query()->whereKeyNot($agente->id)->where('publicado', true)->get(['nombre', 'canales'])
            ->flatMap(fn (Agente $a) => collect($a->canales ?? [])->mapWithKeys(fn (string $c) => [$c => $a->nombre]));

        return Inertia::render('agentes/editar', [
            'agente' => [
                ...$agente->only(['id', 'nombre', 'plantilla', 'rol', 'tono', 'largo', 'emojis', 'instrucciones', 'puede_agendar', 'publicado']),
                'pasos' => $agente->pasos ?? [],
                'nunca' => $agente->nunca ?? [],
                'canales' => $agente->canales ?? [],
            ],
            'canales' => collect(Canal::cases())->map(fn (Canal $c) => [
                'valor' => $c->value,
                'nombre' => $c->nombre(),
                'ocupado' => $ocupados[$c->value] ?? null,
                ...self::CANALES[$c->value],
            ]),
            'opciones' => [
                'tonos' => array_keys(Agente::TONOS),
                'largos' => array_keys(Agente::LARGOS),
                'emojis' => array_keys(Agente::EMOJIS),
            ],
            'ia' => AgenteIa::disponible(),
            'carpetas' => fn () => $this->carpetas($agente),
        ]);
    }

    public function update(Request $request, Agente $agente): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:80'],
            'rol' => ['nullable', 'string', 'max:120'],
            'tono' => ['required', Rule::in(array_keys(Agente::TONOS))],
            'largo' => ['required', Rule::in(array_keys(Agente::LARGOS))],
            'emojis' => ['required', Rule::in(array_keys(Agente::EMOJIS))],
            'instrucciones' => ['nullable', 'string', 'max:4000'],
            'pasos' => ['present', 'array', 'max:15'],
            'pasos.*' => ['nullable', 'string', 'max:300'],
            'nunca' => ['present', 'array', 'max:15'],
            'nunca.*' => ['nullable', 'string', 'max:300'],
            'canales' => ['present', 'array'],
            'canales.*' => [Rule::enum(Canal::class)],
            'puede_agendar' => ['required', 'boolean'],
            'publicado' => ['required', 'boolean'],
        ]);
        $limpia = fn (array $xs) => array_values(array_filter(array_map(fn ($x) => trim((string) $x), $xs), fn ($x) => $x !== ''));
        $datos['pasos'] = $limpia($datos['pasos']);
        $datos['nunca'] = $limpia($datos['nunca']);
        $datos['canales'] = array_values(array_unique($datos['canales']));

        DB::transaction(function () use ($agente, $datos) {
            // Un canal lo atiende un solo agente publicado: se le quita al que lo tenía.
            if ($datos['publicado'] && $datos['canales'] !== []) {
                Agente::query()->whereKeyNot($agente->id)->where('publicado', true)->get()->each(function (Agente $otro) use ($datos) {
                    $quedan = array_values(array_diff($otro->canales ?? [], $datos['canales']));
                    if ($quedan !== ($otro->canales ?? [])) {
                        $otro->update(['canales' => $quedan]);
                    }
                });
            }
            $agente->update($datos);
        });

        // La ficha se guarda sola mientras escribes: eso no avisa.
        return $request->boolean('auto') ? back() : back()->with('estado', 'Guardaste a '.$agente->nombre.'.');
    }

    /** Marca o desmarca una carpeta de arriba de Conocimiento para este agente (las de adentro heredan). */
    public function carpeta(Request $request, Agente $agente, CarpetaDeConocimiento $carpeta): RedirectResponse
    {
        abort_unless($carpeta->padre_id === null, 404);
        $lee = $request->validate(['lee' => ['required', 'boolean']])['lee'];
        // La de todos pasa a ser de todos los demás al desmarcarla.
        $lista = $carpeta->agentes ?? Agente::query()->pluck('id')->all();
        $otros = array_values(array_diff(array_map('intval', $lista), [$agente->id]));
        $carpeta->update(['agentes' => $lee ? [...$otros, $agente->id] : $otros]);

        return back();
    }

    /** @return list<array{id: int, nombre: string, documentos: int, todos: bool, lee: bool}> */
    private function carpetas(Agente $agente): array
    {
        return CarpetaDeConocimiento::query()->whereNull('padre_id')->orderBy('nombre')->get()
            ->map(fn (CarpetaDeConocimiento $c) => [
                'id' => $c->id,
                'nombre' => $c->nombre,
                'documentos' => Fuente::query()->whereIn('carpeta_id', [$c->id, ...$c->descendientes()])->count(),
                'todos' => $c->agentes === null,
                'lee' => $c->laLee($agente),
            ])->all();
    }

    // La copia queda en borrador y sin canales: no contesta hasta publicarla.
    public function duplicar(Agente $agente): RedirectResponse
    {
        $copia = $agente->replicate(['created_at', 'updated_at']);
        $copia->fill(['nombre' => $this->nombreLibre(mb_substr("{$agente->nombre} (copia)", 0, 80)), 'publicado' => false, 'canales' => []])->save();

        return to_route('agentes.edit', $copia)->with('estado', 'Duplicaste a '.$agente->nombre.'.');
    }

    public function destroy(Agente $agente): RedirectResponse
    {
        $agente->delete();

        return to_route('agentes.index')->with('estado', 'Eliminaste a '.$agente->nombre.'.');
    }

    /** El chat de prueba de la ficha: contesta con lo que hay en el formulario, aunque no esté guardado. */
    public function probar(Request $request, Agente $agente): JsonResponse
    {
        $datos = $request->validate([
            'mensajes' => ['required', 'array', 'min:1', 'max:30'],
            'mensajes.*.autor' => ['required', Rule::in(['cliente', 'agente'])],
            'mensajes.*.cuerpo' => ['required', 'string', 'max:2000'],
            'agente' => ['nullable', 'array'],
        ]);
        if (! AgenteIa::disponible()) {
            return response()->json(['message' => 'Falta configurar la IA (ANTHROPIC_API_KEY) para probar al agente.'], 422);
        }
        $borrador = $agente->replicate()->fill(collect($datos['agente'] ?? [])->only(['nombre', 'rol', 'tono', 'largo', 'emojis', 'instrucciones', 'pasos', 'nunca', 'puede_agendar'])->all());
        $borrador->id = $agente->id; // Para que lea sus carpetas de Conocimiento.

        $respuesta = AgenteIa::responder(BienvenidaController::empresa(), $datos['mensajes'], $borrador, prueba: true);

        return $respuesta === null
            ? response()->json(['message' => 'El agente no pudo contestar. Vuelve a intentarlo.'], 502)
            : response()->json(['respuesta' => $respuesta]);
    }

    /** @return list<array{valor: string, nombre: string, descripcion: string}> */
    private function plantillas(): array
    {
        return collect(Agente::PLANTILLAS)->map(fn (array $p, string $valor) => ['valor' => $valor, 'nombre' => $p['nombre'], 'descripcion' => $p['descripcion']])->values()->all();
    }

    private function nombreLibre(string $base): string
    {
        $nombre = $base;
        for ($n = 2; Agente::query()->where('nombre', $nombre)->exists(); $n++) {
            $nombre = mb_substr($base, 0, 75)." {$n}";
        }

        return $nombre;
    }
}
