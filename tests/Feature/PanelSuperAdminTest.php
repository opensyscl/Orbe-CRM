<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Anuncio;
use App\Models\Bitacora;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Empresa;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Models\User;
use App\Support\EmpresaActual;
use App\Support\Plan;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PanelSuperAdminTest extends TestCase
{
    use RefreshDatabase;

    private Empresa $propia;

    private Empresa $otra;

    protected function setUp(): void
    {
        parent::setUp();
        config(['planes.inicial' => 'gratis']);
        $this->propia = Empresa::query()->firstOrFail();
        $this->otra = Empresa::factory()->create(['nombre' => 'Panadería Otra']);
    }

    private function en(?Empresa $empresa, callable $hacer): mixed
    {
        return app(EmpresaActual::class)->en($empresa, $hacer);
    }

    private function persona(Empresa $empresa, bool $super = false): User
    {
        return $this->en($empresa, function () use ($super) {
            $u = User::factory()->create();
            $u->assignRole(Rol::Admin->value);
            $u->forceFill(['super_admin' => $super])->save();

            return $u;
        });
    }

    public function test_una_empresa_no_ve_los_datos_de_otra(): void
    {
        $ajeno = $this->en($this->otra, fn () => Contacto::factory()->create(['nombre' => 'Cliente de la panadería']));
        $conversacion = $this->en($this->otra, fn () => Conversacion::factory()->create(['contacto_id' => $ajeno->id]));

        $this->actingAs($this->persona($this->propia))
            ->get('/contactos')
            ->assertInertia(fn (Assert $p) => $p->where('contactos.datos', fn ($c) => collect($c)->doesntContain('nombre', 'Cliente de la panadería')));

        // Aunque venga fijada otra empresa, la de quien entra se pone antes de buscar el modelo de la ruta.
        app(EmpresaActual::class)->poner($this->otra);
        $this->get("/conversaciones/{$conversacion->id}")->assertNotFound();
    }

    public function test_solo_el_super_admin_entra_al_panel(): void
    {
        $this->actingAs($this->persona($this->propia))->get('/superadmin')->assertForbidden();

        $this->actingAs($this->persona($this->propia, super: true))
            ->get('/superadmin')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('superadmin/resumen')->where('empresas.total', 2));
    }

    public function test_ve_y_abre_empresas_de_otros(): void
    {
        $this->actingAs($this->persona($this->propia, super: true));

        $this->get('/superadmin/empresas')->assertInertia(fn (Assert $p) => $p->has('empresas.data', 2));
        $this->get("/superadmin/empresas/{$this->otra->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('superadmin/empresas/show')->where('empresa.nombre', 'Panadería Otra'));
    }

    public function test_cambiar_el_plan_de_otra_empresa_no_toca_el_propio(): void
    {
        $this->en($this->propia, fn () => Plan::asignarAMano('negocio'));

        $this->actingAs($this->persona($this->propia, super: true))
            ->post("/superadmin/empresas/{$this->otra->id}/plan", ['plan' => 'empresa'])
            ->assertRedirect();

        $this->assertSame('empresa', Plan::de($this->otra->id));
        $this->assertSame('negocio', Plan::de($this->propia->id));
        $this->assertSame(1, Suscripcion::query()->withoutGlobalScopes()->where('empresa_id', $this->propia->id)->where('estado', 'manual')->count());
        $this->assertTrue(Bitacora::query()->where('accion', 'superadmin.plan')->where('empresa_id', $this->otra->id)->exists());
    }

    public function test_asignar_un_plan_sin_empresa_no_se_puede(): void
    {
        $this->expectException(\LogicException::class);
        $this->en(null, fn () => Plan::asignarAMano('negocio'));
    }

    public function test_una_empresa_suspendida_no_puede_entrar(): void
    {
        $cliente = $this->persona($this->otra);

        $this->actingAs($this->persona($this->propia, super: true))
            ->patch("/superadmin/empresas/{$this->otra->id}/estado", ['estado' => 'suspendida']);
        $this->assertSame('suspendida', $this->otra->refresh()->estado);

        $this->actingAs($cliente)->get('/contactos')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_entrar_como_y_volver(): void
    {
        $super = $this->persona($this->propia, super: true);
        $cliente = $this->persona($this->otra);

        $this->actingAs($super)->post("/superadmin/usuarios/{$cliente->id}/entrar")->assertRedirect(route('conversaciones.index'));
        $this->assertAuthenticatedAs($cliente);
        $this->get('/contactos')->assertInertia(fn (Assert $p) => $p->where('suplantando.nombre', $cliente->name)->where('empresa.id', $this->otra->id));

        $this->post('/soporte/volver')->assertRedirect(route('superadmin.empresas.show', $this->otra->id));
        $this->assertAuthenticatedAs($super);

        $this->assertSame(['soporte.entrar', 'soporte.salir'], Bitacora::query()->orderBy('id')->pluck('accion')->all());
        $this->assertSame($super->id, Bitacora::query()->where('accion', 'soporte.entrar')->value('user_id'));
    }

    public function test_no_entra_como_otro_super_admin(): void
    {
        $otroSuper = $this->persona($this->otra, super: true);

        $this->actingAs($this->persona($this->propia, super: true))->post("/superadmin/usuarios/{$otroSuper->id}/entrar")->assertForbidden();
    }

    public function test_busca_usuarios_de_todas_las_empresas(): void
    {
        $cliente = $this->en($this->otra, fn () => User::factory()->create(['name' => 'Rosa Panadera']));

        $this->actingAs($this->persona($this->propia, super: true))
            ->get('/superadmin/usuarios?q=Rosa')
            ->assertInertia(fn (Assert $p) => $p->has('usuarios.data', 1)->where('usuarios.data.0.empresa.nombre', 'Panadería Otra')->where('usuarios.data.0.id', $cliente->id));
    }

    public function test_los_anuncios_salen_en_la_app_de_todos(): void
    {
        $this->actingAs($this->persona($this->propia, super: true))
            ->post('/superadmin/anuncios', ['titulo' => 'Mantención el sábado', 'tono' => 'warning'])
            ->assertRedirect();
        $anuncio = Anuncio::query()->firstOrFail();

        $this->actingAs($this->persona($this->otra))
            ->get('/contactos')
            ->assertInertia(fn (Assert $p) => $p->where('anuncios.0.titulo', 'Mantención el sábado'));

        $anuncio->update(['activo' => false]);
        $this->get('/contactos')->assertInertia(fn (Assert $p) => $p->where('anuncios', []));
    }

    public function test_sistema_y_bitacora_cargan(): void
    {
        $this->actingAs($this->persona($this->propia, super: true));

        $this->get('/superadmin/sistema')->assertOk()->assertInertia(fn (Assert $p) => $p->component('superadmin/sistema')->has('salud', 8));
        $this->get('/superadmin/bitacora')->assertOk()->assertInertia(fn (Assert $p) => $p->component('superadmin/bitacora'));
        $this->get('/superadmin/anuncios')->assertOk();
    }

    public function test_planes_muestra_los_clientes_activos_de_cada_plan(): void
    {
        $this->en($this->otra, fn () => Plan::asignarAMano('pyme'));
        Empresa::factory()->create(['nombre' => 'Suspendida SpA', 'estado' => 'suspendida']);

        $this->actingAs($this->persona($this->propia, super: true))
            ->get('/superadmin/planes?plan=pyme')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('superadmin/planes')
                ->where('total', 2)
                ->has('clientes', 1)
                ->where('clientes.0.nombre', 'Panadería Otra')
                ->where('planes.1.id', 'pyme')
                ->where('planes.1.clientes', 1));
    }

    public function test_da_de_alta_un_cliente_con_su_admin_y_plan(): void
    {
        Notification::fake();

        $this->actingAs($this->persona($this->propia, super: true))
            ->post('/superadmin/empresas', ['nombre' => 'Ferretería Sur', 'admin_nombre' => 'Rosa Pérez', 'admin_correo' => 'rosa@sur.cl', 'plan' => 'pyme'])
            ->assertRedirect();

        $empresa = Empresa::query()->where('nombre', 'Ferretería Sur')->firstOrFail();
        $rosa = User::query()->withoutGlobalScopes()->where('email', 'rosa@sur.cl')->firstOrFail();
        $this->assertSame($empresa->id, $rosa->empresa_id);
        $this->assertTrue($rosa->hasRole(Rol::Admin->value));
        $this->assertSame('pyme', Plan::de($empresa->id));
        $this->assertSame('gratis', Plan::de($this->propia->id));
        Notification::assertSentTo($rosa, ResetPassword::class);
        $this->assertTrue(Bitacora::query()->where('accion', 'superadmin.alta')->where('empresa_id', $empresa->id)->exists());
    }

    public function test_no_da_de_alta_con_un_correo_que_ya_existe(): void
    {
        $this->persona($this->otra)->forceFill(['email' => 'ya@existe.cl'])->save();

        $this->actingAs($this->persona($this->propia, super: true))
            ->post('/superadmin/empresas', ['nombre' => 'Otra más', 'admin_nombre' => 'X', 'admin_correo' => 'ya@existe.cl', 'plan' => 'gratis'])
            ->assertSessionHasErrors('admin_correo');
        $this->assertFalse(Empresa::query()->where('nombre', 'Otra más')->exists());
    }

    public function test_renombra_y_guarda_notas(): void
    {
        $this->actingAs($this->persona($this->propia, super: true))
            ->patch("/superadmin/empresas/{$this->otra->id}", ['nombre' => 'Panadería Nueva', 'notas' => 'Llamar en marzo'])
            ->assertRedirect();

        $this->otra->refresh();
        $this->assertSame('Panadería Nueva', $this->otra->nombre);
        $this->assertSame('Llamar en marzo', $this->otra->notas);
        $this->assertTrue(Bitacora::query()->where('accion', 'superadmin.renombrar')->exists());
    }

    public function test_guarda_la_ultima_actividad_y_la_muestra(): void
    {
        $cliente = $this->persona($this->otra);
        $this->actingAs($cliente)->get('/contactos')->assertOk();
        $this->assertNotNull($cliente->refresh()->ultimo_acceso_at);

        $this->actingAs($this->persona($this->propia, super: true))
            ->get('/superadmin/empresas?q=Panadería')
            ->assertInertia(fn (Assert $p) => $p->where('empresas.data.0.ultimoAcceso', fn ($v) => $v !== null));
    }

    public function test_cobros_lista_los_pagos_de_todas_las_empresas(): void
    {
        $s = $this->en($this->otra, fn () => Suscripcion::query()->create(['plan' => 'pyme', 'periodo' => 'mensual', 'estado' => 'activa', 'usuarios' => 1, 'monto' => 9990]));
        $this->en($this->otra, fn () => Pago::query()->create(['suscripcion_id' => $s->id, 'mp_pago_id' => '111', 'monto' => 9990, 'estado' => 'approved', 'pagado_at' => now()]));
        $this->en($this->otra, fn () => Pago::query()->create(['suscripcion_id' => $s->id, 'mp_pago_id' => '222', 'monto' => 9990, 'estado' => 'rejected']));

        $this->actingAs($this->persona($this->propia, super: true))
            ->get('/superadmin/cobros')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('superadmin/cobros')
                ->has('pagos.data', 2)
                ->where('pagos.data.1.empresa.nombre', 'Panadería Otra')
                ->where('totales.aprobado', 9990)
                ->where('totales.rechazados', 1));
    }

    public function test_el_usuario_del_panel_no_es_de_ninguna_empresa_y_solo_entra_al_panel(): void
    {
        $this->artisan('superadmin:crear', ['correo' => 'panel@nuevo-crm.test', '--clave' => 'clave-del-panel'])->assertSuccessful();
        $panel = User::query()->withoutGlobalScopes()->where('email', 'panel@nuevo-crm.test')->sole();
        $this->assertNull($panel->empresa_id);
        $this->assertTrue($panel->esDelPanel());

        // Como en una petición real: quien no ha entrado no tiene empresa fijada.
        app(EmpresaActual::class)->poner(null);
        $this->post('/login', ['email' => 'panel@nuevo-crm.test', 'password' => 'clave-del-panel'])->assertRedirect(route('superadmin.resumen'));
        $this->get('/conversaciones')->assertRedirect(route('superadmin.resumen'));
        $this->get('/superadmin/empresas')->assertOk()->assertInertia(fn (Assert $p) => $p->has('empresas.data', 2));

        // Entra como alguien de una empresa y vuelve al panel.
        $cliente = $this->persona($this->otra);
        $this->post("/superadmin/usuarios/{$cliente->id}/entrar");
        $this->get('/contactos')->assertOk();
        $this->post('/soporte/volver');
        $this->assertAuthenticatedAs($panel);
    }
}
