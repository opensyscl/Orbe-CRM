<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Una categoría de servicios (Color, Corte, Manicure) para ordenarlos en la lista y en el sitio de reservas.
 * Todo servicio está en una.
 *
 * @property int $id
 * @property string $nombre
 */
class CategoriaServicio extends Model
{
    use DeEmpresa;

    protected $table = 'categorias_servicios';

    protected $fillable = ['nombre', 'orden'];

    /** @return HasMany<Servicio, $this> */
    public function servicios(): HasMany
    {
        return $this->hasMany(Servicio::class, 'categoria_id');
    }
}
