<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un grupo de profesionales de un local (por especialidad, turno o equipo) para verlos juntos en la lista y en la agenda.
 * Cada profesional está en un grupo o en ninguno.
 *
 * @property int $id
 * @property int|null $local_id
 * @property string $nombre
 */
class GrupoProfesional extends Model
{
    use DeEmpresa;

    protected $table = 'grupos_profesionales';

    protected $fillable = ['local_id', 'nombre'];

    /** @return HasMany<Profesional, $this> */
    public function profesionales(): HasMany
    {
        return $this->hasMany(Profesional::class, 'grupo_id');
    }

    /** @return BelongsTo<Local, $this> */
    public function local(): BelongsTo
    {
        return $this->belongsTo(Local::class);
    }
}
