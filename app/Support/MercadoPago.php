<?php

namespace App\Support;

use App\Models\Pago;
use App\Models\Suscripcion;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Las suscripciones de Mercado Pago (preapproval): se crea una pendiente, el cliente la autoriza en Mercado Pago y
 * desde ahí MP cobra solo cada mes (o cada año). Los avisos llegan al webhook y siempre se vuelven a leer de la API.
 */
class MercadoPago
{
    private const API = 'https://api.mercadopago.com';

    /** Estado de MP → estado de la suscripción. */
    private const ESTADOS = ['pending' => 'pendiente', 'authorized' => 'activa', 'paused' => 'pausada', 'cancelled' => 'cancelada'];

    public static function disponible(): bool
    {
        return filled(config('services.mercadopago.token'));
    }

    private static function api(): PendingRequest
    {
        return Http::baseUrl(self::API)->withToken((string) config('services.mercadopago.token'))->acceptJson()->timeout(20)->throw();
    }

    /** Crea la suscripción en MP y devuelve el link donde el cliente la autoriza y paga. */
    public static function suscribir(Suscripcion $suscripcion): string
    {
        $plan = Plan::datos($suscripcion->plan)['nombre'];
        $personas = $suscripcion->usuarios === 1 ? '1 usuario' : "{$suscripcion->usuarios} usuarios";

        $respuesta = self::api()->post('/preapproval', [
            'reason' => config('app.name')." · Plan {$plan} ({$suscripcion->periodo}, {$personas})",
            'external_reference' => "empresa-{$suscripcion->empresa_id}-suscripcion-{$suscripcion->id}",
            'payer_email' => $suscripcion->correo_pagador,
            'back_url' => self::vuelta(),
            'auto_recurring' => [
                'frequency' => $suscripcion->periodo === 'anual' ? 12 : 1,
                'frequency_type' => 'months',
                'transaction_amount' => $suscripcion->monto,
                'currency_id' => 'CLP',
            ],
            'status' => 'pending',
        ])->json();

        $suscripcion->update(['mp_preapproval_id' => $respuesta['id']]);

        return $respuesta['init_point'] ?? throw new RuntimeException('Mercado Pago no devolvió el link de pago.');
    }

    /**
     * A dónde vuelve el cliente después de pagar. MP sólo acepta https: en local (http://localhost) vuelve a la
     * página de MP y, al abrir Ajustes › Plan, la suscripción pendiente se revisa sola (PlanController::index).
     */
    private static function vuelta(): string
    {
        $vuelta = route('plan.volver');

        return str_starts_with($vuelta, 'https://') ? $vuelta : 'https://www.mercadopago.cl/subscriptions';
    }

    /** Trae la suscripción desde MP y la deja al día aquí. */
    public static function sincronizar(string $preapprovalId): ?Suscripcion
    {
        // El aviso llega sin sesión: se busca en todas las empresas y se sigue en la de la suscripción.
        $suscripcion = Suscripcion::query()->withoutGlobalScopes()->where('mp_preapproval_id', $preapprovalId)->first();
        if (! $suscripcion) {
            return null;
        }

        return app(EmpresaActual::class)->en($suscripcion->empresa_id, fn () => self::aplicar($suscripcion, self::api()->get("/preapproval/{$preapprovalId}")->json()));
    }

    /** @param  array<string, mixed>  $mp */
    private static function aplicar(Suscripcion $suscripcion, array $mp): Suscripcion
    {
        $estado = self::ESTADOS[$mp['status'] ?? ''] ?? $suscripcion->estado;
        $proximo = isset($mp['next_payment_date']) ? Carbon::parse($mp['next_payment_date']) : null;

        $suscripcion->fill([
            'estado' => $estado,
            'proximo_cobro_at' => $estado === 'activa' ? $proximo : null,
            'termina_at' => match ($estado) {
                // Una cancelada vale hasta el próximo cobro que ya no se hará; una pausada, unos días de gracia.
                'cancelada' => $suscripcion->termina_at ?? $suscripcion->proximo_cobro_at ?? now(),
                'pausada' => $suscripcion->termina_at ?? now()->addDays(config('planes.gracia')),
                default => null,
            },
        ])->save();

        if ($estado === 'activa') {
            $suscripcion->reemplazarAnteriores();
        }

        return $suscripcion;
    }

    /** Registra un cobro de una suscripción (aviso `subscription_authorized_payment`). */
    public static function registrarCobro(string $cobroId): ?Pago
    {
        $mp = self::api()->get("/authorized_payments/{$cobroId}")->json();
        $suscripcion = Suscripcion::query()->withoutGlobalScopes()->where('mp_preapproval_id', $mp['preapproval_id'] ?? '')->first();
        if (! $suscripcion) {
            return null;
        }

        $estado = $mp['payment']['status'] ?? $mp['status'] ?? 'pendiente';

        $pago = Pago::query()->withoutGlobalScopes()->updateOrCreate(['mp_pago_id' => (string) $mp['id']], [
            'empresa_id' => $suscripcion->empresa_id,
            'suscripcion_id' => $suscripcion->id,
            'monto' => (int) round((float) ($mp['transaction_amount'] ?? 0)),
            'estado' => $estado,
            'pagado_at' => $estado === 'approved' ? Carbon::parse($mp['debit_date'] ?? $mp['date_created'] ?? now()) : null,
        ]);

        // Cada cobro aprobado lleva su documento, que le llega al cliente por correo.
        app(EmpresaActual::class)->en($suscripcion->empresa_id, fn () => Facturador::porPago($pago));

        return $pago;
    }

    /** Cambia lo que se cobra (al sumar o sacar personas del equipo). */
    public static function cambiarMonto(Suscripcion $suscripcion, int $usuarios): void
    {
        $monto = Plan::monto($suscripcion->plan, $suscripcion->periodo, $usuarios);
        if ($monto === $suscripcion->monto) {
            return;
        }
        if ($suscripcion->mp_preapproval_id && self::disponible()) {
            self::api()->put("/preapproval/{$suscripcion->mp_preapproval_id}", [
                'auto_recurring' => ['transaction_amount' => $monto, 'currency_id' => 'CLP'],
            ]);
        }
        $suscripcion->update(['usuarios' => $usuarios, 'monto' => $monto]);
    }

    /**
     * Cancela la suscripción en MP. Sin `ahora`, se sigue usando hasta el próximo cobro (que ya no se hace);
     * con `ahora`, deja de valer (se cambió de plan).
     */
    public static function cancelar(Suscripcion $suscripcion, bool $ahora = false): void
    {
        if ($suscripcion->mp_preapproval_id && self::disponible() && $suscripcion->estado !== 'cancelada') {
            self::api()->put("/preapproval/{$suscripcion->mp_preapproval_id}", ['status' => 'cancelled']);
        }
        $suscripcion->update([
            'estado' => 'cancelada',
            'proximo_cobro_at' => null,
            'termina_at' => $ahora ? now() : ($suscripcion->proximo_cobro_at ?? now()),
        ]);
    }

    /**
     * Revisa la firma del aviso (cabecera x-signature: `ts=…,v1=…`, HMAC SHA-256 de
     * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` con la clave secreta del webhook).
     */
    public static function firmaValida(Request $request): bool
    {
        $secreto = (string) config('services.mercadopago.webhook_secret');
        if ($secreto === '') {
            // Sin clave sólo se aceptan en local; igual todo se vuelve a leer desde la API.
            return app()->isLocal();
        }

        $partes = collect(explode(',', (string) $request->header('x-signature')))
            ->mapWithKeys(function (string $p) {
                [$clave, $valor] = array_pad(explode('=', $p, 2), 2, '');

                return [trim($clave) => trim($valor)];
            })
            ->all();
        $id = (string) ($request->query('data_id') ?? $request->input('data.id', ''));
        $id = ctype_alnum($id) ? strtolower($id) : $id;
        $manifiesto = "id:{$id};request-id:{$request->header('x-request-id')};ts:".($partes['ts'] ?? '').';';

        return isset($partes['v1']) && hash_equals(hash_hmac('sha256', $manifiesto, $secreto), $partes['v1']);
    }
}
