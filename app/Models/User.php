<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable;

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
            'password' => 'hashed',
        ];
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
}
