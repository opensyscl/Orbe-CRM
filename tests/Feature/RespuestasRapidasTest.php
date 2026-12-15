<?php

namespace Tests\Feature;

use App\Models\RespuestaRapida;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RespuestasRapidasTest extends TestCase
{
    use RefreshDatabase;

    public function test_pide_sesion()
    {
        $this->get('/settings/respuestas')->assertRedirect('/login');
        $this->post('/settings/respuestas', ['atajo' => 'x', 'texto' => 'y'])->assertRedirect('/login');
        $this->assertSame(0, RespuestaRapida::count());
    }

    public function test_lista_ordenada_por_atajo()
    {
        RespuestaRapida::create(['atajo' => 'saludo', 'texto' => 'Hola']);
        RespuestaRapida::create(['atajo' => 'adios', 'texto' => 'Chao']);

        $this->actingAs(User::factory()->create())
            ->get('/settings/respuestas')
            ->assertInertia(fn (Assert $p) => $p->component('settings/respuestas')
                ->where('respuestas.0.atajo', 'adios')
                ->where('respuestas.1.atajo', 'saludo'));
    }

    public function test_crea_normalizando_el_atajo()
    {
        $this->actingAs(User::factory()->create())
            ->post('/settings/respuestas', ['atajo' => ' /Horario ', 'texto' => "  Lunes a viernes.\n"])
            ->assertSessionHasNoErrors();

        $r = RespuestaRapida::sole();
        $this->assertSame('horario', $r->atajo);
        $this->assertSame('Lunes a viernes.', $r->texto);
    }

    public function test_valida_atajo_unico_y_sin_espacios()
    {
        RespuestaRapida::create(['atajo' => 'saludo', 'texto' => 'Hola']);
        $yo = User::factory()->create();

        $this->actingAs($yo)->post('/settings/respuestas', ['atajo' => 'saludo', 'texto' => 'Otro'])->assertSessionHasErrors('atajo');
        $this->actingAs($yo)->post('/settings/respuestas', ['atajo' => 'dos palabras', 'texto' => 'Otro'])->assertSessionHasErrors('atajo');
        $this->actingAs($yo)->post('/settings/respuestas', ['atajo' => 'vacio', 'texto' => ''])->assertSessionHasErrors('texto');
        $this->assertSame(1, RespuestaRapida::count());
    }

    public function test_edita_conservando_su_propio_atajo_y_borra()
    {
        $r = RespuestaRapida::create(['atajo' => 'saludo', 'texto' => 'Hola']);
        $yo = User::factory()->create();

        $this->actingAs($yo)->patch("/settings/respuestas/{$r->id}", ['atajo' => 'saludo', 'texto' => 'Hola {nombre}'])->assertSessionHasNoErrors();
        $this->assertSame('Hola {nombre}', $r->fresh()?->texto);

        $this->actingAs($yo)->delete("/settings/respuestas/{$r->id}");
        $this->assertNull($r->fresh());
    }
}
