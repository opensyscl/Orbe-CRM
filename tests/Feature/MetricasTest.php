<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Etapa;
use App\Models\Negocio;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MetricasTest extends TestCase
{
    use RefreshDatabase;

    private User $yo;

    protected function setUp(): void
    {
        parent::setUp();
        $this->yo = User::factory()->create(['name' => 'Ana Equipo']);
    }

    /** Una conversación con un mensaje del contacto y, si se pide, una respuesta a los $segundos. */
    private function conversacion(array $datos = [], ?int $responde = null, AutorMensaje $quien = AutorMensaje::Agente, string $hace = '-1 hour'): Conversacion
    {
        $inicio = now()->modify($hace);
        $c = (['contacto_id' => Contacto::create(['nombre' => 'Cliente'])->id, 'canal' => 'whatsapp', 'estado' => 'abierta']);
        $c = Conversacion::create($datos + $c);
        $c->forceFill(['created_at' => $inicio])->save();
        $c->mensajes()->forceCreate(['autor' => AutorMensaje::Contacto, 'cuerpo' => 'Hola', 'created_at' => $inicio]);
        if ($responde !== null) {
            $c->mensajes()->forceCreate(['autor' => $quien, 'cuerpo' => 'Hola, ¿en qué te ayudo?', 'created_at' => $inicio->copy()->addSeconds($responde)]);
        }

        return $c;
    }

    private function tarjeta(string $id): array
    {
        $tarjetas = $this->actingAs($this->yo)->get('/inicio')->viewData('page')['props']['metricas']['7'];

        return collect($tarjetas)->firstWhere('id', $id);
    }

    public function test_cuenta_las_conversaciones_de_la_semana_y_las_de_la_anterior()
    {
        $this->conversacion();
        $this->conversacion();
        $this->conversacion(hace: '-10 days');

        $tarjeta = $this->tarjeta('conversaciones');
        $this->assertSame('2', $tarjeta['valor']);
        $this->assertSame('1 la semana pasada', $tarjeta['previo']);
        $this->assertCount(7, $tarjeta['barras']);
    }

    public function test_el_tiempo_de_respuesta_es_la_mediana_de_la_primera_respuesta()
    {
        $this->conversacion(responde: 60);
        $this->conversacion(responde: 120);
        $this->conversacion(responde: 3000);
        $this->conversacion();

        $this->assertSame('2 min', $this->tarjeta('respuesta')['valor']);
    }

    public function test_las_notas_privadas_no_cuentan_como_respuesta()
    {
        $c = $this->conversacion();
        $c->mensajes()->forceCreate(['autor' => AutorMensaje::Agente, 'cuerpo' => 'nota', 'privado' => true, 'created_at' => now()]);

        $this->assertSame('—', $this->tarjeta('respuesta')['valor']);
    }

    public function test_sin_el_equipo_cuenta_las_resueltas_que_solo_respondio_el_bot()
    {
        $this->conversacion(['estado' => 'resuelta', 'resuelta_at' => now()], responde: 5, quien: AutorMensaje::Bot);
        $this->conversacion(['estado' => 'resuelta', 'resuelta_at' => now()], responde: 5);

        $this->assertSame('50 %', $this->tarjeta('sin-equipo')['valor']);
        $this->actingAs($this->yo)->get('/informes?dias=7')
            ->assertInertia(fn ($p) => $p->where('tarjetas.3.id', 'resueltas')->where('tarjetas.3.valor', '2'));
    }

    public function test_resolver_marca_la_fecha_y_reabrir_la_borra()
    {
        $c = $this->conversacion();
        $this->actingAs($this->yo)->patch("/conversaciones/{$c->id}/estado", ['estado' => 'resuelta']);
        $this->assertNotNull($c->fresh()->resuelta_at);

        $this->actingAs($this->yo)->patch("/conversaciones/{$c->id}/estado", ['estado' => 'abierta']);
        $this->assertNull($c->fresh()->resuelta_at);
    }

    public function test_para_ti_ahora_trae_tus_conversaciones_que_esperan_respuesta()
    {
        $espera = $this->conversacion(['user_id' => $this->yo->id]);
        $this->conversacion(['user_id' => $this->yo->id], responde: 30);
        $this->conversacion();

        $pendientes = $this->actingAs($this->yo)->get('/inicio')->viewData('page')['props']['pendientes'];
        $this->assertSame([$espera->id], array_column($pendientes, 'id'));
    }

    public function test_informes_reparte_por_canal_persona_y_etiqueta()
    {
        $this->conversacion(['user_id' => $this->yo->id, 'etiquetas' => ['matrimonio']], responde: 60);
        $this->conversacion(['canal' => 'web', 'etiquetas' => ['matrimonio', 'empresa']]);

        $this->actingAs($this->yo)->get('/informes?dias=7')
            ->assertOk()
            ->assertInertia(fn ($p) => $p->component('informes')
                ->where('rango', 7)
                ->count('dias', 7)
                ->where('canales.0.conversaciones', 1)
                ->where('personas.0.nombre', 'Ana Equipo')
                ->where('personas.0.respuesta', 60)
                ->where('personas.1.nombre', 'Sin asignar')
                ->where('etiquetas.0', ['etiqueta' => 'matrimonio', 'conversaciones' => 2]));
    }

    public function test_un_rango_raro_cae_en_30_dias()
    {
        $this->actingAs($this->yo)->get('/informes?dias=5')->assertInertia(fn ($p) => $p->where('rango', 30)->count('dias', 30));
    }

    public function test_ganados_suma_los_negocios_cerrados_en_ganado_en_el_rango()
    {
        $ganado = Etapa::where('desenlace', 'ganado')->firstOrFail();
        Negocio::factory()->create(['monto' => 1000000, 'etapa_id' => $ganado->id, 'cerrado_at' => now()->subDay()]);
        Negocio::factory()->create(['monto' => 500000, 'etapa_id' => $ganado->id, 'cerrado_at' => now()->subDays(9)]);
        Negocio::factory()->create(['monto' => 700000]);

        $tarjeta = $this->tarjeta('ganados');
        $this->assertSame('$1.000.000', $tarjeta['valor']);
        $this->assertSame('1 negocio', $tarjeta['sub']);
        $this->assertSame('$500.000 la semana pasada', $tarjeta['previo']);
    }
}
