<?php

namespace App\Models;

use App\Support\EmpresaActual;
use Database\Factories\EmpresaFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Un cliente del CRM: su equipo, sus contactos, conversaciones, ventas y plan.
 *
 * @property int $id
 * @property string $nombre
 * @property string|null $logo
 * @property string|null $slug
 * @property-read string|null $logo_url
 * @property string $estado
 * @property 'manual'|'mora'|null $motivo_suspension
 * @property string $widget_clave
 * @property string|null $notas
 * @property string|null $razon_social
 * @property string|null $rut
 * @property string|null $giro
 * @property string|null $direccion
 * @property string|null $comuna
 * @property string|null $correo_facturacion
 * @property Carbon $created_at
 */
class Empresa extends Model
{
    /** @use HasFactory<EmpresaFactory> */
    use HasFactory;

    protected $fillable = ['nombre', 'logo', 'slug', 'estado', 'motivo_suspension', 'widget_clave', 'notas', 'razon_social', 'rut', 'giro', 'direccion', 'comuna', 'correo_facturacion'];

    /** Los campos de «Datos de facturación». */
    public const DATOS_FACTURACION = ['razon_social', 'rut', 'giro', 'direccion', 'comuna', 'correo_facturacion'];

    /** Las etapas con las que parte el pipeline de ventas. */
    public const ETAPAS = [
        ['nombre' => 'Nuevo', 'posicion' => 0, 'desenlace' => 'normal'],
        ['nombre' => 'Calificado', 'posicion' => 1, 'desenlace' => 'normal'],
        ['nombre' => 'Cotizado', 'posicion' => 2, 'desenlace' => 'normal'],
        ['nombre' => 'Ganado', 'posicion' => 3, 'desenlace' => 'ganado'],
        ['nombre' => 'Perdido', 'posicion' => 4, 'desenlace' => 'perdido'],
    ];

    protected static function booted(): void
    {
        static::creating(function (Empresa $empresa) {
            $empresa->widget_clave ??= Str::random(32);
            $empresa->slug ??= self::slugLibre($empresa->nombre);
        });
        // Toda empresa nueva parte con su pipeline armado.
        static::created(function (Empresa $empresa) {
            app(EmpresaActual::class)->en($empresa, fn () => collect(self::ETAPAS)->each(fn (array $e) => Etapa::query()->create($e)));
        });
    }

    /** Una dirección para `/c/{slug}` sacada del texto, que no use otra empresa (le suma -2, -3…). */
    public static function slugLibre(string $texto, ?int $salvo = null): string
    {
        $base = Str::limit(Str::slug($texto), 34, '') ?: 'empresa';
        $slug = $base;
        for ($i = 2; self::query()->where('slug', $slug)->when($salvo, fn ($q) => $q->whereKeyNot($salvo))->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    /** @return Attribute<string|null, never> URL pública del logo, si subió uno. */
    protected function logoUrl(): Attribute
    {
        return Attribute::get(fn () => $this->logo ? Storage::disk('public')->url($this->logo) : null);
    }

    public function activa(): bool
    {
        return $this->estado === 'activa';
    }

    /** @return HasMany<User, $this> */
    public function usuarios(): HasMany
    {
        return $this->hasMany(User::class)->withoutGlobalScopes();
    }

    /** @return HasMany<Conversacion, $this> */
    public function conversaciones(): HasMany
    {
        return $this->hasMany(Conversacion::class)->withoutGlobalScopes();
    }

    /** @return HasMany<Pago, $this> */
    public function pagos(): HasMany
    {
        return $this->hasMany(Pago::class)->withoutGlobalScopes();
    }

    /** @return HasMany<Factura, $this> */
    public function facturas(): HasMany
    {
        return $this->hasMany(Factura::class)->withoutGlobalScopes();
    }

    /** Si ya dejó los datos para facturarle (razón social y RUT). */
    public function tieneDatosDeFacturacion(): bool
    {
        return filled($this->razon_social) && filled($this->rut);
    }

    /** @return HasMany<Suscripcion, $this> */
    public function suscripciones(): HasMany
    {
        return $this->hasMany(Suscripcion::class)->withoutGlobalScopes();
    }
}
