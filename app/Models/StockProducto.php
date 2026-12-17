<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Cuánto hay de un producto en un local y desde cuánto avisar. Es de la empresa del producto: no lleva `empresa_id`.
 *
 * @property int $id
 * @property int $producto_id
 * @property int $local_id
 * @property int $cantidad
 * @property int|null $minimo
 */
class StockProducto extends Model
{
    protected $table = 'stock_productos';

    protected $fillable = ['producto_id', 'local_id', 'cantidad', 'minimo'];

    protected function casts(): array
    {
        return ['cantidad' => 'integer', 'minimo' => 'integer'];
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
}
