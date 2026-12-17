<?php

namespace Tests\Feature;

use App\Models\CategoriaServicio;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\Recurso;
use App\Models\Servicio;
use App\Models\User;
use App\Support\Reservas;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ServiciosTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['name' => 'Josbert Hernández']);
        $this->seed(RolesSeeder::class);
        $this->actingAs($this->admin);
        Reservas::activar(true, $this->admin);
    }

    /** @return array<string, mixed> */
    private function datos(array $cambios = []): array
    {
        return [
            'tipo' => 'servicio',
            'nombre' => 'Corte de cabello',
            'precio' => 15000,
            'duracion' => 60,
            'categoria_id' => 'nueva',
            'categoria_nombre' => 'Corte',
            'profesionales' => [Profesional::query()->value('id')],
            'pago' => 'no',
            'comision_tipo' => '%',
            ...$cambios,
        ];
    }

    public function test_crea_un_servicio_con_su_categoria_nueva_e_imagenes()
    {
        Storage::fake('public');
        $this->post('/reservas/servicios', $this->datos(['imagenes' => [
            UploadedFile::fake()->create('a.jpg', 100, 'image/jpeg'), UploadedFile::fake()->create('b.png', 100, 'image/png'),
        ]]))->assertSessionHasNoErrors();

        $s = Servicio::query()->sole();
        $this->assertSame('Corte', $s->categoria->nombre);
        $this->assertSame(15000, $s->precio);
        $this->assertCount(1, $s->profesionales);
        $this->assertCount(2, $s->imagenes);
        Storage::disk('public')->assertExists($s->imagenes);

        $this->get('/reservas/servicios')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('reservas/servicios')
            ->has('categorias', 1)
            ->where('servicios.0.nombre', 'Corte de cabello')
            ->has('servicios.0.imagenes', 2)
            ->has('profesionales', 1));
    }

    public function test_edita_quita_una_imagen_y_valida()
    {
        Storage::fake('public');
        $this->post('/reservas/servicios', $this->datos(['imagenes' => [
            UploadedFile::fake()->create('a.jpg', 100, 'image/jpeg'), UploadedFile::fake()->create('b.jpg', 100, 'image/jpeg'),
        ]]));
        $s = Servicio::query()->sole();
        [$queda, $sale] = $s->imagenes;

        $this->post("/reservas/servicios/{$s->id}", $this->datos([
            '_method' => 'put', 'categoria_id' => $s->categoria_id, 'nombre' => 'Corte y lavado', 'pago' => 'abono', 'abono' => 5000,
            'mantener' => [$queda], 'profesionales' => [],
        ]))->assertSessionHasNoErrors();
        $s->refresh();
        $this->assertSame([$queda], $s->imagenes);
        Storage::disk('public')->assertMissing($sale);
        $this->assertSame(5000, $s->abono);
        $this->assertCount(0, $s->profesionales);

        $this->put("/reservas/servicios/{$s->id}", $this->datos(['categoria_id' => $s->categoria_id, 'pago' => 'abono', 'abono' => 20000]))
            ->assertSessionHasErrors('abono');
        $this->put("/reservas/servicios/{$s->id}", $this->datos(['categoria_id' => $s->categoria_id, 'duracion' => 2]))
            ->assertSessionHasErrors('duracion');
        $this->put("/reservas/servicios/{$s->id}", $this->datos(['categoria_id' => $s->categoria_id, 'comision' => 150]))
            ->assertSessionHasErrors('comision');
        $this->put("/reservas/servicios/{$s->id}", $this->datos(['categoria_nombre' => 'Corte']))->assertSessionHasErrors('categoria_nombre');
    }

    public function test_categorias_se_crean_renombran_y_solo_se_borran_vacias()
    {
        $this->post('/reservas/categorias-servicios', ['nombre' => 'Color'])->assertSessionHasNoErrors();
        $this->post('/reservas/categorias-servicios', ['nombre' => 'Color'])->assertSessionHasErrors('nombre');
        $color = CategoriaServicio::query()->sole();
        $this->put("/reservas/categorias-servicios/{$color->id}", ['nombre' => 'Color y mechas'])->assertSessionHasNoErrors();
        $this->assertSame('Color y mechas', $color->fresh()->nombre);

        $this->post('/reservas/servicios', $this->datos(['categoria_id' => $color->id]));
        $this->delete("/reservas/categorias-servicios/{$color->id}")->assertSessionHasErrors('categoria');
        Servicio::query()->sole()->delete();
        $this->delete("/reservas/categorias-servicios/{$color->id}")->assertSessionHasNoErrors();
        $this->assertDatabaseCount('categorias_servicios', 0);
    }

    public function test_desactiva_elimina_y_descarga()
    {
        $this->post('/reservas/servicios', $this->datos());
        $s = Servicio::query()->sole();

        $this->patch("/reservas/servicios/{$s->id}/estado", ['activo' => false]);
        $this->assertFalse($s->fresh()->activo);

        $csv = $this->get('/reservas/servicios/descargar')->assertOk()->streamedContent();
        $this->assertStringContainsString('Corte;Servicio;"Corte de cabello";15000;60;Inactivo', $csv);

        $this->delete("/reservas/servicios/{$s->id}")->assertSessionHasNoErrors();
        $this->assertDatabaseCount('servicios', 0);
    }

    public function test_el_agente_solo_mira()
    {
        $agente = User::factory()->create();
        $this->actingAs($agente)->get('/reservas/servicios')->assertOk();
        $this->post('/reservas/servicios', $this->datos())->assertForbidden();
        $this->post('/reservas/categorias-servicios', ['nombre' => 'Color'])->assertForbidden();
    }

    /** Crea un servicio normal en la categoría Corte y lo devuelve. */
    private function servicio(string $nombre, int $precio, int $duracion): Servicio
    {
        $categoria = CategoriaServicio::query()->value('id');
        $this->post('/reservas/servicios', $this->datos([
            'nombre' => $nombre, 'precio' => $precio, 'duracion' => $duracion,
            ...($categoria ? ['categoria_id' => $categoria] : []),
        ]))->assertSessionHasNoErrors();

        return Servicio::query()->where('nombre', $nombre)->sole();
    }

    public function test_el_paquete_suma_precios_y_duraciones_y_no_acepta_clases()
    {
        $corte = $this->servicio('Corte', 15000, 60);
        $color = $this->servicio('Color', 30000, 90);
        $paquete = fn (array $c = []) => $this->datos([
            'tipo' => 'paquete', 'nombre' => 'Corte y color', 'precio' => null, 'duracion' => null,
            'categoria_id' => $corte->categoria_id, 'paquete_modo' => 'secuencial',
            'incluidos' => [['servicio_id' => $corte->id, 'precio' => 12000], ['servicio_id' => $color->id, 'precio' => 25000]],
            ...$c,
        ]);

        $this->post('/reservas/servicios', $paquete())->assertSessionHasNoErrors();
        $p = Servicio::query()->where('tipo', 'paquete')->sole();
        $this->assertSame(37000, $p->precio);
        $this->assertSame(150, $p->duracion);
        $this->assertSame([12000, 25000], $p->incluidos->pluck('pivot.precio')->map(fn ($x) => (int) $x)->all());

        $this->put("/reservas/servicios/{$p->id}", $paquete(['paquete_modo' => 'paralelo']))->assertSessionHasNoErrors();
        $this->assertSame(90, $p->fresh()->duracion);

        // Un servicio que está en un paquete no se borra.
        $this->delete("/reservas/servicios/{$corte->id}")->assertSessionHasErrors('servicio');

        $this->post('/reservas/servicios', $this->datos([
            'tipo' => 'clase', 'nombre' => 'Yoga', 'capacidad' => 10, 'categoria_id' => $corte->categoria_id,
        ]))->assertSessionHasNoErrors();
        $yoga = Servicio::query()->where('tipo', 'clase')->sole();
        $this->post('/reservas/servicios', $paquete(['nombre' => 'Otro', 'incluidos' => [
            ['servicio_id' => $corte->id, 'precio' => 1], ['servicio_id' => $yoga->id, 'precio' => 1],
        ]]))->assertSessionHasErrors('incluidos.1.servicio_id');
        $this->post('/reservas/servicios', $paquete(['nombre' => 'Solo uno', 'incluidos' => [['servicio_id' => $corte->id, 'precio' => 1]]]))
            ->assertSessionHasErrors('incluidos');
    }

    public function test_clase_con_cupos_y_horario_y_servicio_con_sesiones()
    {
        $prof = Profesional::query()->value('id');
        $this->post('/reservas/servicios', $this->datos([
            'tipo' => 'clase', 'nombre' => 'Spinning', 'capacidad' => 12,
            'horario_clase' => [
                ['dia' => 3, 'hora' => '19:00', 'profesional_id' => $prof],
                ['dia' => 1, 'hora' => '08:30', 'profesional_id' => 999999],
                ['dia' => 1, 'hora' => '08:30', 'profesional_id' => null],
            ],
            'restriccion' => 'rango', 'restriccion_datos' => [],
        ]))->assertSessionHasNoErrors();
        $clase = Servicio::query()->sole();
        $this->assertSame(12, $clase->capacidad);
        // Ordenado, sin repetidos y sin profesionales ajenos; la clase ya tiene su horario, no lleva restricción.
        $this->assertSame([
            ['dia' => 1, 'hora' => '08:30', 'profesional_id' => null],
            ['dia' => 3, 'hora' => '19:00', 'profesional_id' => $prof],
        ], $clase->horario_clase);
        $this->assertSame('ninguna', $clase->restriccion);

        $this->post('/reservas/servicios', $this->datos(['tipo' => 'clase', 'nombre' => 'Yoga', 'capacidad' => 1]))
            ->assertSessionHasErrors('capacidad');
        $this->post('/reservas/servicios', $this->datos(['tipo' => 'clase', 'nombre' => 'Yoga', 'capacidad' => 5,
            'horario_clase' => [['dia' => 8, 'hora' => '25:00']]]))->assertSessionHasErrors(['horario_clase.0.dia', 'horario_clase.0.hora']);

        $this->post('/reservas/servicios', $this->datos([
            'tipo' => 'sesiones', 'nombre' => 'Kinesiología', 'sesiones' => 6, 'categoria_id' => $clase->categoria_id,
        ]))->assertSessionHasNoErrors();
        $this->assertSame(6, Servicio::query()->where('tipo', 'sesiones')->sole()->sesiones);
        $this->post('/reservas/servicios', $this->datos(['tipo' => 'sesiones', 'nombre' => 'Una', 'sesiones' => 1, 'categoria_id' => $clase->categoria_id]))
            ->assertSessionHasErrors('sesiones');
    }

    public function test_horario_especial_del_servicio_por_dia()
    {
        $this->post('/reservas/servicios', $this->datos([
            'restriccion' => 'horas', 'restriccion_datos' => ['horas' => ['18:30', '14:30', '18:30'], 'dias' => [5, 1, 1]],
        ]))->assertSessionHasNoErrors();
        $s = Servicio::query()->sole();
        $this->assertSame(['horas' => ['14:30', '18:30'], 'dias' => [1, 5]], $s->restriccion_datos);

        $semana = fn (array $cambios = []) => array_map(fn (int $d) => [
            'dia' => $d, 'activo' => $d <= 5, 'desde' => '09:00', 'hasta' => '13:00', ...($cambios[$d] ?? []),
        ], range(1, 7));
        $base = ['categoria_id' => $s->categoria_id, 'restriccion' => 'rango'];
        $this->put("/reservas/servicios/{$s->id}", $this->datos([...$base, 'restriccion_datos' => ['semana' => $semana([2 => ['hasta' => '08:00']])]]))
            ->assertSessionHasErrors('restriccion_datos.semana.1.hasta');
        $this->put("/reservas/servicios/{$s->id}", $this->datos([...$base,
            'restriccion_datos' => ['semana' => array_map(fn ($d) => [...$d, 'activo' => false], $semana())]]))
            ->assertSessionHasErrors('restriccion_datos.semana');
        $this->put("/reservas/servicios/{$s->id}", $this->datos(['categoria_id' => $s->categoria_id, 'restriccion' => 'horas',
            'restriccion_datos' => ['horas' => ['10:00'], 'dias' => []]]))->assertSessionHasErrors('restriccion_datos.dias');

        $this->put("/reservas/servicios/{$s->id}", $this->datos([...$base,
            'restriccion_datos' => ['semana' => $semana([6 => ['activo' => true, 'hasta' => '18:00']])]]))->assertSessionHasNoErrors();
        $guardada = $s->fresh()->restriccion_datos['semana'];
        $this->assertCount(7, $guardada);
        $this->assertSame(['dia' => 6, 'activo' => true, 'desde' => '09:00', 'hasta' => '18:00'], $guardada[5]);
        $this->assertFalse($guardada[6]['activo']);
    }

    public function test_las_categorias_suben_y_bajan()
    {
        foreach (['Corte', 'Color', 'Manicure'] as $n) {
            $this->post('/reservas/categorias-servicios', ['nombre' => $n]);
        }
        $orden = fn () => CategoriaServicio::query()->orderBy('orden')->pluck('nombre')->all();
        $manicure = CategoriaServicio::query()->where('nombre', 'Manicure')->sole();

        $this->patch("/reservas/categorias-servicios/{$manicure->id}/mover", ['direccion' => 'arriba'])->assertSessionHasNoErrors();
        $this->assertSame(['Corte', 'Manicure', 'Color'], $orden());
        $this->patch("/reservas/categorias-servicios/{$manicure->id}/mover", ['direccion' => 'arriba']);
        $this->patch("/reservas/categorias-servicios/{$manicure->id}/mover", ['direccion' => 'arriba']);
        $this->assertSame(['Manicure', 'Corte', 'Color'], $orden());
        $this->patch("/reservas/categorias-servicios/{$manicure->id}/mover", ['direccion' => 'al-lado'])->assertSessionHasErrors('direccion');

        // Al soltar una arrastrada llega el orden completo; los ids ajenos se ignoran.
        $ids = CategoriaServicio::query()->orderBy('orden')->pluck('id', 'nombre');
        $this->put('/reservas/categorias-servicios/orden', ['ids' => [$ids['Color'], 999999, $ids['Manicure']]])->assertSessionHasNoErrors();
        $this->assertSame(['Color', 'Manicure', 'Corte'], $orden());
    }

    public function test_carga_masiva_de_precios()
    {
        $corte = $this->servicio('Corte', 15000, 60);
        $color = $this->servicio('Color', 30000, 90);

        $plantilla = $this->get('/reservas/servicios/precios')->assertOk()->streamedContent();
        $this->assertStringContainsString('ID;Categoría;Servicio;"Precio actual";"Precio nuevo"', $plantilla);
        $this->assertStringContainsString("{$corte->id};Corte;Corte;15000;", $plantilla);

        $csv = "\xEF\xBB\xBFID;Categoría;Servicio;Precio actual;Precio nuevo\n{$corte->id};Corte;Corte;15000;18.000\n{$color->id};Corte;Color;30000;\n999999;X;Ajeno;1;500\n";
        $this->post('/reservas/servicios/precios', ['archivo' => UploadedFile::fake()->createWithContent('precios.csv', $csv)])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('estado', 'Cambió 1 precio. No se leyeron las filas 4.');
        $this->assertSame(18000, $corte->fresh()->precio);
        $this->assertSame(30000, $color->fresh()->precio);

        $this->post('/reservas/servicios/precios', ['archivo' => UploadedFile::fake()->createWithContent('precios.csv', "ID;a;b;c;d\n999;X;Y;1;abc\n")])
            ->assertSessionHasErrors('archivo');
    }

    public function test_recursos_se_crean_se_piden_en_el_servicio_y_el_agente_no_los_toca()
    {
        $local = Local::query()->value('id');
        $this->post('/reservas/recursos', ['nombre' => 'Camilla', 'local_id' => $local, 'cantidad' => 2])->assertSessionHasNoErrors();
        $this->post('/reservas/recursos', ['nombre' => 'Camilla', 'local_id' => $local, 'cantidad' => 1])->assertSessionHasErrors('nombre');
        $this->post('/reservas/recursos', ['nombre' => 'Box', 'cantidad' => 0])->assertSessionHasErrors('cantidad');
        $camilla = Recurso::query()->sole();

        $this->post('/reservas/servicios', $this->datos(['nombre' => 'Masaje', 'recursos' => [$camilla->id]]))->assertSessionHasNoErrors();
        $this->assertSame([$camilla->id], Servicio::query()->sole()->recursos->pluck('id')->all());

        $this->get('/reservas/recursos')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('reservas/recursos')
            ->where('recursos.0.nombre', 'Camilla')
            ->where('recursos.0.cantidad', 2)
            ->where('recursos.0.servicios', ['Masaje']));

        $this->put("/reservas/recursos/{$camilla->id}", ['nombre' => 'Camilla doble', 'local_id' => $local, 'cantidad' => 3])->assertSessionHasNoErrors();
        $this->patch("/reservas/recursos/{$camilla->id}/estado", ['activo' => false]);
        $this->assertFalse($camilla->fresh()->activo);

        $agente = User::factory()->create();
        $this->actingAs($agente)->get('/reservas/recursos')->assertOk();
        $this->post('/reservas/recursos', ['nombre' => 'Sillón', 'cantidad' => 1])->assertForbidden();
        $this->delete("/reservas/recursos/{$camilla->id}")->assertForbidden();

        $this->actingAs($this->admin)->delete("/reservas/recursos/{$camilla->id}")->assertSessionHasNoErrors();
        $this->assertCount(0, Servicio::query()->sole()->recursos);
    }
}
