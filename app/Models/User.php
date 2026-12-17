<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property bool $super_admin
 * @property Carbon|null $ultimo_acceso_at
 */
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use DeEmpresa, HasFactory, HasRoles, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'foto',
        'google_calendar',
    ];

    /**
     * La foto va a la vista ya como URL, en `avatar`.
     *
     * @var list<string>
     */
    protected $appends = ['avatar'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'ausente' => 'boolean',
            'super_admin' => 'boolean',
            'ultimo_acceso_at' => 'datetime',
            'avisos_correo' => 'array',
            'password' => 'hashed',
            'google_calendar' => 'encrypted:array',
        ];
    }

    /**
     * Las personas del equipo del cliente: las que cuentan en el cupo y en el cobro (no el super admin).
     *
     * @param  Builder<User>  $query
     */
    public function scopeDelEquipo(Builder $query): void
    {
        $query->where('super_admin', false);
    }

    /** El usuario del panel de super admin: no es de ninguna empresa y sólo entra a /superadmin. */
    public function esDelPanel(): bool
    {
        return $this->super_admin && $this->empresa_id === null;
    }

    /** @return Attribute<string|null, never> URL pública de la foto de perfil, si subió una. */
    protected function avatar(): Attribute
    {
        return Attribute::get(fn () => $this->foto ? Storage::disk('public')->url($this->foto) : null);
    }

    /** @return HasMany<Conversacion, $this> Las conversaciones que tiene asignadas. */
    public function conversaciones(): HasMany
    {
        return $this->hasMany(Conversacion::class);
    }

    /** Los avisos por correo que se pueden prender o apagar, con su valor de siempre. */
    public const AVISOS = ['asignacion' => true, 'mencion' => true, 'citas' => true];

    /** @return array<string, bool> */
    public function avisos(): array
    {
        return array_merge(self::AVISOS, array_intersect_key((array) $this->avisos_correo, self::AVISOS));
    }

    public function quiereAviso(string $aviso): bool
    {
        return (bool) ($this->avisos()[$aviso] ?? false);
    }
}
