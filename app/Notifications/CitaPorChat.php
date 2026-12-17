<?php

namespace App\Notifications;

use App\Models\Actividad;
use App\Models\User;
use App\Support\Agendador;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * El agente IA reservó, canceló o movió una cita por chat. Le llega a quien atiende (o, si no tiene cuenta, a quienes
 * administran el equipo): en pantalla al tiro y por correo si lo tiene prendido.
 */
class CitaPorChat extends Notification implements ShouldQueue
{
    use Queueable;

    public const RESERVO = 'reservo';

    public const CANCELO = 'cancelo';

    public const MOVIO = 'movio';

    /** @param  string|null  $antes  cuándo era, si se movió */
    public function __construct(public Actividad $cita, public string $accion, public ?string $antes = null) {}

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return ['broadcast', ...($notifiable->quiereAviso('citas') ? ['mail'] : [])];
    }

    public function toBroadcast(User $notifiable): BroadcastMessage
    {
        return new BroadcastMessage(['tipo' => 'cita', 'titulo' => $this->titulo(), 'detalle' => $this->detalle(), 'url' => $this->url()]);
    }

    public function toMail(User $notifiable): MailMessage
    {
        return Remitente::aplicar((new MailMessage)
            ->subject($this->titulo())
            ->greeting("Hola, {$notifiable->name}")
            ->line($this->detalle())
            ->action('Ver en la agenda', $this->url())
            ->line('Puedes apagar este aviso en Ajustes > Canales > Correo electrónico.'));
    }

    private function titulo(): string
    {
        $cliente = $this->cita->contacto?->nombre ?? 'un cliente';

        return match ($this->accion) {
            self::CANCELO => "{$cliente} canceló su cita por chat",
            self::MOVIO => "{$cliente} cambió su cita por chat",
            default => "Nueva cita por chat: {$cliente}",
        };
    }

    private function detalle(): string
    {
        $servicio = $this->cita->paquete?->nombre ?? $this->cita->servicio?->nombre ?? 'Servicio';
        $quien = $this->cita->profesional?->nombre;

        return match ($this->accion) {
            self::CANCELO => "{$servicio} del {$this->cuando()} quedó cancelada.",
            self::MOVIO => "{$servicio}".($this->antes ? " pasó del {$this->antes} al {$this->cuando()}" : " quedó para el {$this->cuando()}").($quien ? ", con {$quien}." : '.'),
            default => "{$servicio} el {$this->cuando()}".($quien ? ", con {$quien}." : '.').' La agendó el agente IA.',
        };
    }

    /** El día y la hora en el reloj del local. */
    public static function momento(Actividad $cita): string
    {
        $inicio = $cita->vence_at->copy()->setTimezone(Agendador::zonaDe($cita->profesional));

        return $inicio->locale('es')->isoFormat('dddd D [de] MMMM [a las] HH:mm');
    }

    private function cuando(): string
    {
        return self::momento($this->cita);
    }

    private function url(): string
    {
        return url('/agenda?vista=dia&fecha='.$this->cita->vence_at->copy()->setTimezone(Agendador::zonaDe($this->cita->profesional))->format('Y-m-d'));
    }
}
