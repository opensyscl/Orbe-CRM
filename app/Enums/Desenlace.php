<?php

namespace App\Enums;

/** Qué pasa con un negocio que llega a la etapa: sigue abierto, se gana o se pierde. */
enum Desenlace: string
{
    case Normal = 'normal';
    case Ganado = 'ganado';
    case Perdido = 'perdido';

    public function cierra(): bool
    {
        return $this !== self::Normal;
    }
}
