<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class VistasTest extends TestCase
{
    use RefreshDatabase;

    public function test_sin_atender_son_las_que_esperan_respuesta()
    {
        $espera = Conversacion::factory()->create();
        $espera->mensajes()->create(['autor' => AutorMensaje::Agente, 'cuerpo' => 'Hola', 'privado' => false]);
        $espera->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => '¿Y el precio?', 'privado' => false]);
        // Una nota después no cuenta: sigue esperando.
        $espera->mensajes()->create(['autor' => AutorMensaje::Agente, 'cuerpo' => 'Ojo con esta', 'privado' => true]);

        $respondida = Conversacion::factory()->create();
        $respondida->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => 'Hola', 'privado' => false]);
        $respondida->mensajes()->create(['autor' => AutorMensaje::Agente, 'cuerpo' => '¡Hola!', 'privado' => false]);

        $this->actingAs(User::factory()->create());

        $this->get('/conversaciones?pestana=todas&vista=sin-atender')->assertInertia(fn (Assert $p) => $p
            ->where('filtros.vista', 'sin-atender')
            ->has('conversaciones', 1)
            ->where('conversaciones.0.id', $espera->id));
    }

    public function test_una_nota_con_arroba_menciona_y_aparece_en_menciones()
    {
        $yo = User::factory()->create(['name' => 'Josbert']);
        $camila = User::factory()->create(['name' => 'Camila Fuentes']);
        $c = Conversacion::factory()->create();
        $otra = Conversacion::factory()->create();

        $this->actingAs($yo)->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => '@Camila Fuentes revisa el precio', 'privado' => true]);
        $this->actingAs($yo)->post("/conversaciones/{$otra->id}/mensajes", ['cuerpo' => '@Camila esto también', 'privado' => false]);

        $this->assertSame([$camila->id], Mensaje::query()->where('privado', true)->sole()->mencionados->pluck('id')->all());
        $this->actingAs($camila)->get('/conversaciones?pestana=todas&vista=menciones')->assertInertia(fn (Assert $p) => $p
            ->has('conversaciones', 1)
            ->where('conversaciones.0.id', $c->id));
    }

    public function test_detecta_nombre_de_pila_sin_confundir_prefijos()
    {
        $ana = new User(['name' => 'Ana Rojas']);
        $ana->id = 1;
        $andrea = new User(['name' => 'Andrea Soto']);
        $andrea->id = 2;

        $this->assertSame([1], Mensaje::mencionesEn('ojo @ana', [$ana, $andrea]));
        $this->assertSame([2], Mensaje::mencionesEn('@Andrea Soto mira', [$ana, $andrea]));
        $this->assertSame([], Mensaje::mencionesEn('@anastasia y correo ana@x.cl', [$ana]));
    }

    public function test_uno_no_se_menciona_a_si_mismo()
    {
        $yo = User::factory()->create(['name' => 'Josbert']);
        $c = Conversacion::factory()->create();

        $this->actingAs($yo)->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => 'nota para @Josbert', 'privado' => true]);

        $this->assertCount(0, Mensaje::sole()->mencionados);
    }

    public function test_una_vista_desconocida_se_ignora()
    {
        $this->actingAs(User::factory()->create());

        $this->get('/conversaciones?vista=cualquiera')->assertInertia(fn (Assert $p) => $p->where('filtros.vista', null));
    }
}
