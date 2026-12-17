<?php

namespace App\Support;

use App\Models\Ajuste;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\User;

/**
 * El módulo Reservas: cada empresa lo prende en Ajustes › Empresa. Por ahora trae Profesionales; después vienen
 * Servicios y Locales.
 */
class Reservas
{
    public const AJUSTE = 'reservas';

    public static function activo(): bool
    {
        return (bool) (Ajuste::leer(self::AJUSTE)['activo'] ?? false);
    }

    /**
     * Lo prende o lo apaga. Al prenderlo por primera vez queda un local con el nombre de la empresa y quien lo hizo,
     * como el primer profesional.
     */
    public static function activar(bool $activo, ?User $quien = null): void
    {
        Ajuste::guardar(self::AJUSTE, [...(array) Ajuste::leer(self::AJUSTE, []), 'activo' => $activo]);

        if ($activo && ! Local::query()->exists()) {
            Local::create(['nombre' => app(EmpresaActual::class)->empresa()?->nombre ?? 'Local principal']);
        }

        if ($activo && $quien && ! Profesional::query()->exists()) {
            Profesional::create([
                'user_id' => $quien->id,
                'local_id' => Local::query()->orderBy('id')->value('id'),
                'nombre' => $quien->name,
                'correo' => $quien->email,
                'horario' => self::horarioBase(),
            ]);
        }
    }

    /**
     * La semana de partida: la del horario de atención de la agenda.
     *
     * @return list<array{dia: int, activo: bool, desde: string, hasta: string}>
     */
    public static function horarioBase(): array
    {
        $agenda = Disponibilidad::horario();

        return array_map(fn (int $dia) => [
            'dia' => $dia,
            'activo' => in_array($dia, $agenda['dias'], true),
            'desde' => $agenda['desde'],
            'hasta' => $agenda['hasta'],
        ], range(1, 7));
    }
}
