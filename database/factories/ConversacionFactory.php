<?php

namespace Database\Factories;

use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Models\Contacto;
use App\Models\Conversacion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Conversacion>
 */
class ConversacionFactory extends Factory
{
    protected $model = Conversacion::class;

    public function definition(): array
    {
        return [
            'contacto_id' => Contacto::factory(),
            'canal' => Canal::WhatsApp,
            'estado' => EstadoConversacion::Abierta,
            'etiquetas' => [],
            'no_leidos' => 0,
            'ultimo_mensaje_at' => now(),
        ];
    }
}
