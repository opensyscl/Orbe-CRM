<?php

namespace Database\Seeders;

use App\Models\RespuestaRapida;
use Illuminate\Database\Seeder;

class RespuestasRapidasSeeder extends Seeder
{
    public function run(): void
    {
        $respuestas = [
            'saludo' => '¡Hola {nombre}! Gracias por escribirnos. ¿En qué te podemos ayudar?',
            'cotizacion' => 'Para preparar tu cotización necesito: fecha del evento, comuna, número de personas y tipo de servicio (cóctel, almuerzo o cena).',
            'horario' => 'Atendemos de lunes a viernes de 9:00 a 19:00 y sábados de 10:00 a 14:00.',
            'menu' => 'Te comparto nuestras opciones de menú. Todas se pueden adaptar a opciones vegetarianas, veganas y sin gluten.',
            'seguimiento' => 'Hola {nombre}, ¿pudiste revisar la propuesta? Quedo atento a cualquier duda.',
            'gracias' => '¡Gracias a ti, {nombre}! Cualquier cosa, me escribes por aquí.',
        ];

        foreach ($respuestas as $atajo => $texto) {
            RespuestaRapida::updateOrCreate(['atajo' => $atajo], ['texto' => $texto]);
        }
    }
}
