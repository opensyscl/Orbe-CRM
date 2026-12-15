<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Un aviso del super admin para todas las empresas: sale como franja arriba de la app.
 *
 * @property int $id
 * @property string $titulo
 * @property string|null $cuerpo
 * @property string $tono
 * @property string|null $link
 * @property bool $activo
 * @property Carbon|null $desde
 * @property Carbon|null $hasta
 * @property Carbon $created_at
 */
class Anuncio extends Model
{
    protected $fillable = ['titulo', 'cuerpo', 'tono', 'link', 'activo', 'desde', 'hasta'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'desde' => 'datetime', 'hasta' => 'datetime'];
    }

    /** @param  Builder<Anuncio>  $query */
    public function scopeVisibles(Builder $query): void
    {
        $query->where('activo', true)
            ->where(fn (Builder $q) => $q->whereNull('desde')->orWhere('desde', '<=', now()))
            ->where(fn (Builder $q) => $q->whereNull('hasta')->orWhere('hasta', '>', now()));
    }
}
