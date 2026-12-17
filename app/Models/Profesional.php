<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * Quien atiende las reservas: una persona del equipo (con `user_id`) o alguien sin cuenta en el CRM.
 * `horario` trae los 7 días, de lunes (1) a domingo (7), cada uno con `activo`, `desde` y `hasta`.
 *
 * @property int $id
 * @property int|null $user_id
 * @property string $nombre
 * @property string|null $correo
 * @property string|null $telefono
 * @property string|null $cargo
 * @property string|null $descripcion lo que ve el cliente al elegirlo
 * @property int|null $grupo_id
 * @property int|null $local_id
 * @property string|null $foto ruta en el disco `public`
 * @property int|null $dibujo el avatar dibujado que se eligió (`/image/avatars/persona-N.png`, de 1 a 15)
 * @property-read string|null $foto_url la propia, el dibujo elegido o la de perfil de quien está vinculado, en ese orden
 * @property bool $activo
 * @property bool $en_linea si el cliente puede reservarle solo; si no, solo el equipo le agenda
 * @property list<array{dia: int, activo: bool, desde: string, hasta: string}> $horario
 * @property int $orden
 */
class Profesional extends Model
{
    use DeEmpresa;

    protected $table = 'profesionales';

    protected $fillable = ['user_id', 'nombre', 'correo', 'telefono', 'cargo', 'descripcion', 'grupo_id', 'local_id', 'foto', 'dibujo', 'activo', 'en_linea', 'horario', 'orden'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'en_linea' => 'boolean', 'horario' => 'array'];
    }

    /** @return Attribute<string|null, never> */
    protected function fotoUrl(): Attribute
    {
        return Attribute::get(fn () => match (true) {
            (bool) $this->foto => Storage::disk('public')->url($this->foto),
            (bool) $this->dibujo => "/image/avatars/persona-{$this->dibujo}.png",
            default => $this->usuario?->avatar,
        });
    }

    /** @return BelongsTo<User, $this> */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return HasMany<JornadaEspecial, $this> */
    public function jornadas(): HasMany
    {
        return $this->hasMany(JornadaEspecial::class);
    }

    /** @return BelongsTo<GrupoProfesional, $this> */
    public function grupo(): BelongsTo
    {
        return $this->belongsTo(GrupoProfesional::class, 'grupo_id');
    }

    /** @return BelongsTo<Local, $this> */
    public function local(): BelongsTo
    {
        return $this->belongsTo(Local::class);
    }

    /** @return BelongsToMany<Servicio, $this> */
    public function servicios(): BelongsToMany
    {
        return $this->belongsToMany(Servicio::class, 'profesional_servicio');
    }
}
