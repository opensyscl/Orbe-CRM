<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

/**
 * El horario de la semana de un profesional o de un local: los 7 días, de lunes (1) a domingo (7), cada uno con
 * `activo`, `desde` y `hasta`.
 */
class Semana
{
    /** @return array<string, list<string>> */
    public static function reglas(): array
    {
        return [
            'horario' => ['required', 'array', 'size:7'],
            'horario.*.dia' => ['required', 'integer', 'between:1,7', 'distinct'],
            'horario.*.activo' => ['required', 'boolean'],
            'horario.*.desde' => ['required', 'date_format:H:i'],
            'horario.*.hasta' => ['required', 'date_format:H:i'],
        ];
    }

    /**
     * Revisa que cada día abierto termine después de empezar y lo deja ordenado de lunes a domingo.
     *
     * @param  array<int, array<string, mixed>>  $horario
     * @return list<array{dia: int, activo: bool, desde: string, hasta: string}>
     */
    public static function limpia(array $horario): array
    {
        foreach ($horario as $i => $dia) {
            if ($dia['activo'] && $dia['hasta'] <= $dia['desde']) {
                throw ValidationException::withMessages([
                    "horario.{$i}.hasta" => 'La hora de término tiene que ir después de la de inicio.',
                ]);
            }
        }

        return collect($horario)->sortBy('dia')->map(fn (array $d) => [
            'dia' => (int) $d['dia'], 'activo' => (bool) $d['activo'], 'desde' => (string) $d['desde'], 'hasta' => (string) $d['hasta'],
        ])->values()->all();
    }

    /**
     * Que la semana de un profesional quepa en la de su local: no atiende cuando el local cierra ni fuera de sus
     * horas. Sin horario del local, no hay con qué comparar.
     *
     * @param  list<array{dia: int, activo: bool, desde: string, hasta: string}>  $horario
     * @param  list<array{dia: int, activo: bool, desde: string, hasta: string}>|null  $delLocal
     */
    public static function dentroDe(array $horario, ?array $delLocal, string $local): void
    {
        $dias = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
        foreach ($horario as $i => $dia) {
            $abre = collect($delLocal ?? [])->firstWhere('dia', $dia['dia']);
            if (! $dia['activo'] || $abre === null) {
                continue;
            }
            if (! $abre['activo']) {
                throw ValidationException::withMessages([
                    "horario.{$i}.activo" => "{$local} está cerrado el {$dias[$dia['dia'] - 1]}.",
                ]);
            }
            if ($dia['desde'] < $abre['desde'] || $dia['hasta'] > $abre['hasta']) {
                throw ValidationException::withMessages([
                    "horario.{$i}.hasta" => "El {$dias[$dia['dia'] - 1]} {$local} abre de {$abre['desde']} a {$abre['hasta']}.",
                ]);
            }
        }
    }
}
