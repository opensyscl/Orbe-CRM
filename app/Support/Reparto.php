<?php

namespace App\Support;

use App\Enums\EstadoConversacion;
use App\Models\Ajuste;
use App\Models\User;

/**
 * Reparto automático de las conversaciones nuevas: a quien tenga menos abiertas, saltándose a los ausentes.
 * Se prende desde Ajustes › Equipo.
 */
class Reparto
{
    public const AJUSTE = 'reparto_automatico';

    public static function activo(): bool
    {
        return (bool) Ajuste::leer(self::AJUSTE, false);
    }

    /** A quién le toca, o null si está apagado o están todos ausentes. */
    public static function siguiente(): ?User
    {
        if (! self::activo()) {
            return null;
        }

        return User::query()
            ->where('ausente', false)
            ->withCount(['conversaciones as abiertas' => fn ($q) => $q->where('estado', EstadoConversacion::Abierta)])
            ->orderBy('abiertas')
            ->orderBy('id')
            ->first();
    }
}
