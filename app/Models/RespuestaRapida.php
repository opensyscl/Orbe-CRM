<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;

/**
 * Un texto que el equipo inserta escribiendo «/atajo» en la caja de respuesta.
 * `{nombre}` se cambia por el nombre de pila del contacto.
 *
 * @property int $id
 * @property string $atajo
 * @property string $texto
 */
class RespuestaRapida extends Model
{
    use DeEmpresa;

    protected $table = 'respuestas_rapidas';

    protected $fillable = ['atajo', 'texto'];
}
