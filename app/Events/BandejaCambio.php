<?php

namespace App\Events;

use App\Support\EmpresaActual;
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

    /** La empresa donde pasó: cada una tiene su canal. */
    private ?int $empresaId;

    /** @param 'mensaje'|'estado'|'asignacion'|'datos' $tipo */
    public function __construct(
        public int $conversacionId,
        public string $tipo,
        public ?int $porUsuario = null,
    ) {
        $this->empresaId = app(EmpresaActual::class)->id();
    }

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel("empresa.{$this->empresaId}.bandeja");
    }

    public function broadcastAs(): string
    {
        return 'bandeja.cambio';
    }
}
