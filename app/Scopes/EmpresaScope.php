<?php

namespace App\Scopes;

use App\Support\EmpresaActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/** Filtra por la empresa actual (si hay una). */
class EmpresaScope implements Scope
{
    /** @param  Builder<Model>  $builder */
    public function apply(Builder $builder, Model $model): void
    {
        $actual = app(EmpresaActual::class);
        if ($actual->hay()) {
            $builder->where($model->qualifyColumn('empresa_id'), $actual->id());
        }
    }
}
