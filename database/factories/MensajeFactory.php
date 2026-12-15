<?php

namespace Database\Factories;

use App\Enums\AutorMensaje;
use App\Models\Conversacion;
use App\Models\Mensaje;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Mensaje>
 */
class MensajeFactory extends Factory
{
    protected $model = Mensaje::class;

    public function definition(): array
    {
        return [
            'conversacion_id' => Conversacion::factory(),
            'autor' => AutorMensaje::Contacto,
            'cuerpo' => fake()->sentence(),
            'privado' => false,
        ];
    }
}
