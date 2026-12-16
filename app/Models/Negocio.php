<?php

namespace App\Models;

use App\Enums\Desenlace;
use App\Models\Concerns\DeEmpresa;
use Database\Factories\NegocioFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Una venta posible con un contacto: avanza por las etapas del embudo hasta ganarse o perderse.
 *
 * @property int $id
 * @property int $contacto_id
 * @property int|null $conversacion_id
 * @property int $etapa_id
 * @property int|null $user_id
 * @property string $titulo
 * @property int $monto
 * @property int $posicion
 * @property string|null $notas
 * @property string|null $motivo_perdida
 * @property Carbon|null $cerrado_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Negocio extends Model
{
    /** @use HasFactory<NegocioFactory> */
    use DeEmpresa, HasFactory;

    protected $fillable = ['contacto_id', 'conversacion_id', 'etapa_id', 'user_id', 'titulo', 'monto', 'posicion', 'notas', 'motivo_perdida', 'cerrado_at'];

    protected function casts(): array
    {
        return ['monto' => 'integer', 'cerrado_at' => 'datetime'];
    }

    /** @return BelongsTo<Contacto, $this> */
    public function contacto(): BelongsTo
    {
        return $this->belongsTo(Contacto::class);
    }

    /** @return BelongsTo<Conversacion, $this> */
    public function conversacion(): BelongsTo
    {
        return $this->belongsTo(Conversacion::class);
    }

    /** @return BelongsTo<Etapa, $this> */
    public function etapa(): BelongsTo
    {
        return $this->belongsTo(Etapa::class);
    }

    /** @return BelongsTo<User, $this> */
    public function responsable(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return HasMany<Actividad, $this> */
    public function actividades(): HasMany
    {
        return $this->hasMany(Actividad::class);
    }

    /** @return HasMany<NegocioMovimiento, $this> */
    public function movimientos(): HasMany
    {
        return $this->hasMany(NegocioMovimiento::class);
    }

    /**
     * Los negocios de un contacto, para su ficha y la de sus conversaciones: primero los abiertos.
     *
     * @return list<array{id: int, titulo: string, monto: int, etapa: string, desenlace: string}>
     */
    public static function delContacto(int $contactoId): array
    {
        return self::query()
            ->with('etapa')
            ->where('contacto_id', $contactoId)
            ->orderByRaw('cerrado_at is not null')
            ->latest('updated_at')
            ->limit(10)
            ->get()
            ->map(fn (self $n) => [
                'id' => $n->id,
                'titulo' => $n->titulo,
                'monto' => $n->monto,
                'etapa' => $n->etapa->nombre,
                'desenlace' => $n->etapa->desenlace->value,
            ])
            ->values()
            ->all();
    }

    /**
     * Lo pasa a otra etapa (al final de la columna, o en $posicion), anota el movimiento y
     * marca o borra el cierre según el desenlace de la etapa.
     */
    public function moverA(Etapa $etapa, ?User $quien = null, ?int $posicion = null, ?string $motivoPerdida = null): void
    {
        $antes = $this->etapa_id;
        $cambiaDeEtapa = $antes !== $etapa->id;

        $this->forceFill([
            'etapa_id' => $etapa->id,
            'cerrado_at' => $etapa->desenlace->cierra() ? ($cambiaDeEtapa ? now() : ($this->cerrado_at ?? now())) : null,
            'motivo_perdida' => $etapa->desenlace === Desenlace::Perdido ? ($motivoPerdida ?? $this->motivo_perdida) : null,
        ]);
        $this->reordenar($etapa, $posicion);
        $this->save();

        if ($cambiaDeEtapa) {
            $this->movimientos()->create(['de_etapa_id' => $antes, 'a_etapa_id' => $etapa->id, 'user_id' => $quien?->id]);
        }
    }

    /** Deja el negocio en $posicion dentro de la columna y corre a los demás. Sin $posicion, al final. */
    private function reordenar(Etapa $etapa, ?int $posicion): void
    {
        $otros = self::query()->where('etapa_id', $etapa->id)->whereKeyNot($this->id ?? 0)
            ->orderBy('posicion')->orderBy('id')->pluck('id')->all();
        $posicion = $posicion === null ? count($otros) : max(0, min($posicion, count($otros)));
        array_splice($otros, $posicion, 0, [0]);

        foreach ($otros as $i => $id) {
            if ($id === 0) {
                $this->posicion = $i;
            } else {
                self::query()->whereKey($id)->update(['posicion' => $i]);
            }
        }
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
