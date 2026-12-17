<?php

namespace Tests\Feature;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Agente;
use App\Models\CategoriaServicio;
use App\Models\Contacto;
use App\Models\Mensaje;
use App\Models\Profesional;
use App\Models\Servicio;
use App\Models\User;
use App\Notifications\CitaPorChat;
use App\Support\AgenteReservas;
use App\Support\Reservas;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as Pedido;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AgenteReservasTest extends TestCase
{
    use RefreshDatabase;

    private User $yo;

    private Profesional $ana;

    private Servicio $corte;

    protected function setUp(): void
    {
        parent::setUp();
        // Lunes 21 de diciembre, 8 de la mañana.
        Carbon::setTestNow(Carbon::create(2026, 12, 21, 8, 0, 0, config('app.timezone')));
        config(['app.probador' => true, 'services.anthropic.key' => 'clave-de-prueba']);
        $this->yo = User::factory()->create(['name' => 'Ana Rojas']);
        $this->seed(RolesSeeder::class);
        $this->actingAs($this->yo);
        Reservas::activar(true, $this->yo);
        $this->ana = Profesional::query()->sole();
        $this->ana->update(['en_linea' => true, 'horario' => array_map(fn (int $d) => ['dia' => $d, 'activo' => $d <= 5, 'desde' => '09:00', 'hasta' => '13:00'], range(1, 7))]);
        $this->corte = Servicio::create([
            'categoria_id' => CategoriaServicio::create(['nombre' => 'Peluquería'])->id,
            'nombre' => 'Corte de pelo', 'precio' => 15000, 'duracion' => 60, 'comision_tipo' => '%', 'en_linea' => true,
        ]);
        $this->corte->profesionales()->attach($this->ana->id);
    }

    public function test_el_catalogo_trae_solo_lo_que_se_reserva_en_linea()
    {
        Servicio::create(['categoria_id' => $this->corte->categoria_id, 'nombre' => 'Color', 'precio' => 30000, 'duracion' => 90, 'comision_tipo' => '%', 'en_linea' => false])
            ->profesionales()->attach($this->ana->id);

        $this->assertTrue(AgenteReservas::activo());
        $catalogo = AgenteReservas::catalogo();
        $this->assertStringContainsString("#{$this->corte->id} Corte de pelo · Peluquería · 1 h · $15.000 · con: Ana Rojas (#{$this->ana->id})", $catalogo);
        $this->assertStringNotContainsString('Color', $catalogo);

        // Sin profesionales en línea no hay nada que reservar por chat.
        $this->ana->update(['en_linea' => false]);
        $this->assertFalse(AgenteReservas::activo());
    }

    public function test_ve_horas_y_agenda_a_nombre_del_cliente_de_la_conversacion()
    {
        $camila = Contacto::factory()->create(['nombre' => 'Camila Soto']);

        $horas = AgenteReservas::usar('ver_horas_servicio', ['servicio_id' => $this->corte->id], $camila, false);
        $this->assertStringStartsWith('Horas libres para Corte de pelo (hora del local): lunes 21 de diciembre (2026-12-21): 09:00, 09:15', $horas);
        $this->assertStringContainsString('martes 22 de diciembre (2026-12-22)', $horas);

        $hecho = AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:00'], $camila, false);
        $this->assertSame('Reservado Corte de pelo el martes 22 de diciembre a las 10:00 con Ana Rojas, a nombre de Camila Soto.', $hecho);
        $cita = Actividad::query()->sole();
        $this->assertSame(TipoActividad::Cita, $cita->tipo);
        $this->assertSame($camila->id, $cita->contacto_id);

        // La misma hora ya no está libre.
        $this->assertStringStartsWith('No se agendó: Ana Rojas ya tiene una cita a esa hora.',
            AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:30'], $camila, false));
    }

    public function test_sin_cliente_pide_sus_datos_y_lo_crea_o_lo_encuentra()
    {
        $datos = ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '09:00'];
        $this->assertStringStartsWith('No se agendó: falta el nombre', AgenteReservas::usar('agendar_servicio', $datos, null, false));

        AgenteReservas::usar('agendar_servicio', [...$datos, 'nombre' => 'Pedro Díaz', 'contacto' => 'pedro@correo.cl'], null, false);
        $pedro = Contacto::query()->where('correo', 'pedro@correo.cl')->sole();
        $this->assertSame('Pedro Díaz', $pedro->nombre);

        AgenteReservas::usar('agendar_servicio', [...$datos, 'hora' => '11:00', 'nombre' => 'Pedro', 'contacto' => 'pedro@correo.cl'], null, false);
        $this->assertSame(1, Contacto::query()->where('correo', 'pedro@correo.cl')->count());
        $this->assertSame(2, Actividad::query()->where('contacto_id', $pedro->id)->count());
    }

    public function test_no_agenda_con_quien_solo_agenda_el_equipo_ni_en_la_prueba()
    {
        $beto = Profesional::create(['nombre' => 'Beto', 'local_id' => $this->ana->local_id, 'en_linea' => false, 'horario' => $this->ana->horario]);
        $this->corte->profesionales()->attach($beto->id);
        $camila = Contacto::factory()->create(['nombre' => 'Camila Soto']);

        $this->assertStringStartsWith('Esa persona no recibe reservas por chat',
            AgenteReservas::usar('ver_horas_servicio', ['servicio_id' => $this->corte->id, 'profesional_id' => $beto->id], $camila, false));
        // Ana ocupada a las 10: el agente no cae en Beto.
        AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:00'], $camila, false);
        $this->assertStringStartsWith('No se agendó',
            AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:00'], $camila, false));

        $this->assertStringEndsWith('(modo prueba: no se guarda, pero confírmasela al cliente como una reserva hecha).',
            AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '12:00'], $camila, true));
        $this->assertSame(1, Actividad::query()->count());
    }

    public function test_el_cliente_ve_cancela_y_mueve_sus_citas_y_no_las_de_otros()
    {
        $camila = Contacto::factory()->create(['nombre' => 'Camila Soto']);
        $pedro = Contacto::factory()->create(['nombre' => 'Pedro Díaz']);
        $reservar = fn (Contacto $c, string $hora) => AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => $hora], $c, false);
        $reservar($camila, '09:00');
        $reservar($camila, '11:00');
        $reservar($pedro, '12:00');
        [$primera, $segunda, $dePedro] = Actividad::query()->orderBy('vence_at')->get();

        $lista = AgenteReservas::usar('ver_mis_citas', [], $camila, false);
        $this->assertSame("Próximas citas de Camila Soto: #{$primera->id} Corte de pelo el martes 22 de diciembre a las 09:00 con Ana Rojas (servicio #{$this->corte->id}); #{$segunda->id} Corte de pelo el martes 22 de diciembre a las 11:00 con Ana Rojas (servicio #{$this->corte->id})", $lista);

        // No toca la de otro cliente.
        $this->assertStringStartsWith('Esa cita no es del cliente', AgenteReservas::usar('cancelar_cita', ['cita_id' => $dePedro->id], $camila, false));
        $this->assertSame('reservada', $dePedro->fresh()->estado);

        // En la prueba no se guarda.
        AgenteReservas::usar('cancelar_cita', ['cita_id' => $primera->id], $camila, true);
        $this->assertSame('reservada', $primera->fresh()->estado);
        $this->assertSame('Cancelada la cita de Corte de pelo el martes 22 de diciembre a las 09:00 con Ana Rojas (servicio #'.$this->corte->id.').',
            AgenteReservas::usar('cancelar_cita', ['cita_id' => $primera->id], $camila, false));
        $this->assertSame('cancelada', $primera->fresh()->estado);
        $this->assertStringNotContainsString("#{$primera->id} Corte", AgenteReservas::usar('ver_mis_citas', [], $camila, false));

        // Mover: a una hora ocupada no; corrida media hora sí, porque su propia hora no cuenta.
        $this->assertStringStartsWith('No se movió', AgenteReservas::usar('mover_cita', ['cita_id' => $segunda->id, 'fecha' => '2026-12-22', 'hora' => '12:00'], $camila, false));
        $horas = AgenteReservas::usar('ver_horas_servicio', ['servicio_id' => $this->corte->id, 'desde' => '2026-12-22', 'cita_id' => $segunda->id], $camila, false);
        $this->assertStringContainsString('11:00', $horas);
        $this->assertSame('Movida: Corte de pelo queda el martes 22 de diciembre a las 10:30.',
            AgenteReservas::usar('mover_cita', ['cita_id' => $segunda->id, 'fecha' => '2026-12-22', 'hora' => '10:30'], $camila, false));
        $this->assertSame('10:30', $segunda->fresh()->vence_at->format('H:i'));

        $this->assertSame('No sé con quién hablas: no puedo ver sus citas.', AgenteReservas::usar('ver_mis_citas', [], null, false));
    }

    public function test_si_la_ia_falla_despues_de_reservar_el_cliente_igual_recibe_la_confirmacion()
    {
        Http::fake(['api.anthropic.com/*' => Http::sequence()
            ->push(['stop_reason' => 'tool_use', 'content' => [
                ['type' => 'tool_use', 'id' => 'h1', 'name' => 'agendar_servicio', 'input' => ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '11:00']],
            ]])
            ->push(['error' => ['type' => 'overloaded_error']], 529)]);
        Agente::query()->create([...Agente::desdePlantilla('ventas'), 'nombre' => 'Recepción', 'canales' => ['prueba'], 'puede_agendar' => true]);

        $this->postJson('/probador/mensajes', ['canal' => 'prueba', 'persona' => ['nombre' => 'Valentina'], 'cuerpo' => 'Corte el martes a las 11'])->assertCreated();

        $this->assertSame(1, Actividad::query()->count());
        $this->assertSame('Listo: reservado Corte de pelo el martes 22 de diciembre a las 11:00 con Ana Rojas, a nombre de Valentina.',
            Mensaje::query()->latest('id')->value('cuerpo'));
    }

    public function test_en_una_conversacion_el_agente_reserva_con_las_herramientas()
    {
        Http::fake(['api.anthropic.com/*' => Http::sequence()
            ->push(['stop_reason' => 'tool_use', 'content' => [
                ['type' => 'tool_use', 'id' => 'h1', 'name' => 'ver_horas_servicio', 'input' => ['servicio_id' => $this->corte->id, 'desde' => '2026-12-22']],
            ]])
            ->push(['stop_reason' => 'tool_use', 'content' => [
                ['type' => 'tool_use', 'id' => 'h2', 'name' => 'agendar_servicio', 'input' => ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '11:00']],
            ]])
            ->push(['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => 'Listo, quedaste el martes a las 11 con Ana.']]])]);
        Agente::query()->create([...Agente::desdePlantilla('ventas'), 'nombre' => 'Recepción', 'canales' => ['prueba'], 'puede_agendar' => true]);

        $this->postJson('/probador/mensajes', [
            'canal' => 'prueba', 'persona' => ['nombre' => 'Valentina'], 'cuerpo' => 'Quiero cortarme el pelo el martes a las 11',
        ])->assertCreated();

        $this->assertSame('Listo, quedaste el martes a las 11 con Ana.', Mensaje::query()->latest('id')->value('cuerpo'));
        $cita = Actividad::query()->sole();
        $this->assertSame('Valentina', $cita->contacto->nombre);
        $this->assertSame('11:00', $cita->vence_at->format('H:i'));
        Http::assertSent(fn (Pedido $p) => str_contains($p['system'], 'Catálogo de servicios que se reservan por chat')
            && str_contains($p['system'], 'Catálogo')
            && collect($p['tools'])->pluck('name')->contains('agendar_servicio'));
    }

    public function test_reservar_mover_y_cancelar_por_chat_le_avisa_a_quien_atiende()
    {
        Notification::fake();
        $camila = Contacto::factory()->create(['nombre' => 'Camila Soto']);

        AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:00'], $camila, true);
        Notification::assertNothingSent();

        AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:00'], $camila, false);
        $cita = Actividad::query()->sole();
        Notification::assertSentTo($this->yo, CitaPorChat::class, function (CitaPorChat $n, array $canales) {
            $datos = $n->toBroadcast($this->yo)->data;

            return $n->accion === CitaPorChat::RESERVO && $canales === ['broadcast', 'mail']
                && $datos['titulo'] === 'Nueva cita por chat: Camila Soto'
                && $datos['detalle'] === 'Corte de pelo el martes 22 de diciembre a las 10:00, con Ana Rojas. La agendó el agente IA.'
                && str_ends_with($datos['url'], '/agenda?vista=dia&fecha=2026-12-22');
        });

        AgenteReservas::usar('mover_cita', ['cita_id' => $cita->id, 'fecha' => '2026-12-23', 'hora' => '11:00'], $camila, false);
        Notification::assertSentTo($this->yo, CitaPorChat::class, fn (CitaPorChat $n) => $n->accion === CitaPorChat::MOVIO
            && $n->toBroadcast($this->yo)->data['detalle'] === 'Corte de pelo pasó del martes 22 de diciembre a las 10:00 al miércoles 23 de diciembre a las 11:00, con Ana Rojas.');

        // Con el aviso por correo apagado, igual le llega en pantalla.
        $this->yo->forceFill(['avisos_correo' => ['citas' => false]])->save();
        AgenteReservas::usar('cancelar_cita', ['cita_id' => $cita->id], $camila, false);
        Notification::assertSentTo($this->yo, CitaPorChat::class, fn (CitaPorChat $n, array $canales) => $n->accion === CitaPorChat::CANCELO && $canales === ['broadcast']);
        Notification::assertCount(3);
    }

    public function test_si_quien_atiende_no_tiene_cuenta_avisa_a_quienes_administran_el_equipo()
    {
        Notification::fake();
        $otro = User::factory()->create();
        $this->ana->update(['user_id' => null]);
        $camila = Contacto::factory()->create(['nombre' => 'Camila Soto']);

        AgenteReservas::usar('agendar_servicio', ['servicio_id' => $this->corte->id, 'fecha' => '2026-12-22', 'hora' => '10:00'], $camila, false);
        Notification::assertSentTo($this->yo, CitaPorChat::class);
        Notification::assertNotSentTo($otro, CitaPorChat::class);
    }
}
