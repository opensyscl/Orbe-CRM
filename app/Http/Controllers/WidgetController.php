<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Events\WidgetMensaje;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Support\Reparto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * El chat de la web del cliente. Sin login: el visitante se identifica con el token de su
 * conversación, que recibe al escribir por primera vez y guarda su navegador.
 */
class WidgetController extends Controller
{
    /** El nombre del visitante mientras no lo da. */
    public const VISITANTE = 'Visitante web';

    public function demo(): Response
    {
        return Inertia::render('widget/demo');
    }

    /** Lo que carga el iframe de `public/widget.js` en la web del cliente. */
    public function marco(Request $request): Response
    {
        return Inertia::render('widget/marco', [
            'empresa' => Str::limit(trim($request->string('empresa')->toString()), 60, '') ?: config('app.name'),
        ]);
    }

    public function conversacion(Request $request): JsonResponse
    {
        $conversacion = $this->delToken($request->string('token')->toString());
        abort_unless($conversacion instanceof Conversacion, 404);

        $mensajes = $conversacion->mensajes()
            ->where('privado', false)
            ->with('usuario')
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->map(fn (Mensaje $m) => WidgetMensaje::paraElVisitante($m));

        return response()->json(['mensajes' => $mensajes]);
    }

    public function enviar(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'token' => ['nullable', 'string', 'max:64'],
            'cuerpo' => ['required', 'string', 'max:2000'],
            'nombre' => ['nullable', 'string', 'max:80'],
        ]);
        $cuerpo = trim($datos['cuerpo']);
        abort_if($cuerpo === '', 422, 'Escribe un mensaje.');

        $conversacion = isset($datos['token']) ? $this->delToken($datos['token']) : null;
        abort_if(isset($datos['token']) && $conversacion === null, 404);

        $mensaje = DB::transaction(function () use (&$conversacion, $datos, $cuerpo) {
            if ($conversacion === null) {
                $contacto = Contacto::create([
                    'nombre' => trim($datos['nombre'] ?? '') ?: self::VISITANTE,
                    'atributos' => ['origen' => 'widget'],
                ]);
                $conversacion = Conversacion::create([
                    'contacto_id' => $contacto->id,
                    'canal' => Canal::Web,
                    'widget_token' => Str::random(48),
                    'estado' => EstadoConversacion::Abierta,
                    'user_id' => Reparto::siguiente()?->id,
                ]);
            }

            $mensaje = $conversacion->mensajes()->create([
                'autor' => AutorMensaje::Contacto,
                'cuerpo' => $cuerpo,
                'privado' => false,
            ]);
            $conversacion->update([
                'estado' => EstadoConversacion::Abierta,
                'resuelta_at' => null,
                'no_leidos' => $conversacion->no_leidos + 1,
                'ultimo_mensaje_at' => now(),
            ]);

            return $mensaje;
        });

        BandejaCambio::dispatch($conversacion->id, 'mensaje');

        return response()->json([
            'token' => $conversacion->widget_token,
            'mensaje' => WidgetMensaje::paraElVisitante($mensaje),
        ], 201);
    }

    private function delToken(string $token): ?Conversacion
    {
        if ($token === '') {
            return null;
        }

        return Conversacion::query()->where('canal', Canal::Web)->where('widget_token', $token)->first();
    }
}
