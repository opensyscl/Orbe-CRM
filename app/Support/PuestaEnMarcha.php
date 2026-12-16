<?php

namespace App\Support;

use App\Enums\AutorMensaje;
use App\Http\Controllers\ProbadorController;
use App\Models\Actividad;
use App\Models\Ajuste;
use App\Models\Conversacion;
use App\Models\Fuente;
use App\Models\Mensaje;
use App\Models\Negocio;
use App\Models\User;

/**
 * La lista «Pon en marcha Orbe» de Inicio: los primeros pasos de una cuenta nueva, que se marcan solos
 * con lo que ya pasó en la empresa. Sólo entran los pasos que el plan permite.
 */
class PuestaEnMarcha
{
    public const AJUSTE = 'puesta_en_marcha_oculta';

    /**
     * La lista para quien administra el espacio, o null si la ocultó o ya está todo hecho.
     *
     * @return list<array{id: string, hecho: bool}>|null
     */
    public static function pasos(): ?array
    {
        if (Ajuste::leer(self::AJUSTE, false)) {
            return null;
        }

        $pasos = array_values(array_filter([
            Plan::permite('conocimiento') ? ['id' => 'conocimiento', 'hecho' => Fuente::query()->exists()] : null,
            config('app.probador') ? ['id' => 'probar', 'hecho' => self::conOrigen(ProbadorController::ORIGEN)] : null,
            ['id' => 'widget', 'hecho' => self::conOrigen('widget')],
            ['id' => 'equipo', 'hecho' => User::query()->count() > 1],
            ['id' => 'responder', 'hecho' => Mensaje::query()->where('autor', AutorMensaje::Agente)->where('privado', false)->exists()],
            Plan::permite('ventas') ? ['id' => 'negocio', 'hecho' => Negocio::query()->exists()] : null,
            Plan::permite('agenda') ? ['id' => 'agenda', 'hecho' => Actividad::query()->exists()] : null,
        ]));

        return collect($pasos)->every('hecho') ? null : $pasos;
    }

    /** Si hay alguna conversación de un contacto que llegó por ahí (el widget del sitio o el probador). */
    private static function conOrigen(string $origen): bool
    {
        return Conversacion::query()->whereHas('contacto', fn ($q) => $q->where('atributos->origen', $origen))->exists();
    }
}
