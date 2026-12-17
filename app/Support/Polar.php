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
 * La segunda forma de pago: tarjeta internacional en USD con Polar, que es «merchant of record» (cobra, factura y
 * paga los impuestos afuera). Mercado Pago sigue para Chile, porque ahí sale la factura chilena.
 * Se crea un checkout con el precio del plan en dólares; Polar avisa al webhook cuando la suscripción y cada cobro
 * quedan listos.
 */
class Polar
{
    /** Estado de Polar → estado de la suscripción. */
    private const ESTADOS = [
        'incomplete' => 'pendiente', 'trialing' => 'activa', 'active' => 'activa',
        'past_due' => 'pausada', 'unpaid' => 'pausada', 'canceled' => 'cancelada', 'incomplete_expired' => 'cancelada',
    ];

    public static function disponible(): bool
    {
        return filled(config('services.polar.token')) && filled(self::producto('mensual')) && filled(self::producto('anual'));
    }

    private static function api(): PendingRequest
    {
        $base = config('services.polar.sandbox') ? 'https://sandbox-api.polar.sh' : 'https://api.polar.sh';

        return Http::baseUrl($base.'/v1')->withToken((string) config('services.polar.token'))->acceptJson()->timeout(20)->throw();
    }

    private static function producto(string $periodo): ?string
    {
        return config("services.polar.productos.{$periodo}");
    }

    /** El monto del plan (en CLP) en centavos de dólar. */
    public static function centavos(int $pesos): int
    {
        return (int) round($pesos / max(1, (float) config('services.polar.clp_por_usd')) * 100);
    }

    /** Crea el checkout en Polar con el precio del plan y devuelve el link donde el cliente paga. */
    public static function suscribir(Suscripcion $suscripcion): string
    {
        $producto = (string) self::producto($suscripcion->periodo);

        $respuesta = self::api()->post('/checkouts/', [
            'products' => [$producto],
            'prices' => [$producto => [[
                'amount_type' => 'fixed',
                'price_amount' => self::centavos($suscripcion->monto),
                'price_currency' => 'usd',
            ]]],
            'customer_email' => $suscripcion->correo_pagador,
            'success_url' => route('plan.volver').'?checkout_id={CHECKOUT_ID}',
            'metadata' => ['empresa_id' => (string) $suscripcion->empresa_id, 'suscripcion_id' => (string) $suscripcion->id],
        ])->json();

        $suscripcion->update(['polar_checkout_id' => $respuesta['id']]);

        return $respuesta['url'] ?? throw new RuntimeException('Polar no devolvió el link de pago.');
    }

    /** Al volver del checkout: si ya se pagó, Polar trae la suscripción creada. */
    public static function volver(string $checkoutId): ?Suscripcion
    {
        $suscripcion = Suscripcion::query()->withoutGlobalScopes()->where('polar_checkout_id', $checkoutId)->first();
        $checkout = self::api()->get("/checkouts/{$checkoutId}")->json();
        if (! $suscripcion || empty($checkout['subscription_id'])) {
            return $suscripcion;
        }

        return self::sincronizar(self::api()->get("/subscriptions/{$checkout['subscription_id']}")->json());
    }

    /**
     * Deja al día la suscripción con lo que manda Polar (aviso `subscription.*` o la API).
     *
     * @param  array<string, mixed>  $polar
     */
    public static function sincronizar(array $polar): ?Suscripcion
    {
        $suscripcion = self::buscar($polar['metadata'] ?? [], $polar['id'] ?? null, $polar['checkout_id'] ?? null);
        if (! $suscripcion) {
            return null;
        }

        return app(EmpresaActual::class)->en($suscripcion->empresa_id, function () use ($suscripcion, $polar) {
            $estado = self::ESTADOS[$polar['status'] ?? ''] ?? $suscripcion->estado;
            $fin = isset($polar['current_period_end']) ? Carbon::parse($polar['current_period_end']) : null;
            // Con «cancelar al final del período» sigue activa en Polar, pero aquí ya no se renueva.
            if ($estado === 'activa' && ($polar['cancel_at_period_end'] ?? false)) {
                $estado = 'cancelada';
            }

            $suscripcion->fill([
                'estado' => $estado,
                'polar_subscription_id' => $polar['id'] ?? $suscripcion->polar_subscription_id,
                'proximo_cobro_at' => $estado === 'activa' ? $fin : null,
                'termina_at' => match ($estado) {
                    'cancelada' => isset($polar['ends_at']) ? Carbon::parse($polar['ends_at']) : ($fin ?? $suscripcion->termina_at ?? now()),
                    'pausada' => $suscripcion->termina_at ?? now()->addDays(config('planes.gracia')),
                    default => null,
                },
            ])->save();

            if ($estado === 'activa') {
                $suscripcion->reemplazarAnteriores();
            }

            return $suscripcion;
        });
    }

    /**
     * Registra un cobro (aviso `order.paid`). Sin factura chilena: la emite Polar.
     *
     * @param  array<string, mixed>  $orden
     */
    public static function registrarCobro(array $orden): ?Pago
    {
        $suscripcion = self::buscar($orden['metadata'] ?? [], $orden['subscription_id'] ?? null, $orden['checkout_id'] ?? null);
        if (! $suscripcion) {
            return null;
        }

        $pagado = in_array($orden['status'] ?? '', ['paid', 'partially_refunded'], true) || ($orden['paid'] ?? false);

        return Pago::query()->withoutGlobalScopes()->updateOrCreate(['polar_order_id' => (string) $orden['id']], [
            'empresa_id' => $suscripcion->empresa_id,
            'suscripcion_id' => $suscripcion->id,
            'proveedor' => 'polar',
            'monto' => (int) ($orden['total_amount'] ?? $orden['amount'] ?? 0),
            'moneda' => strtolower((string) ($orden['currency'] ?? 'usd')),
            'estado' => $pagado ? 'approved' : (string) ($orden['status'] ?? 'pending'),
            'pagado_at' => $pagado ? Carbon::parse($orden['created_at'] ?? now()) : null,
        ]);
    }

    /**
     * Cancela en Polar. Sin `ahora`, deja de renovar y se usa hasta el final de lo pagado; con `ahora`, la revoca
     * (se cambió de plan).
     */
    public static function cancelar(Suscripcion $suscripcion, bool $ahora = false): void
    {
        $id = $suscripcion->polar_subscription_id;
        if ($id && filled(config('services.polar.token')) && $suscripcion->estado !== 'cancelada') {
            $ahora ? self::api()->delete("/subscriptions/{$id}") : self::api()->patch("/subscriptions/{$id}", ['cancel_at_period_end' => true]);
        }
        $suscripcion->update([
            'estado' => 'cancelada',
            'proximo_cobro_at' => null,
            'termina_at' => $ahora ? now() : ($suscripcion->proximo_cobro_at ?? now()),
        ]);
    }

    /**
     * Revisa la firma del aviso (Standard Webhooks): HMAC SHA-256 en base64 de `{webhook-id}.{webhook-timestamp}.{cuerpo}`.
     * La clave nueva (`whsec_…`) se usa decodificada; la antigua de Polar, tal cual.
     */
    public static function firmaValida(Request $request): bool
    {
        $secreto = (string) config('services.polar.webhook_secret');
        if ($secreto === '') {
            return app()->isLocal();
        }

        $id = (string) $request->header('webhook-id');
        $hora = (string) $request->header('webhook-timestamp');
        if ($id === '' || ! ctype_digit($hora) || abs(time() - (int) $hora) > 300) {
            return false;
        }

        $claves = str_starts_with($secreto, 'whsec_')
            ? [base64_decode(substr($secreto, 6), true) ?: '', $secreto]
            : [$secreto];
        $firmas = collect(explode(' ', (string) $request->header('webhook-signature')))
            ->map(fn (string $f) => str_starts_with($f, 'v1,') ? substr($f, 3) : null)
            ->filter();

        foreach ($claves as $clave) {
            $esperada = base64_encode(hash_hmac('sha256', "{$id}.{$hora}.{$request->getContent()}", $clave, true));
            if ($firmas->contains(fn (string $f) => hash_equals($esperada, $f))) {
                return true;
            }
        }

        return false;
    }

    /** @param  array<string, mixed>  $metadata */
    private static function buscar(array $metadata, ?string $subscriptionId, ?string $checkoutId): ?Suscripcion
    {
        // El aviso llega sin sesión: se busca en todas las empresas.
        $q = fn () => Suscripcion::query()->withoutGlobalScopes()->where('proveedor', 'polar');

        return (isset($metadata['suscripcion_id']) ? $q()->whereKey((int) $metadata['suscripcion_id'])->first() : null)
            ?? ($subscriptionId ? $q()->where('polar_subscription_id', $subscriptionId)->first() : null)
            ?? ($checkoutId ? $q()->where('polar_checkout_id', $checkoutId)->first() : null);
    }
}
