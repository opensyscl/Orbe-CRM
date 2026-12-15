<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Una dirección de soporte del canal de correo. Los correos que le llegan se reenvían a su dirección de entrada.
 *
 * @property int $id
 * @property string $direccion
 * @property string|null $nombre
 * @property string $token
 * @property Carbon|null $recibido_at
 */
class DireccionCorreo extends Model
{
    use DeEmpresa;

    protected $table = 'direcciones_correo';

    protected $fillable = ['direccion', 'nombre'];

    protected function casts(): array
    {
        return ['recibido_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::creating(fn (DireccionCorreo $d) => $d->token ??= Str::lower(Str::random(24)));
    }

    /** A dónde se reenvían los correos de esta dirección. */
    public function entrada(): string
    {
        return $this->token.'@'.config('services.correo.dominio_entrada');
    }

    public function dominio(): string
    {
        return Str::after($this->direccion, '@');
    }
}
