<?php

namespace Tests\Feature;

use App\Models\GrupoProfesional;
use App\Models\JornadaEspecial;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\User;
use App\Support\Reservas;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProfesionalesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai', 'name' => 'Josbert Hernández']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
    }

    /** @return list<array{dia: int, activo: bool, desde: string, hasta: string}> */
    private function semana(string $desde = '09:00', string $hasta = '18:00'): array
    {
        return array_map(fn (int $d) => ['dia' => $d, 'activo' => $d <= 5, 'desde' => $desde, 'hasta' => $hasta], range(1, 7));
    }

    public function test_apagado_no_abre_y_al_prenderlo_quien_lo_prende_es_el_primer_profesional()
    {
        $this->actingAs($this->admin)->get('/reservas/profesionales')->assertRedirect(route('empresa.edit'));
        $this->get('/conversaciones')->assertInertia(fn (Assert $p) => $p->where('modulos.reservas', false));

        $this->patch('/settings/empresa/modulos', ['reservas' => true])->assertSessionHasNoErrors();

        $this->get('/reservas/profesionales')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('reservas/profesionales', shouldExist: false)
            ->has('profesionales', 1)
            ->where('profesionales.0.nombre', 'Josbert Hernández')
            ->where('profesionales.0.user_id', $this->admin->id)
            ->has('profesionales.0.horario', 7)
            ->where('modulos.reservas', true));

        // Apagar y volver a prender no lo duplica.
        $this->patch('/settings/empresa/modulos', ['reservas' => false]);
        $this->patch('/settings/empresa/modulos', ['reservas' => true]);
        $this->assertSame(1, Profesional::query()->count());
    }

    public function test_el_admin_crea_edita_desactiva_y_elimina()
    {
        $this->actingAs($this->admin);
        Reservas::activar(true);
        $centro = GrupoProfesional::create(['nombre' => 'Sucursal Centro']);

        $this->post('/reservas/profesionales', [
            'nombre' => ' Camila Rojas ', 'cargo' => 'Estilista', 'correo' => 'camila@peluqueria.cl', 'grupo_id' => $centro->id,
            'user_id' => $this->agente->id, 'horario' => $this->semana(),
        ])->assertSessionHasNoErrors();

        $camila = Profesional::query()->sole();
        $this->assertSame('Camila Rojas', $camila->nombre);
        $this->assertSame('Sucursal Centro', $camila->grupo?->nombre);
        $this->assertSame($this->agente->id, $camila->user_id);
        $this->assertTrue($camila->activo);

        $semana = $this->semana('10:00', '19:00');
        $this->put("/reservas/profesionales/{$camila->id}", ['nombre' => 'Camila Rojas', 'grupo_id' => null, 'horario' => $semana])->assertSessionHasNoErrors();
        $camila->refresh();
        $this->assertNull($camila->grupo_id);
        $this->assertSame('10:00', $camila->horario[0]['desde']);

        $this->patch("/reservas/profesionales/{$camila->id}/estado", ['activo' => false]);
        $this->assertFalse($camila->fresh()->activo);

        $this->delete("/reservas/profesionales/{$camila->id}");
        $this->assertSame(0, Profesional::query()->count());
    }

    public function test_valida_el_horario_y_el_vinculo_con_el_equipo()
    {
        $this->actingAs($this->admin);
        Reservas::activar(true);

        $malo = $this->semana();
        $malo[0]['hasta'] = '08:00';
        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'horario' => $malo])->assertSessionHasErrors('horario.0.hasta');

        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'horario' => array_slice($this->semana(), 0, 3)])->assertSessionHasErrors('horario');

        $ajeno = User::factory()->create(['super_admin' => true]);
        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'user_id' => $ajeno->id, 'horario' => $this->semana()])->assertSessionHasErrors('user_id');
    }

    public function test_alguien_del_equipo_ve_pero_no_cambia()
    {
        $this->actingAs($this->admin);
        Reservas::activar(true, $this->admin);
        $p = Profesional::query()->sole();

        $this->actingAs($this->agente)->get('/reservas/profesionales')->assertOk();
        $this->post('/reservas/profesionales', ['nombre' => 'Ana', 'horario' => $this->semana()])->assertForbidden();
        $this->delete("/reservas/profesionales/{$p->id}")->assertForbidden();
        $this->patch('/settings/empresa/modulos', ['reservas' => false])->assertForbidden();
    }

    public function test_sin_agenda_en_el_plan_no_se_prende()
    {
        config(['planes.inicial' => 'gratis']);

        $this->actingAs($this->admin)->patch('/settings/empresa/modulos', ['reservas' => true])->assertSessionHasErrors('reservas');
        $this->assertFalse(Reservas::activo());
    }

    public function test_sube_cambia_y_quita_la_foto()
    {
        Storage::fake('public');
        $this->actingAs($this->admin);
        Reservas::activar(true);

        $this->post('/reservas/profesionales', [
            'nombre' => 'Camila Rojas', 'horario' => $this->semana(), 'foto' => UploadedFile::fake()->create('camila.jpg', 40, 'image/jpeg'),
        ])->assertSessionHasNoErrors();
        $camila = Profesional::query()->where('nombre', 'Camila Rojas')->firstOrFail();
        $primera = (string) $camila->foto;
        Storage::disk('public')->assertExists($primera);

        // Se edita con POST + `_method`, como lo manda el editor cuando trae archivo.
        $this->post("/reservas/profesionales/{$camila->id}", [
            '_method' => 'put', 'nombre' => 'Camila Rojas', 'horario' => $this->semana(), 'foto' => UploadedFile::fake()->create('otra.png', 40, 'image/png'),
        ])->assertSessionHasNoErrors();
        Storage::disk('public')->assertMissing($primera);
        Storage::disk('public')->assertExists((string) $camila->refresh()->foto);

        $this->get('/reservas/profesionales')->assertInertia(fn (Assert $p) => $p
            ->where('profesionales', fn ($lista) => collect($lista)->firstWhere('id', $camila->id)['foto_propia'] === true));

        $this->put("/reservas/profesionales/{$camila->id}", ['nombre' => 'Camila Rojas', 'horario' => $this->semana(), 'quitar_foto' => true])
            ->assertSessionHasNoErrors();
        $this->assertNull($camila->refresh()->foto);

        $this->post('/reservas/profesionales', [
            'nombre' => 'Otro', 'horario' => $this->semana(), 'foto' => UploadedFile::fake()->create('cv.pdf', 10, 'application/pdf'),
        ])->assertSessionHasErrors('foto');
    }

    public function test_le_crea_su_usuario_y_lo_vincula()
    {
        Notification::fake();
        $this->actingAs($this->admin);
        Reservas::activar(true);

        $this->post('/reservas/profesionales', [
            'nombre' => 'Camila Rojas', 'horario' => $this->semana(), 'en_linea' => false,
            'crear_usuario' => true, 'correo_usuario' => 'camila@fynup.cl', 'descripcion' => 'Colorista.',
        ])->assertSessionHasNoErrors();

        $camila = User::query()->where('email', 'camila@fynup.cl')->firstOrFail();
        $this->assertTrue($camila->hasRole('agente'));
        $p = Profesional::query()->where('nombre', 'Camila Rojas')->firstOrFail();
        $this->assertSame($camila->id, $p->user_id);
        $this->assertFalse($p->en_linea);
        $this->assertSame('Colorista.', $p->descripcion);

        // Con un correo que ya tiene usuario, pide elegirlo en la lista.
        $this->post('/reservas/profesionales', [
            'nombre' => 'Otra', 'horario' => $this->semana(), 'crear_usuario' => true, 'correo_usuario' => 'camila@fynup.cl',
        ])->assertSessionHasErrors('correo_usuario');
        $this->post('/reservas/profesionales', [
            'nombre' => 'Otra', 'horario' => $this->semana(), 'crear_usuario' => true,
        ])->assertSessionHasErrors('correo_usuario');
    }

    public function test_jornada_especial_se_guarda_reemplaza_y_quita()
    {
        $this->actingAs($this->admin);
        Reservas::activar(true);
        $p = Profesional::create(['nombre' => 'Camila Rojas', 'horario' => $this->semana()]);
        $dia = today()->addDays(3)->toDateString();

        $this->post("/reservas/profesionales/{$p->id}/jornadas", ['fecha' => $dia, 'atiende' => true, 'desde' => '10:00', 'hasta' => '14:00', 'nota' => 'Feriado'])
            ->assertSessionHasNoErrors();
        // El mismo día reemplaza, no duplica.
        $this->post("/reservas/profesionales/{$p->id}/jornadas", ['fecha' => $dia, 'atiende' => false])->assertSessionHasNoErrors();
        $this->assertSame(1, JornadaEspecial::query()->count());
        $this->assertFalse(JornadaEspecial::query()->firstOrFail()->atiende);

        $this->get('/reservas/profesionales')->assertInertia(fn (Assert $page) => $page
            ->where('profesionales', fn ($lista) => collect($lista)->firstWhere('id', $p->id)['jornadas'][0]['fecha'] === $dia));

        $this->post("/reservas/profesionales/{$p->id}/jornadas", ['fecha' => today()->subDay()->toDateString(), 'atiende' => false])
            ->assertSessionHasErrors('fecha');
        $this->post("/reservas/profesionales/{$p->id}/jornadas", ['fecha' => $dia, 'atiende' => true, 'desde' => '14:00', 'hasta' => '10:00'])
            ->assertSessionHasErrors('hasta');

        $jornada = JornadaEspecial::query()->firstOrFail();
        $this->delete("/reservas/profesionales/{$p->id}/jornadas/{$jornada->id}")->assertSessionHasNoErrors();
        $this->assertSame(0, JornadaEspecial::query()->count());

        // Un agente no la cambia.
        $this->actingAs($this->agente)->post("/reservas/profesionales/{$p->id}/jornadas", ['fecha' => $dia, 'atiende' => false])->assertForbidden();
    }

    public function test_elige_un_dibujo_como_avatar()
    {
        $this->actingAs($this->admin);
        Reservas::activar(true);
        $p = Profesional::create(['nombre' => 'Camila Rojas', 'horario' => $this->semana()]);

        $this->put("/reservas/profesionales/{$p->id}", ['nombre' => 'Camila Rojas', 'horario' => $this->semana(), 'dibujo' => 7])
            ->assertSessionHasNoErrors();
        $this->assertSame('/image/avatars/persona-7.png', $p->refresh()->foto_url);

        $this->put("/reservas/profesionales/{$p->id}", ['nombre' => 'Camila Rojas', 'horario' => $this->semana(), 'dibujo' => 16])
            ->assertSessionHasErrors('dibujo');
    }

    public function test_grupos_se_crean_arman_renombran_y_borran()
    {
        $this->actingAs($this->admin);
        Reservas::activar(true);
        $camila = Profesional::create(['nombre' => 'Camila Rojas', 'horario' => $this->semana()]);
        $pedro = Profesional::create(['nombre' => 'Pedro Soto', 'horario' => $this->semana()]);
        $local = Local::query()->sole(); // Lo crea Reservas::activar con el nombre de la empresa.

        $this->post('/reservas/grupos', ['nombre' => 'Sin local'])->assertSessionHasErrors('local_id');
        $this->post('/reservas/grupos', ['nombre' => ' Sucursal Centro ', 'local_id' => $local->id, 'profesionales' => [$camila->id, $pedro->id]])->assertSessionHasNoErrors();
        $centro = GrupoProfesional::query()->sole();
        $this->assertSame('Sucursal Centro', $centro->nombre);
        $this->assertSame($centro->id, $camila->refresh()->grupo_id);

        // Pedro se cambia a otro grupo; Camila queda sola en Centro.
        $this->post('/reservas/grupos', ['nombre' => 'Colorimetría', 'local_id' => $local->id, 'profesionales' => [$pedro->id]])->assertSessionHasNoErrors();
        $this->assertSame('Colorimetría', $pedro->refresh()->grupo?->nombre);
        $this->post('/reservas/grupos', ['nombre' => 'Sucursal Centro', 'local_id' => $local->id])->assertSessionHasErrors('nombre');

        // Renombrar y desmarcar: Camila queda sin grupo.
        $this->put("/reservas/grupos/{$centro->id}", ['nombre' => 'Centro', 'local_id' => $local->id, 'profesionales' => []])->assertSessionHasNoErrors();
        $this->assertSame('Centro', $centro->refresh()->nombre);
        $this->assertNull($camila->refresh()->grupo_id);

        // Un local nuevo se crea desde el mismo diálogo, y no se repite.
        $this->post('/reservas/grupos', ['nombre' => 'Providencia', 'local_id' => 'nuevo'])->assertSessionHasErrors('local_nombre');
        $this->post('/reservas/grupos', ['nombre' => 'Providencia', 'local_id' => 'nuevo', 'local_nombre' => $local->nombre])
            ->assertSessionHasErrors('local_nombre');
        $this->post('/reservas/grupos', ['nombre' => 'Providencia', 'local_id' => 'nuevo', 'local_nombre' => 'Sucursal Providencia'])
            ->assertSessionHasNoErrors();
        $this->assertSame('Sucursal Providencia', GrupoProfesional::query()->where('nombre', 'Providencia')->sole()->local?->nombre);

        $this->get('/reservas/profesionales')->assertInertia(fn (Assert $page) => $page->has('grupos', 3)->has('locales', 2));

        $this->delete("/reservas/grupos/{$centro->id}")->assertSessionHasNoErrors();
        $this->assertSame(2, GrupoProfesional::query()->count());

        $this->actingAs($this->agente)->post('/reservas/grupos', ['nombre' => 'Otro'])->assertForbidden();
    }
}
