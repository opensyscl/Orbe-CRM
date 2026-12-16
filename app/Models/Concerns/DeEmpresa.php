<?php

namespace App\Models\Concerns;

use App\Models\Empresa;
use App\Scopes\EmpresaScope;
use App\Support\EmpresaActual;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * El modelo es de una empresa: se filtra por la actual y, al crearse, queda en ella. Sin empresa actual (consola,
 * jobs, seeders), queda en la de su padre si el modelo lo dice con `padreConEmpresa()`.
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
            if ($modelo->empresa_id === null && method_exists($modelo, 'padreConEmpresa')) {
                $relacion = $modelo->padreConEmpresa();
                $modelo->empresa_id = $relacion->getRelated()->newQueryWithoutScopes()
                    ->whereKey($modelo->getAttribute($relacion->getForeignKeyName()))
                    ->value('empresa_id');
            }
        });
    }

    /** @return BelongsTo<Empresa, $this> */
    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }
}
