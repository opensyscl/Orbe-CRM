<?php

namespace App\Models\Concerns;

use App\Models\Empresa;
use App\Scopes\EmpresaScope;
use App\Support\EmpresaActual;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * El modelo es de una empresa: se filtra por la actual y, al crearse, queda en ella.
 *
 * @property int|null $empresa_id
 */
trait DeEmpresa
{
    public static function bootDeEmpresa(): void
    {
        static::addGlobalScope(new EmpresaScope);
        static::creating(function ($modelo) {
            $modelo->empresa_id ??= app(EmpresaActual::class)->id();
        });
    }

    /** @return BelongsTo<Empresa, $this> */
    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }
}
