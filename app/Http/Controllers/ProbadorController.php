<?php

namespace App\Http\Controllers;

use App\Enums\Canal;
use App\Jobs\EscribeClienteDePrueba;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Support\ClienteDePrueba;
use App\Support\PersonaAlAzar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * El probador: se escribe como un cliente inventado (nombre y teléfono al azar) y el mensaje entra
 * de verdad a la bandeja, para que el equipo lo conteste. Sólo fuera de producción: crea contactos
 * y conversaciones de mentira (los marca con `origen = probador`).
 */
class ProbadorController extends Controller
{
    public const ORIGEN = 'probador';

    /** El probador solo, en una pestaña aparte del navegador. */
    public function pagina(): Response
    {
        $this->permitido();

        return Inertia::render('probador');
    }

    public function estado(Request $request): JsonResponse
    {
        $this->permitido();
        $request->validate(['conversacion' => ['nullable', 'integer'], 'canal' => ['nullable', Rule::enum(Canal::class)]]);

        $conversacion = $request->filled('conversacion') ? $this->delProbador($request->integer('conversacion')) : null;
        $canal = $conversacion?->canal ?? $request->enum('canal', Canal::class) ?? Canal::WhatsApp;

        return response()->json($this->estadoDe($canal, $conversacion));
    }

    /** Escribe como el cliente. Sin conversación, crea el contacto con la persona inventada y la abre. */
    public function escribir(Request $request): JsonResponse
    {
        $this->permitido();
        $datos = $request->validate([
            'canal' => ['required', Rule::enum(Canal::class)],
            'conversacion_id' => ['nullable', 'integer'],
            'persona' => ['required_without:conversacion_id', 'nullable', 'array'],
            'persona.nombre' => ['required_with:persona', 'string', 'max:80'],
            'persona.telefono' => ['nullable', 'string', 'max:30'],
            'cuerpo' => ['required', 'string', 'max:2000'],
        ], [
            'cuerpo.required' => 'Escribe un mensaje.',
            'cuerpo.max' => 'El mensaje no puede pasar de 2000 caracteres.',
        ]);
        $canal = Canal::from($datos['canal']);
        $cuerpo = trim($datos['cuerpo']);

        $conversacion = isset($datos['conversacion_id']) ? $this->delProbador((int) $datos['conversacion_id']) : null;
        abort_if(isset($datos['conversacion_id']) && $conversacion === null, 404);

        [$conversacion] = ClienteDePrueba::escribe($canal, $conversacion, $datos['persona'] ?? [], $cuerpo);

        return response()->json($this->estadoDe($canal, $conversacion->fresh()), 201);
    }

    /**
     * Prueba de carga: N clientes inventados escriben en el mismo rato, cada uno con su primer mensaje.
     * Entran a la bandeja como cualquier otro (reparto, aviso en vivo y el agente IA si corresponde).
     */
    public function simular(Request $request): JsonResponse
    {
        $this->permitido();
        $datos = $request->validate([
            'cantidad' => ['required', 'integer', Rule::in([20, 40])],
            'canal' => ['required', Rule::enum(Canal::class)],
        ]);
        $canal = Canal::from($datos['canal']);

        // De a uno, cada 1 a 3 segundos: como llegan de verdad, no todos en el mismo instante.
        $segundos = 0;
        for ($i = 0; $i < $datos['cantidad']; $i++) {
            EscribeClienteDePrueba::dispatch($canal, PersonaAlAzar::generar(), ClienteDePrueba::primerMensaje())
                ->delay(now()->addSeconds($segundos));
            $segundos += random_int(1, 3);
        }

        return response()->json(['creadas' => $datos['cantidad'], 'segundos' => $segundos], 201);
    }

    /** @return array<string, mixed> */
    private function estadoDe(Canal $canal, ?Conversacion $conversacion): array
    {
        return [
            'canal' => $canal->value,
            'persona' => $conversacion ? null : PersonaAlAzar::generar(),
            'conversacion' => $conversacion ? [
                'id' => $conversacion->id,
                'estado' => $conversacion->estado->value,
                'contacto' => ['id' => $conversacion->contacto->id, 'nombre' => $conversacion->contacto->nombre],
                'agente' => $conversacion->agente?->name,
                'piensa' => $conversacion->botPensando(),
                'sinRespuesta' => $conversacion->porQueNoContesta(),
                'mensajes' => $conversacion->mensajes()
                    ->where('privado', false)
                    ->with('usuario')
                    ->orderBy('created_at')
                    ->orderBy('id')
                    ->get()
                    ->map(fn (Mensaje $m) => [
                        'id' => $m->id,
                        'autor' => $m->autor->value,
                        'cuerpo' => $m->cuerpo,
                        'at' => $m->created_at->toIso8601String(),
                        'nombre' => $m->usuario?->name,
                        'foto' => $m->usuario?->avatar,
                    ])
                    ->values(),
            ] : null,
        ];
    }

    private function delProbador(int $id): ?Conversacion
    {
        return Conversacion::query()
            ->with(['contacto', 'agente'])
            ->whereHas('contacto', fn ($q) => $q->where('atributos->origen', self::ORIGEN))
            ->find($id);
    }

    private function permitido(): void
    {
        abort_unless(config('app.probador'), 404);
    }
}
