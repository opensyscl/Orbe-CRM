<?php

namespace App\Notifications;

use App\Models\Factura;
use App\Support\Facturador;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** La factura de cobro del plan, en PDF adjunto, al correo de facturación del cliente: por pagar o ya pagada. */
class FacturaEmitida extends Notification implements ShouldQueue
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
        $correo = (new MailMessage)
            ->subject("{$f->titulo()} · ".config('app.name'))
            ->greeting("Hola, {$f->receptor['razon_social']}")
            ->line("Concepto: {$f->concepto}.");

        if ($f->estado === 'pagada') {
            $correo->line("Te dejamos adjunta la {$f->titulo()} por {$total}, IVA incluido. Ya está pagada: gracias.");
        } else {
            $vence = $f->vence_at?->locale('es')->isoFormat('D [de] MMMM');
            $correo->line("Te dejamos adjunta la {$f->titulo()} por {$total}, IVA incluido. Vence el {$vence}.");
            foreach (config('facturacion.datos_pago') as $linea) {
                $correo->line($linea);
            }
            $correo->line("Indica «Factura {$f->folio()}» en el comentario de la transferencia.");
        }

        return $correo
            ->action('Ver tus facturas', url('/settings/plan'))
            ->line('Si necesitas corregir tus datos de facturación, cámbialos en Ajustes > Plan y facturación.')
            ->attachData(Facturador::pdf($f)->output(), $f->archivo(), ['mime' => 'application/pdf']);
    }
}
