<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Events\WidgetMensaje;
use App\Models\Conversacion;
use App\Models\Empresa;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class WidgetTest extends TestCase
{
    use RefreshDatabase;

    public function test_la_demo_es_publica()
    {
        $this->get('/widget/demo')->assertOk();
    }

    public function test_el_primer_mensaje_crea_contacto_y_conversacion_web()
    {
        Event::fake([BandejaCambio::class]);

        $r = $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => ' Hola ', 'nombre' => 'Andrea'])->assertCreated();

        $c = Conversacion::sole();
        $this->assertSame(Canal::Web, $c->canal);
        $this->assertSame('Andrea', $c->contacto->nombre);
        $this->assertSame(1, $c->no_leidos);
        $this->assertSame($c->widget_token, $r->json('token'));
        $this->assertSame('Hola', $r->json('mensaje.cuerpo'));
        Event::assertDispatched(BandejaCambio::class, fn (BandejaCambio $e) => $e->conversacionId === $c->id);
    }

    public function test_sin_nombre_queda_como_visitante_web()
    {
        $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola'])->assertCreated();

        $this->assertSame('Visitante web', Conversacion::sole()->contacto->nombre);
    }

    public function test_con_token_sigue_la_misma_conversacion_y_la_reabre()
    {
        $token = $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola'])->json('token');
        Conversacion::sole()->update(['estado' => EstadoConversacion::Resuelta]);

        $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Otra cosa', 'token' => $token])->assertCreated();

        $c = Conversacion::sole();
        $this->assertSame(2, $c->mensajes()->count());
        $this->assertSame(EstadoConversacion::Abierta, $c->estado);
    }

    public function test_un_token_que_no_existe_no_crea_nada()
    {
        $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola', 'token' => 'inventado'])->assertNotFound();
        $this->getJson('/widget/api/conversacion?token=inventado')->assertNotFound();
        $this->assertSame(0, Conversacion::count());
    }

    public function test_el_visitante_no_ve_las_notas_privadas()
    {
        $token = $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola'])->json('token');
        $c = Conversacion::sole();
        $c->mensajes()->create(['autor' => AutorMensaje::Agente, 'cuerpo' => 'Nota interna', 'privado' => true]);
        $c->mensajes()->create(['autor' => AutorMensaje::Agente, 'cuerpo' => 'Respuesta', 'privado' => false]);

        $cuerpos = collect($this->getJson("/widget/api/conversacion?token={$token}")->assertOk()->json('mensajes'))->pluck('cuerpo');

        $this->assertSame(['Hola', 'Respuesta'], $cuerpos->all());
    }

    public function test_la_respuesta_del_equipo_llega_al_widget_pero_la_nota_no()
    {
        Event::fake([WidgetMensaje::class, BandejaCambio::class]);
        $token = $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola'])->json('token');
        $c = Conversacion::sole();
        $this->actingAs(User::factory()->create());

        $this->post("/conversaciones/{$c->id}/mensajes", ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Nota', 'privado' => true]);
        Event::assertNotDispatched(WidgetMensaje::class);

        $this->post("/conversaciones/{$c->id}/mensajes", ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => '¡Hola!']);
        Event::assertDispatched(WidgetMensaje::class, fn (WidgetMensaje $e) => $e->broadcastOn()->name === "widget.{$token}" && $e->mensaje['cuerpo'] === '¡Hola!');
    }

    public function test_el_token_no_sale_en_la_bandeja()
    {
        $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola']);
        $this->actingAs(User::factory()->create());

        $this->get('/conversaciones?pestana=todas')->assertDontSee(Conversacion::sole()->widget_token);
    }

    public function test_el_mensaje_vacio_no_pasa()
    {
        $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => '   '])->assertStatus(422);
        $this->assertSame(0, Conversacion::count());
    }

    public function test_el_marco_del_iframe_es_publico_y_lleva_el_nombre_de_la_empresa()
    {
        $this->get('/widget/marco?empresa='.urlencode('Banquetería del Valle'))
            ->assertOk()
            ->assertInertia(fn ($pagina) => $pagina->component('widget/marco')->where('empresa', 'Banquetería del Valle'));
    }

    public function test_el_script_para_pegar_existe()
    {
        $this->assertFileExists(public_path('widget.js'));
        $this->assertStringContainsString('/widget/marco', file_get_contents(public_path('widget.js')));
    }

    public function test_ajustes_muestra_el_script_para_pegar()
    {
        $this->actingAs(User::factory()->create())
            ->get('/settings/canales/chat-en-vivo')
            ->assertOk()
            ->assertInertia(fn ($pagina) => $pagina->component('settings/canales/canal', shouldExist: false)->where('widget.script', url('/widget.js')));
    }

    public function test_la_direccion_vieja_del_widget_lleva_a_chat_en_vivo()
    {
        $this->actingAs(User::factory()->create())
            ->get('/settings/widget')
            ->assertRedirect('/settings/canales/chat-en-vivo');
    }
}
