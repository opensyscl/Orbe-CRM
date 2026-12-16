<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Jobs\ContestarConAgente;
use App\Models\Agente;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as Pedido;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class AgenteEnConversacionesTest extends TestCase
{
    use RefreshDatabase;

    private User $yo;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.probador' => true, 'services.anthropic.key' => 'clave-de-prueba']);
        Http::fake(['api.anthropic.com/*' => Http::response(['content' => [['type' => 'text', 'text' => 'Hola, soy el bot']]])]);
        $this->yo = User::factory()->create();
    }

    private function agente(string $nombre, array $datos = []): Agente
    {
        return Agente::query()->create([...Agente::desdePlantilla('ventas'), 'nombre' => $nombre, ...$datos]);
    }

    public function test_en_el_canal_prueba_contesta_el_agente_aunque_este_en_borrador()
    {
        $this->agente('Ventas', ['canales' => ['prueba']]);

        $this->actingAs($this->yo)->postJson('/probador/mensajes', [
            'canal' => 'prueba', 'persona' => ['nombre' => 'Valentina'], 'cuerpo' => 'Hola, ¿tienen horas?',
        ])->assertCreated();

        $c = Conversacion::sole();
        $this->assertSame(Canal::Prueba, $c->canal);
        $this->assertSame(['contacto', 'bot'], $c->mensajes()->orderBy('id')->pluck('autor')->map->value->all());
        $this->assertSame('Hola, soy el bot', $c->mensajes()->latest('id')->value('cuerpo'));
        Http::assertSent(fn (Pedido $p) => $p['messages'][0]['role'] === 'user');
    }

    public function test_sin_agente_en_el_canal_no_contesta_nadie()
    {
        $this->agente('Borrador', ['canales' => ['whatsapp']]);

        $this->actingAs($this->yo)->postJson('/probador/mensajes', [
            'canal' => 'whatsapp', 'persona' => ['nombre' => 'Tomás', 'telefono' => '+56 9 1111 2222'], 'cuerpo' => 'Hola',
        ])->assertCreated();

        $this->assertSame(1, Mensaje::count());
        Http::assertNothingSent();
    }

    public function test_el_agente_elegido_manda_sobre_el_del_canal_y_si_contesta_una_persona_se_pausa()
    {
        $this->agente('Del canal', ['canales' => ['whatsapp'], 'publicado' => true]);
        $elegido = $this->agente('Elegido');
        $c = Conversacion::factory()->create();

        $this->actingAs($this->yo)->patch("/conversaciones/{$c->id}/agente-ia", ['agente_ia_id' => $elegido->id, 'bot_pausado' => false])
            ->assertRedirect();
        $this->assertSame('Elegido', $c->fresh()?->agenteQueContesta()?->nombre);

        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => 'Te ayudo yo'])->assertRedirect();
        $this->assertTrue($c->fresh()?->bot_pausado);
        $this->assertNull($c->fresh()?->agenteQueContesta());

        $this->patch("/conversaciones/{$c->id}/agente-ia", ['agente_ia_id' => null, 'bot_pausado' => false]);
        $this->assertSame('Del canal', $c->fresh()?->agenteQueContesta()?->nombre);
    }

    public function test_al_volver_a_ia_contesta_lo_que_quedo_del_cliente()
    {
        $agente = $this->agente('Ventas', ['canales' => ['whatsapp'], 'publicado' => true]);
        $c = Conversacion::factory()->create(['bot_pausado' => true]);
        $c->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => '¿Siguen ahí?', 'privado' => false]);

        $this->actingAs($this->yo)->patch("/conversaciones/{$c->id}/agente-ia", ['agente_ia_id' => $agente->id, 'bot_pausado' => false]);

        $this->assertSame(AutorMensaje::Bot, $c->mensajes()->latest('id')->first()?->autor);
    }

    public function test_valida_el_agente()
    {
        $c = Conversacion::factory()->create();

        $this->actingAs($this->yo)->patch("/conversaciones/{$c->id}/agente-ia", ['agente_ia_id' => 999, 'bot_pausado' => false])
            ->assertSessionHasErrors('agente_ia_id');
    }

    public function test_sin_anthropic_contesta_con_groq_y_usa_las_herramientas()
    {
        config(['services.anthropic.key' => null, 'services.groq.key' => 'gsk-prueba']);
        Http::fake(['api.groq.com/*' => Http::sequence()
            ->push(['choices' => [['message' => ['content' => null, 'tool_calls' => [
                ['id' => 'call_1', 'type' => 'function', 'function' => ['name' => 'ver_horarios_libres', 'arguments' => '{}']],
            ]], 'finish_reason' => 'tool_calls']]])
            ->push(['choices' => [['message' => ['content' => 'Tengo el lunes a las 10'], 'finish_reason' => 'stop']]])]);
        $this->agente('Ventas', ['canales' => ['prueba'], 'puede_agendar' => true]);

        $this->actingAs($this->yo)->postJson('/probador/mensajes', [
            'canal' => 'prueba', 'persona' => ['nombre' => 'Valentina'], 'cuerpo' => '¿Qué horas tienes?',
        ])->assertCreated();

        $this->assertSame('Tengo el lunes a las 10', Mensaje::query()->latest('id')->value('cuerpo'));
        Http::assertSentCount(2);
        Http::assertSent(fn (Pedido $p) => $p->hasHeader('Authorization', 'Bearer gsk-prueba')
            && $p['messages'][0]['role'] === 'system'
            && ($p['messages'][3]['role'] ?? null) === 'tool'
            && $p['messages'][3]['tool_call_id'] === 'call_1');
    }

    public function test_mientras_el_bot_arma_la_respuesta_avisa_que_piensa()
    {
        Queue::fake();
        $this->agente('Ventas', ['canales' => ['prueba']]);

        $this->actingAs($this->yo)->postJson('/probador/mensajes', [
            'canal' => 'prueba', 'persona' => ['nombre' => 'Valentina'], 'cuerpo' => 'Hola',
        ])->assertCreated()->assertJsonPath('conversacion.piensa', true);

        $c = Conversacion::sole();
        $this->travel(2)->minutes();
        $this->assertFalse($c->botPensando());
    }

    public function test_espera_a_que_el_cliente_termine_y_contesta_una_vez_a_todo()
    {
        Queue::fake();
        config(['services.agente.espera' => 6]);
        $this->agente('Ventas', ['canales' => ['prueba']]);

        $r = $this->actingAs($this->yo)->postJson('/probador/mensajes', ['canal' => 'prueba', 'persona' => ['nombre' => 'Isidora'], 'cuerpo' => 'vender más']);
        $id = $r->json('conversacion.id');
        $this->postJson('/probador/mensajes', ['canal' => 'prueba', 'conversacion_id' => $id, 'cuerpo' => 'me gustaría ser más pro'])->assertCreated();

        $jobs = Queue::pushed(ContestarConAgente::class);
        $this->assertCount(2, $jobs);
        $this->assertTrue($jobs->every(fn (ContestarConAgente $j) => $j->delay !== null));
        $jobs->each(fn (ContestarConAgente $j) => $j->handle());

        $this->assertSame(1, Mensaje::query()->where('autor', AutorMensaje::Bot)->count());
        Http::assertSentCount(1);
        Http::assertSent(fn (Pedido $p) => str_contains(json_encode($p['messages'], JSON_UNESCAPED_UNICODE), 'vender más') && str_contains(json_encode($p['messages'], JSON_UNESCAPED_UNICODE), 'ser más pro'));
    }

    public function test_avisa_por_que_nadie_le_va_a_contestar_al_cliente()
    {
        Queue::fake();
        $escribir = fn (array $datos) => $this->actingAs($this->yo)
            ->postJson('/probador/mensajes', ['canal' => 'prueba', 'cuerpo' => 'Hola', ...$datos])->json('conversacion');

        $c = $escribir(['persona' => ['nombre' => 'Joaquín']]);
        $this->assertSame('sin-agente', $c['sinRespuesta']);

        $this->agente('Ventas', ['canales' => ['prueba']]);
        $this->assertNull($escribir(['conversacion_id' => $c['id']])['sinRespuesta']);

        Conversacion::query()->whereKey($c['id'])->update(['bot_pausado' => true]);
        $this->assertSame('pausado', $escribir(['conversacion_id' => $c['id']])['sinRespuesta']);

        config(['services.anthropic.key' => null, 'services.groq.key' => null]);
        Conversacion::query()->whereKey($c['id'])->update(['bot_pausado' => false]);
        $this->assertSame('sin-ia', $escribir(['conversacion_id' => $c['id']])['sinRespuesta']);
    }

    public function test_la_lista_marca_la_conversacion_donde_el_agente_esta_pensando()
    {
        Queue::fake();
        $this->agente('Ventas', ['canales' => ['prueba']]);
        $this->actingAs($this->yo)->postJson('/probador/mensajes', ['canal' => 'prueba', 'persona' => ['nombre' => 'Benjamín'], 'cuerpo' => 'Hola']);

        $this->get('/conversaciones?pestana=todas')
            ->assertInertia(fn ($p) => $p->where('conversaciones.0.piensa', true)->etc());

        $this->travel(2)->minutes();
        $this->get('/conversaciones?pestana=todas')
            ->assertInertia(fn ($p) => $p->where('conversaciones.0.piensa', false)->etc());
    }
}
