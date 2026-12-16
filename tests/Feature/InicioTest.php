<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Conversacion;
use App\Models\Negocio;
use App\Models\User;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class InicioTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page()
    {
        $this->get('/inicio')->assertRedirect('/login');
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_dashboard_lleva_a_la_bandeja()
    {
        $this->actingAs(User::factory()->create());

        $this->get('/dashboard')->assertRedirect('/conversaciones');
    }

    public function test_inicio_receives_its_data()
    {
        $this->actingAs(User::factory()->create());

        $this->get('/inicio')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('inicio', shouldExist: false)
            ->has('metricas.7', 4)
            ->has('metricas.30', 4)
            ->has('metricas.7.0.barras', 7)
            ->has('metricas.30.0.barras', 10)
            ->has('ventas', 5)
            ->where('ventas.0.nombre', 'Nuevo')
            ->where('agente', null)
            ->has('pendientes', 0)
            ->has('agenda', 0)
        );
    }

    public function test_la_puesta_en_marcha_se_marca_sola_y_se_puede_ocultar()
    {
        $this->seed(RolesSeeder::class);
        $admin = User::factory()->create();
        $admin->assignRole(Rol::Admin->value);
        $this->actingAs($admin);

        $paso = fn (Assert $page, string $id) => collect($page->toArray()['props']['puestaEnMarcha'])->firstWhere('id', $id);

        $this->get('/inicio')->assertInertia(function (Assert $page) use ($paso) {
            $page->has('puestaEnMarcha');
            $this->assertFalse($paso($page, 'negocio')['hecho']);
            $this->assertFalse($paso($page, 'equipo')['hecho']);
        });

        Negocio::factory()->create();
        User::factory()->create();

        $this->get('/inicio')->assertInertia(function (Assert $page) use ($paso) {
            $this->assertTrue($paso($page, 'negocio')['hecho']);
            $this->assertTrue($paso($page, 'equipo')['hecho']);
        });

        $this->post('/inicio/puesta-en-marcha/ocultar')->assertRedirect();
        $this->get('/inicio')->assertInertia(fn (Assert $page) => $page->where('puestaEnMarcha', null));
    }

    public function test_quien_no_administra_no_ve_la_puesta_en_marcha_ni_puede_ocultarla()
    {
        $this->seed(RolesSeeder::class);
        $agente = User::factory()->create();
        $agente->assignRole(Rol::Agente->value);
        $this->actingAs($agente);

        $this->get('/inicio')->assertInertia(fn (Assert $page) => $page->where('puestaEnMarcha', null));
        $this->post('/inicio/puesta-en-marcha/ocultar')->assertForbidden();
    }

    public function test_comparte_cuantas_conversaciones_tienen_mensajes_sin_leer_en_cada_lugar()
    {
        $yo = User::factory()->create();
        $otro = User::factory()->create();
        $this->actingAs($yo);
        Conversacion::factory()->create(['user_id' => $yo->id, 'no_leidos' => 3]);
        Conversacion::factory()->create(['user_id' => $yo->id, 'no_leidos' => 0]);
        Conversacion::factory()->create(['user_id' => $otro->id, 'no_leidos' => 2]);
        Conversacion::factory()->create(['user_id' => null, 'no_leidos' => 1]);

        $this->get('/inicio')->assertInertia(fn (Assert $page) => $page
            ->where('porLeer.mias', 1)
            ->where('porLeer.todas', 3)
            ->where('porLeer.menciones', 0));
    }
}
