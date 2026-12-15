<?php

namespace App\Events;

use App\Support\EmpresaActual;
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

    /** La empresa donde pasó: cada una tiene su canal. */
    private ?int $empresaId;

    public function __construct(public ?int $porUsuario = null)
    {
        $this->empresaId = app(EmpresaActual::class)->id();
    }

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel("empresa.{$this->empresaId}.agenda");
    }

    public function broadcastAs(): string
    {
        return 'agenda.cambio';
    }
}
