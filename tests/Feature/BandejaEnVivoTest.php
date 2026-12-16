<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Models\Conversacion;
use App\Models\User;
use App\Support\EmpresaActual;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class BandejaEnVivoTest extends TestCase
{
    use RefreshDatabase;

    public function test_cada_accion_avisa_a_la_bandeja_con_quien_la_hizo()
    {
        Event::fake([BandejaCambio::class]);
        $yo = User::factory()->create();
        $c = Conversacion::factory()->create();
        $this->actingAs($yo);

        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => 'hola']);
        $this->patch("/conversaciones/{$c->id}/estado", ['estado' => 'resuelta']);
        $this->patch("/conversaciones/{$c->id}/asignacion", ['user_id' => $yo->id]);

        foreach (['mensaje', 'estado', 'asignacion'] as $tipo) {
            Event::assertDispatched(
                BandejaCambio::class,
                fn (BandejaCambio $e) => $e->tipo === $tipo && $e->conversacionId === $c->id && $e->porUsuario === $yo->id,
            );
        }
    }

    public function test_el_evento_va_al_canal_privado_de_la_bandeja()
    {
        $c = Conversacion::factory()->create();
        $evento = new BandejaCambio($c->id, 'mensaje', 1);

        $this->assertSame("private-empresa.{$c->empresa_id}.bandeja", $evento->broadcastOn()->name);
        $this->assertSame('bandeja.cambio', $evento->broadcastAs());
    }

    public function test_sin_empresa_actual_el_evento_va_a_la_empresa_de_la_conversacion()
    {
        $c = Conversacion::factory()->create();
        $this->assertNotNull($c->empresa_id);

        // Así corren la consola (bandeja:simular) y los jobs: sin empresa en la petición.
        $evento = app(EmpresaActual::class)->en(null, fn () => new BandejaCambio($c->id, 'mensaje'));

        $this->assertSame("private-empresa.{$c->empresa_id}.bandeja", $evento->broadcastOn()->name);
    }

    public function test_simular_desde_la_consola_deja_el_mensaje_en_la_empresa_de_la_conversacion()
    {
        $c = Conversacion::factory()->create();

        app(EmpresaActual::class)->en(null, fn () => $this->artisan('bandeja:simular', ['conversacion' => $c->id, '--texto' => 'hola'])->assertSuccessful());

        $this->assertSame($c->empresa_id, $c->mensajes()->latest('id')->first()?->empresa_id);
    }

    public function test_simular_crea_un_mensaje_del_contacto_y_reabre_la_conversacion()
    {
        Event::fake([BandejaCambio::class]);
        $c = Conversacion::factory()->create(['estado' => EstadoConversacion::Resuelta, 'no_leidos' => 0]);

        $this->artisan('bandeja:simular', ['conversacion' => $c->id, '--texto' => '¿Siguen ahí?'])->assertSuccessful();

        $c->refresh();
        $mensaje = $c->mensajes()->latest('id')->first();
        $this->assertSame('¿Siguen ahí?', $mensaje?->cuerpo);
        $this->assertSame(AutorMensaje::Contacto, $mensaje->autor);
        $this->assertSame(EstadoConversacion::Abierta, $c->estado);
        $this->assertSame(1, $c->no_leidos);
        Event::assertDispatched(BandejaCambio::class, fn (BandejaCambio $e) => $e->conversacionId === $c->id && $e->porUsuario === null);
    }

    public function test_simular_avisa_si_no_existe_la_conversacion()
    {
        $this->artisan('bandeja:simular', ['conversacion' => 999])->assertFailed();
    }
}
