<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\User;
use Database\Seeders\RolesSeeder;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class EquipoTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
    }

    public function test_el_seeder_deja_un_admin_y_el_resto_agentes()
    {
        $this->assertTrue($this->admin->hasRole(Rol::Admin->value));
        $this->assertTrue($this->agente->hasRole(Rol::Agente->value));
    }

    public function test_todos_ven_el_equipo_pero_solo_el_admin_lo_gestiona()
    {
        $this->actingAs($this->agente)->get('/settings/equipo')
            ->assertOk()
            ->assertInertia(fn ($p) => $p->component('settings/equipo')->has('personas', 2)->where('auth.puede.gestionarEquipo', false));

        $this->actingAs($this->agente)->post('/settings/equipo', ['nombre' => 'X', 'correo' => 'x@x.cl', 'rol' => 'agente'])->assertForbidden();
        $this->actingAs($this->agente)->patch("/settings/equipo/{$this->admin->id}", ['rol' => 'agente'])->assertForbidden();
        $this->actingAs($this->agente)->delete("/settings/equipo/{$this->admin->id}")->assertForbidden();
    }

    public function test_el_admin_suma_a_alguien_y_le_llega_el_correo_para_su_contrasena()
    {
        Notification::fake();

        $this->actingAs($this->admin)->post('/settings/equipo', ['nombre' => 'Pía Soto', 'correo' => 'pia@banqueteria.cl', 'rol' => 'admin'])
            ->assertSessionHasNoErrors();

        $pia = User::where('email', 'pia@banqueteria.cl')->firstOrFail();
        $this->assertTrue($pia->hasRole(Rol::Admin->value));
        Notification::assertSentTo($pia, ResetPassword::class);
    }

    public function test_no_se_suma_dos_veces_el_mismo_correo()
    {
        $this->actingAs($this->admin)->post('/settings/equipo', ['nombre' => 'Otra', 'correo' => $this->agente->email, 'rol' => 'agente'])
            ->assertSessionHasErrors(['correo' => 'Esa persona ya está en el equipo.']);
    }

    public function test_cambia_el_rol_pero_no_deja_al_equipo_sin_admin()
    {
        $this->actingAs($this->admin)->patch("/settings/equipo/{$this->agente->id}", ['rol' => 'admin']);
        $this->assertTrue($this->agente->fresh()->hasRole(Rol::Admin->value));

        $this->actingAs($this->admin)->patch("/settings/equipo/{$this->agente->id}", ['rol' => 'agente']);
        $this->actingAs($this->admin)->patch("/settings/equipo/{$this->admin->id}", ['rol' => 'agente'])->assertStatus(422);
        $this->assertTrue($this->admin->fresh()->hasRole(Rol::Admin->value));
    }

    public function test_sacar_a_alguien_deja_sus_conversaciones_sin_asignar()
    {
        $c = Conversacion::create(['contacto_id' => Contacto::create(['nombre' => 'Cliente'])->id, 'canal' => 'web', 'user_id' => $this->agente->id]);

        $this->actingAs($this->admin)->delete("/settings/equipo/{$this->agente->id}");

        $this->assertModelMissing($this->agente);
        $this->assertNull($c->fresh()->user_id);
    }

    public function test_no_puedes_sacarte_a_ti()
    {
        $this->actingAs($this->admin)->delete("/settings/equipo/{$this->admin->id}")->assertStatus(422);
        $this->assertModelExists($this->admin);
    }

    public function test_quien_registra_su_empresa_queda_de_admin_en_ella()
    {
        $this->post('/register', ['name' => 'Primera', 'email' => 'primera@x.cl', 'empresa' => 'Ferretería Sur', 'password' => 'clave-larga-123', 'password_confirmation' => 'clave-larga-123']);

        $persona = User::query()->withoutGlobalScopes()->where('email', 'primera@x.cl')->firstOrFail();
        $this->assertSame('Ferretería Sur', $persona->empresa->nombre);
        $this->assertTrue($persona->hasRole(Rol::Admin->value));
    }
}
