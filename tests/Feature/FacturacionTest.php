<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Empresa;
use App\Models\Factura;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Models\User;
use App\Notifications\FacturaEmitida;
use App\Notifications\FacturaRecordatorio;
use App\Rules\Rut;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use App\Support\MercadoPago;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class FacturacionTest extends TestCase
{
    use RefreshDatabase;

    private Empresa $empresa;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        config(['services.mercadopago.token' => 'TEST-token']);
        $this->empresa = Empresa::query()->firstOrFail();
    }

    private function persona(Rol $rol = Rol::Admin, ?Empresa $empresa = null, bool $super = false): User
    {
        return app(EmpresaActual::class)->en($empresa ?? $this->empresa, function () use ($rol, $super) {
            $u = User::factory()->create();
            $u->assignRole($rol->value);
            $u->forceFill(['super_admin' => $super])->save();

            return $u;
        });
    }

    private function cobro(string $estado = 'approved', int $id = 77): ?Pago
    {
        Suscripcion::query()->firstOrCreate(['mp_preapproval_id' => 'pre-9'], ['plan' => 'pyme', 'periodo' => 'mensual', 'estado' => 'activa', 'usuarios' => 2, 'monto' => 19980]);
        Http::fake(["api.mercadopago.com/authorized_payments/{$id}" => Http::response([
            'id' => $id, 'preapproval_id' => 'pre-9', 'transaction_amount' => 19980, 'payment' => ['status' => $estado], 'debit_date' => '2026-12-22T10:00:00.000-03:00',
        ])]);

        return MercadoPago::registrarCobro((string) $id);
    }

    public function test_el_rut_valida_el_digito_verificador(): void
    {
        $this->assertSame('76123456-0', Rut::normalizar('76.123.456-0'));
        $this->assertSame('11111111-1', Rut::normalizar('11.111.111-1'));
        $this->assertNull(Rut::normalizar('11.111.111-2'));
        $this->assertSame('76.123.456-0', Rut::formatear('76123456-0'));
    }

    public function test_un_cobro_aprobado_de_mercado_pago_deja_la_factura_pagada_y_la_manda(): void
    {
        $admin = $this->persona();
        $this->empresa->update(['razon_social' => 'Fynup SpA', 'rut' => '76123456-0']);

        $this->cobro();

        $f = Factura::query()->sole();
        $this->assertSame(1, $f->numero);
        $this->assertSame(19980, $f->total);
        $this->assertSame(16790, $f->neto);
        $this->assertSame(3190, $f->iva);
        $this->assertSame('Fynup SpA', $f->receptor['razon_social']);
        $this->assertSame('76.123.456-0', $f->receptor['rut']);
        $this->assertSame($admin->email, $f->receptor['correo']);
        $this->assertStringContainsString('Plan Pyme', $f->concepto);
        $this->assertSame('pagada', $f->estado);
        $this->assertSame('Mercado Pago', $f->forma_pago);
        $this->assertNull($f->vence_at);
        $this->assertNotNull($f->enviada_at);
        Notification::assertSentTo(new AnonymousNotifiable, FacturaEmitida::class, fn ($n, $canales, $a) => $a->routes['mail'] === $admin->email);
    }

    public function test_un_aviso_repetido_no_duplica_y_un_rechazo_no_factura(): void
    {
        $this->persona();
        $this->cobro();
        $this->cobro();
        $this->cobro('rejected', 78);

        $this->assertSame(1, Factura::query()->count());
    }

    public function test_el_correlativo_es_de_todas_las_empresas_y_los_datos_quedan_fijos(): void
    {
        $otra = Empresa::factory()->create(['nombre' => 'Otra']);
        $primera = Facturador::emitir($this->empresa, 'Plan Empresa', 100000);
        $segunda = Facturador::emitir($otra, 'Plan Empresa', 50000);
        $this->assertSame([1, 2], [$primera->numero, $segunda->numero]);

        $this->empresa->update(['razon_social' => 'Nombre nuevo']);
        $this->assertSame($this->empresa->nombre, $primera->refresh()->receptor['razon_social']);
    }

    public function test_el_admin_guarda_sus_datos_de_facturacion(): void
    {
        $this->actingAs($this->persona())
            ->patch('/settings/plan/facturacion', ['razon_social' => 'Fynup SpA', 'rut' => '76.123.456-0', 'correo_facturacion' => 'pagos@fynup.cl'])
            ->assertSessionHasNoErrors();

        $this->empresa->refresh();
        $this->assertSame('76123456-0', $this->empresa->rut);
        $this->assertSame('pagos@fynup.cl', Facturador::correo($this->empresa));

        $this->patch('/settings/plan/facturacion', ['razon_social' => 'X', 'rut' => '76.123.456-1'])->assertSessionHasErrors('rut');
        $this->actingAs($this->persona(Rol::Agente))->patch('/settings/plan/facturacion', ['razon_social' => 'X', 'rut' => '76.123.456-0'])->assertForbidden();
    }

    public function test_el_cliente_ve_y_descarga_sus_documentos_pero_no_los_de_otros(): void
    {
        $propia = Facturador::emitir($this->empresa, 'Plan Negocio', 19990);
        $ajena = Facturador::emitir(Empresa::factory()->create(), 'Plan Negocio', 19990);

        $this->actingAs($this->persona(Rol::Agente))
            ->get('/settings/plan')
            ->assertInertia(fn (Assert $p) => $p->has('facturas', 1)->where('facturas.0.titulo', 'Factura N° 000001')->where('facturas.0.estado', 'pendiente'));

        $this->get("/settings/facturas/{$propia->id}/pdf")->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->get("/settings/facturas/{$ajena->id}/pdf")->assertNotFound();
    }

    public function test_el_super_admin_emite_una_suelta_reenvia_y_anula(): void
    {
        $otra = Empresa::factory()->create(['nombre' => 'Ferretería', 'correo_facturacion' => 'conta@ferre.cl']);
        $this->actingAs($this->persona(super: true));

        $this->post("/superadmin/empresas/{$otra->id}/facturas", ['concepto' => 'Migración de datos', 'total' => 238000, 'dias' => 5])->assertSessionHasNoErrors();
        $f = Factura::query()->withoutGlobalScopes()->sole();
        $this->assertSame($otra->id, $f->empresa_id);
        $this->assertSame('pendiente', $f->estado);
        $this->assertTrue($f->vence_at->isSameDay(now()->addDays(5)));

        $this->post("/superadmin/facturas/{$f->id}/reenviar")->assertRedirect();
        Notification::assertSentTimes(FacturaEmitida::class, 2);

        $this->get('/superadmin/facturas')->assertInertia(fn (Assert $p) => $p->where('totales.porCobrar', 238000)->where('totales.pendientes', 1));

        $this->post("/superadmin/facturas/{$f->id}/anular", ['motivo' => 'Monto equivocado'])->assertRedirect();
        $this->assertSame('anulada', $f->refresh()->estado);

        $this->get('/superadmin/facturas')->assertInertia(fn (Assert $p) => $p->has('facturas.data', 1)->where('totales.porCobrar', 0));
        $this->get("/superadmin/facturas/{$f->id}/pdf")->assertOk();
    }

    public function test_un_plan_por_transferencia_genera_una_factura_por_pagar_cada_periodo(): void
    {
        $otra = Empresa::factory()->create(['nombre' => 'Ferretería', 'correo_facturacion' => 'conta@ferre.cl']);
        $this->actingAs($this->persona(super: true))
            ->post("/superadmin/empresas/{$otra->id}/plan", ['plan' => 'empresa', 'periodo' => 'mensual', 'monto' => 150000])
            ->assertSessionHasNoErrors();

        // La primera sale al tiro, por pagar y con vencimiento.
        $primera = Factura::query()->withoutGlobalScopes()->sole();
        $this->assertSame('pendiente', $primera->estado);
        $this->assertSame(150000, $primera->total);
        $this->assertStringContainsString('Plan Empresa', $primera->concepto);
        $this->assertTrue($primera->vence_at->isSameDay(now()->addDays(10)));
        Notification::assertSentTimes(FacturaEmitida::class, 1);

        // Correr el cobro el mismo mes no duplica.
        $this->assertSame(0, Facturador::cobrarPlanes());

        // Al mes siguiente sale la segunda; la primera, sin pagar, ya está vencida.
        $this->travel(1)->months();
        $this->artisan('facturas:cobrar')->assertSuccessful();
        $this->assertSame(2, Factura::query()->withoutGlobalScopes()->count());
        $this->assertSame('vencida', $primera->refresh()->situacion());
        $this->get('/superadmin/facturas?estado=vencida')->assertInertia(fn (Assert $p) => $p->has('facturas.data', 1)->where('totales.vencidas', 1));

        $this->post("/superadmin/facturas/{$primera->id}/pagada", ['forma' => 'Transferencia'])->assertRedirect();
        $primera->refresh();
        $this->assertSame('pagada', $primera->estado);
        $this->assertSame('Transferencia', $primera->forma_pago);
        $this->post("/superadmin/facturas/{$primera->id}/pagada", ['forma' => 'Transferencia'])->assertStatus(422);
    }

    public function test_sin_monto_el_plan_manual_no_cobra(): void
    {
        $otra = Empresa::factory()->create();
        $this->actingAs($this->persona(super: true))->post("/superadmin/empresas/{$otra->id}/plan", ['plan' => 'empresa'])->assertSessionHasNoErrors();

        $this->travel(2)->months();
        $this->assertSame(0, Facturador::cobrarPlanes());
        $this->assertSame(0, Factura::query()->withoutGlobalScopes()->count());
    }

    public function test_una_empresa_suspendida_no_recibe_facturas_nuevas(): void
    {
        $otra = Empresa::factory()->create();
        $this->actingAs($this->persona(super: true))->post("/superadmin/empresas/{$otra->id}/plan", ['plan' => 'empresa', 'monto' => 90000]);
        $otra->update(['estado' => 'suspendida']);

        $this->travel(1)->months();
        $this->assertSame(0, Facturador::cobrarPlanes());
        $this->assertSame(1, Factura::query()->withoutGlobalScopes()->count());
    }

    public function test_recuerda_antes_de_vencer_y_despues_cada_semana(): void
    {
        $f = Facturador::emitir($this->empresa->fill(['correo_facturacion' => 'pagos@fynup.cl']), 'Plan Empresa', 150000, now()->addDays(10));

        $this->assertSame(0, Facturador::recordar());
        $this->travel(8)->days();
        $this->assertSame(1, Facturador::recordar());
        $this->assertSame(0, Facturador::recordar());

        // Vencida: uno al tiro y después cada 7 días, hasta 4 en total.
        $this->travel(3)->days();
        $this->assertSame(1, Facturador::recordar());
        $this->travel(3)->days();
        $this->assertSame(0, Facturador::recordar());
        $this->travel(4)->days();
        $this->assertSame(1, Facturador::recordar());
        $this->travel(7)->days();
        $this->assertSame(1, Facturador::recordar());
        $this->travel(7)->days();
        $this->assertSame(0, Facturador::recordar());
        $this->assertSame(4, $f->refresh()->recordatorios);
        Notification::assertSentTimes(FacturaRecordatorio::class, 4);
    }

    public function test_suspende_por_mora_y_reactiva_al_pagar(): void
    {
        config(['facturacion.suspender_tras_dias' => 15]);
        $otra = Empresa::factory()->create();
        $f = Facturador::emitir($otra, 'Plan Empresa', 150000, now()->addDays(5));

        $this->travel(10)->days();
        $this->assertSame(0, Facturador::suspenderMorosas());
        $this->travel(15)->days();
        $this->assertSame(1, Facturador::suspenderMorosas());
        $this->assertSame(['suspendida', 'mora'], [$otra->refresh()->estado, $otra->motivo_suspension]);

        Facturador::marcarPagada($f->refresh(), 'Transferencia');
        $this->assertSame(['activa', null], [$otra->refresh()->estado, $otra->motivo_suspension]);
    }

    public function test_sin_dias_configurados_no_suspende_y_la_manual_no_se_levanta_sola(): void
    {
        $otra = Empresa::factory()->create();
        $f = Facturador::emitir($otra, 'Plan Empresa', 150000, now());
        $this->travel(90)->days();
        $this->assertSame(0, Facturador::suspenderMorosas());

        $otra->update(['estado' => 'suspendida', 'motivo_suspension' => 'manual']);
        Facturador::marcarPagada($f->refresh(), 'Transferencia');
        $this->assertSame('suspendida', $otra->refresh()->estado);
    }

    public function test_el_admin_ve_la_franja_de_deuda_y_el_agente_no(): void
    {
        Facturador::emitir($this->empresa, 'Plan Negocio', 59970, now()->subDay());

        $this->actingAs($this->persona())->get('/contactos')
            ->assertInertia(fn (Assert $p) => $p->where('deuda.cantidad', 1)->where('deuda.vencidas', 1)->where('deuda.total', 59970));
        $this->actingAs($this->persona(Rol::Agente))->get('/contactos')->assertInertia(fn (Assert $p) => $p->where('deuda', null));
    }

    public function test_exporta_las_facturas_filtradas_en_csv(): void
    {
        Facturador::emitir($this->empresa, 'Plan Negocio', 59970, now()->subDay());
        Facturador::emitir($this->empresa, 'Plan Pyme', 9990, now()->addDays(10));

        $csv = $this->actingAs($this->persona(super: true))->get('/superadmin/facturas/exportar?estado=vencida')->assertOk()->streamedContent();
        $this->assertStringContainsString('Plan Negocio', $csv);
        $this->assertStringNotContainsString('Plan Pyme', $csv);
        $this->assertStringContainsString('Vencida', $csv);
    }
}
