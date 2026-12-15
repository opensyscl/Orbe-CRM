<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * La suscripción de la instalación a un plan, cobrada por Mercado Pago (o activada a mano).
 *
 * @property int $id
 * @property string $plan
 * @property string $periodo
 * @property string $estado
 * @property int $usuarios
 * @property int $monto
 * @property string|null $mp_preapproval_id
 * @property string|null $correo_pagador
 * @property Carbon|null $proximo_cobro_at
 * @property Carbon|null $termina_at
 * @property int|null $user_id
 * @property Carbon $created_at
 */
class Suscripcion extends Model
{
    use DeEmpresa;

    protected $table = 'suscripciones';

    protected $fillable = ['plan', 'periodo', 'estado', 'usuarios', 'monto', 'mp_preapproval_id', 'correo_pagador', 'proximo_cobro_at', 'termina_at', 'user_id'];

    protected function casts(): array
    {
        return ['proximo_cobro_at' => 'datetime', 'termina_at' => 'datetime'];
    }

    /** @return HasMany<Pago, $this> */
    public function pagos(): HasMany
    {
        return $this->hasMany(Pago::class);
    }

    /**
     * Las que dan acceso hoy: activas o manuales sin fecha de término, o cualquiera (menos pendiente) con la fecha
     * por delante (una cancelada vale hasta el final de lo pagado; una pausada, durante la gracia).
     *
     * @param  Builder<Suscripcion>  $query
     */
    public function scopeVigentes(Builder $query): void
    {
        $query->where('estado', '!=', 'pendiente')->where(fn (Builder $q) => $q
            ->where(fn (Builder $q) => $q->whereIn('estado', ['activa', 'manual'])->whereNull('termina_at'))
            ->orWhere('termina_at', '>', now()));
    }

    public static function vigente(): ?self
    {
        return static::query()->vigentes()->latest('id')->first();
    }
}
