<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * Un local (sucursal) donde se atiende con reserva. Toda empresa con Reservas tiene al menos uno, con su nombre.
 * Como en AgendaPro: dirección, contacto, horario de la semana y lo que ve el cliente en el sitio de reservas.
 *
 * @property int $id
 * @property string $nombre
 * @property string|null $direccion
 * @property string|null $direccion_extra oficina, piso o local dentro de la dirección
 * @property string $zona_horaria
 * @property string|null $telefono
 * @property bool $whatsapp si los clientes pueden escribirle por WhatsApp a ese teléfono
 * @property string|null $correo
 * @property list<array{dia: int, activo: bool, desde: string, hasta: string}>|null $horario
 * @property bool $activo
 * @property bool $en_linea si acepta reservas en línea desde el sitio
 * @property bool $a_domicilio si solo atiende a domicilio
 * @property string|null $telefono_secundario
 * @property string|null $descripcion
 * @property string|null $portada ruta en el disco `public`
 * @property list<string>|null $correos_stock quiénes reciben el aviso de stock bajo
 * @property-read string|null $portada_url
 */
class Local extends Model
{
    use DeEmpresa;

    protected $table = 'locales';

    protected $fillable = [
        'nombre', 'direccion', 'direccion_extra', 'zona_horaria', 'telefono', 'whatsapp', 'correo', 'horario', 'activo',
        'en_linea', 'a_domicilio', 'telefono_secundario', 'descripcion', 'portada', 'correos_stock',
    ];

    protected function casts(): array
    {
        return ['whatsapp' => 'boolean', 'horario' => 'array', 'correos_stock' => 'array', 'activo' => 'boolean', 'en_linea' => 'boolean', 'a_domicilio' => 'boolean'];
    }

    protected function portadaUrl(): Attribute
    {
        return Attribute::get(fn () => $this->portada ? Storage::disk('public')->url($this->portada) : null);
    }

    /** @return HasMany<GrupoProfesional, $this> */
    public function grupos(): HasMany
    {
        return $this->hasMany(GrupoProfesional::class);
    }

    /** @return HasMany<Profesional, $this> */
    public function profesionales(): HasMany
    {
        return $this->hasMany(Profesional::class);
    }

    /** @return HasMany<JornadaEspecial, $this> */
    public function jornadas(): HasMany
    {
        return $this->hasMany(JornadaEspecial::class);
    }
}
