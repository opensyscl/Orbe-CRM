<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;

/**
 * Un ajuste de la empresa (clave y valor), por ejemplo si se reparten las conversaciones nuevas.
 *
 * @property string $clave
 * @property mixed $valor
 */
class Ajuste extends Model
{
    use DeEmpresa;

    protected $table = 'ajustes';

    protected $fillable = ['clave', 'valor'];

    protected function casts(): array
    {
        return ['valor' => 'json'];
    }

    public static function leer(string $clave, mixed $defecto = null): mixed
    {
        return static::query()->where('clave', $clave)->first()->valor ?? $defecto;
    }

    public static function guardar(string $clave, mixed $valor): void
    {
        static::query()->updateOrCreate(['clave' => $clave], ['valor' => $valor]);
    }
}
