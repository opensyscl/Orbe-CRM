<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Se creó, movió o borró una actividad (a mano, por el agente IA o desde Google). Las otras sesiones con la agenda
 * abierta la recargan.
 */
class AgendaCambio implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    /** @param  int|null  $empresaId  La empresa de la actividad: cada una tiene su canal. */
    public function __construct(
        private ?int $empresaId,
        public ?int $porUsuario = null,
    ) {}

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel("empresa.{$this->empresaId}.agenda");
    }

    public function broadcastAs(): string
    {
        return 'agenda.cambio';
    }
}
