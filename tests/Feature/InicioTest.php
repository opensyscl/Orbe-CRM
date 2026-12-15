<?php

namespace Tests\Feature;

use App\Models\User;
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
}
