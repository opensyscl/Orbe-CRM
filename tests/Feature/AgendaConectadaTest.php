<?php

namespace Tests\Feature;

use App\Events\AgendaCambio;
use App\Models\Actividad;
use App\Models\User;
use App\Support\AgenteIa;
use App\Support\Disponibilidad;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AgendaConectadaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Lunes 21 de diciembre de 2026, 08:00 en Santiago.
        Carbon::setTestNow(Carbon::create(2026, 12, 21, 8, 0, 0, config('app.timezone')));
    }

    private function conGoogle(User $usuario): User
    {
        $usuario->forceFill(['google_calendar' => ['token' => 't', 'refresh_token' => 'r', 'vence' => now()->addHour()->timestamp, 'correo' => 'yo@gmail.com']])->save();

        return $usuario;
    }

    public function test_cambiar_una_actividad_avisa_a_las_otras_agendas(): void
    {
        Event::fake([AgendaCambio::class]);
        $yo = User::factory()->create();

        $this->actingAs($yo)->post('/agenda', ['titulo' => 'Llamar', 'vence' => '2026-12-22T10:00'])->assertSessionHasNoErrors();

        Event::assertDispatched(AgendaCambio::class, fn (AgendaCambio $e) => $e->porUsuario === $yo->id);
    }

    public function test_con_google_conectado_la_actividad_se_copia_y_sus_eventos_se_ven(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secreto']);
        $yo = $this->conGoogle(User::factory()->create());
        Http::fake([
            'www.googleapis.com/calendar/v3/calendars/primary/events?*' => Http::response(['items' => [
                ['id' => 'g1', 'summary' => 'Dentista', 'start' => ['dateTime' => '2026-12-22T15:00:00-03:00'], 'end' => ['dateTime' => '2026-12-22T16:00:00-03:00']],
                ['id' => 'g2', 'summary' => 'Copia nuestra', 'start' => ['dateTime' => '2026-12-22T10:00:00-03:00'], 'end' => ['dateTime' => '2026-12-22T10:30:00-03:00'], 'extendedProperties' => ['private' => ['actividad' => '1']]],
            ]]),
            'www.googleapis.com/calendar/v3/calendars/primary/events' => Http::response(['id' => 'evento-1']),
        ]);

        $this->actingAs($yo)->post('/agenda', ['titulo' => 'Llamar', 'vence' => '2026-12-22T10:00'])->assertSessionHasNoErrors();

        $this->assertSame('evento-1', Actividad::query()->sole()->google_event_id);
        Http::assertSent(fn ($r) => $r->method() === 'POST' && $r['summary'] === 'Llamar');

        $this->actingAs($yo)->get('/agenda?fecha=2026-12-22')->assertInertia(fn (Assert $p) => $p
            ->where('google.conectado', true)
            ->where('google.correo', 'yo@gmail.com')
            ->has('google.eventos', 1)
            ->where('google.eventos.0.titulo', 'Dentista'));
    }

    public function test_borrar_la_actividad_borra_el_evento_en_google(): void
    {
        $yo = $this->conGoogle(User::factory()->create());
        Http::fake(['*' => Http::response([], 204)]);
        $actividad = Actividad::create(['titulo' => 'Cotizar', 'vence_at' => now()->addDay(), 'user_id' => $yo->id]);
        $actividad->forceFill(['google_event_id' => 'evento-9'])->saveQuietly();

        $this->actingAs($yo)->delete("/agenda/{$actividad->id}");

        Http::assertSent(fn ($r) => $r->method() === 'DELETE' && str_ends_with($r->url(), '/events/evento-9'));
    }

    public function test_sin_app_de_google_conectar_avisa_y_no_sale(): void
    {
        config(['services.google.client_id' => null]);

        $this->actingAs(User::factory()->create())->get('/agenda/google/conectar')
            ->assertRedirect('/agenda')
            ->assertSessionHas('estado');
    }

    public function test_desconectar_olvida_los_tokens(): void
    {
        Http::fake();
        $yo = $this->conGoogle(User::factory()->create());

        $this->actingAs($yo)->delete('/agenda/google')->assertRedirect();

        $this->assertNull($yo->fresh()->google_calendar);
    }

    public function test_los_horarios_libres_respetan_el_horario_y_lo_ocupado(): void
    {
        $yo = User::factory()->create();
        Actividad::create(['titulo' => 'Ocupado', 'vence_at' => Carbon::parse('2026-12-21 09:00'), 'termina_at' => Carbon::parse('2026-12-21 10:00'), 'user_id' => $yo->id]);

        $libres = array_map(fn (Carbon $t) => $t->format('Y-m-d H:i'), Disponibilidad::libres(null, 3));

        // A las 8:00 lo antes es 9:00 (una hora de aviso), pero de 9 a 10 está ocupado.
        $this->assertSame(['2026-12-21 10:00', '2026-12-21 10:30', '2026-12-21 11:00'], $libres);
        $this->assertFalse(Disponibilidad::estaLibre(Carbon::parse('2026-12-21 09:30')));
        $this->assertFalse(Disponibilidad::estaLibre(Carbon::parse('2026-12-26 10:00')), 'El sábado no se atiende.');
        $this->assertTrue(Disponibilidad::estaLibre(Carbon::parse('2026-12-22 17:30')));
    }

    public function test_guardar_el_horario(): void
    {
        $this->actingAs(User::factory()->create())
            ->put('/agenda/horario', ['dias' => [6, 1], 'desde' => '10:00', 'hasta' => '14:00', 'duracion' => 60])
            ->assertSessionHasNoErrors();

        $this->assertSame(['dias' => [1, 6], 'desde' => '10:00', 'hasta' => '14:00', 'duracion' => 60], Disponibilidad::horario());
    }

    public function test_el_agente_ve_horarios_y_agenda_la_reunion(): void
    {
        config(['services.anthropic.key' => 'clave']);
        $yo = User::factory()->create();
        Event::fake([AgendaCambio::class]);
        Http::fakeSequence('api.anthropic.com/*')
            ->push(['stop_reason' => 'tool_use', 'content' => [['type' => 'tool_use', 'id' => 'u1', 'name' => 'ver_horarios_libres', 'input' => []]]])
            ->push(['stop_reason' => 'tool_use', 'content' => [['type' => 'tool_use', 'id' => 'u2', 'name' => 'agendar_reunion', 'input' => [
                'inicio' => '2026-12-22 11:00', 'nombre' => 'Ana', 'contacto' => 'ana@correo.cl', 'motivo' => 'Cotizar un sitio',
            ]]]])
            ->push(['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => 'Listo, quedó agendada el martes a las 11:00.']]]);

        $respuesta = AgenteIa::responder(['nombre' => 'Fynup'], [['autor' => 'cliente', 'cuerpo' => 'Quiero una reunión el martes a las 11, soy Ana, ana@correo.cl']]);

        $this->assertSame('Listo, quedó agendada el martes a las 11:00.', $respuesta);
        $actividad = Actividad::query()->sole();
        $this->assertSame('Reunión con Ana', $actividad->titulo);
        $this->assertSame($yo->id, $actividad->user_id);
        $this->assertSame('2026-12-22 11:00', $actividad->vence_at->timezone(config('app.timezone'))->format('Y-m-d H:i'));
        Event::assertDispatched(AgendaCambio::class, fn (AgendaCambio $e) => $e->porUsuario === null);

        // La segunda vuelta le devolvió al modelo el resultado de la herramienta.
        Http::assertSent(fn ($r) => str_contains(json_encode($r->data()), 'Horarios libres'));
    }

    public function test_el_agente_no_agenda_en_un_horario_ocupado(): void
    {
        config(['services.anthropic.key' => 'clave']);
        $yo = User::factory()->create();
        Actividad::create(['titulo' => 'Ocupado', 'vence_at' => Carbon::parse('2026-12-22 11:00'), 'termina_at' => Carbon::parse('2026-12-22 12:00'), 'user_id' => $yo->id]);
        Http::fakeSequence('api.anthropic.com/*')
            ->push(['stop_reason' => 'tool_use', 'content' => [['type' => 'tool_use', 'id' => 'u1', 'name' => 'agendar_reunion', 'input' => [
                'inicio' => '2026-12-22 11:00', 'nombre' => 'Ana', 'contacto' => 'ana@correo.cl',
            ]]]])
            ->push(['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => 'Ese horario no está, ¿te sirve otro?']]]);

        AgenteIa::responder([], [['autor' => 'cliente', 'cuerpo' => 'El martes a las 11']]);

        $this->assertSame(1, Actividad::query()->count());
        Http::assertSent(fn ($r) => str_contains(json_encode($r->data(), JSON_UNESCAPED_UNICODE), 'no está libre'));
    }
}
