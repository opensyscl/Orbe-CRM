<?php

namespace App\Notifications;

use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Te asignaron una conversación (si lo tienes prendido en tus avisos por correo). */
class ConversacionAsignada extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Conversacion $conversacion, public ?User $quien) {}

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return $notifiable->quiereAviso('asignacion') ? ['mail'] : [];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $contacto = $this->conversacion->contacto->nombre;

        return Remitente::aplicar((new MailMessage)
            ->subject("Te asignaron la conversación con {$contacto}")
            ->greeting("Hola, {$notifiable->name}")
            ->line(($this->quien ? "{$this->quien->name} te asignó" : 'Se te asignó').
                " la conversación con {$contacto} ({$this->conversacion->canal->nombre}).")
            ->action('Abrir la conversación', url("/conversaciones/{$this->conversacion->id}"))
            ->line('Puedes apagar este aviso en Ajustes > Canales > Correo electrónico.'));
    }
}
