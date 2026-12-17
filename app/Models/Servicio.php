<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\Storage;

/**
 * Lo que se reserva: un corte, un color, una sesión. Como en AgendaPro: precio, duración, quién lo hace, cómo se ve
 * y se paga en el sitio de reservas, y opciones de cómo se atiende.
 *
 * @property int $id
 * @property int $categoria_id
 * @property string $nombre
 * @property int $precio en pesos
 * @property int $duracion en minutos
 * @property bool $activo
 * @property bool $en_linea si se puede reservar desde el sitio
 * @property bool $mostrar_duracion
 * @property bool $mostrar_precio
 * @property string|null $descripcion
 * @property string $pago `no`, `abono` (una parte al reservar) o `total`
 * @property int|null $abono en pesos, con `pago` = `abono`
 * @property list<string>|null $imagenes rutas en el disco `public`, hasta 3
 * @property bool $videollamada
 * @property bool $a_domicilio
 * @property int|null $simultaneos cuántos clientes pueden reservar la misma hora (una clase); null: uno
 * @property bool $con_iva si el precio incluye IVA en el comprobante
 * @property int $descanso minutos libres después de cada reserva
 * @property int $comision para el profesional que lo hace
 * @property string $comision_tipo `%` o `$`
 * @property string $tipo `servicio`, `sesiones` (se vende por N sesiones), `clase` (horario fijo y cupos) o `paquete`
 * @property int|null $sesiones con `tipo` = `sesiones`
 * @property int|null $capacidad cupos de la clase
 * @property list<array{dia: int, hora: string, profesional_id: int|null}>|null $horario_clase cuándo se da la clase
 * @property string|null $paquete_modo `secuencial` (uno tras otro) o `paralelo` (a la vez)
 * @property string $restriccion `ninguna`, `rango` (cada día entre dos horas) u `horas` (solo a esas horas, esos días)
 * @property array{semana?: list<array{dia: int, activo: bool, desde: string, hasta: string}>, horas?: list<string>, dias?: list<int>}|null $restriccion_datos
 * @property int $orden
 * @property-read list<string> $imagenes_url
 */
class Servicio extends Model
{
    use DeEmpresa;

    public const PAGOS = ['no', 'abono', 'total'];

    public const TIPOS = ['servicio', 'sesiones', 'clase', 'paquete'];

    protected $fillable = [
        'categoria_id', 'nombre', 'precio', 'duracion', 'activo', 'en_linea', 'mostrar_duracion', 'mostrar_precio', 'descripcion',
        'pago', 'abono', 'imagenes', 'videollamada', 'a_domicilio', 'simultaneos', 'con_iva', 'descanso', 'comision', 'comision_tipo',
        'tipo', 'sesiones', 'capacidad', 'horario_clase', 'paquete_modo', 'restriccion', 'restriccion_datos', 'orden',
    ];

    protected function casts(): array
    {
        return [
            'precio' => 'integer', 'duracion' => 'integer', 'activo' => 'boolean', 'en_linea' => 'boolean', 'mostrar_duracion' => 'boolean',
            'mostrar_precio' => 'boolean', 'abono' => 'integer', 'imagenes' => 'array', 'videollamada' => 'boolean', 'a_domicilio' => 'boolean',
            'simultaneos' => 'integer', 'con_iva' => 'boolean', 'descanso' => 'integer', 'comision' => 'integer',
            'sesiones' => 'integer', 'capacidad' => 'integer', 'horario_clase' => 'array', 'restriccion_datos' => 'array', 'orden' => 'integer',
        ];
    }

    protected function imagenesUrl(): Attribute
    {
        return Attribute::get(fn () => array_map(fn (string $r) => Storage::disk('public')->url($r), $this->imagenes ?? []));
    }

    /** @return BelongsTo<CategoriaServicio, $this> */
    public function categoria(): BelongsTo
    {
        return $this->belongsTo(CategoriaServicio::class);
    }

    /** @return BelongsToMany<Profesional, $this> */
    public function profesionales(): BelongsToMany
    {
        return $this->belongsToMany(Profesional::class, 'profesional_servicio');
    }

    /** @return BelongsToMany<Recurso, $this> */
    public function recursos(): BelongsToMany
    {
        return $this->belongsToMany(Recurso::class, 'recurso_servicio');
    }

    /** Los servicios de un paquete, con el precio que tienen dentro de él. @return BelongsToMany<Servicio, $this> */
    public function incluidos(): BelongsToMany
    {
        return $this->belongsToMany(Servicio::class, 'paquete_servicio', 'paquete_id', 'servicio_id')
            ->withPivot(['precio', 'orden'])->orderByPivot('orden');
    }
}
