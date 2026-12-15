<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Un cobro de la suscripción, tal como lo informó Mercado Pago.
 *
 * @property int $id
 * @property int $suscripcion_id
 * @property string $mp_pago_id
 * @property int $monto
 * @property string $estado
 * @property Carbon|null $pagado_at
 * @property Carbon $created_at
 */
class Pago extends Model
{
    use DeEmpresa;

    protected $fillable = ['empresa_id', 'suscripcion_id', 'mp_pago_id', 'monto', 'estado', 'pagado_at'];

    protected function casts(): array
    {
        return ['pagado_at' => 'datetime'];
    }

    /** @return BelongsTo<Suscripcion, $this> */
    public function suscripcion(): BelongsTo
    {
        return $this->belongsTo(Suscripcion::class);
    }
}
