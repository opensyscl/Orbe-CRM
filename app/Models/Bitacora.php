<?php

namespace App\Models;

use App\Support\EmpresaActual;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Una acción sensible: quién, en qué empresa, qué y desde dónde. No se edita ni se borra.
 *
 * @property int $id
 * @property int|null $user_id
 * @property int|null $empresa_id
 * @property string $accion
 * @property string $descripcion
 * @property array<string, mixed>|null $detalle
 * @property string|null $ip
 * @property Carbon $created_at
 */
class Bitacora extends Model
{
    protected $table = 'bitacora';

    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'empresa_id', 'accion', 'descripcion', 'detalle', 'ip'];

    protected function casts(): array
    {
        return ['detalle' => 'array'];
    }

    /**
     * Anota una acción de quien está conectado. Con «entrar como», queda a nombre del super admin.
     *
     * @param  array<string, mixed>  $detalle
     */
    public static function anotar(string $accion, string $descripcion, array $detalle = [], Empresa|int|null $empresa = null): self
    {
        $request = request();
        $suplantador = $request->hasSession() ? $request->session()->get('suplantador_id') : null;
        if ($suplantador) {
            $detalle['como'] = $request->user()?->email;
        }

        return self::query()->create([
            'user_id' => $suplantador ?? $request->user()?->id,
            'empresa_id' => $empresa instanceof Empresa ? $empresa->id : ($empresa ?? app(EmpresaActual::class)->id()),
            'accion' => $accion,
            'descripcion' => $descripcion,
            'detalle' => $detalle ?: null,
            'ip' => $request->ip(),
        ]);
    }

    /** @return BelongsTo<User, $this> */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id')->withoutGlobalScopes();
    }

    /** @return BelongsTo<Empresa, $this> */
    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }
}
