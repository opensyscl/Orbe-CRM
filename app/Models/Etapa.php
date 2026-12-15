<?php

namespace App\Models;

use App\Enums\Desenlace;
use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $nombre
 * @property int $posicion
 * @property Desenlace $desenlace
 */
class Etapa extends Model
{
    use DeEmpresa;

    protected $fillable = ['nombre', 'posicion', 'desenlace'];

    protected function casts(): array
    {
        return ['desenlace' => Desenlace::class];
    }

    /** @return HasMany<Negocio, $this> */
    public function negocios(): HasMany
    {
        return $this->hasMany(Negocio::class);
    }

    /** @param Builder<Etapa> $query */
    public function scopeEnOrden(Builder $query): void
    {
        $query->orderBy('posicion')->orderBy('id');
    }
}
