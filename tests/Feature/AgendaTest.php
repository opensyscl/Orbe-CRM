<?php

namespace Tests\Feature;

use App\Models\Actividad;
use App\Models\Negocio;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AgendaTest extends TestCase
{
    use RefreshDatabase;

    public function test_agendar_desde_un_negocio_la_liga_tambien_al_contacto(): void
    {
        $yo = User::factory()->create();
        $negocio = Negocio::factory()->create();

        $this->actingAs($yo)->post('/agenda', ['titulo' => 'Llamar', 'vence' => '2026-12-20T10:00', 'negocio_id' => $negocio->id])
            ->assertSessionHasNoErrors();

        $actividad = Actividad::query()->sole();
        $this->assertSame($yo->id, $actividad->user_id);
        $this->assertSame($negocio->contacto_id, $actividad->contacto_id);
        $this->assertSame('2026-12-20 10:00', $actividad->vence_at->timezone(config('app.timezone'))->format('Y-m-d H:i'));
    }

    public function test_sin_titulo_ni_fecha_no_se_agenda(): void
    {
        $this->actingAs(User::factory()->create())->post('/agenda', ['titulo' => '', 'vence' => 'mañana'])
            ->assertSessionHasErrors(['titulo', 'vence']);
        $this->assertSame(0, Actividad::query()->count());
    }

    public function test_marcar_hecha_y_volver_a_pendiente(): void
    {
        $yo = User::factory()->create();
        $actividad = Actividad::create(['titulo' => 'Cotizar', 'vence_at' => now(), 'user_id' => $yo->id]);

        $this->actingAs($yo)->patch("/agenda/{$actividad->id}", ['hecha' => true]);
        $this->assertNotNull($actividad->fresh()?->hecha_at);

        $this->actingAs($yo)->patch("/agenda/{$actividad->id}", ['hecha' => false]);
        $this->assertNull($actividad->fresh()?->hecha_at);
    }

    public function test_la_lista_muestra_las_mias_y_con_todos_las_del_equipo(): void
    {
        $yo = User::factory()->create();
        $otro = User::factory()->create();
        Actividad::create(['titulo' => 'Mía', 'vence_at' => now()->addHour(), 'user_id' => $yo->id]);
        Actividad::create(['titulo' => 'De otro', 'vence_at' => now()->addHour(), 'user_id' => $otro->id]);
        Actividad::create(['titulo' => 'Hecha', 'vence_at' => now()->subDay(), 'hecha_at' => now(), 'user_id' => $yo->id]);

        $this->actingAs($yo)->get('/agenda?vista=lista')->assertInertia(fn (Assert $p) => $p
            ->component('agenda')
            ->has('pendientes', 1)
            ->where('pendientes.0.titulo', 'Mía')
            ->has('hechas', 1));

        $this->actingAs($yo)->get('/agenda?vista=lista&todos=1')->assertInertia(fn (Assert $p) => $p->has('pendientes', 2));
    }

    public function test_inicio_muestra_lo_mio_hasta_manana_y_el_negocio_su_agenda(): void
    {
        $yo = User::factory()->create();
        $negocio = Negocio::factory()->create();
        Actividad::create(['titulo' => 'Atrasada', 'vence_at' => now()->subDay(), 'user_id' => $yo->id, 'negocio_id' => $negocio->id]);
        Actividad::create(['titulo' => 'Lejos', 'vence_at' => now()->addDays(5), 'user_id' => $yo->id]);

        $this->actingAs($yo)->get('/inicio')->assertInertia(fn (Assert $p) => $p
            ->has('agenda', 1)
            ->where('agenda.0.titulo', 'Atrasada'));

        $this->actingAs($yo)->get("/ventas/{$negocio->id}")->assertInertia(fn (Assert $p) => $p
            ->has('negocio.actividades', 1));
    }

    public function test_borrar(): void
    {
        $yo = User::factory()->create();
        $actividad = Actividad::create(['titulo' => 'Cotizar', 'vence_at' => now(), 'user_id' => $yo->id]);

        $this->actingAs($yo)->delete("/agenda/{$actividad->id}");
        $this->assertSame(0, Actividad::query()->count());
    }

    public function test_la_semana_va_de_lunes_a_domingo_y_el_mes_trae_semanas_completas(): void
    {
        $yo = User::factory()->create();
        // Jueves 17 de diciembre de 2026: su semana va del lunes 14 al domingo 20.
        Actividad::create(['titulo' => 'Domingo antes', 'vence_at' => '2026-12-13 10:00', 'user_id' => $yo->id]);
        Actividad::create(['titulo' => 'Lunes', 'vence_at' => '2026-12-14 09:00', 'user_id' => $yo->id]);
        Actividad::create(['titulo' => 'Domingo', 'vence_at' => '2026-12-20 18:00', 'user_id' => $yo->id]);
        Actividad::create(['titulo' => 'Lunes 30 nov', 'vence_at' => '2026-11-30 10:00', 'user_id' => $yo->id]);
        Actividad::create(['titulo' => 'Enero', 'vence_at' => '2027-01-04 10:00', 'user_id' => $yo->id]);

        $this->actingAs($yo)->get('/agenda?fecha=2026-12-17')->assertInertia(fn (Assert $p) => $p
            ->where('vista', 'semana')
            ->where('fecha', '2026-12-17')
            ->has('calendario', 2)
            ->where('calendario.0.titulo', 'Lunes'));

        $this->actingAs($yo)->get('/agenda?vista=dia&fecha=2026-12-14')->assertInertia(fn (Assert $p) => $p->has('calendario', 1));
        // Diciembre parte el martes 1: se ve desde el lunes 30 de noviembre hasta el domingo 3 de enero.
        $this->actingAs($yo)->get('/agenda?vista=mes&fecha=2026-12-01')->assertInertia(fn (Assert $p) => $p->has('calendario', 4));
        $this->actingAs($yo)->get('/agenda?vista=otra&fecha=nada')->assertInertia(fn (Assert $p) => $p
            ->where('vista', 'semana')
            ->where('fecha', now()->format('Y-m-d')));
    }

    public function test_crear_con_tipo_y_termino_y_mover_conserva_la_duracion(): void
    {
        $yo = User::factory()->create();
        $this->actingAs($yo)->post('/agenda', ['titulo' => 'Visita', 'tipo' => 'reunion', 'notas' => 'Llevar muestras', 'vence' => '2026-12-18T15:00', 'termina' => '2026-12-18T17:00'])
            ->assertSessionHasNoErrors();
        $a = Actividad::query()->sole();
        $this->assertSame('reunion', $a->tipo->value);
        $this->assertSame(120, (int) $a->vence_at->diffInMinutes($a->termina_at));

        $this->actingAs($yo)->patch("/agenda/{$a->id}", ['vence' => '2026-12-19T10:00']);
        $a->refresh();
        $this->assertSame('2026-12-19 12:00', $a->termina_at->timezone(config('app.timezone'))->format('Y-m-d H:i'));

        $this->actingAs($yo)->patch("/agenda/{$a->id}", ['vence' => '2026-12-19T10:00', 'termina' => '2026-12-19T09:00'])
            ->assertSessionHasErrors('termina');
    }

    public function test_sin_termino_dura_media_hora(): void
    {
        $yo = User::factory()->create();
        $this->actingAs($yo)->post('/agenda', ['titulo' => 'Llamar', 'vence' => '2026-12-18T15:00']);
        $a = Actividad::query()->sole();
        $this->assertSame('tarea', $a->tipo->value);
        $this->assertSame(30, (int) $a->vence_at->diffInMinutes($a->termina_at));
    }
}
