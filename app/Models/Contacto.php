<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Database\Factories\ContactoFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $nombre
 * @property string|null $cargo
 * @property string|null $empresa
 * @property string|null $correo
 * @property string|null $telefono
 * @property string|null $ubicacion
 * @property array<string, string>|null $atributos
 */
class Contacto extends Model
{
    /** @use HasFactory<ContactoFactory> */
    use DeEmpresa, HasFactory;

    protected $table = 'contactos';

    protected $fillable = ['nombre', 'cargo', 'empresa', 'correo', 'telefono', 'ubicacion', 'atributos'];

    protected function casts(): array
    {
        return ['atributos' => 'array'];
    }

    /** @return HasMany<Conversacion, $this> */
    public function conversaciones(): HasMany
    {
        return $this->hasMany(Conversacion::class);
    }

    /** @return HasMany<Negocio, $this> */
    public function negocios(): HasMany
    {
        return $this->hasMany(Negocio::class);
    }
}
