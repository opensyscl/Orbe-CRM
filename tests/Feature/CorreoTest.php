<?php

namespace Tests\Feature;

use App\Models\Ajuste;
use App\Models\Conversacion;
use App\Models\DireccionCorreo;
use App\Models\User;
use App\Notifications\ConversacionAsignada;
use App\Notifications\MencionEnNota;
use App\Notifications\Remitente;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CorreoTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai', 'name' => 'Josbert']);
        $this->agente = User::factory()->create(['name' => 'Camila Fuentes']);
        $this->seed(RolesSeeder::class);
    }

    public function test_la_pagina_trae_direcciones_remitente_y_avisos()
    {
        DireccionCorreo::create(['direccion' => 'hola@empresa.cl']);

        $this->actingAs($this->agente)->get('/settings/canales/correo')->assertInertia(fn (Assert $p) => $p
            ->component('settings/canales/canal', shouldExist: false)
            ->has('correo.direcciones', 1)
            ->where('correo.direcciones.0.direccion', 'hola@empresa.cl')
            ->where('correo.direcciones.0.recibido', null)
            ->where('correo.avisos', ['asignacion' => true, 'mencion' => true, 'citas' => true])
            ->where('correo.puedeEditar', false));
    }

    public function test_el_admin_agrega_y_quita_direcciones_con_su_entrada()
    {
        $this->actingAs($this->admin)->post('/settings/canales/correo/direcciones', ['direccion' => 'Hola@Empresa.cl', 'nombre' => 'Soporte'])->assertRedirect();

        $d = DireccionCorreo::sole();
        $this->assertSame('hola@empresa.cl', $d->direccion);
        $this->assertStringEndsWith('@'.config('services.correo.dominio_entrada'), $d->entrada());

        $this->actingAs($this->admin)->post('/settings/canales/correo/direcciones', ['direccion' => 'hola@empresa.cl'])->assertSessionHasErrors('direccion');
        $this->actingAs($this->admin)->post('/settings/canales/correo/direcciones', ['direccion' => 'no es correo'])->assertSessionHasErrors('direccion');

        $this->actingAs($this->admin)->delete("/settings/canales/correo/direcciones/{$d->id}")->assertRedirect();
        $this->assertSame(0, DireccionCorreo::count());
    }

    public function test_un_agente_no_toca_direcciones_ni_remitente()
    {
        $d = DireccionCorreo::create(['direccion' => 'hola@empresa.cl']);

        $this->actingAs($this->agente)->post('/settings/canales/correo/direcciones', ['direccion' => 'otra@empresa.cl'])->assertForbidden();
        $this->actingAs($this->agente)->delete("/settings/canales/correo/direcciones/{$d->id}")->assertForbidden();
        $this->actingAs($this->agente)->patch('/settings/canales/correo/remitente', ['nombre' => 'X'])->assertForbidden();
        $this->assertSame(1, DireccionCorreo::count());
    }

    public function test_el_remitente_se_guarda()
    {
        $this->actingAs($this->admin)->patch('/settings/canales/correo/remitente', ['nombre' => 'Banquetería Andes', 'responder_a' => 'hola@andes.cl'])->assertRedirect();

        $this->assertSame(['nombre' => 'Banquetería Andes', 'responder_a' => 'hola@andes.cl'], Remitente::leer());
        $this->assertNotNull(Ajuste::leer(Remitente::AJUSTE));
    }

    public function test_cada_uno_cambia_sus_avisos()
    {
        $this->actingAs($this->agente)->patch('/settings/canales/correo/avisos', ['asignacion' => false, 'mencion' => true, 'citas' => true])->assertRedirect();

        $this->assertFalse($this->agente->fresh()->quiereAviso('asignacion'));
        $this->assertTrue($this->agente->fresh()->quiereAviso('mencion'));
        $this->assertTrue($this->admin->fresh()->quiereAviso('asignacion'));
    }

    public function test_al_asignar_le_llega_un_correo_a_quien_la_recibe()
    {
        Notification::fake();
        $c = Conversacion::factory()->create(['user_id' => null]);

        $this->actingAs($this->admin)->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => $this->agente->id]);
        Notification::assertSentTo($this->agente, ConversacionAsignada::class, fn ($n, array $canales) => $canales === ['mail']);

        // Tomársela uno mismo no avisa.
        $this->actingAs($this->admin)->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => $this->admin->id]);
        Notification::assertNotSentTo($this->admin, ConversacionAsignada::class);
    }

    public function test_con_el_aviso_apagado_no_sale_el_correo()
    {
        Notification::fake();
        $this->agente->forceFill(['avisos_correo' => ['asignacion' => false]])->save();
        $c = Conversacion::factory()->create(['user_id' => null]);

        $this->actingAs($this->admin)->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => $this->agente->id]);

        Notification::assertNotSentTo($this->agente, ConversacionAsignada::class);
    }

    public function test_una_mencion_en_nota_avisa_por_correo()
    {
        Notification::fake();
        $c = Conversacion::factory()->create();

        $this->actingAs($this->admin)->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => '@Camila Fuentes mira esto', 'privado' => true]);

        Notification::assertSentTo($this->agente, MencionEnNota::class, fn ($n, array $canales) => $canales === ['mail']);
        Notification::assertNotSentTo($this->admin, MencionEnNota::class);
    }
}
