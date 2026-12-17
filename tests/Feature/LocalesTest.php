<?php

namespace Tests\Feature;

use App\Models\GrupoProfesional;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\User;
use App\Support\Reservas;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LocalesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['name' => 'Josbert Hernández']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
        $this->actingAs($this->admin);
        Reservas::activar(true, $this->admin);
    }

    /** @return array<string, mixed> */
    private function datos(array $cambios = []): array
    {
        return [
            'nombre' => 'Sucursal Providencia',
            'direccion' => 'Av. Providencia 1234, Providencia',
            'direccion_extra' => 'Oficina 101',
            'zona_horaria' => 'America/Santiago',
            'telefono' => '+56 2 2345 6789',
            'whatsapp' => true,
            'correo' => 'providencia@fynup.cl',
            'en_linea' => true,
            'a_domicilio' => false,
            'descripcion' => 'Corte y color.',
            'horario' => array_map(fn (int $d) => ['dia' => $d, 'activo' => $d <= 6, 'desde' => '09:00', 'hasta' => '20:00'], range(1, 7)),
            ...$cambios,
        ];
    }

    public function test_al_prender_reservas_hay_un_local_y_el_primer_profesional_queda_en_el()
    {
        $local = Local::query()->sole();
        $this->assertSame($local->id, Profesional::query()->sole()->local_id);

        $this->get('/reservas/locales')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('reservas/locales', shouldExist: false)
            ->has('locales', 1)
            ->where('locales.0.profesionales_count', 1)
            ->has('locales.0.horario', 7)
            ->where('locales.0.direccion', null));
    }

    public function test_crea_y_edita_un_local_con_portada()
    {
        Storage::fake('public');
        $this->post('/reservas/locales', $this->datos(['portada' => UploadedFile::fake()->create('portada.jpg', 300, 'image/jpeg')]))
            ->assertSessionHasNoErrors();

        $local = Local::query()->where('nombre', 'Sucursal Providencia')->sole();
        $this->assertTrue($local->whatsapp);
        $this->assertSame('Oficina 101', $local->direccion_extra);
        $this->assertFalse($local->horario[6]['activo']);
        Storage::disk('public')->assertExists($local->portada);

        $this->post("/reservas/locales/{$local->id}", $this->datos(['_method' => 'put', 'nombre' => 'Providencia', 'quitar_portada' => true]))
            ->assertSessionHasNoErrors();
        $this->assertSame('Providencia', $local->refresh()->nombre);
        $this->assertNull($local->portada);
    }

    public function test_pide_lo_obligatorio_y_no_repite_nombre()
    {
        $this->post('/reservas/locales', $this->datos(['direccion' => '', 'telefono' => '', 'correo' => 'no-es-correo']))
            ->assertSessionHasErrors(['direccion', 'telefono', 'correo']);

        $primero = Local::query()->sole();
        $this->post('/reservas/locales', $this->datos(['nombre' => $primero->nombre]))->assertSessionHasErrors('nombre');

        $horario = $this->datos()['horario'];
        $horario[0]['hasta'] = '08:00';
        $this->post('/reservas/locales', $this->datos(['horario' => $horario]))->assertSessionHasErrors('horario.0.hasta');
    }

    public function test_jornada_especial_desactivar_y_eliminar()
    {
        $primero = Local::query()->sole();
        $this->post('/reservas/locales', $this->datos())->assertSessionHasNoErrors();
        $otro = Local::query()->where('nombre', 'Sucursal Providencia')->sole();

        $fecha = today()->addWeek()->toDateString();
        $this->post("/reservas/locales/{$otro->id}/jornadas", ['fecha' => $fecha, 'atiende' => false, 'nota' => 'Inventario'])
            ->assertSessionHasNoErrors();
        $jornada = $otro->jornadas()->sole();
        $this->assertFalse($jornada->atiende);
        $this->assertNull($jornada->profesional_id);
        $this->delete("/reservas/locales/{$otro->id}/jornadas/{$jornada->id}")->assertSessionHasNoErrors();
        $this->assertSame(0, $otro->jornadas()->count());

        $this->patch("/reservas/locales/{$otro->id}/estado", ['activo' => false])->assertSessionHasNoErrors();
        $this->patch("/reservas/locales/{$primero->id}/estado", ['activo' => false])->assertSessionHasErrors('activo');

        // Al borrarlo, sus grupos quedan sin local.
        $grupo = GrupoProfesional::create(['nombre' => 'Color', 'local_id' => $otro->id]);
        $this->delete("/reservas/locales/{$otro->id}")->assertSessionHasNoErrors();
        $this->assertNull($grupo->refresh()->local_id);
        $this->delete("/reservas/locales/{$primero->id}")->assertSessionHasErrors('local');
    }

    public function test_el_profesional_elige_su_local()
    {
        $this->post('/reservas/locales', $this->datos())->assertSessionHasNoErrors();
        $otro = Local::query()->where('nombre', 'Sucursal Providencia')->sole();
        $p = Profesional::query()->sole();

        $this->put("/reservas/profesionales/{$p->id}", [
            'nombre' => $p->nombre,
            'local_id' => $otro->id,
            'horario' => $this->datos()['horario'],
        ])->assertSessionHasNoErrors();
        $this->assertSame($otro->id, $p->refresh()->local_id);
    }

    public function test_el_agente_solo_mira()
    {
        $this->actingAs($this->agente)->get('/reservas/locales')->assertOk();
        $this->post('/reservas/locales', $this->datos())->assertForbidden();
    }

    public function test_no_pasa_del_tope_de_locales_del_plan()
    {
        config(['planes.planes.empresa.limites.locales' => 1]);

        $this->get('/reservas/locales')->assertInertia(fn (Assert $p) => $p->where('tope.limite', 1));
        $this->post('/reservas/locales', $this->datos())->assertSessionHasErrors('plan');
        $this->post('/reservas/grupos', ['nombre' => 'Color', 'local_id' => 'nuevo', 'local_nombre' => 'Sucursal Ñuñoa'])
            ->assertSessionHasErrors('local_id');
        $this->assertSame(1, Local::query()->count());

        config(['planes.planes.empresa.limites.locales' => 2]);
        $this->get('/reservas/locales')->assertInertia(fn (Assert $p) => $p->where('tope', null));
        $this->post('/reservas/locales', $this->datos())->assertSessionHasNoErrors();
    }

    public function test_el_horario_del_profesional_no_sale_del_local()
    {
        $local = Local::query()->sole();
        $local->update(['horario' => $this->datos()['horario']]); // lunes a sábado, 9 a 20
        $semana = fn (array $cambios = []) => array_replace(
            array_map(fn (int $d) => ['dia' => $d, 'activo' => $d <= 5, 'desde' => '10:00', 'hasta' => '18:00'], range(1, 7)),
            $cambios,
        );

        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'local_id' => $local->id, 'horario' => $semana([6 => ['dia' => 7, 'activo' => true, 'desde' => '10:00', 'hasta' => '14:00']])])
            ->assertSessionHasErrors('horario.6.activo');
        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'local_id' => $local->id, 'horario' => $semana([0 => ['dia' => 1, 'activo' => true, 'desde' => '08:00', 'hasta' => '18:00']])])
            ->assertSessionHasErrors('horario.0.hasta');
        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'local_id' => $local->id, 'horario' => $semana()])->assertSessionHasNoErrors();
    }

    public function test_sugiere_direcciones()
    {
        Http::fake(['photon.komoot.io/*' => Http::response(['features' => [
            ['properties' => ['street' => 'Avenida Providencia', 'housenumber' => '1234', 'city' => 'Providencia', 'state' => 'Región Metropolitana de Santiago', 'country' => 'Chile']],
            ['properties' => ['name' => 'Costanera Center', 'city' => 'Providencia', 'country' => 'Chile']],
            ['properties' => ['city' => 'Santiago']],
        ]])]);

        $this->getJson('/reservas/locales/direcciones?q=Providencia 1234')->assertOk()->assertExactJson([
            'Avenida Providencia 1234, Providencia, Región Metropolitana de Santiago, Chile',
            'Costanera Center, Providencia, Chile',
        ]);
        $this->getJson('/reservas/locales/direcciones?q=Av')->assertOk()->assertExactJson([]);
    }
}
