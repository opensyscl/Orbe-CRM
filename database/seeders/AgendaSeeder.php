<?php

namespace Database\Seeders;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Negocio;
use Illuminate\Database\Seeder;

/** Una semana con movimiento sobre los negocios abiertos: llamadas, reuniones, seguimientos y tareas. */
class AgendaSeeder extends Seeder
{
    /** @var list<array{string, TipoActividad, int, string, int}> título, tipo, días desde hoy, hora, minutos que dura */
    private const ACTIVIDADES = [
        ['Llamar para confirmar invitados', TipoActividad::Llamada, -1, '11:00', 30],
        ['Mandar la cotización corregida', TipoActividad::Tarea, 0, '09:00', 60],
        ['Reunión de degustación', TipoActividad::Reunion, 1, '10:00', 90],
        ['Seguimiento si no responde', TipoActividad::Seguimiento, 3, '12:00', 30],
        ['Visita al salón', TipoActividad::Reunion, 2, '15:00', 120],
        ['Llamar por el menú vegetariano', TipoActividad::Llamada, 0, '16:30', 30],
        ['Revisar contrato', TipoActividad::Tarea, 2, '09:30', 45],
        ['Confirmar la fecha', TipoActividad::Seguimiento, 4, '11:00', 30],
    ];

    public function run(): void
    {
        if (Actividad::query()->exists()) {
            return;
        }

        $negocios = Negocio::query()->whereNull('cerrado_at')->orderBy('id')->get();
        if ($negocios->isEmpty()) {
            return;
        }
        foreach (self::ACTIVIDADES as $i => [$titulo, $tipo, $dias, $hora, $dura]) {
            $negocio = $negocios[$i % $negocios->count()];
            [$h, $m] = array_map('intval', explode(':', $hora));
            $vence = now()->addDays($dias)->setTime($h, $m);
            Actividad::create([
                'titulo' => $titulo,
                'tipo' => $tipo,
                'vence_at' => $vence,
                'termina_at' => $vence->copy()->addMinutes($dura),
                'user_id' => $negocio->user_id,
                'negocio_id' => $negocio->id,
                'contacto_id' => $negocio->contacto_id,
            ]);
        }
    }
}
