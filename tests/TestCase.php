<?php

namespace Tests;

use App\Models\Empresa;
use App\Support\EmpresaActual;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Schema;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Cada test corre dentro de una empresa, como alguien que inició sesión en ella.
        if (Schema::hasTable('empresas')) {
            $empresa = Empresa::query()->first() ?? Empresa::query()->create(['nombre' => 'Empresa de prueba']);
            app(EmpresaActual::class)->poner($empresa);
        }
    }
}
