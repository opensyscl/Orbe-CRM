<?php

namespace Tests\Feature;

use App\Enums\Prioridad;
use App\Events\BandejaCambio;
use App\Models\Conversacion;
use App\Models\RespuestaRapida;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DatosConversacionTest extends TestCase
{
    use RefreshDatabase;

    public function test_cambia_la_prioridad_y_la_quita()
    {
        $c = Conversacion::factory()->create(['prioridad' => null]);
        $this->actingAs(User::factory()->create());

        $this->patch("/conversaciones/{$c->id}/datos", ['prioridad' => 'urgente'])->assertRedirect();
        $this->assertSame(Prioridad::Urgente, $c->fresh()?->prioridad);

        $this->patch("/conversaciones/{$c->id}/datos", ['prioridad' => null]);
        $this->assertNull($c->fresh()?->prioridad);
    }

    public function test_las_etiquetas_se_limpian_y_no_se_repiten()
    {
        Event::fake([BandejaCambio::class]);
        $c = Conversacion::factory()->create(['etiquetas' => ['empresa']]);
        $this->actingAs(User::factory()->create());

        $this->patch("/conversaciones/{$c->id}/datos", ['etiquetas' => ['empresa', '  Coffee   Break ', 'EMPRESA', '']]);

        $this->assertSame(['empresa', 'coffee break'], $c->fresh()?->etiquetas);
        Event::assertDispatched(BandejaCambio::class, fn (BandejaCambio $e) => $e->tipo === 'datos');
    }

    public function test_cambiar_las_etiquetas_no_toca_la_prioridad()
    {
        $c = Conversacion::factory()->create(['prioridad' => Prioridad::Alta]);
        $this->actingAs(User::factory()->create());

        $this->patch("/conversaciones/{$c->id}/datos", ['etiquetas' => ['vip']]);

        $this->assertSame(Prioridad::Alta, $c->fresh()?->prioridad);
    }

    public function test_rechaza_datos_invalidos()
    {
        $c = Conversacion::factory()->create(['etiquetas' => []]);
        $this->actingAs(User::factory()->create());

        $this->patch("/conversaciones/{$c->id}/datos", ['prioridad' => 'altisima'])->assertSessionHasErrors('prioridad');
        $this->patch("/conversaciones/{$c->id}/datos", ['etiquetas' => [str_repeat('x', 31)]])->assertSessionHasErrors('etiquetas.0');
        $this->patch("/conversaciones/{$c->id}/datos", ['etiquetas' => array_map(fn ($i) => "e{$i}", range(1, 11))])->assertSessionHasErrors('etiquetas');
        $this->assertSame([], $c->fresh()?->etiquetas);
    }

    public function test_sin_sesion_no_cambia_nada()
    {
        $c = Conversacion::factory()->create(['prioridad' => null]);

        $this->patch("/conversaciones/{$c->id}/datos", ['prioridad' => 'alta'])->assertRedirect('/login');
        $this->assertNull($c->fresh()?->prioridad);
    }

    public function test_la_bandeja_trae_las_etiquetas_usadas()
    {
        Conversacion::factory()->create(['etiquetas' => ['vip', 'empresa']]);
        Conversacion::factory()->create(['etiquetas' => ['empresa']]);
        $this->actingAs(User::factory()->create());

        $this->get('/conversaciones')->assertInertia(fn (Assert $p) => $p->where('etiquetasUsadas', ['empresa', 'vip']));
    }

    public function test_la_bandeja_trae_las_respuestas_rapidas_por_atajo()
    {
        RespuestaRapida::create(['atajo' => 'saludo', 'texto' => 'Hola {nombre}']);
        RespuestaRapida::create(['atajo' => 'cotizacion', 'texto' => 'Necesito la fecha']);
        $this->actingAs(User::factory()->create());

        $this->get('/conversaciones')->assertInertia(fn (Assert $p) => $p
            ->where('respuestasRapidas.0.atajo', 'cotizacion')
            ->where('respuestasRapidas.1.texto', 'Hola {nombre}'));
    }
}
