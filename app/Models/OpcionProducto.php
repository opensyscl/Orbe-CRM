<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;

/**
 * Una categoría, marca o formato de producto («Shampoo», «L'Oréal», «500 ml»).
 *
 * @property int $id
 * @property string $tipo categoria · marca · formato
 * @property string $nombre
 */
class OpcionProducto extends Model
{
    use DeEmpresa;

    public const TIPOS = ['categoria' => 'categoría', 'marca' => 'marca', 'formato' => 'formato'];

    protected $table = 'opciones_producto';

    protected $fillable = ['tipo', 'nombre'];
}
