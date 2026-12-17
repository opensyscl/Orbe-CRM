<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Lo que hace falta para atender, aparte del profesional: un box, una camilla, un sillón. Con `cantidad` 2 se pueden
 * atender dos reservas a la vez que lo usen.
 *
 * @property int $id
 * @property int|null $local_id
 * @property string $nombre
 * @property int $cantidad
 * @property bool $activo
 */
class Recurso extends Model
{
    use DeEmpresa;

    protected $fillable = ['local_id', 'nombre', 'cantidad', 'activo'];

    protected function casts(): array
    {
        return ['cantidad' => 'integer', 'activo' => 'boolean'];
    }

    /** @return BelongsTo<Local, $this> */
    public function local(): BelongsTo
    {
        return $this->belongsTo(Local::class);
    }

    /** @return BelongsToMany<Servicio, $this> */
    public function servicios(): BelongsToMany
    {
        return $this->belongsToMany(Servicio::class, 'recurso_servicio');
    }
}
