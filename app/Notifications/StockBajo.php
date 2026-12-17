<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Un producto con alarma bajó de su mínimo en un local. */
class StockBajo extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public string $producto, public string $local, public int $quedan, public int $minimo) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $quedan = $this->quedan <= 0 ? 'Se acabó' : ($this->quedan === 1 ? 'Queda 1' : "Quedan {$this->quedan}");

        return Remitente::aplicar((new MailMessage)
            ->subject("Stock bajo: {$this->producto} en {$this->local}")
            ->line("{$quedan} de {$this->producto} en {$this->local}. Avisamos desde {$this->minimo}.")
            ->action('Ver el inventario', url('/productos'))
            ->line('Quién recibe este aviso se elige en Productos › Inventario › Alarmas de local.'));
    }
}
