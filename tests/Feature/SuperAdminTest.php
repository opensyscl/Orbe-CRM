<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\User;
use App\Support\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SuperAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['planes.inicial' => 'gratis']);
    }

    private function persona(Rol $rol, bool $super = false): User
    {
        $u = User::factory()->create();
        $u->assignRole($rol->value);
        $u->forceFill(['super_admin' => $super])->save();

        return $u;
    }

    public function test_el_comando_hace_super_admin_y_admin(): void
    {
        $u = $this->persona(Rol::Agente);

        $this->artisan('usuario:super-admin', ['correo' => $u->email])->assertSuccessful();

        $u->refresh();
        $this->assertTrue($u->super_admin);
        $this->assertTrue($u->hasRole(Rol::Admin->value));
        $this->assertTrue($u->can(Rol::PERMISO_EQUIPO));
    }

    public function test_el_super_admin_no_cuenta_en_el_cupo_del_equipo(): void
    {
        $this->persona(Rol::Admin, super: true);
        $this->persona(Rol::Admin);

        $this->assertSame(1, Plan::uso('usuarios'));
    }

    public function test_el_super_admin_activa_un_plan_sin_pagar(): void
    {
        $this->actingAs($this->persona(Rol::Admin, super: true))
            ->post('/settings/plan/asignar', ['plan' => 'empresa', 'hasta' => now()->addMonth()->toDateString()])
            ->assertSessionHas('estado');

        $this->assertSame('empresa', Plan::actual());
    }

    public function test_un_admin_comun_no_puede_activar_planes_sin_pagar(): void
    {
        $this->actingAs($this->persona(Rol::Admin))->post('/settings/plan/asignar', ['plan' => 'empresa'])->assertForbidden();
        $this->assertSame('gratis', Plan::actual());
    }

    public function test_un_admin_comun_no_puede_sacar_ni_cambiar_al_super_admin(): void
    {
        $super = $this->persona(Rol::Admin, super: true);
        $admin = $this->persona(Rol::Admin);

        $this->actingAs($admin)->patch("/settings/equipo/{$super->id}", ['rol' => 'agente'])->assertForbidden();
        $this->actingAs($admin)->delete("/settings/equipo/{$super->id}")->assertForbidden();
        $this->assertTrue($super->fresh()->hasRole(Rol::Admin->value));
    }

    public function test_el_cliente_conserva_un_admin_propio_aunque_este_el_super_admin(): void
    {
        $super = $this->persona(Rol::Admin, super: true);
        $admin = $this->persona(Rol::Admin);

        $this->actingAs($super)->patch("/settings/equipo/{$admin->id}", ['rol' => 'agente'])->assertStatus(422);
    }

    public function test_la_pagina_del_plan_le_avisa_que_es_super_admin(): void
    {
        $this->actingAs($this->persona(Rol::Admin, super: true))->get('/settings/plan')
            ->assertInertia(fn (Assert $p) => $p->where('superAdmin', true)->where('auth.superAdmin', true));
    }
}
