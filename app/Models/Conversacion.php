<?php

namespace App\Models;

use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Enums\Prioridad;
use App\Models\Concerns\DeEmpresa;
use Database\Factories\ConversacionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $contacto_id
 * @property Canal $canal
 * @property string|null $widget_token
 * @property EstadoConversacion $estado
 * @property int|null $user_id
 * @property string|null $equipo
 * @property Prioridad|null $prioridad
 * @property list<string>|null $etiquetas
 * @property int $no_leidos
 * @property Carbon|null $ultimo_mensaje_at
 * @property-read Contacto $contacto
 * @property-read User|null $agente
 * @property-read Mensaje|null $ultimoMensaje
 */
class Conversacion extends Model
{
    /** @use HasFactory<ConversacionFactory> */
    use DeEmpresa, HasFactory;

    protected $table = 'conversaciones';

    protected $hidden = ['widget_token'];

    protected $fillable = ['contacto_id', 'canal', 'widget_token', 'estado', 'user_id', 'equipo', 'prioridad', 'etiquetas', 'no_leidos', 'ultimo_mensaje_at', 'resuelta_at'];

    protected function casts(): array
    {
        return [
            'canal' => Canal::class,
            'estado' => EstadoConversacion::class,
            'prioridad' => Prioridad::class,
            'etiquetas' => 'array',
            'ultimo_mensaje_at' => 'datetime',
            'resuelta_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Contacto, $this> */
    public function contacto(): BelongsTo
    {
        return $this->belongsTo(Contacto::class);
    }

    /** @return BelongsTo<User, $this> */
    public function agente(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return HasMany<Mensaje, $this> */
    public function mensajes(): HasMany
    {
        return $this->hasMany(Mensaje::class);
    }

    /**
     * El último mensaje que vio el contacto: las notas privadas no cuentan.
     *
     * @return HasOne<Mensaje, $this>
     */
    public function ultimoMensaje(): HasOne
    {
        return $this->hasOne(Mensaje::class)->ofMany(['id' => 'max'], fn ($q) => $q->where('privado', false));
    }

    /**
     * De dónde sale la empresa cuando se crea sin empresa actual.
     *
     * @return BelongsTo<Contacto, $this>
     */
    public function padreConEmpresa(): BelongsTo
    {
        return $this->contacto();
    }
}
