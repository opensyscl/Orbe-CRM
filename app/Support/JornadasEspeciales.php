<?php

namespace App\Support;

use App\Models\JornadaEspecial;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Habilitar (o reemplazar) un día especial de un profesional o de un local: con otras horas o cerrado. */
class JornadasEspeciales
{
    /**
     * @param  HasMany<JornadaEspecial, Model>  $jornadas
     * @return array{atiende: bool, dia: string, desde: string|null, hasta: string|null}
     */
    public static function guardar(HasMany $jornadas, Request $request): array
    {
        $datos = $request->validate([
            'fecha' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'atiende' => ['required', 'boolean'],
            'desde' => ['required_if_accepted:atiende', 'nullable', 'date_format:H:i'],
            'hasta' => ['required_if_accepted:atiende', 'nullable', 'date_format:H:i', 'after:desde'],
            'nota' => ['nullable', 'string', 'max:120'],
        ], [
            'fecha.required' => 'Elige el día.',
            'fecha.after_or_equal' => 'Elige hoy o un día que venga.',
            'desde.required_if_accepted' => 'Pon la hora de inicio.',
            'hasta.required_if_accepted' => 'Pon la hora de término.',
            'hasta.after' => 'La hora de término tiene que ir después de la de inicio.',
        ]);

        $atiende = (bool) $datos['atiende'];
        // Por día con `whereDate`: según la base, la fecha se guarda con o sin hora.
        $jornada = (clone $jornadas)->whereDate('fecha', $datos['fecha'])->first() ?? $jornadas->make(['fecha' => $datos['fecha']]);
        $jornada->fill([
            'atiende' => $atiende,
            'desde' => $atiende ? $datos['desde'] : null,
            'hasta' => $atiende ? $datos['hasta'] : null,
            'nota' => filled($datos['nota'] ?? null) ? trim($datos['nota']) : null,
        ])->save();

        return [
            'atiende' => $atiende,
            'dia' => Carbon::parse($datos['fecha'])->locale('es')->isoFormat('dddd D [de] MMMM'),
            'desde' => $atiende ? $datos['desde'] : null,
            'hasta' => $atiende ? $datos['hasta'] : null,
        ];
    }

    /** Lo que se manda a la vista: solo las de hoy en adelante, que son las que cambian algo. */
    public static function proximas(HasMany $jornadas): HasMany
    {
        return $jornadas->whereDate('fecha', '>=', today())->orderBy('fecha');
    }

    /** @return array<string, mixed> */
    public static function vista(JornadaEspecial $j): array
    {
        return ['id' => $j->id, 'fecha' => $j->fecha->toDateString(), 'atiende' => $j->atiende, 'desde' => $j->desde, 'hasta' => $j->hasta, 'nota' => $j->nota];
    }
}
