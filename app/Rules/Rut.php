<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** Un RUT chileno con su dígito verificador (acepta puntos y guion: 76.123.456-7). */
class Rut implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (self::normalizar((string) $value) === null) {
            $fail('El RUT no es válido. Revisa el número y el dígito verificador.');
        }
    }

    /** Lo deja como 76123456-7, o null si el dígito no calza. */
    public static function normalizar(string $rut): ?string
    {
        $limpio = strtoupper(preg_replace('/[^0-9kK]/', '', $rut) ?? '');
        if (strlen($limpio) < 2) {
            return null;
        }
        $cuerpo = substr($limpio, 0, -1);
        $dv = substr($limpio, -1);
        if (! ctype_digit($cuerpo)) {
            return null;
        }

        $suma = 0;
        $factor = 2;
        for ($i = strlen($cuerpo) - 1; $i >= 0; $i--) {
            $suma += (int) $cuerpo[$i] * $factor;
            $factor = $factor === 7 ? 2 : $factor + 1;
        }
        $esperado = 11 - ($suma % 11);
        $esperado = match ($esperado) {
            11 => '0',
            10 => 'K',
            default => (string) $esperado,
        };

        return $esperado === $dv ? ltrim($cuerpo, '0')."-{$dv}" : null;
    }

    /** 76123456-7 → 76.123.456-7 */
    public static function formatear(?string $rut): ?string
    {
        if (! $rut || ! str_contains($rut, '-')) {
            return $rut;
        }
        [$cuerpo, $dv] = explode('-', $rut);

        return number_format((int) $cuerpo, 0, ',', '.')."-{$dv}";
    }
}
