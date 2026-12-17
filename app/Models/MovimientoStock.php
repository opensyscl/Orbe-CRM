<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Una entrada o salida de stock, con cuánto quedó después. Es el historial: no se edita ni se borra.
 *
 * @property int $id
 * @property int $producto_id
 * @property int $local_id
 * @property int|null $user_id
 * @property int $cantidad positiva si entra, negativa si sale
 * @property int $saldo
 * @property string $motivo
 * @property string|null $nota
 * @property Carbon $created_at
 */
class MovimientoStock extends Model
{
    use DeEmpresa;

    public const MOTIVOS = [
        'inicial' => 'Stock inicial', 'compra' => 'Compra', 'ajuste' => 'Ajuste de inventario', 'uso' => 'Uso interno',
        'venta' => 'Venta', 'devolucion' => 'Venta anulada', 'merma' => 'Merma o vencido', 'carga' => 'Carga masiva',
    ];

    protected $table = 'movimientos_stock';

    protected $fillable = ['producto_id', 'local_id', 'user_id', 'cantidad', 'saldo', 'motivo', 'nota'];

    protected function casts(): array
    {
        return ['cantidad' => 'integer', 'saldo' => 'integer'];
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
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
