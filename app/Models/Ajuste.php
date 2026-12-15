<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Un ajuste del espacio de trabajo (clave y valor), por ejemplo si se reparten las conversaciones nuevas.
 *
 * @property string $clave
 * @property mixed $valor
 */
class Ajuste extends Model
{
    protected $table = 'ajustes';

    protected $primaryKey = 'clave';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['clave', 'valor'];

    protected function casts(): array
    {
        return ['valor' => 'json'];
    }

    public static function leer(string $clave, mixed $defecto = null): mixed
    {
        return static::query()->find($clave)->valor ?? $defecto;
    }

    public static function guardar(string $clave, mixed $valor): void
    {
        static::query()->updateOrCreate(['clave' => $clave], ['valor' => $valor]);
    }
}
