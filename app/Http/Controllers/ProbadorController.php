<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Jobs\ContestarConAgente;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Support\PersonaAlAzar;
use App\Support\Reparto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

        $mensaje = null;
        DB::transaction(function () use (&$conversacion, &$mensaje, $canal, $datos, $cuerpo) {
            if ($conversacion === null) {
                $contacto = Contacto::create([
                    'nombre' => $datos['persona']['nombre'],
                    'telefono' => $canal === Canal::WhatsApp ? ($datos['persona']['telefono'] ?? null) : null,
                    'atributos' => ['origen' => self::ORIGEN],
                ]);
                $conversacion = Conversacion::create([
                    'contacto_id' => $contacto->id,
                    'canal' => $canal,
                    'estado' => EstadoConversacion::Abierta,
                    'user_id' => Reparto::siguiente()?->id,
                ]);
            }

            $mensaje = $conversacion->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => $cuerpo, 'privado' => false]);
            $conversacion->update([
                'estado' => EstadoConversacion::Abierta,
                'resuelta_at' => null,
                'no_leidos' => $conversacion->no_leidos + 1,
                'ultimo_mensaje_at' => now(),
            ]);
        });

        /** @var Conversacion $conversacion */
        /** @var Mensaje $mensaje */
        BandejaCambio::dispatch($conversacion->id, 'mensaje');
        ContestarConAgente::siCorresponde($conversacion, $mensaje);

        return response()->json($this->estadoDe($canal, $conversacion->fresh()), 201);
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
