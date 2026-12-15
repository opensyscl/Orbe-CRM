<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * La factura de cobro de un plan. Nace por pagar con su vencimiento (o ya pagada, si viene de un cobro de Mercado
 * Pago) y se marca pagada cuando llega la plata.
 *
 * @property int $id
 * @property int $empresa_id
 * @property int|null $pago_id
 * @property int $numero
 * @property string $concepto
 * @property int $neto
 * @property int $iva
 * @property int $total
 * @property array{razon_social: string, rut: string|null, giro: string|null, direccion: string|null, comuna: string|null, correo: string|null} $receptor
 * @property 'pendiente'|'pagada'|'anulada' $estado
 * @property string|null $motivo_anulacion
 * @property Carbon $emitida_at
 * @property Carbon|null $vence_at
 * @property Carbon|null $pagada_at
 * @property string|null $forma_pago
 * @property Carbon|null $enviada_at
 * @property int $recordatorios
 * @property Carbon|null $recordada_at
 * @property Carbon|null $anulada_at
 */
class Factura extends Model
{
    use DeEmpresa;

    protected $fillable = ['empresa_id', 'pago_id', 'numero', 'concepto', 'neto', 'iva', 'total', 'receptor', 'estado', 'motivo_anulacion', 'emitida_at', 'vence_at', 'pagada_at', 'forma_pago', 'enviada_at', 'recordatorios', 'recordada_at', 'anulada_at'];

    protected function casts(): array
    {
        return ['receptor' => 'array', 'emitida_at' => 'datetime', 'vence_at' => 'datetime', 'pagada_at' => 'datetime', 'enviada_at' => 'datetime', 'recordada_at' => 'datetime', 'anulada_at' => 'datetime'];
    }

    /** @return BelongsTo<Pago, $this> */
    public function pago(): BelongsTo
    {
        return $this->belongsTo(Pago::class)->withoutGlobalScopes();
    }

    public function vencida(): bool
    {
        return $this->estado === 'pendiente' && $this->vence_at !== null && $this->vence_at->isPast();
    }

    /** Lo que se muestra: una pendiente con la fecha pasada sale como vencida. */
    public function situacion(): string
    {
        return $this->vencida() ? 'vencida' : $this->estado;
    }

    public function folio(): string
    {
        return str_pad((string) $this->numero, 6, '0', STR_PAD_LEFT);
    }

    /** «Factura N° 000045». */
    public function titulo(): string
    {
        return "Factura N° {$this->folio()}";
    }

    public function archivo(): string
    {
        return "factura-{$this->folio()}.pdf";
    }
}
