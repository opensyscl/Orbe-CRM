<?php

namespace Tests\Feature;

use App\Http\Controllers\BienvenidaController;
use App\Models\Ajuste;
use App\Models\DireccionCorreo;
use App\Models\Etapa;
use App\Models\Negocio;
use App\Models\User;
use App\Support\Plan;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as Pedido;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BienvenidaTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
    }

    public function test_al_admin_le_toca_la_bienvenida_y_al_agente_no()
    {
        $this->actingAs($this->admin)->get('/agenda')->assertInertia(fn (Assert $p) => $p->where('bienvenida', true));
        $this->actingAs($this->agente)->get('/agenda')->assertInertia(fn (Assert $p) => $p->where('bienvenida', false));
    }

    public function test_en_prueba_la_bienvenida_sabe_el_plan_y_los_dias_que_quedan()
    {
        $this->actingAs($this->admin)->get('/agenda')->assertInertia(fn (Assert $p) => $p->where('plan.prueba', null));

        Plan::asignarAMano('negocio', now()->addDays(14));
        $this->actingAs($this->admin)->get('/agenda')->assertInertia(fn (Assert $p) => $p
            ->where('bienvenida', true)->where('plan.id', 'negocio')->where('plan.prueba.dias', 14)->where('plan.prueba.desde', 9990));

        // El último día cuenta 0; al día siguiente vuelve al plan gratis y la prueba queda terminada.
        $this->travel(14)->days();
        $this->actingAs($this->admin)->get('/agenda')->assertInertia(fn (Assert $p) => $p->where('plan.id', 'negocio')->where('plan.prueba.dias', 0));
        $this->travel(1)->days();
        $this->actingAs($this->admin)->get('/agenda')->assertInertia(fn (Assert $p) => $p
            ->where('plan.id', config('planes.inicial'))->where('plan.prueba.terminada', true));
    }

    public function test_guarda_el_sitio_con_https_y_sigue_al_paso_siguiente()
    {
        $this->actingAs($this->admin)->post('/bienvenida', ['sitio' => 'bookforce.io'])->assertSessionHasNoErrors();

        $this->assertSame('https://bookforce.io', BienvenidaController::empresa()['sitio']);
        $this->actingAs($this->admin)->get('/agenda')->assertInertia(fn (Assert $p) => $p->where('bienvenida', true));
    }

    public function test_se_puede_contar_a_mano_en_vez_del_sitio()
    {
        $this->actingAs($this->admin)->post('/bienvenida', ['descripcion' => 'Banquetería en Santiago.'])->assertSessionHasNoErrors();

        $this->assertSame('Banquetería en Santiago.', BienvenidaController::empresa()['descripcion']);
        $this->assertNull(BienvenidaController::empresa()['sitio']);
    }

    public function test_pide_el_sitio_o_la_descripcion_y_rechaza_un_sitio_raro()
    {
        $this->actingAs($this->admin)->post('/bienvenida', [])->assertSessionHasErrors(['sitio', 'descripcion']);
        $this->actingAs($this->admin)->post('/bienvenida', ['sitio' => 'no es un sitio'])->assertSessionHasErrors('sitio');
        $this->assertFalse(BienvenidaController::empresa()['bienvenida']);
    }

    public function test_omitir_la_cierra_sin_guardar_datos()
    {
        $this->actingAs($this->admin)->post('/bienvenida/omitir')->assertRedirect();

        $this->assertTrue(BienvenidaController::empresa()['bienvenida']);
        $this->assertNull(BienvenidaController::empresa()['sitio']);
    }

    public function test_un_agente_no_puede_completarla()
    {
        $this->actingAs($this->agente)->post('/bienvenida', ['sitio' => 'bookforce.io'])->assertForbidden();
        $this->actingAs($this->agente)->post('/bienvenida/omitir')->assertForbidden();
    }

    public function test_preparar_lee_el_sitio_y_sin_ia_saca_el_nombre_del_titulo()
    {
        config(['services.anthropic.key' => null]);
        // Una IP pública literal: no depende del DNS del contenedor.
        Ajuste::guardar(BienvenidaController::AJUSTE, ['sitio' => 'https://93.184.216.34']);
        Http::fake(['93.184.216.34*' => Http::response(
            '<html><head><title>Bookforce | Reservas para parques</title><meta name="description" content="Software de reservas."></head>'
            .'<body><script>nada()</script><h1>Reserva en línea</h1></body></html>',
        )]);

        $this->actingAs($this->admin)->postJson('/bienvenida/preparar')
            ->assertOk()
            ->assertJson(['nombre' => 'Bookforce', 'leido' => true, 'ia' => false, 'sugerencias' => BienvenidaController::SUGERENCIAS]);

        $empresa = BienvenidaController::empresa();
        $this->assertSame('Software de reservas.', $empresa['resumen']);
        $this->assertStringContainsString('Reserva en línea', (string) $empresa['contenido']);
        $this->assertStringNotContainsString('nada()', (string) $empresa['contenido']);
    }

    public function test_preparar_no_lee_direcciones_internas()
    {
        Ajuste::guardar(BienvenidaController::AJUSTE, ['sitio' => 'http://127.0.0.1']);
        Http::fake();

        $this->actingAs($this->admin)->postJson('/bienvenida/preparar')->assertOk()->assertJson(['leido' => false]);
        Http::assertNothingSent();
    }

    public function test_con_ia_preparar_saca_nombre_y_sugerencias_y_el_agente_contesta()
    {
        config(['services.anthropic.key' => 'clave-de-prueba']);
        Ajuste::guardar(BienvenidaController::AJUSTE, ['descripcion' => 'Banquetería en Santiago.']);
        Http::fake(['api.anthropic.com/*' => Http::sequence()
            ->push(['content' => [['type' => 'text', 'text' => '{"nombre":"Banquetería Sol","resumen":"Eventos.","sugerencias":["¿Hacen matrimonios?","¿Cuánto cuesta?"]}']]])
            ->push(['content' => [['type' => 'text', 'text' => 'Sí, hacemos matrimonios.']]]),
        ]);

        $this->actingAs($this->admin)->postJson('/bienvenida/preparar')
            ->assertJson(['nombre' => 'Banquetería Sol', 'ia' => true, 'sugerencias' => ['¿Hacen matrimonios?', '¿Cuánto cuesta?']]);

        $this->actingAs($this->admin)->postJson('/bienvenida/agente', ['mensajes' => [
            ['autor' => 'agente', 'cuerpo' => '¡Hola!'],
            ['autor' => 'cliente', 'cuerpo' => '¿Hacen matrimonios?'],
        ]])->assertJson(['respuesta' => 'Sí, hacemos matrimonios.']);

        Http::assertSent(fn (Pedido $p) => str_contains((string) $p['system'], 'Banquetería Sol')
            && $p['messages'][1] === ['role' => 'user', 'content' => '¿Hacen matrimonios?']);
    }

    public function test_sin_ia_el_agente_avisa_que_no_puede_contestar()
    {
        config(['services.anthropic.key' => null]);

        $this->actingAs($this->admin)->postJson('/bienvenida/agente', ['mensajes' => [['autor' => 'cliente', 'cuerpo' => 'Hola']]])
            ->assertJson(['respuesta' => null, 'motivo' => 'sin_ia']);
    }

    public function test_guarda_el_tono_y_terminar_la_da_por_hecha()
    {
        $this->actingAs($this->admin)->postJson('/bienvenida/tono', ['tono' => 'formal'])->assertOk();
        $this->actingAs($this->admin)->postJson('/bienvenida/tono', ['tono' => 'grosero'])->assertUnprocessable();
        $this->assertSame('formal', BienvenidaController::empresa()['tono']);

        $this->actingAs($this->admin)->post('/bienvenida/terminar')->assertRedirect();
        $this->assertTrue(BienvenidaController::empresa()['bienvenida']);
    }

    public function test_un_agente_no_puede_usar_los_pasos()
    {
        foreach (['preparar', 'agente', 'tono', 'terminar'] as $ruta) {
            $this->actingAs($this->agente)->postJson("/bienvenida/{$ruta}")->assertForbidden();
        }
    }

    public function test_guarda_el_perfil_y_valida_las_opciones()
    {
        $this->actingAs($this->admin)
            ->post('/bienvenida/perfil', ['equipo' => 'ventas', 'rubro' => 'salud', 'tamano' => '2-5', 'herramienta' => 'no', 'canales' => ['whatsapp', 'web', 'whatsapp']])
            ->assertSessionHasNoErrors();

        $this->assertSame(['equipo' => 'ventas', 'rubro' => 'salud', 'tamano' => '2-5', 'herramienta' => 'no', 'canales' => ['whatsapp', 'web']], BienvenidaController::empresa()['perfil']);

        // Todo se puede omitir.
        $this->post('/bienvenida/perfil', ['equipo' => 'toda', 'rubro' => '', 'canales' => []])->assertSessionHasNoErrors();
        $this->assertSame(['equipo' => 'toda', 'rubro' => null, 'tamano' => null, 'herramienta' => null, 'canales' => []], BienvenidaController::empresa()['perfil']);

        $this->post('/bienvenida/perfil', ['equipo' => 'piratas', 'herramienta' => 'tal vez', 'canales' => ['paloma']])
            ->assertSessionHasErrors(['equipo', 'herramienta', 'canales.0']);
        $this->actingAs($this->agente)->post('/bienvenida/perfil', ['equipo' => 'ventas'])->assertForbidden();
    }

    public function test_arma_el_embudo_con_las_etapas_elegidas()
    {
        $this->actingAs($this->admin)
            ->post('/bienvenida/etapas', ['etapas' => ['Consulta', ' Evaluación agendada ', 'Presupuesto']])
            ->assertSessionHasNoErrors();

        $this->assertSame(
            ['Consulta', 'Evaluación agendada', 'Presupuesto', 'Ganado', 'Perdido'],
            Etapa::query()->enOrden()->pluck('nombre')->all(),
        );

        $this->post('/bienvenida/etapas', ['etapas' => ['Uno', 'uno', '']])->assertSessionHasErrors(['etapas.1', 'etapas.2']);
        $this->post('/bienvenida/etapas', ['etapas' => []])->assertSessionHasErrors('etapas');
    }

    public function test_no_toca_el_embudo_si_ya_hay_negocios()
    {
        $this->actingAs($this->admin);
        Negocio::factory()->create();
        $antes = Etapa::query()->enOrden()->pluck('nombre')->all();

        $this->post('/bienvenida/etapas', ['etapas' => ['Otra']])->assertSessionHasNoErrors();
        $this->assertSame($antes, Etapa::query()->enOrden()->pluck('nombre')->all());
    }

    public function test_entrega_el_codigo_del_chat_y_las_casillas_de_correo()
    {
        $this->actingAs($this->admin);
        DireccionCorreo::create(['direccion' => 'hola@fynup.cl']);

        $this->getJson('/bienvenida/canales')
            ->assertOk()
            ->assertJsonPath('widget.script', url('/widget.js'))
            ->assertJsonPath('direcciones.0.direccion', 'hola@fynup.cl')
            ->assertJsonCount(1, 'direcciones');

        $this->actingAs($this->agente)->getJson('/bienvenida/canales')->assertForbidden();
    }
}
