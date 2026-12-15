<?php

namespace App\Models;

use App\Support\EmpresaActual;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Throwable;

/**
 * Un error de la app, juntado por su huella (clase, archivo y línea) para verlo en el panel.
 *
 * @property int $id
 * @property string $huella
 * @property string $clase
 * @property string $mensaje
 * @property string|null $archivo
 * @property int|null $linea
 * @property string|null $url
 * @property int|null $empresa_id
 * @property int|null $user_id
 * @property int $veces
 * @property Carbon|null $ultimo_at
 * @property Carbon|null $resuelto_at
 * @property Carbon $created_at
 */
class ErrorCapturado extends Model
{
    protected $table = 'errores';

    protected $fillable = ['huella', 'clase', 'mensaje', 'archivo', 'linea', 'url', 'empresa_id', 'user_id', 'veces', 'ultimo_at', 'resuelto_at'];

    protected function casts(): array
    {
        return ['ultimo_at' => 'datetime', 'resuelto_at' => 'datetime'];
    }

    /** Guarda el error; si ya estaba, suma una vez y lo vuelve a abrir. Nunca rompe: si falla, no pasa nada. */
    public static function capturar(Throwable $e): void
    {
        try {
            $archivo = str_replace(base_path().'/', '', $e->getFile());
            $huella = hash('sha256', get_class($e).'|'.$archivo.'|'.$e->getLine());
            $request = app()->runningInConsole() ? null : request();

            $fila = self::query()->firstOrNew(['huella' => $huella]);
            $fila->fill([
                'clase' => get_class($e),
                'mensaje' => mb_substr($e->getMessage() ?: '(sin mensaje)', 0, 2000),
                'archivo' => $archivo,
                'linea' => $e->getLine(),
                'url' => $request ? mb_substr($request->method().' '.$request->fullUrl(), 0, 250) : 'consola',
                'empresa_id' => app(EmpresaActual::class)->id(),
                'user_id' => $request?->user()?->id,
                'veces' => $fila->exists ? $fila->veces + 1 : 1,
                'ultimo_at' => now(),
                'resuelto_at' => null,
            ])->save();
        } catch (Throwable) {
            // Si la base no responde, el error igual queda en el log.
        }
    }

    /** @return BelongsTo<Empresa, $this> */
    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }
}
