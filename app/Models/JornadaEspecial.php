<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Un día puntual que pisa el horario de la semana de un profesional o de un local entero: atiende con otras horas (un sábado, un
 * feriado) o no atiende (vacaciones, un trámite).
 *
 * @property int $id
 * @property int|null $profesional_id
 * @property int|null $local_id
 * @property Carbon $fecha
 * @property bool $atiende
 * @property string|null $desde
 * @property string|null $hasta
 * @property string|null $nota
 */
class JornadaEspecial extends Model
{
    use DeEmpresa;

    protected $table = 'jornadas_especiales';

    protected $fillable = ['profesional_id', 'local_id', 'fecha', 'atiende', 'desde', 'hasta', 'nota'];

    protected function casts(): array
    {
        return ['fecha' => 'date', 'atiende' => 'boolean'];
    }

    /** @return BelongsTo<Profesional, $this> */
    public function profesional(): BelongsTo
    {
        return $this->belongsTo(Profesional::class);
    }
}
