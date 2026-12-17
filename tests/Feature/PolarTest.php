<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Factura;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Models\User;
use App\Support\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class PolarTest extends TestCase
{
    use RefreshDatabase;

    private const SECRETO = 'whsec_c2VjcmV0by1kZS1wcnVlYmE=';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.polar' => [
                'token' => 'polar-token', 'webhook_secret' => self::SECRETO, 'sandbox' => true,
                'productos' => ['mensual' => 'prod-mes', 'anual' => 'prod-ano'], 'clp_por_usd' => 1000,
            ],
        ]);
    }

    private function admin(): User
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $user->assignRole(Rol::Admin->value);

        return $user;
    }

    /** Firma un aviso como lo hace Polar (Standard Webhooks). */
    private function aviso(string $tipo, array $datos, ?string $firma = null): TestResponse
    {
        $cuerpo = json_encode(['type' => $tipo, 'timestamp' => now()->toIso8601String(), 'data' => $datos]);
        $hora = (string) time();
        $firma ??= base64_encode(hash_hmac('sha256', "msg-1.{$hora}.{$cuerpo}", base64_decode(substr(self::SECRETO, 6)), true));

        return $this->call('POST', '/webhooks/polar', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_WEBHOOK_ID' => 'msg-1',
            'HTTP_WEBHOOK_TIMESTAMP' => $hora,
            'HTTP_WEBHOOK_SIGNATURE' => "v1,{$firma}",
        ], $cuerpo);
    }

    public function test_contratar_con_polar_crea_el_checkout_en_dolares(): void
    {
        Http::fake(['sandbox-api.polar.sh/v1/checkouts/' => Http::response(['id' => 'chk-1', 'url' => 'https://sandbox.polar.sh/checkout/chk-1'])]);

        $this->actingAs($this->admin())->post('/settings/plan', ['plan' => 'negocio', 'periodo' => 'mensual', 'pasarela' => 'polar'], ['X-Inertia' => 'true'])
            ->assertHeader('X-Inertia-Location', 'https://sandbox.polar.sh/checkout/chk-1');

        $s = Suscripcion::query()->sole();
        $this->assertSame(['polar', 'pendiente', 'chk-1'], [$s->proveedor, $s->estado, $s->polar_checkout_id]);
        Http::assertSent(fn ($r) => $r['products'] === ['prod-mes']
            && $r['prices']['prod-mes'][0]['price_amount'] === (int) round($s->monto / 1000 * 100)
            && $r['metadata']['suscripcion_id'] === (string) $s->id
            && str_contains($r['success_url'], 'checkout_id={CHECKOUT_ID}'));
    }

    public function test_el_aviso_activa_el_plan_y_el_cobro_no_emite_factura_chilena(): void
    {
        $vieja = Suscripcion::query()->create(['plan' => 'pyme', 'estado' => 'manual']);
        $s = Suscripcion::query()->create(['plan' => 'negocio', 'periodo' => 'mensual', 'usuarios' => 1, 'monto' => 19990, 'proveedor' => 'polar', 'polar_checkout_id' => 'chk-1']);

        $this->aviso('subscription.active', [
            'id' => 'sub-1', 'status' => 'active', 'current_period_end' => '2027-01-22T10:00:00Z', 'cancel_at_period_end' => false,
            'checkout_id' => 'chk-1', 'metadata' => ['suscripcion_id' => (string) $s->id],
        ])->assertOk();

        $s->refresh();
        $this->assertSame(['activa', 'sub-1'], [$s->estado, $s->polar_subscription_id]);
        $this->assertSame('negocio', Plan::actual());
        $this->assertSame('cancelada', $vieja->fresh()->estado);

        $this->aviso('order.paid', [
            'id' => 'ord-1', 'status' => 'paid', 'subscription_id' => 'sub-1', 'total_amount' => 1999, 'currency' => 'usd',
            'created_at' => '2026-12-22T10:00:00Z', 'metadata' => [],
        ])->assertOk();

        $pago = Pago::query()->sole();
        $this->assertSame(['polar', 1999, 'usd', 'approved'], [$pago->proveedor, $pago->monto, $pago->moneda, $pago->estado]);
        $this->assertSame(0, Factura::query()->count());
    }

    public function test_un_aviso_con_firma_falsa_se_rechaza(): void
    {
        $s = Suscripcion::query()->create(['plan' => 'negocio', 'proveedor' => 'polar', 'polar_checkout_id' => 'chk-1']);
        $this->aviso('subscription.active', ['id' => 'sub-1', 'status' => 'active', 'metadata' => ['suscripcion_id' => (string) $s->id]], 'falsa')
            ->assertUnauthorized();
        $this->assertSame('pendiente', $s->fresh()->estado);
    }

    public function test_dejar_de_renovar_cancela_al_final_del_periodo_en_polar(): void
    {
        Http::fake(['sandbox-api.polar.sh/v1/subscriptions/sub-3' => Http::response(['id' => 'sub-3'])]);
        $s = Suscripcion::query()->create(['plan' => 'pyme', 'estado' => 'activa', 'proveedor' => 'polar', 'polar_subscription_id' => 'sub-3', 'proximo_cobro_at' => now()->addDays(10)]);

        $this->actingAs($this->admin())->delete('/settings/plan')->assertSessionHas('estado');

        Http::assertSent(fn ($r) => $r->method() === 'PATCH' && $r['cancel_at_period_end'] === true);
        $s->refresh();
        $this->assertSame('cancelada', $s->estado);
        $this->assertTrue($s->termina_at->isFuture());
    }
}
