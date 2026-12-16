<?php

namespace App\Models;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Enums\Prioridad;
use App\Models\Concerns\DeEmpresa;
use App\Support\AgenteIa;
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
 * @property Carbon|null $resuelta_at
 * @property Carbon|null $archivada_at Fuera de la bandeja hasta que el cliente vuelva a escribir.
 * @property-read Contacto $contacto
 * @property-read User|null $agente
 * @property int|null $agente_ia_id El agente IA elegido para ésta; null, el del canal.
 * @property bool $bot_pausado Contesta una persona: el agente IA no responde.
 * @property-read Agente|null $agenteIa
 * @property-read Mensaje|null $ultimoMensaje
 */
class Conversacion extends Model
{
    /** @use HasFactory<ConversacionFactory> */
    use DeEmpresa, HasFactory;

    protected $table = 'conversaciones';

    protected $hidden = ['widget_token'];

    protected $fillable = ['contacto_id', 'canal', 'widget_token', 'estado', 'user_id', 'equipo', 'prioridad', 'etiquetas', 'no_leidos', 'ultimo_mensaje_at', 'resuelta_at', 'archivada_at', 'agente_ia_id', 'bot_pausado'];

    protected function casts(): array
    {
        return [
            'canal' => Canal::class,
            'estado' => EstadoConversacion::class,
            'prioridad' => Prioridad::class,
            'etiquetas' => 'array',
            'ultimo_mensaje_at' => 'datetime',
            'resuelta_at' => 'datetime',
            'archivada_at' => 'datetime',
            'bot_pausado' => 'boolean',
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

    /** @return BelongsTo<Agente, $this> */
    public function agenteIa(): BelongsTo
    {
        return $this->belongsTo(Agente::class, 'agente_ia_id');
    }

    /** El agente IA que contesta ésta: el elegido o el del canal, salvo que el bot esté en pausa. */
    public function agenteQueContesta(): ?Agente
    {
        return $this->bot_pausado ? null : ($this->agenteIa ?? Agente::delCanal($this->canal));
    }

    /**
     * Por qué nadie le va a contestar al cliente, para avisarle al equipo: sin IA configurada, con el bot en pausa o
     * sin un agente para el canal. Null si contesta alguien o si lo último no es del cliente.
     */
    public function porQueNoContesta(): ?string
    {
        if ($this->mensajes()->where('privado', false)->latest('id')->first(['autor'])?->autor !== AutorMensaje::Contacto) {
            return null;
        }

        return match (true) {
            $this->bot_pausado => 'pausado',
            ! AgenteIa::disponible() => 'sin-ia',
            $this->agenteQueContesta() === null => 'sin-agente',
            default => null,
        };
    }

    /**
     * Si el bot está armando una respuesta: lo último es del cliente, hace poco, y hay un agente que contesta. Pasado el
     * minuto se da por perdida, para que la espera no quede colgada si la IA falló.
     */
    public function botPensando(bool $conUltimoCargado = false): bool
    {
        // En la lista ya viene `ultimoMensaje` cargado: no se pide otra vez por cada fila.
        $ultimo = $conUltimoCargado ? $this->ultimoMensaje : $this->mensajes()->where('privado', false)->latest('id')->first(['autor', 'created_at']);

        return $ultimo?->autor === AutorMensaje::Contacto && $ultimo->created_at->gt(now()->subMinute())
            && AgenteIa::disponible() && $this->agenteQueContesta() !== null;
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
