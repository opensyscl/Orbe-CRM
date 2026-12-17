<?php

namespace App\Models;

use App\Enums\TipoActividad;
use App\Events\AgendaCambio;
use App\Jobs\SincronizarConGoogle;
use App\Models\Concerns\DeEmpresa;
use App\Support\GoogleCalendar;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Algo que hay que hacer en una fecha: llamar, reunirse, mandar la cotización.
 *
 * @property int $id
 * @property string $titulo
 * @property TipoActividad $tipo
 * @property string|null $notas
 * @property Carbon $vence_at
 * @property Carbon|null $termina_at
 * @property Carbon|null $hecha_at
 * @property int|null $user_id
 * @property int|null $negocio_id
 * @property int|null $contacto_id
 * @property string|null $google_event_id
 * @property int|null $servicio_id en una cita de Reservas
 * @property int|null $profesional_id
 * @property int|null $local_id
 * @property int|null $paquete_id si la cita es parte de un paquete
 * @property string|null $grupo las citas de un mismo paquete
 * @property int|null $precio
 * @property int|null $sesion en un servicio con sesiones, cuál es
 * @property string|null $estado `reservada`, `confirmada`, `cancelada` o `no_vino`
 */
class Actividad extends Model
{
    use DeEmpresa;

    protected $table = 'actividades';

    protected $fillable = ['titulo', 'tipo', 'notas', 'vence_at', 'termina_at', 'hecha_at', 'user_id', 'negocio_id', 'contacto_id',
        'servicio_id', 'profesional_id', 'local_id', 'paquete_id', 'grupo', 'precio', 'sesion', 'estado'];

    public const ESTADOS = ['reservada', 'confirmada', 'cancelada', 'no_vino'];

    /** La creó alguien que no tiene la agenda abierta (el agente IA): se avisa a todas, también a la propia. */
    public bool $desdeFuera = false;

    protected static function booted(): void
    {
        // Cada cambio avisa a las otras agendas abiertas y se copia al Google Calendar del responsable.
        static::saved(function (Actividad $actividad) {
            AgendaCambio::dispatch($actividad->empresa_id, $actividad->desdeFuera ? null : auth()->id());
            // Si cambió de responsable, el evento sale del calendario del anterior.
            $anterior = $actividad->getOriginal('user_id');
            if ($actividad->wasChanged('user_id') && $actividad->google_event_id && $anterior) {
                SincronizarConGoogle::dispatch(null, $anterior, $actividad->google_event_id);
                $actividad->forceFill(['google_event_id' => null])->saveQuietly();
            }
            if (GoogleCalendar::conectado($actividad->responsable()->first())) {
                SincronizarConGoogle::dispatch($actividad->id);
            }
        });
        static::deleted(function (Actividad $actividad) {
            AgendaCambio::dispatch($actividad->empresa_id, auth()->id());
            if ($actividad->google_event_id && $actividad->user_id) {
                SincronizarConGoogle::dispatch(null, $actividad->user_id, $actividad->google_event_id);
            }
        });
    }

    protected function casts(): array
    {
        return ['tipo' => TipoActividad::class, 'vence_at' => 'datetime', 'termina_at' => 'datetime', 'hecha_at' => 'datetime',
            'precio' => 'integer', 'sesion' => 'integer'];
    }

    /** @return BelongsTo<User, $this> */
    public function responsable(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<Negocio, $this> */
    public function negocio(): BelongsTo
    {
        return $this->belongsTo(Negocio::class);
    }

    /** @return BelongsTo<Contacto, $this> */
    public function contacto(): BelongsTo
    {
        return $this->belongsTo(Contacto::class);
    }

    /** @return BelongsTo<Servicio, $this> */
    public function servicio(): BelongsTo
    {
        return $this->belongsTo(Servicio::class);
    }

    /** @return BelongsTo<Profesional, $this> */
    public function profesional(): BelongsTo
    {
        return $this->belongsTo(Profesional::class);
    }

    /** @return BelongsTo<Servicio, $this> */
    public function paquete(): BelongsTo
    {
        return $this->belongsTo(Servicio::class, 'paquete_id');
    }

    /** @return array<string, mixed> */
    public function paraLaVista(): array
    {
        $this->loadMissing(['negocio', 'contacto', 'responsable']);
        if ($this->tipo === TipoActividad::Cita) {
            $this->loadMissing(['servicio', 'profesional', 'paquete']);
        }

        return [
            'id' => $this->id,
            'titulo' => $this->titulo,
            'tipo' => $this->tipo->value,
            'notas' => $this->notas,
            'vence' => $this->vence_at->toIso8601String(),
            'termina' => ($this->termina_at ?? $this->vence_at->copy()->addMinutes(30))->toIso8601String(),
            'hecha' => $this->hecha_at?->toIso8601String(),
            'negocio' => $this->negocio ? ['id' => $this->negocio->id, 'titulo' => $this->negocio->titulo] : null,
            'contacto' => $this->contacto ? ['id' => $this->contacto->id, 'nombre' => $this->contacto->nombre] : null,
            'responsable' => $this->responsable ? ['id' => $this->responsable->id, 'nombre' => $this->responsable->name] : null,
            'cita' => $this->tipo === TipoActividad::Cita ? [
                'servicio' => $this->servicio ? ['id' => $this->servicio->id, 'nombre' => $this->servicio->nombre, 'sesiones' => $this->servicio->sesiones] : null,
                'profesional' => $this->profesional ? ['id' => $this->profesional->id, 'nombre' => $this->profesional->nombre, 'foto' => $this->profesional->foto_url] : null,
                'paquete' => $this->paquete?->nombre,
                'precio' => $this->precio,
                'sesion' => $this->sesion,
                'estado' => $this->estado ?? 'reservada',
            ] : null,
        ];
    }
}
