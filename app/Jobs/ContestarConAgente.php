<?php

namespace App\Jobs;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Events\BandejaCambio;
use App\Events\WidgetMensaje;
use App\Http\Controllers\BienvenidaController;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Support\AgenteIa;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * El agente IA contesta el mensaje de un cliente: el elegido para la conversación o el publicado en su canal, salvo
 * que el bot esté en pausa. Si el cliente escribió de nuevo antes de que llegara su turno, esta respuesta se salta y
 * contesta la del último mensaje, con todo lo que escribió. Por eso espera `AGENTE_ESPERA` segundos antes de leer.
 */
class ContestarConAgente implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 90;

    /** Cuántos mensajes de atrás lee para entender la conversación. */
    private const HISTORIA = 30;

    public function __construct(public int $conversacionId, public int $mensajeId) {}

    /**
     * Lo encola si hay un agente que conteste; sin IA o con el bot en pausa no hace nada. Espera unos segundos
     * (buffering): si el cliente manda varios mensajes seguidos, sólo el job del último contesta, y a todos juntos.
     */
    public static function siCorresponde(Conversacion $conversacion, Mensaje $mensaje): void
    {
        if (AgenteIa::disponible() && $conversacion->agenteQueContesta() !== null) {
            self::dispatch($conversacion->id, $mensaje->id)->delay(now()->addSeconds((int) config('services.agente.espera')));
        }
    }

    public function handle(): void
    {
        $conversacion = Conversacion::query()->find($this->conversacionId);
        $agente = $conversacion?->agenteQueContesta();
        $ultimo = $conversacion?->mensajes()->where('privado', false)->latest('id')->first();
        if ($agente === null || $ultimo === null || $ultimo->id !== $this->mensajeId || $ultimo->autor !== AutorMensaje::Contacto) {
            return;
        }

        $historia = $conversacion->mensajes()->where('privado', false)->whereNotNull('cuerpo')->where('cuerpo', '!=', '')
            ->latest('id')->limit(self::HISTORIA)->get(['autor', 'cuerpo'])->reverse()
            ->map(fn (Mensaje $m) => ['autor' => $m->autor === AutorMensaje::Contacto ? 'cliente' : 'agente', 'cuerpo' => (string) $m->cuerpo])
            ->values()->all();
        // La API pide que parta el cliente.
        while ($historia !== [] && $historia[0]['autor'] !== 'cliente') {
            array_shift($historia);
        }
        if ($historia === []) {
            return;
        }

        $respuesta = AgenteIa::responder(BienvenidaController::empresa(), $historia, $agente, cliente: $conversacion->contacto);
        // Mientras pensaba pudo pausarse el bot o llegar otro mensaje: entonces no contesta.
        $conversacion->refresh();
        if ($respuesta === null || $conversacion->bot_pausado || $conversacion->mensajes()->where('privado', false)->latest('id')->value('id') !== $this->mensajeId) {
            return;
        }

        $mensaje = $conversacion->mensajes()->create(['autor' => AutorMensaje::Bot, 'cuerpo' => $respuesta, 'privado' => false]);
        $conversacion->update(['ultimo_mensaje_at' => now()]);
        BandejaCambio::dispatch($conversacion->id, 'mensaje');
        if ($conversacion->canal === Canal::Web && $conversacion->widget_token !== null) {
            WidgetMensaje::dispatch($conversacion->widget_token, $mensaje->load('usuario'));
        }
    }
}
