<?php

namespace App\Events;

use App\Models\Mensaje;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Una respuesta del equipo (o del bot) para el visitante del widget. El canal es público,
 * pero su nombre lleva el token de la conversación, que sólo tiene el navegador del visitante.
 */
class WidgetMensaje implements ShouldBroadcastNow
{
    use Dispatchable;

    /** @var array{id: int, autor: string, cuerpo: string, at: string, nombre: string|null} */
    public array $mensaje;

    public function __construct(private string $token, Mensaje $mensaje)
    {
        $this->mensaje = WidgetMensaje::paraElVisitante($mensaje);
    }

    public function broadcastOn(): Channel
    {
        return new Channel("widget.{$this->token}");
    }

    public function broadcastAs(): string
    {
        return 'widget.mensaje';
    }

    /** @return array{id: int, autor: string, cuerpo: string, adjuntos: list<array<string, mixed>>, at: string, nombre: string|null} */
    public static function paraElVisitante(Mensaje $m): array
    {
        return [
            'id' => $m->id,
            'autor' => $m->autor->value,
            'cuerpo' => $m->cuerpo,
            'adjuntos' => $m->adjuntosParaVer(),
            'at' => $m->created_at->toIso8601String(),
            'nombre' => $m->usuario?->name,
        ];
    }
}
