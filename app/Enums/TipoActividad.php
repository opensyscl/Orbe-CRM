<?php

namespace App\Enums;

/** Qué clase de actividad es: decide su color en el calendario y el filtro de la agenda. */
enum TipoActividad: string
{
    case Llamada = 'llamada';
    case Reunion = 'reunion';
    case Seguimiento = 'seguimiento';
    case Tarea = 'tarea';
    case Cita = 'cita';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Llamada => 'Llamada',
            self::Reunion => 'Reunión',
            self::Seguimiento => 'Seguimiento',
            self::Tarea => 'Tarea',
            self::Cita => 'Cita',
        };
    }
}
