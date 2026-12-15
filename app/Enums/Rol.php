<?php

namespace App\Enums;

/** Los roles del equipo (spatie). El admin además gestiona a las personas del equipo. */
enum Rol: string
{
    case Admin = 'admin';
    case Agente = 'agente';

    public const PERMISO_EQUIPO = 'gestionar equipo';

    public function nombre(): string
    {
        return match ($this) {
            self::Admin => 'Administrador',
            self::Agente => 'Agente',
        };
    }
}
