<?php

namespace Database\Factories;

use App\Models\Contacto;
use App\Models\Etapa;
use App\Models\Negocio;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Negocio> */
class NegocioFactory extends Factory
{
    public function definition(): array
    {
        return [
            'contacto_id' => Contacto::factory(),
            'etapa_id' => fn () => Etapa::query()->enOrden()->value('id'),
            'titulo' => 'Cóctel para '.fake()->numberBetween(20, 200).' personas',
            'monto' => fake()->numberBetween(2, 80) * 50000,
        ];
    }
}
