<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CuentaTest extends TestCase
{
    use RefreshDatabase;

    public function test_cada_uno_activa_y_desactiva_su_modo_ausente(): void
    {
        $yo = User::factory()->create();

        $this->actingAs($yo)->patch('/cuenta/ausente', ['ausente' => true])->assertSessionHasNoErrors();
        $this->assertTrue($yo->fresh()?->ausente);

        $this->actingAs($yo)->get('/inicio')->assertInertia(fn (Assert $p) => $p->where('auth.user.ausente', true));

        $this->actingAs($yo)->patch('/cuenta/ausente', ['ausente' => false]);
        $this->assertFalse($yo->fresh()?->ausente);
    }

    public function test_sin_valor_no_cambia(): void
    {
        $yo = User::factory()->create();
        $this->actingAs($yo)->patch('/cuenta/ausente', [])->assertSessionHasErrors('ausente');
        $this->assertFalse($yo->fresh()?->ausente);
    }
}
