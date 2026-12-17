<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Events\BandejaCambio;
use App\Jobs\EscribeClienteDePrueba;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ProbadorTest extends TestCase
{
    use RefreshDatabase;

    private User $yo;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake([BandejaCambio::class]);
        config(['app.probador' => true]);
        $this->yo = User::factory()->create();
    }

    public function test_sin_conversacion_trae_una_persona_inventada()
    {
        $this->actingAs($this->yo)->getJson('/probador/estado')
            ->assertOk()
            ->assertJsonPath('canal', 'whatsapp')
            ->assertJsonPath('conversacion', null)
            ->assertJsonStructure(['persona' => ['nombre', 'telefono']]);
    }

    public function test_el_primer_mensaje_crea_contacto_y_conversacion_en_la_bandeja()
    {
        $r = $this->actingAs($this->yo)->postJson('/probador/mensajes', [
            'canal' => 'whatsapp',
            'persona' => ['nombre' => 'Valentina Díaz', 'telefono' => '+56 9 1234 5678'],
            'cuerpo' => '  Hola, quiero cotizar ',
        ])->assertCreated();

        $conversacion = Conversacion::sole();
        $r->assertJsonPath('conversacion.id', $conversacion->id)
            ->assertJsonPath('conversacion.contacto.nombre', 'Valentina Díaz')
            ->assertJsonPath('conversacion.mensajes.0.cuerpo', 'Hola, quiero cotizar')
            ->assertJsonPath('persona', null);
        $this->assertSame('whatsapp', $conversacion->canal->value);
        $this->assertSame(1, $conversacion->no_leidos);
        $this->assertSame(['origen' => 'probador'], $conversacion->contacto->atributos);
        $this->assertSame('+56 9 1234 5678', $conversacion->contacto->telefono);
        Event::assertDispatched(BandejaCambio::class, fn ($e) => $e->conversacionId === $conversacion->id && $e->porUsuario === null);
    }

    public function test_sigue_la_conversacion_y_ve_las_respuestas_del_equipo_sin_las_notas()
    {
        $this->actingAs($this->yo)->postJson('/probador/mensajes', [
            'canal' => 'web', 'persona' => ['nombre' => 'Tomás Rojas'], 'cuerpo' => 'Hola',
        ])->assertCreated();
        $conversacion = Conversacion::sole();
        $conversacion->mensajes()->create(['autor' => AutorMensaje::Agente, 'user_id' => $this->yo->id, 'cuerpo' => '¡Hola Tomás!', 'privado' => false]);
        $conversacion->mensajes()->create(['autor' => AutorMensaje::Agente, 'user_id' => $this->yo->id, 'cuerpo' => 'nota interna', 'privado' => true]);

        $this->postJson('/probador/mensajes', ['canal' => 'web', 'conversacion_id' => $conversacion->id, 'cuerpo' => '¿Cuánto cuesta?'])
            ->assertCreated()
            ->assertJsonCount(3, 'conversacion.mensajes')
            ->assertJsonPath('conversacion.mensajes.1.nombre', $this->yo->name)
            ->assertJsonPath('conversacion.mensajes.2.cuerpo', '¿Cuánto cuesta?');

        $this->assertSame(1, Conversacion::count());
        $this->assertNull($conversacion->contacto->fresh()->telefono);
    }

    public function test_no_escribe_en_conversaciones_de_clientes_reales()
    {
        $real = Conversacion::factory()->create(['contacto_id' => Contacto::factory()->create()->id]);

        $this->actingAs($this->yo)->postJson('/probador/mensajes', ['canal' => 'whatsapp', 'conversacion_id' => $real->id, 'cuerpo' => 'Hola'])
            ->assertNotFound();
        $this->getJson("/probador/estado?conversacion={$real->id}")->assertOk()->assertJsonPath('conversacion', null);
    }

    public function test_pide_mensaje_y_persona()
    {
        $this->actingAs($this->yo)->postJson('/probador/mensajes', ['canal' => 'whatsapp', 'cuerpo' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['cuerpo', 'persona']);
    }

    public function test_apagado_no_existe_y_pide_sesion()
    {
        $this->getJson('/probador/estado')->assertUnauthorized();

        config(['app.probador' => false]);
        $this->actingAs($this->yo)->getJson('/probador/estado')->assertNotFound();
        $this->get('/settings/profile')->assertInertia(fn ($p) => $p->where('probador', false));
    }

    public function test_se_abre_solo_en_su_pagina_y_no_en_produccion()
    {
        $this->actingAs($this->yo)->get('/probador')->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('probador'));

        config(['app.probador' => false]);
        $this->get('/probador')->assertNotFound();
    }

    public function test_simula_varias_conversaciones_a_la_vez()
    {
        Queue::fake();
        $this->actingAs($this->yo)->postJson('/probador/simular', ['cantidad' => 20, 'canal' => 'whatsapp'])
            ->assertCreated()
            ->assertJsonPath('creadas', 20);

        // Llegan de a uno: cada cliente sale 1 a 3 segundos después del anterior.
        $esperas = [];
        Queue::assertPushed(EscribeClienteDePrueba::class, function (EscribeClienteDePrueba $job) use (&$esperas) {
            $esperas[] = (int) round(now()->diffInSeconds($job->delay));

            return true;
        });
        $this->assertCount(20, array_unique($esperas));
        $this->assertSame(0, Conversacion::query()->count());

        Queue::assertPushed(EscribeClienteDePrueba::class, fn ($job) => $job->handle() || true);

        $this->assertSame(20, Conversacion::query()->count());
        $this->assertSame(20, Contacto::query()->where('atributos->origen', 'probador')->count());
        $this->assertSame(20, Conversacion::query()->where('no_leidos', 1)->whereHas('mensajes')->count());
        Event::assertDispatchedTimes(BandejaCambio::class, 20);

        $this->postJson('/probador/simular', ['cantidad' => 500, 'canal' => 'whatsapp'])->assertUnprocessable();
    }
}
