<?php

namespace Tests\Feature;

use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Models\Conversacion;
use App\Models\Empresa;
use App\Models\User;
use App\Support\Reparto;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class RepartoTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake([BandejaCambio::class]);
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
    }

    private function nuevaDelWidget(): Conversacion
    {
        $token = $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola'])->assertCreated()->json('token');

        return Conversacion::where('widget_token', $token)->sole();
    }

    public function test_apagado_llegan_sin_asignar()
    {
        $this->assertNull($this->nuevaDelWidget()->user_id);
    }

    public function test_solo_el_admin_lo_prende()
    {
        $this->actingAs($this->agente)->patch('/settings/equipo/reparto', ['activo' => true])->assertForbidden();
        $this->assertFalse(Reparto::activo());

        $this->actingAs($this->admin)->patch('/settings/equipo/reparto', ['activo' => true])->assertSessionHasNoErrors();
        $this->assertTrue(Reparto::activo());
        $this->actingAs($this->agente)->get('/settings/equipo')->assertInertia(fn ($p) => $p->where('reparto', true));
    }

    public function test_prendido_va_a_quien_tiene_menos_abiertas()
    {
        $this->actingAs($this->admin)->patch('/settings/equipo/reparto', ['activo' => true]);
        Conversacion::factory()->count(2)->create(['user_id' => $this->admin->id, 'estado' => EstadoConversacion::Abierta]);
        Conversacion::factory()->create(['user_id' => $this->agente->id, 'estado' => EstadoConversacion::Resuelta]);

        $this->assertSame($this->agente->id, $this->nuevaDelWidget()->user_id);
        $this->assertSame($this->agente->id, $this->nuevaDelWidget()->user_id);
        // Ahora están 2 y 2: desempata el más antiguo.
        $this->assertSame($this->admin->id, $this->nuevaDelWidget()->user_id);
    }

    public function test_se_salta_a_los_ausentes_y_si_no_hay_nadie_queda_sin_asignar()
    {
        $this->actingAs($this->admin)->patch('/settings/equipo/reparto', ['activo' => true]);
        $this->admin->forceFill(['ausente' => true])->save();

        $this->assertSame($this->agente->id, $this->nuevaDelWidget()->user_id);

        $this->agente->forceFill(['ausente' => true])->save();
        $this->assertNull($this->nuevaDelWidget()->user_id);
    }

    public function test_un_mensaje_mas_en_la_misma_conversacion_no_la_reasigna()
    {
        $this->actingAs($this->admin)->patch('/settings/equipo/reparto', ['activo' => true]);
        $token = $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Hola'])->json('token');
        $c = Conversacion::where('widget_token', $token)->sole();
        $c->update(['user_id' => $this->admin->id]);

        $this->postJson('/widget/api/mensajes', ['clave' => Empresa::query()->value('widget_clave'), 'cuerpo' => 'Sigo aquí', 'token' => $token])->assertCreated();
        $this->assertSame($this->admin->id, $c->fresh()?->user_id);
    }
}
