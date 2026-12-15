<?php

namespace App\Support;

/** Un cliente inventado para el probador: nombre chileno y un celular +56 9 de mentira. */
class PersonaAlAzar
{
    private const NOMBRES = ['Valentina', 'Catalina', 'Javiera', 'Antonia', 'Fernanda', 'Camila', 'Isidora', 'Martina', 'Benjamín', 'Matías', 'Vicente', 'Tomás', 'Joaquín', 'Agustín', 'Cristóbal', 'Diego'];

    private const APELLIDOS = ['Díaz', 'González', 'Muñoz', 'Rojas', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Fuentes', 'Valenzuela', 'Araya', 'Castillo', 'Tapia', 'Reyes'];

    /** @return array{nombre: string, telefono: string} */
    public static function generar(): array
    {
        return [
            'nombre' => self::NOMBRES[array_rand(self::NOMBRES)].' '.self::APELLIDOS[array_rand(self::APELLIDOS)],
            'telefono' => sprintf('+56 9 %04d %04d', random_int(1000, 9999), random_int(0, 9999)),
        ];
    }
}
