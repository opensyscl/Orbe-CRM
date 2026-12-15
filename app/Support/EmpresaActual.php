<?php

namespace App\Support;

use App\Models\Empresa;

/**
 * La empresa con la que se trabaja en esta petición o en este job. Los modelos `DeEmpresa` se filtran por ella y la
 * ponen al crearse. Sin empresa (consola, panel del super admin) no se filtra nada.
 */
class EmpresaActual
{
    private ?int $id = null;

    public function poner(Empresa|int|null $empresa): void
    {
        $this->id = $empresa instanceof Empresa ? $empresa->id : $empresa;
    }

    public function id(): ?int
    {
        return $this->id;
    }

    public function hay(): bool
    {
        return $this->id !== null;
    }

    public function empresa(): ?Empresa
    {
        return $this->id ? Empresa::query()->find($this->id) : null;
    }

    /**
     * Corre algo dentro de otra empresa y vuelve a la de antes.
     *
     * @template T
     *
     * @param  callable(): T  $hacer
     * @return T
     */
    public function en(Empresa|int|null $empresa, callable $hacer): mixed
    {
        $antes = $this->id;
        $this->poner($empresa);
        try {
            return $hacer();
        } finally {
            $this->id = $antes;
        }
    }
}
