<?php

namespace Tests\Feature;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\CategoriaServicio;
use App\Models\Contacto;
use App\Models\JornadaEspecial;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\Recurso;
use App\Models\Servicio;
use App\Models\User;
use App\Support\Reservas;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CitasTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Profesional $ana;

    private Contacto $cliente;

    protected function setUp(): void
    {
        parent::setUp();
        // Lunes 21 de diciembre, 8 de la mañana.
        Carbon::setTestNow(Carbon::create(2026, 12, 21, 8, 0, 0, config('app.timezone')));
        $this->admin = User::factory()->create(['name' => 'Ana Rojas']);
        $this->seed(RolesSeeder::class);
        $this->actingAs($this->admin);
        Reservas::activar(true, $this->admin);
        // De lunes a viernes, de 9 a 13.
        $this->ana = Profesional::query()->sole();
        $this->ana->update(['horario' => $this->semana('09:00', '13:00')]);
        $this->cliente = Contacto::factory()->create(['nombre' => 'Camila Soto']);
    }

    /** @return list<array{dia: int, activo: bool, desde: string, hasta: string}> */
    private function semana(string $desde, string $hasta, int $hastaDia = 5): array
    {
        return array_map(fn (int $d) => ['dia' => $d, 'activo' => $d <= $hastaDia, 'desde' => $desde, 'hasta' => $hasta], range(1, 7));
    }

    private function servicio(array $datos = [], ?Profesional $quien = null): Servicio
    {
        $s = Servicio::create([
            'categoria_id' => CategoriaServicio::query()->firstOrCreate(['nombre' => 'Corte'])->id,
            'nombre' => 'Corte', 'precio' => 15000, 'duracion' => 60, 'comision_tipo' => '%', ...$datos,
        ]);
        $s->profesionales()->attach(($quien ?? $this->ana)->id);

        return $s;
    }

    /** @return list<string> */
    private function horas(Servicio $s, ?Profesional $p = null, string $fecha = '2026-12-22'): array
    {
        return collect($this->getJson('/agenda/citas/horas?'.http_build_query(array_filter([
            'servicio_id' => $s->id, 'profesional_id' => $p?->id, 'fecha' => $fecha,
        ])))->assertOk()->json('horas'))->pluck('hora')->all();
    }

    private function agendar(Servicio $s, string $hora, array $cambios = []): TestResponse
    {
        return $this->post('/agenda/citas', [
            'servicio_id' => $s->id, 'profesional_id' => $this->ana->id, 'fecha' => '2026-12-22', 'hora' => $hora,
            'contacto_id' => $this->cliente->id, ...$cambios,
        ]);
    }

    public function test_las_horas_libres_respetan_horario_citas_y_descanso()
    {
        $corte = $this->servicio(['descanso' => 15]);
        $horas = $this->horas($corte);
        $this->assertSame('09:00', $horas[0]);
        $this->assertSame('12:00', end($horas)); // dura 60: la última que cabe antes de las 13

        $this->agendar($corte, '10:00')->assertSessionHasNoErrors();
        $cita = Actividad::query()->sole();
        $this->assertSame(TipoActividad::Cita, $cita->tipo);
        $this->assertSame('Corte · Camila Soto', $cita->titulo);
        $this->assertSame(15000, $cita->precio);
        $this->assertSame($this->admin->id, $cita->user_id);
        $this->assertSame('11:00', $cita->termina_at->format('H:i'));

        // 09:00 terminaría 10:00 y su descanso pisa la de las 10; 11:00 cae en el descanso de esa; 11:15 ya se puede.
        $horas = $this->horas($corte);
        $this->assertNotContains('09:00', $horas);
        $this->assertNotContains('11:00', $horas);
        $this->assertContains('11:15', $horas);

        $this->agendar($corte, '10:30')->assertSessionHasErrors(['hora' => 'Ana Rojas ya tiene una cita a esa hora.']);
        $this->agendar($corte, '12:30')->assertSessionHasErrors('hora');
        $this->agendar($corte, '10:00', ['fecha' => '2026-12-26'])->assertSessionHasErrors(['hora' => 'Ana Rojas no atiende el sábado.']);
        $this->agendar($corte, '07:00', ['fecha' => '2026-12-21'])->assertSessionHasErrors(['hora' => 'Esa hora ya pasó.']);

        // Cancelada, libera la hora.
        $this->patch("/agenda/citas/{$cita->id}", ['estado' => 'cancelada'])->assertSessionHasNoErrors();
        $this->assertContains('10:00', $this->horas($corte));
    }

    public function test_local_y_dias_especiales_recortan_el_horario()
    {
        $corte = $this->servicio();
        Local::query()->sole()->update(['horario' => $this->semana('10:00', '20:00')]);
        $this->assertSame('10:00', $this->horas($corte)[0]);

        JornadaEspecial::create(['profesional_id' => $this->ana->id, 'fecha' => '2026-12-22', 'atiende' => false]);
        $this->assertSame([], $this->horas($corte));
        JornadaEspecial::create(['local_id' => Local::query()->value('id'), 'fecha' => '2026-12-23', 'atiende' => true, 'desde' => '11:00', 'hasta' => '12:00']);
        $this->assertSame(['11:00'], $this->horas($corte, fecha: '2026-12-23'));
    }

    public function test_horario_especial_del_servicio_por_dia()
    {
        $masaje = $this->servicio(['nombre' => 'Masaje', 'restriccion' => 'rango', 'restriccion_datos' => ['semana' => [
            ...array_map(fn ($d) => ['dia' => $d, 'activo' => $d === 2, 'desde' => '11:00', 'hasta' => '13:00'], range(1, 7)),
        ]]]);
        $this->assertSame(['11:00', '11:15', '11:30', '11:45', '12:00'], $this->horas($masaje));
        $this->assertSame([], $this->horas($masaje, fecha: '2026-12-23'));

        $uñas = $this->servicio(['nombre' => 'Uñas', 'duracion' => 30, 'restriccion' => 'horas',
            'restriccion_datos' => ['horas' => ['09:30', '12:30'], 'dias' => [2]]]);
        $this->assertSame(['09:30', '12:30'], $this->horas($uñas));
        $this->agendar($uñas, '10:00')->assertSessionHasErrors('hora');
    }

    public function test_clase_con_cupos_y_varios_clientes_a_la_vez()
    {
        $yoga = $this->servicio(['nombre' => 'Yoga', 'tipo' => 'clase', 'capacidad' => 2,
            'horario_clase' => [['dia' => 2, 'hora' => '10:00', 'profesional_id' => null]]]);
        $this->assertSame(['10:00'], $this->horas($yoga));
        $this->agendar($yoga, '10:00')->assertSessionHasNoErrors();
        $this->agendar($yoga, '10:00', ['contacto_id' => null, 'contacto_nuevo' => 'Pedro'])->assertSessionHasNoErrors();
        $this->agendar($yoga, '10:00', ['contacto_id' => null, 'contacto_nuevo' => 'Luis'])->assertSessionHasErrors(['hora' => 'Yoga de las 10:00 está llena.']);
        $this->assertSame([], $this->horas($yoga));
        $this->agendar($yoga, '11:00')->assertSessionHasErrors('hora');

        $evaluacion = $this->servicio(['nombre' => 'Evaluación', 'simultaneos' => 2]);
        Actividad::query()->delete();
        $this->agendar($evaluacion, '09:00')->assertSessionHasNoErrors();
        $this->agendar($evaluacion, '09:00')->assertSessionHasNoErrors();
        $this->agendar($evaluacion, '09:00')->assertSessionHasErrors('hora');
    }

    public function test_los_recursos_se_agotan()
    {
        $beto = Profesional::create(['nombre' => 'Beto', 'local_id' => Local::query()->value('id'), 'horario' => $this->semana('09:00', '13:00')]);
        $masaje = $this->servicio(['nombre' => 'Masaje']);
        $masaje->profesionales()->attach($beto->id);
        $camilla = Recurso::create(['nombre' => 'Camilla', 'cantidad' => 1]);
        $masaje->recursos()->attach($camilla->id);

        $this->agendar($masaje, '10:00')->assertSessionHasNoErrors();
        $this->agendar($masaje, '10:00', ['profesional_id' => $beto->id])->assertSessionHasErrors(['hora' => 'No queda Camilla libre a esa hora.']);
        $this->assertNotContains('10:00', $this->horas($masaje, $beto));
        $camilla->update(['cantidad' => 2]);
        $this->agendar($masaje, '10:00', ['profesional_id' => $beto->id])->assertSessionHasNoErrors();
    }

    public function test_los_alumnos_de_una_clase_comparten_la_sala()
    {
        $sala = Recurso::create(['nombre' => 'Sala de yoga', 'cantidad' => 1]);
        $yoga = $this->servicio(['nombre' => 'Yoga', 'tipo' => 'clase', 'capacidad' => 3, 'duracion' => 60,
            'horario_clase' => [['dia' => 2, 'hora' => '10:00', 'profesional_id' => null]]]);
        $yoga->recursos()->attach($sala->id);

        $this->agendar($yoga, '10:00')->assertSessionHasNoErrors();
        $this->agendar($yoga, '10:00', ['contacto_id' => null, 'contacto_nuevo' => 'Pedro'])->assertSessionHasNoErrors();
        $this->assertSame([1], collect($this->getJson('/agenda/citas/horas?servicio_id='.$yoga->id.'&fecha=2026-12-22')->json('horas'))->pluck('cupos')->all());

        // Otro servicio que pide la sala sí choca con la clase.
        $estiramiento = $this->servicio(['nombre' => 'Estiramiento', 'duracion' => 30]);
        $estiramiento->recursos()->attach($sala->id);
        $this->agendar($estiramiento, '10:30', ['profesional_id' => null])->assertSessionHasErrors('hora');
    }

    public function test_sin_profesional_toma_al_que_este_libre_y_las_sesiones_se_cuentan()
    {
        $beto = Profesional::create(['nombre' => 'Beto', 'local_id' => Local::query()->value('id'), 'horario' => $this->semana('09:00', '13:00')]);
        $kine = $this->servicio(['nombre' => 'Kinesiología', 'tipo' => 'sesiones', 'sesiones' => 2, 'precio' => 60000]);
        $kine->profesionales()->attach($beto->id);

        $this->agendar($kine, '09:00')->assertSessionHasNoErrors();
        $this->agendar($kine, '09:00', ['profesional_id' => null, 'fecha' => '2026-12-22'])->assertSessionHasNoErrors();
        $this->agendar($kine, '11:00', ['fecha' => '2026-12-23'])->assertSessionHasNoErrors();
        $citas = Actividad::query()->orderBy('id')->get();
        $this->assertSame($beto->id, $citas[1]->profesional_id);
        $this->assertSame([1, 2, 1], $citas->pluck('sesion')->all());
        $this->assertSame([60000, 0, 60000], $citas->pluck('precio')->all());
    }

    public function test_el_paquete_se_agenda_como_varias_citas_y_se_mueve_entero()
    {
        $beto = Profesional::create(['nombre' => 'Beto', 'local_id' => Local::query()->value('id'), 'horario' => $this->semana('09:00', '13:00')]);
        $corte = $this->servicio(['nombre' => 'Corte', 'duracion' => 60]);
        $color = $this->servicio(['nombre' => 'Color', 'duracion' => 90], $beto);
        $paquete = $this->servicio(['nombre' => 'Corte y color', 'tipo' => 'paquete', 'paquete_modo' => 'secuencial', 'precio' => 40000, 'duracion' => 150]);
        $paquete->incluidos()->attach([$corte->id => ['precio' => 15000, 'orden' => 1], $color->id => ['precio' => 25000, 'orden' => 2]]);

        $this->assertContains('09:00', $this->horas($paquete));
        $this->assertNotContains('11:00', $this->horas($paquete)); // color terminaría 13:30
        $this->agendar($paquete, '09:00', ['profesional_id' => null])->assertSessionHasNoErrors();
        $citas = Actividad::query()->orderBy('vence_at')->get();
        $this->assertCount(2, $citas);
        $this->assertSame(['09:00', '10:00'], $citas->map(fn ($c) => $c->vence_at->format('H:i'))->all());
        $this->assertSame([$this->ana->id, $beto->id], $citas->pluck('profesional_id')->all());
        $this->assertSame($citas[0]->grupo, $citas[1]->grupo);
        $this->assertSame($paquete->id, $citas[0]->paquete_id);

        // Se mueve entero, y no choca consigo mismo.
        $this->patch("/agenda/citas/{$citas[1]->id}", ['fecha' => '2026-12-22', 'hora' => '09:30', 'profesional_id' => null])->assertSessionHasNoErrors();
        $this->assertSame(['09:30', '10:30'], Actividad::query()->orderBy('vence_at')->get()->map(fn ($c) => $c->vence_at->format('H:i'))->all());

        // Al borrar una, sale el paquete entero.
        $this->delete("/agenda/{$citas[0]->id}");
        $this->assertDatabaseCount('actividades', 0);
    }

    public function test_las_horas_son_las_del_reloj_del_local()
    {
        // Lima va dos horas detrás de Santiago en diciembre.
        Local::query()->sole()->update(['zona_horaria' => 'America/Lima']);
        $corte = $this->servicio();
        $this->assertSame('09:00', $this->horas($corte)[0]);

        $this->agendar($corte, '10:00')->assertSessionHasNoErrors();
        $cita = Actividad::query()->sole();
        $this->assertSame('10:00', $cita->vence_at->copy()->setTimezone('America/Lima')->format('H:i'));
        $this->assertSame('12:00', $cita->vence_at->copy()->setTimezone('America/Santiago')->format('H:i'));

        // Al arrastrarla, el momento en que se suelta se lee en el reloj del local.
        $this->patch("/agenda/{$cita->id}", ['vence' => Carbon::parse('2026-12-22 11:00', 'America/Lima')->toIso8601String()])->assertSessionHasNoErrors();
        $this->assertSame('11:00', $cita->fresh()->vence_at->copy()->setTimezone('America/Lima')->format('H:i'));
    }

    public function test_las_reuniones_y_llamadas_del_profesional_tambien_lo_ocupan()
    {
        $this->ana->update(['user_id' => $this->admin->id]);
        $corte = $this->servicio();
        $dia = fn (string $h) => Carbon::parse("2026-12-22 {$h}", config('app.timezone'));
        Actividad::create(['titulo' => 'Reunión de equipo', 'tipo' => TipoActividad::Reunion, 'user_id' => $this->admin->id,
            'vence_at' => $dia('10:00'), 'termina_at' => $dia('11:00')]);
        Actividad::create(['titulo' => 'Mandar cotización', 'tipo' => TipoActividad::Tarea, 'user_id' => $this->admin->id,
            'vence_at' => $dia('12:00'), 'termina_at' => $dia('12:30')]);

        $horas = $this->horas($corte);
        $this->assertNotContains('09:30', $horas);
        $this->assertNotContains('10:00', $horas);
        $this->assertContains('11:00', $horas);
        $this->assertContains('12:00', $horas); // una tarea no ocupa la hora
        $this->agendar($corte, '10:30')->assertSessionHasErrors(['hora' => 'Ana Rojas tiene otra cosa agendada a esa hora.']);
    }

    public function test_el_paquete_paralelo_cuenta_los_recursos_de_sus_propias_partes()
    {
        $beto = Profesional::create(['nombre' => 'Beto', 'local_id' => Local::query()->value('id'), 'horario' => $this->semana('09:00', '13:00')]);
        $manos = $this->servicio(['nombre' => 'Manicure', 'duracion' => 60]);
        $pies = $this->servicio(['nombre' => 'Pedicure', 'duracion' => 60], $beto);
        $sillon = Recurso::create(['nombre' => 'Sillón', 'cantidad' => 1]);
        $manos->recursos()->attach($sillon->id);
        $pies->recursos()->attach($sillon->id);
        $paquete = $this->servicio(['nombre' => 'Manos y pies', 'tipo' => 'paquete', 'paquete_modo' => 'paralelo', 'precio' => 30000, 'duracion' => 60]);
        $paquete->incluidos()->attach([$manos->id => ['precio' => 15000, 'orden' => 1], $pies->id => ['precio' => 15000, 'orden' => 2]]);

        $this->assertSame([], $this->horas($paquete));
        $this->agendar($paquete, '09:00', ['profesional_id' => null])->assertSessionHasErrors(['hora' => 'No hay nadie libre para Pedicure a las 09:00.']);

        $sillon->update(['cantidad' => 2]);
        $this->agendar($paquete, '09:00', ['profesional_id' => null])->assertSessionHasNoErrors();
        $this->assertSame(['09:00', '09:00'], Actividad::query()->get()->map(fn ($c) => $c->vence_at->format('H:i'))->all());
    }

    public function test_arrastrar_una_cita_en_la_agenda_pasa_por_el_agendador()
    {
        $corte = $this->servicio();
        $this->agendar($corte, '09:00');
        $this->agendar($corte, '11:00', ['contacto_id' => null, 'contacto_nuevo' => 'Pedro']);
        [$primera] = Actividad::query()->orderBy('vence_at')->get();

        $this->patch("/agenda/{$primera->id}", ['vence' => '2026-12-22T11:30', 'termina' => '2026-12-22T14:00'])->assertSessionHasErrors('hora');
        $this->patch("/agenda/{$primera->id}", ['vence' => '2026-12-22T10:00', 'termina' => '2026-12-22T14:00'])->assertSessionHasNoErrors();
        $this->assertSame('11:00', $primera->fresh()->termina_at->format('H:i'));
    }

    public function test_la_agenda_manda_servicios_y_citas_y_sin_reservas_no_hay()
    {
        $corte = $this->servicio();
        $this->agendar($corte, '09:00');
        $this->get('/agenda?fecha=2026-12-22')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->where('reservas.servicios.0.nombre', 'Corte')
            ->where('reservas.profesionales.0.nombre', 'Ana Rojas')
            ->where('calendario.0.cita.servicio.nombre', 'Corte')
            ->where('calendario.0.cita.estado', 'reservada'));

        Reservas::activar(false);
        $this->get('/agenda')->assertOk()->assertInertia(fn (Assert $p) => $p->where('reservas', null));
        $this->agendar($corte, '10:00')->assertRedirect();
        $this->assertDatabaseCount('actividades', 1);
    }
}
