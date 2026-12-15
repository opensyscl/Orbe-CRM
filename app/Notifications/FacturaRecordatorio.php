<?php

namespace App\Notifications;

use App\Models\Factura;
use App\Support\Facturador;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** El recordatorio de una factura por pagar: que vence pronto o que ya venció. Con el PDF adjunto. */
class FacturaRecordatorio extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Factura $factura) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $f = $this->factura;
        $total = '$'.number_format($f->total, 0, ',', '.');
        $fecha = $f->vence_at?->locale('es')->isoFormat('D [de] MMMM');
        $vencida = $f->vencida();

        $correo = (new MailMessage)
            ->subject(($vencida ? 'Factura vencida' : 'Tu factura vence pronto')." · {$f->titulo()}")
            ->greeting("Hola, {$f->receptor['razon_social']}")
            ->line($vencida
                ? "La {$f->titulo()} por {$total} venció el {$fecha} y todavía no registramos el pago."
                : "Te recordamos que la {$f->titulo()} por {$total} vence el {$fecha}.");

        foreach (config('facturacion.datos_pago') as $linea) {
            $correo->line($linea);
        }

        $dias = (int) config('facturacion.suspender_tras_dias');
        if ($vencida && $dias > 0) {
            $correo->line("Si pasan {$dias} días desde el vencimiento sin pago, la cuenta se suspende hasta regularizarla.");
        }

        return $correo
            ->line("Indica «Factura {$f->folio()}» en el comentario de la transferencia. Si ya pagaste, ignora este correo.")
            ->action('Ver tus facturas', url('/settings/plan'))
            ->attachData(Facturador::pdf($f)->output(), $f->archivo(), ['mime' => 'application/pdf']);
    }
}
