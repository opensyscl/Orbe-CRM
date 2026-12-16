<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Enums\EstadoConversacion;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ConversacionesTest extends TestCase
{
    use RefreshDatabase;

    public function test_las_visitas_van_al_login()
    {
        $c = Conversacion::factory()->create();

        $this->get('/conversaciones')->assertRedirect('/login');
        $this->get("/conversaciones/{$c->id}")->assertRedirect('/login');
        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => 'hola'])->assertRedirect('/login');
        $this->patch("/conversaciones/{$c->id}/estado", ['estado' => 'resuelta'])->assertRedirect('/login');
        $this->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => null])->assertRedirect('/login');
        $this->assertSame(0, Mensaje::count());
        $this->assertSame(EstadoConversacion::Abierta, $c->fresh()?->estado);
    }

    public function test_la_lista_se_filtra_por_pestana_y_estado()
    {
        $yo = User::factory()->create();
        $otro = User::factory()->create();
        Conversacion::factory()->count(2)->create(['user_id' => $yo->id]);
        Conversacion::factory()->create(['user_id' => $otro->id]);
        Conversacion::factory()->create(['user_id' => null]);
        Conversacion::factory()->create(['user_id' => $yo->id, 'estado' => EstadoConversacion::Resuelta]);

        $this->actingAs($yo);

        $this->get('/conversaciones')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('conversaciones/index', shouldExist: false)
            ->where('filtros.pestana', 'mias')
            ->where('filtros.estado', 'abierta')
            ->where('conteos', ['mias' => 2, 'sinAsignar' => 1, 'todas' => 4])
            ->has('conversaciones', 2)
            ->where('conversacion', null)
        );

        $this->get('/conversaciones?pestana=sin-asignar')->assertInertia(fn (Assert $page) => $page->has('conversaciones', 1));
        $this->get('/conversaciones?pestana=todas')->assertInertia(fn (Assert $page) => $page->has('conversaciones', 4));
        $this->get('/conversaciones?pestana=mias&estado=resuelta')->assertInertia(fn (Assert $page) => $page
            ->has('conversaciones', 1)
            ->where('conteos.mias', 1)
        );
        $this->get('/conversaciones?pestana=cualquiera&estado=nada')->assertInertia(fn (Assert $page) => $page
            ->where('filtros.pestana', 'mias')
            ->where('filtros.estado', 'abierta')
        );
    }

    public function test_abrir_una_conversacion_trae_sus_mensajes_y_la_marca_leida()
    {
        $yo = User::factory()->create();
        $c = Conversacion::factory()->create(['user_id' => $yo->id, 'no_leidos' => 3]);
        Mensaje::factory()->for($c)->create(['cuerpo' => 'Quiero un cóctel para 20 personas']);
        Mensaje::factory()->for($c)->create(['autor' => AutorMensaje::Agente, 'user_id' => $yo->id, 'privado' => true, 'cuerpo' => 'Ojo con el presupuesto']);

        $this->actingAs($yo)->get("/conversaciones/{$c->id}")->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('conversaciones/index', shouldExist: false)
            ->where('conversacion.id', $c->id)
            ->has('conversacion.mensajes', 2)
            ->where('conversacion.mensajes.0.cuerpo', 'Quiero un cóctel para 20 personas')
            ->where('conversacion.mensajes.1.privado', true)
            ->where('conversacion.ultimoMensaje.cuerpo', 'Quiero un cóctel para 20 personas')
            ->where('conversacion.noLeidos', 0)
        );

        $this->assertSame(0, $c->fresh()?->no_leidos);
    }

    public function test_enviar_una_respuesta()
    {
        $yo = User::factory()->create();
        $c = Conversacion::factory()->create(['ultimo_mensaje_at' => now()->subDay()]);

        $this->actingAs($yo)
            ->from("/conversaciones/{$c->id}")
            ->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => '  ¡Hola! Te mando la cotización.  '])
            ->assertRedirect("/conversaciones/{$c->id}");

        $mensaje = $c->mensajes()->sole();
        $this->assertSame('¡Hola! Te mando la cotización.', $mensaje->cuerpo);
        $this->assertSame(AutorMensaje::Agente, $mensaje->autor);
        $this->assertSame($yo->id, $mensaje->user_id);
        $this->assertFalse($mensaje->privado);
        $this->assertTrue($c->fresh()?->ultimo_mensaje_at?->isToday());
    }

    public function test_enviar_una_nota_privada_no_mueve_la_conversacion()
    {
        $yo = User::factory()->create();
        $antes = now()->subDay()->startOfSecond();
        $c = Conversacion::factory()->create(['ultimo_mensaje_at' => $antes]);

        $this->actingAs($yo)->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => 'Llamar mañana', 'privado' => true])->assertRedirect();

        $this->assertTrue($c->mensajes()->sole()->privado);
        $this->assertEquals($antes, $c->fresh()?->ultimo_mensaje_at);
    }

    public function test_el_mensaje_se_valida()
    {
        $c = Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => ''])->assertSessionHasErrors('cuerpo');
        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => str_repeat('a', 5001)])->assertSessionHasErrors('cuerpo');
        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => 'hola', 'privado' => 'tal vez'])->assertSessionHasErrors('privado');
        $this->post('/conversaciones/999/mensajes', ['cuerpo' => 'hola'])->assertNotFound();
        $this->assertSame(0, Mensaje::count());
    }

    public function test_resolver_posponer_y_reabrir()
    {
        $c = Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        foreach (['resuelta', 'pospuesta', 'abierta'] as $estado) {
            $this->patch("/conversaciones/{$c->id}/estado", ['estado' => $estado])->assertRedirect()->assertSessionHasNoErrors();
            $this->assertSame($estado, $c->fresh()?->estado->value);
        }

        $this->patch("/conversaciones/{$c->id}/estado", ['estado' => 'archivada'])->assertSessionHasErrors('estado');
        $this->patch("/conversaciones/{$c->id}/estado", [])->assertSessionHasErrors('estado');
        $this->assertSame(EstadoConversacion::Abierta, $c->fresh()?->estado);
    }

    public function test_asignar_y_desasignar()
    {
        $c = Conversacion::factory()->create();
        $camila = User::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => $camila->id])->assertSessionHasNoErrors();
        $this->assertSame($camila->id, $c->fresh()?->user_id);

        $this->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => null])->assertSessionHasNoErrors();
        $this->assertNull($c->fresh()?->user_id);

        $this->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => 9999])->assertSessionHasErrors('user_id');
        $this->patch("/conversaciones/{$c->id}/asignacion", [])->assertSessionHasErrors('user_id');
    }

    public function test_la_lista_llega_de_a_100_y_las_paginas_que_siguen_por_json()
    {
        $yo = User::factory()->create();
        Conversacion::factory()->count(130)->create(['user_id' => null]);
        Conversacion::factory()->create(['user_id' => null, 'estado' => EstadoConversacion::Resuelta]);

        $this->actingAs($yo);

        $this->get('/conversaciones?pestana=todas')->assertInertia(fn (Assert $page) => $page
            ->component('conversaciones/index', shouldExist: false)
            ->has('conversaciones', 100)
            ->where('siguiente', 2)
            ->where('conteos.todas', 130));

        $primera = collect($this->get('/conversaciones?pestana=todas')->viewData('page')['props']['conversaciones'])->pluck('id');

        $segunda = $this->getJson('/conversaciones/lista?pestana=todas&pagina=2')
            ->assertOk()
            ->assertJsonCount(30, 'conversaciones')
            ->assertJsonPath('siguiente', null)
            ->json('conversaciones.*.id');

        $this->assertEmpty($primera->intersect($segunda));
        $this->assertCount(130, $primera->merge($segunda)->unique());

        $this->getJson('/conversaciones/lista?pestana=mias&pagina=1')->assertJsonCount(0, 'conversaciones');
    }

    public function test_la_lista_en_json_pide_sesion()
    {
        $this->getJson('/conversaciones/lista?pagina=2')->assertUnauthorized();
    }

    public function test_archivar_la_saca_de_la_bandeja_y_vuelve_cuando_el_cliente_escribe()
    {
        $yo = User::factory()->create();
        $c = Conversacion::factory()->create(['user_id' => $yo->id, 'estado' => EstadoConversacion::Resuelta]);
        Conversacion::factory()->create(['user_id' => $yo->id]);
        $this->actingAs($yo);

        $this->patch("/conversaciones/{$c->id}/archivar", ['archivada' => true])->assertRedirect();
        $this->assertNotNull($c->fresh()?->archivada_at);
        $this->assertSame(EstadoConversacion::Resuelta, $c->fresh()?->estado);

        $this->get('/conversaciones?pestana=todas&estado=resuelta')->assertInertia(fn (Assert $page) => $page
            ->has('conversaciones', 0)
            ->where('cuantasArchivadas', 1)
        );
        $this->get('/conversaciones?pestana=todas&archivadas=1')->assertInertia(fn (Assert $page) => $page
            ->where('filtros.archivadas', true)
            ->has('conversaciones', 1)
            ->where('conversaciones.0.archivada', true)
        );

        $c->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => 'Hola de nuevo', 'privado' => false]);
        $this->assertNull($c->fresh()?->archivada_at);
        $this->get('/conversaciones?pestana=todas&archivadas=1')->assertInertia(fn (Assert $page) => $page->has('conversaciones', 0));
    }

    public function test_sacar_de_archivadas()
    {
        $c = Conversacion::factory()->create(['archivada_at' => now()]);

        $this->actingAs(User::factory()->create())->patch("/conversaciones/{$c->id}/archivar", ['archivada' => false])->assertRedirect();
        $this->assertNull($c->fresh()?->archivada_at);
    }
}
