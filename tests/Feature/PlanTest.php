<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Empresa;
use App\Models\Pago;
use App\Models\RespuestaRapida;
use App\Models\Suscripcion;
use App\Models\User;
use App\Support\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PlanTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['planes.inicial' => 'gratis', 'services.mercadopago.token' => 'TEST-token', 'services.mercadopago.webhook_secret' => 'secreto']);
    }

    private function admin(): User
    {
        $u = User::factory()->create();
        $u->assignRole(Rol::Admin->value);

        return $u;
    }

    /** Firma un aviso como lo hace Mercado Pago. */
    private function aviso(string $tipo, string $id): TestResponse
    {
        $ts = (string) time();
        $firma = hash_hmac('sha256', "id:{$id};request-id:req-1;ts:{$ts};", 'secreto');

        return $this->postJson("/webhooks/mercadopago?data.id={$id}&type={$tipo}", ['type' => $tipo, 'data' => ['id' => $id]], [
            'x-signature' => "ts={$ts},v1={$firma}",
            'x-request-id' => 'req-1',
        ]);
    }

    public function test_sin_suscripcion_el_plan_es_gratis_y_cierra_ventas(): void
    {
        $this->assertSame('gratis', Plan::actual());
        $this->actingAs($this->admin())->get('/ventas')->assertRedirect('/settings/plan');
    }

    public function test_la_pagina_muestra_el_plan_y_el_uso(): void
    {
        $this->actingAs($this->admin())->get('/settings/plan')->assertInertia(fn (Assert $p) => $p
            ->component('settings/plan')
            ->where('actual', 'gratis')
            ->where('uso.0.clave', 'usuarios')
            ->where('uso.0.usado', 1)
            ->where('uso.0.limite', 2)
            ->where('mercadoPago', true));
    }

    public function test_contratar_crea_la_suscripcion_en_mercado_pago_y_lleva_a_pagar(): void
    {
        Http::fake(['api.mercadopago.com/preapproval' => Http::response(['id' => 'pre-1', 'init_point' => 'https://www.mercadopago.cl/subscriptions/checkout?preapproval_id=pre-1'])]);
        $yo = $this->admin();
        User::factory()->create();

        $this->actingAs($yo)->post('/settings/plan', ['plan' => 'pyme', 'periodo' => 'anual'], ['X-Inertia' => 'true'])
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', 'https://www.mercadopago.cl/subscriptions/checkout?preapproval_id=pre-1');

        $s = Suscripcion::query()->sole();
        $this->assertSame(['pendiente', 'pre-1', 2, 8490 * 2 * 12], [$s->estado, $s->mp_preapproval_id, $s->usuarios, $s->monto]);
        Http::assertSent(fn ($r) => $r['auto_recurring']['frequency'] === 12 && $r['auto_recurring']['transaction_amount'] === 8490 * 2 * 12
            && $r['auto_recurring']['currency_id'] === 'CLP' && $r['payer_email'] === $yo->email);
        // Mientras no se paga, el plan sigue siendo Gratis.
        $this->assertSame('gratis', Plan::actual());
    }

    public function test_un_plan_con_menos_cupo_que_el_equipo_no_se_contrata(): void
    {
        config(['planes.planes.pyme.limites.usuarios' => 1]);
        $yo = $this->admin();
        User::factory()->create();

        $this->actingAs($yo)->post('/settings/plan', ['plan' => 'pyme', 'periodo' => 'mensual'])->assertSessionHasErrors('plan');
        $this->assertSame(0, Suscripcion::query()->count());
    }

    public function test_el_aviso_de_mercado_pago_activa_el_plan_y_registra_el_cobro(): void
    {
        $vieja = Suscripcion::query()->create(['plan' => 'pyme', 'estado' => 'manual']);
        $s = Suscripcion::query()->create(['plan' => 'negocio', 'periodo' => 'mensual', 'usuarios' => 1, 'monto' => 19990, 'mp_preapproval_id' => 'pre-9']);
        Http::fake([
            'api.mercadopago.com/preapproval/pre-9' => Http::response(['id' => 'pre-9', 'status' => 'authorized', 'next_payment_date' => '2027-01-22T10:00:00.000-03:00']),
            'api.mercadopago.com/authorized_payments/77' => Http::response([
                'id' => 77, 'preapproval_id' => 'pre-9', 'transaction_amount' => 19990, 'status' => 'processed',
                'payment' => ['id' => 5, 'status' => 'approved'], 'debit_date' => '2026-12-22T10:00:00.000-03:00',
            ]),
        ]);

        $this->aviso('subscription_preapproval', 'pre-9')->assertOk();
        $this->assertSame('activa', $s->fresh()->estado);
        $this->assertSame('negocio', Plan::actual());
        $this->assertSame('cancelada', $vieja->fresh()->estado);

        $this->aviso('subscription_authorized_payment', '77')->assertOk();
        $pago = Pago::query()->sole();
        $this->assertSame([19990, 'approved', $s->id], [$pago->monto, $pago->estado, $pago->suscripcion_id]);
    }

    public function test_un_aviso_sin_firma_valida_se_rechaza(): void
    {
        Http::fake();
        $this->postJson('/webhooks/mercadopago?data.id=pre-9&type=subscription_preapproval', ['type' => 'subscription_preapproval', 'data' => ['id' => 'pre-9']], [
            'x-signature' => 'ts=1,v1=falsa', 'x-request-id' => 'req-1',
        ])->assertUnauthorized();
        Http::assertNothingSent();
    }

    public function test_dejar_de_renovar_cancela_en_mercado_pago_y_sigue_hasta_el_proximo_cobro(): void
    {
        Http::fake(['api.mercadopago.com/preapproval/pre-3' => Http::response(['id' => 'pre-3', 'status' => 'cancelled'])]);
        $s = Suscripcion::query()->create(['plan' => 'pyme', 'estado' => 'activa', 'mp_preapproval_id' => 'pre-3', 'proximo_cobro_at' => now()->addDays(10)]);

        $this->actingAs($this->admin())->delete('/settings/plan')->assertSessionHas('estado');

        Http::assertSent(fn ($r) => $r->method() === 'PUT' && $r['status'] === 'cancelled');
        $this->assertSame('cancelada', $s->fresh()->estado);
        $this->assertSame('pyme', Plan::actual());
        $this->travel(11)->days();
        $this->assertSame('gratis', Plan::actual());
    }

    public function test_el_equipo_no_pasa_del_tope_del_plan(): void
    {
        $yo = $this->admin();
        User::factory()->create();

        $this->actingAs($yo)->post('/settings/equipo', ['nombre' => 'Ana', 'correo' => 'ana@ejemplo.cl', 'rol' => 'agente'])
            ->assertSessionHasErrors('correo');
        $this->assertSame(2, User::query()->count());
    }

    public function test_sumar_a_alguien_ajusta_el_cobro(): void
    {
        Http::fake(['api.mercadopago.com/preapproval/pre-5' => Http::response(['id' => 'pre-5'])]);
        Suscripcion::query()->create(['plan' => 'pyme', 'periodo' => 'mensual', 'estado' => 'activa', 'usuarios' => 1, 'monto' => 9990, 'mp_preapproval_id' => 'pre-5']);

        $this->actingAs($this->admin())->post('/settings/equipo', ['nombre' => 'Ana', 'correo' => 'ana@ejemplo.cl', 'rol' => 'agente'])
            ->assertSessionHasNoErrors();

        Http::assertSent(fn ($r) => $r->method() === 'PUT' && $r['auto_recurring']['transaction_amount'] === 9990 * 2);
        $this->assertSame(9990 * 2, Suscripcion::query()->sole()->monto);
    }

    public function test_gratis_tiene_tope_de_respuestas_rapidas(): void
    {
        config(['planes.planes.gratis.limites.respuestas_rapidas' => 1]);
        RespuestaRapida::query()->create(['atajo' => 'hola', 'texto' => 'Hola']);

        $this->actingAs($this->admin())->post('/settings/respuestas', ['atajo' => 'chao', 'texto' => 'Chao'])->assertSessionHasErrors('atajo');
    }

    public function test_asignar_un_plan_a_mano(): void
    {
        $this->artisan('plan:asignar', ['empresa' => Empresa::query()->value('id'), 'plan' => 'empresa', '--hasta' => now()->addMonth()->toDateString()])->assertSuccessful();
        $this->assertSame('empresa', Plan::actual());
    }

    public function test_la_landing_muestra_los_precios_de_la_config(): void
    {
        $this->get('/')->assertInertia(fn (Assert $p) => $p->where('precios.pyme.mensual', 9990)->where('precios.negocio.anual', 16990));
    }
}
