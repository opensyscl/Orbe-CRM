<?php

namespace Tests\Feature;

use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LeidaTest extends TestCase
{
    use RefreshDatabase;

    public function test_abrir_la_conversacion_la_deja_leida()
    {
        $c = Conversacion::factory()->create(['no_leidos' => 3]);

        $this->actingAs(User::factory()->create())->get("/conversaciones/{$c->id}")->assertOk();

        $this->assertSame(0, $c->refresh()->no_leidos);
    }

    public function test_precargarla_al_pasar_el_mouse_no_la_deja_leida()
    {
        $c = Conversacion::factory()->create(['no_leidos' => 3]);

        $this->actingAs(User::factory()->create())
            ->get("/conversaciones/{$c->id}", ['Purpose' => 'prefetch'])
            ->assertOk();

        $this->assertSame(3, $c->refresh()->no_leidos);
    }

    public function test_marcarla_no_leida_deja_uno_y_vuelve_a_la_lista()
    {
        $c = Conversacion::factory()->create(['no_leidos' => 0]);

        $this->actingAs(User::factory()->create())
            ->patch("/conversaciones/{$c->id}/leida", ['leida' => false, 'volver' => '/conversaciones?pestana=todas'])
            ->assertRedirect('/conversaciones?pestana=todas');

        $this->assertSame(1, $c->refresh()->no_leidos);
    }

    public function test_marcarla_no_leida_no_baja_los_que_ya_tenia()
    {
        $c = Conversacion::factory()->create(['no_leidos' => 4]);

        $this->actingAs(User::factory()->create())->patch("/conversaciones/{$c->id}/leida", ['leida' => false]);

        $this->assertSame(4, $c->refresh()->no_leidos);
    }

    public function test_marcarla_leida_deja_el_contador_en_cero()
    {
        $c = Conversacion::factory()->create(['no_leidos' => 4]);

        $this->actingAs(User::factory()->create())->patch("/conversaciones/{$c->id}/leida", ['leida' => true]);

        $this->assertSame(0, $c->refresh()->no_leidos);
    }

    public function test_desde_la_lista_puede_volver_a_la_conversacion_que_estaba_abierta()
    {
        $c = Conversacion::factory()->create(['no_leidos' => 0]);
        $otra = Conversacion::factory()->create();

        $this->actingAs(User::factory()->create())
            ->patch("/conversaciones/{$c->id}/leida", ['leida' => false, 'volver' => "/conversaciones/{$otra->id}?pestana=todas"])
            ->assertRedirect("/conversaciones/{$otra->id}?pestana=todas");

        $this->assertSame(1, $c->refresh()->no_leidos);
    }

    public function test_volver_solo_acepta_la_bandeja()
    {
        $c = Conversacion::factory()->create();

        $this->actingAs(User::factory()->create())
            ->patch("/conversaciones/{$c->id}/leida", ['leida' => false, 'volver' => 'https://otro.sitio/robar'])
            ->assertSessionHasErrors('volver');
    }
}
