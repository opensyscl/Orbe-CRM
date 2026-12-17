<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * Un producto que se vende o se usa al atender, con su stock en cada local. Los precios van en pesos, sin decimales.
 *
 * @property int $id
 * @property string $nombre
 * @property string|null $foto ruta en el disco `public`
 * @property-read string|null $foto_url
 * @property string|null $codigo código de barras
 * @property int|null $categoria_id
 * @property int|null $marca_id
 * @property int|null $formato_id
 * @property int $precio precio de venta al público
 * @property int|null $costo costo de compra
 * @property int|null $precio_interno precio de venta al equipo
 * @property string $comision_tipo % o $
 * @property int|null $comision
 * @property bool $iva_incluido
 * @property bool $alarma si avisa cuando baja del mínimo
 * @property bool $activo
 */
class Producto extends Model
{
    use DeEmpresa;

    protected $fillable = [
        'nombre', 'foto', 'codigo', 'categoria_id', 'marca_id', 'formato_id', 'precio', 'costo', 'precio_interno', 'comision_tipo',
        'comision', 'iva_incluido', 'alarma', 'activo',
    ];

    protected function casts(): array
    {
        return [
            'precio' => 'integer', 'costo' => 'integer', 'precio_interno' => 'integer', 'comision' => 'integer',
            'iva_incluido' => 'boolean', 'alarma' => 'boolean', 'activo' => 'boolean',
        ];
    }

    /** @return Attribute<string|null, never> */
    protected function fotoUrl(): Attribute
    {
        return Attribute::get(fn () => $this->foto ? Storage::disk('public')->url($this->foto) : null);
    }

    /** @return BelongsTo<OpcionProducto, $this> */
    public function categoria(): BelongsTo
    {
        return $this->belongsTo(OpcionProducto::class, 'categoria_id');
    }

    /** @return BelongsTo<OpcionProducto, $this> */
    public function marca(): BelongsTo
    {
        return $this->belongsTo(OpcionProducto::class, 'marca_id');
    }

    /** @return BelongsTo<OpcionProducto, $this> */
    public function formato(): BelongsTo
    {
        return $this->belongsTo(OpcionProducto::class, 'formato_id');
    }

    /** @return HasMany<StockProducto, $this> */
    public function stock(): HasMany
    {
        return $this->hasMany(StockProducto::class);
    }

    /** @return HasMany<MovimientoStock, $this> */
    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoStock::class);
    }
}
