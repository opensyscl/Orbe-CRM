<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * La venta de un producto, a un cliente o al equipo (`interna`, a precio interno). Descuenta el stock del local; si se
 * anula, lo devuelve. Los montos van en pesos.
 *
 * @property int $id
 * @property int $producto_id
 * @property int $local_id
 * @property int|null $vendedor_id
 * @property int|null $contacto_id
 * @property int $cantidad
 * @property int $precio por unidad
 * @property int $total
 * @property int $comision
 * @property bool $interna
 * @property string|null $nota
 * @property Carbon|null $anulada_at
 * @property Carbon $created_at
 */
class VentaProducto extends Model
{
    use DeEmpresa;

    protected $table = 'ventas_productos';

    protected $fillable = ['producto_id', 'local_id', 'vendedor_id', 'contacto_id', 'cantidad', 'precio', 'total', 'comision', 'interna', 'nota', 'anulada_at'];

    protected function casts(): array
    {
        return [
            'cantidad' => 'integer', 'precio' => 'integer', 'total' => 'integer', 'comision' => 'integer', 'interna' => 'boolean',
            'anulada_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Producto, $this> */
    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class);
    }

    /** @return BelongsTo<Local, $this> */
    public function local(): BelongsTo
    {
        return $this->belongsTo(Local::class);
    }

    /** @return BelongsTo<User, $this> */
    public function vendedor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendedor_id');
    }

    /** @return BelongsTo<Contacto, $this> */
    public function contacto(): BelongsTo
    {
        return $this->belongsTo(Contacto::class);
    }
}
