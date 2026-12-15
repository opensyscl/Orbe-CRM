<?php

namespace Tests\Feature;

use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Etapa;
use App\Models\Negocio;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VentasTest extends TestCase
{
    use RefreshDatabase;

    private User $yo;

    protected function setUp(): void
    {
        parent::setUp();
        $this->yo = User::factory()->create();
    }

    private function etapa(string $nombre): Etapa
    {
        return Etapa::where('nombre', $nombre)->firstOrFail();
    }

    public function test_el_embudo_trae_sus_cinco_etapas_en_orden()
    {
        $this->actingAs($this->yo)->get('/ventas')
            ->assertOk()
            ->assertInertia(fn ($p) => $p->component('ventas')
                ->has('etapas', 5)
                ->where('etapas.0.nombre', 'Nuevo')
                ->where('etapas.3.desenlace', 'ganado')
                ->where('etapas.4.desenlace', 'perdido'));
    }

    public function test_crea_un_negocio_con_un_contacto_nuevo_y_queda_primero_en_la_etapa()
    {
        $viejo = Negocio::factory()->create();

        $this->actingAs($this->yo)->post('/ventas', ['titulo' => 'Matrimonio', 'monto' => 2500000, 'contacto_nuevo' => 'Pía Soto'])
            ->assertRedirect();

        $negocio = Negocio::where('titulo', 'Matrimonio')->firstOrFail();
        $this->assertSame('Pía Soto', $negocio->contacto->nombre);
        $this->assertSame($this->yo->id, $negocio->user_id);
        $this->assertSame('Nuevo', $negocio->etapa->nombre);
        $this->assertSame(0, $negocio->posicion);
        $this->assertSame(1, $viejo->fresh()->posicion);
        $this->assertSame(1, $negocio->movimientos()->count());
    }

    public function test_sin_contacto_no_se_crea()
    {
        $this->actingAs($this->yo)->post('/ventas', ['titulo' => 'Sin nadie'])
            ->assertSessionHasErrors(['contacto_id' => 'Elige un contacto o escribe uno nuevo.']);
    }

    public function test_desde_una_conversacion_queda_ligado_a_ella()
    {
        $contacto = Contacto::create(['nombre' => 'Diego']);
        $conversacion = Conversacion::create(['contacto_id' => $contacto->id, 'canal' => 'web']);

        $this->actingAs($this->yo)->get("/ventas?nuevo=1&conversacion={$conversacion->id}")
            ->assertInertia(fn ($p) => $p->where('nuevo.contacto.nombre', 'Diego')->where('nuevo.conversacionId', $conversacion->id));

        $this->actingAs($this->yo)->post('/ventas', ['titulo' => 'Cóctel', 'contacto_id' => $contacto->id, 'conversacion_id' => $conversacion->id]);
        $this->assertSame($conversacion->id, Negocio::firstOrFail()->conversacion_id);
    }

    public function test_mover_a_ganado_lo_cierra_y_volver_lo_reabre()
    {
        $negocio = Negocio::factory()->create();

        $this->actingAs($this->yo)->patch("/ventas/{$negocio->id}/etapa", ['etapa_id' => $this->etapa('Ganado')->id]);
        $this->assertNotNull($negocio->fresh()->cerrado_at);

        $this->actingAs($this->yo)->patch("/ventas/{$negocio->id}/etapa", ['etapa_id' => $this->etapa('Cotizado')->id]);
        $this->assertNull($negocio->fresh()->cerrado_at);
        $this->assertSame(['Ganado', 'Cotizado'], $negocio->movimientos()->with('a')->orderBy('id')->get()->map(fn ($m) => $m->a->nombre)->all());
    }

    public function test_perdido_guarda_el_motivo_y_al_salir_se_borra()
    {
        $negocio = Negocio::factory()->create();

        $this->actingAs($this->yo)->patch("/ventas/{$negocio->id}/etapa", ['etapa_id' => $this->etapa('Perdido')->id, 'motivo_perdida' => 'Precio']);
        $this->assertSame('Precio', $negocio->fresh()->motivo_perdida);

        $this->actingAs($this->yo)->patch("/ventas/{$negocio->id}/etapa", ['etapa_id' => $this->etapa('Nuevo')->id]);
        $this->assertNull($negocio->fresh()->motivo_perdida);
    }

    public function test_reordena_dentro_de_la_columna()
    {
        [$a, $b, $c] = collect(['A', 'B', 'C'])->map(fn ($t, $i) => Negocio::factory()->create(['titulo' => $t, 'posicion' => $i]))->all();

        $this->actingAs($this->yo)->patch("/ventas/{$c->id}/etapa", ['etapa_id' => $c->etapa_id, 'posicion' => 0]);

        $this->assertSame(['C', 'A', 'B'], Negocio::orderBy('posicion')->pluck('titulo')->all());
        $this->assertSame(0, $c->movimientos()->count());
    }

    public function test_edita_monto_responsable_y_notas()
    {
        $negocio = Negocio::factory()->create();

        $this->actingAs($this->yo)->patch("/ventas/{$negocio->id}", ['monto' => 990000, 'user_id' => $this->yo->id, 'notas' => 'Evento el 3 de marzo'])
            ->assertSessionHasNoErrors();

        $negocio->refresh();
        $this->assertSame(990000, $negocio->monto);
        $this->assertSame($this->yo->id, $negocio->user_id);
        $this->assertSame('Evento el 3 de marzo', $negocio->notas);
    }

    public function test_los_cerrados_hace_mas_de_30_dias_no_salen_en_el_tablero()
    {
        Negocio::factory()->create(['titulo' => 'Viejo', 'etapa_id' => $this->etapa('Ganado')->id, 'cerrado_at' => now()->subDays(40)]);
        Negocio::factory()->create(['titulo' => 'Reciente', 'etapa_id' => $this->etapa('Ganado')->id, 'cerrado_at' => now()->subDays(2)]);

        $this->actingAs($this->yo)->get('/ventas')
            ->assertInertia(fn ($p) => $p->has('etapas.3.negocios', 1)->where('etapas.3.negocios.0.titulo', 'Reciente'));
    }

    public function test_filtra_por_texto_y_por_mios()
    {
        Negocio::factory()->create(['titulo' => 'Matrimonio Soto', 'user_id' => $this->yo->id]);
        Negocio::factory()->create(['titulo' => 'Cóctel empresa']);

        $this->actingAs($this->yo)->get('/ventas?q=matri')->assertInertia(fn ($p) => $p->has('etapas.0.negocios', 1));
        $this->actingAs($this->yo)->get('/ventas?mios=1')->assertInertia(fn ($p) => $p->where('etapas.0.negocios.0.titulo', 'Matrimonio Soto')->has('etapas.0.negocios', 1));
    }

    public function test_el_detalle_trae_historial_y_se_puede_eliminar()
    {
        $negocio = Negocio::factory()->create();

        $this->actingAs($this->yo)->get("/ventas/{$negocio->id}")
            ->assertInertia(fn ($p) => $p->where('negocio.id', $negocio->id)->has('negocio.historial'));

        $this->actingAs($this->yo)->delete("/ventas/{$negocio->id}")->assertRedirect('/ventas');
        $this->assertModelMissing($negocio);
    }
}
