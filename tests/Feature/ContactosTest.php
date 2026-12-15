<?php

namespace Tests\Feature;

use App\Events\BandejaCambio;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ContactosTest extends TestCase
{
    use RefreshDatabase;

    public function test_pide_sesion()
    {
        $c = Contacto::factory()->create();

        $this->get('/contactos')->assertRedirect('/login');
        $this->patch("/contactos/{$c->id}", ['nombre' => 'Otro'])->assertRedirect('/login');
        $this->assertNotSame('Otro', $c->fresh()?->nombre);
    }

    public function test_lista_y_busca()
    {
        Contacto::factory()->create(['nombre' => 'Andrea Lagos', 'empresa' => 'Constructora Andes']);
        Contacto::factory()->create(['nombre' => 'Pedro Pérez', 'empresa' => null, 'correo' => 'pedro@x.cl']);
        $this->actingAs(User::factory()->create());

        $this->get('/contactos')->assertInertia(fn (Assert $p) => $p->component('contactos/index')->where('contactos.total', 2));
        $this->get('/contactos?q=andes')->assertInertia(fn (Assert $p) => $p
            ->where('contactos.total', 1)
            ->where('contactos.datos.0.nombre', 'Andrea Lagos'));
    }

    public function test_la_ficha_trae_sus_conversaciones()
    {
        $c = Contacto::factory()->create();
        Conversacion::factory()->count(2)->for($c)->create();
        $this->actingAs(User::factory()->create());

        $this->get("/contactos/{$c->id}")->assertInertia(fn (Assert $p) => $p
            ->where('contacto.id', $c->id)
            ->has('contacto.conversaciones', 2));
    }

    public function test_guarda_los_datos_y_avisa_a_la_bandeja()
    {
        Event::fake([BandejaCambio::class]);
        $c = Contacto::factory()->create(['cargo' => 'Gerente']);
        Conversacion::factory()->for($c)->create();
        $this->actingAs(User::factory()->create());

        $this->patch("/contactos/{$c->id}", [
            'nombre' => ' Andrea Lagos ',
            'cargo' => '',
            'empresa' => 'Andes',
            'correo' => 'andrea@andes.cl',
            'telefono' => '+56 9 1234 5678',
            'ubicacion' => 'Santiago',
        ])->assertSessionHasNoErrors();

        $c->refresh();
        $this->assertSame('Andrea Lagos', $c->nombre);
        $this->assertNull($c->cargo);
        $this->assertSame('+56 9 1234 5678', $c->telefono);
        Event::assertDispatched(BandejaCambio::class);
    }

    public function test_valida_los_datos()
    {
        $c = Contacto::factory()->create(['nombre' => 'Andrea']);
        $this->actingAs(User::factory()->create());

        $this->patch("/contactos/{$c->id}", ['nombre' => '', 'correo' => 'no-es-correo', 'telefono' => 'llámame'])
            ->assertSessionHasErrors(['nombre', 'correo', 'telefono']);
        $this->assertSame('Andrea', $c->fresh()?->nombre);
    }

    public function test_crea_un_contacto_y_abre_su_ficha()
    {
        $this->actingAs(User::factory()->create())
            ->post('/contactos', ['nombre' => '  Marcela Rojas ', 'correo' => 'marcela@rojas.cl', 'telefono' => '', 'empresa' => 'Rojas y Cía'])
            ->assertRedirect('/contactos/'.Contacto::where('nombre', 'Marcela Rojas')->value('id'));

        $c = Contacto::where('nombre', 'Marcela Rojas')->firstOrFail();
        $this->assertSame('marcela@rojas.cl', $c->correo);
        $this->assertNull($c->telefono);
    }

    public function test_crear_pide_nombre_y_datos_validos()
    {
        $this->actingAs(User::factory()->create())
            ->post('/contactos', ['nombre' => '', 'correo' => 'no-es-correo'])
            ->assertSessionHasErrors(['nombre', 'correo']);
        $this->assertSame(0, Contacto::count());
    }

    public function test_elimina_el_contacto_con_sus_conversaciones_y_avisa()
    {
        Event::fake([BandejaCambio::class]);
        $c = Contacto::factory()->create();
        $v = Conversacion::factory()->create(['contacto_id' => $c->id]);

        $this->actingAs(User::factory()->create())
            ->delete("/contactos/{$c->id}")
            ->assertRedirect('/contactos');

        $this->assertNull($c->fresh());
        $this->assertNull($v->fresh());
        Event::assertDispatched(BandejaCambio::class, fn (BandejaCambio $e) => $e->conversacionId === $v->id);
    }

    public function test_la_ficha_trae_cuanto_se_borraria()
    {
        $c = Contacto::factory()->create();
        Conversacion::factory()->count(2)->create(['contacto_id' => $c->id]);

        $this->actingAs(User::factory()->create())
            ->get("/contactos/{$c->id}")
            ->assertInertia(fn (Assert $p) => $p->where('contacto.totales', ['conversaciones' => 2, 'negocios' => 0]));
    }
}
