<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Algo cambió en una conversación (mensaje, estado, asignación, prioridad o etiquetas). Las otras sesiones
 * abiertas en la bandeja recargan la lista y, si la tienen abierta, la conversación.
 */
class BandejaCambio implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    /** @param 'mensaje'|'estado'|'asignacion'|'datos' $tipo */
    public function __construct(
        public int $conversacionId,
        public string $tipo,
        public ?int $porUsuario = null,
    ) {}

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel('bandeja');
    }

    public function broadcastAs(): string
    {
        return 'bandeja.cambio';
    }
}
