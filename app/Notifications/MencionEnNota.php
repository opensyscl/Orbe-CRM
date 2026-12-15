<?php

namespace App\Notifications;

use App\Models\Mensaje;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/** Alguien te mencionó en una nota privada (si lo tienes prendido en tus avisos por correo). */
class MencionEnNota extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Mensaje $nota) {}

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return $notifiable->quiereAviso('mencion') ? ['mail'] : [];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $quien = $this->nota->usuario->name ?? 'Alguien del equipo';
        $contacto = $this->nota->conversacion->contacto->nombre;

        return Remitente::aplicar((new MailMessage)
            ->subject("{$quien} te mencionó en la conversación con {$contacto}")
            ->greeting("Hola, {$notifiable->name}")
            ->line("{$quien} te mencionó en una nota:")
            ->line('«'.Str::limit($this->nota->cuerpo, 300).'»')
            ->action('Ver la nota', url("/conversaciones/{$this->nota->conversacion_id}"))
            ->line('Puedes apagar este aviso en Ajustes > Canales > Correo electrónico.'));
    }
}
