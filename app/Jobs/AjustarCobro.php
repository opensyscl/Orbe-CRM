<?php

namespace App\Jobs;

use App\Models\Suscripcion;
use App\Models\User;
use App\Support\MercadoPago;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Cambió el tamaño del equipo: el próximo cobro de Mercado Pago se ajusta a las personas que hay. */
class AjustarCobro implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 60;

    public function handle(): void
    {
        $suscripcion = Suscripcion::vigente();
        // Con Polar el monto todavía no se ajusta solo: sigue el del checkout.
        if ($suscripcion && $suscripcion->estado === 'activa' && $suscripcion->proveedor === 'mercadopago' && $suscripcion->mp_preapproval_id) {
            MercadoPago::cambiarMonto($suscripcion, User::query()->delEquipo()->count());
        }
    }
}
