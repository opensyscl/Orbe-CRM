<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Una carpeta de Conocimiento: agrupa documentos. Puede vivir dentro de otra, hasta `TOPE` niveles.
 *
 * @property int $id
 * @property int|null $padre_id
 * @property string $nombre
 * @property list<int>|null $agentes Los que la leen (sólo en las de arriba); null, todos.
 */
class CarpetaDeConocimiento extends Model
{
    use DeEmpresa;

    protected $table = 'conocimiento_carpetas';

    public const TOPE = 3;

    protected $fillable = ['padre_id', 'nombre', 'agentes'];

    protected function casts(): array
    {
        return ['agentes' => 'array'];
    }

    public function laLee(Agente $agente): bool
    {
        return $this->agentes === null || in_array($agente->id, array_map('intval', $this->agentes), true);
    }

    /** @return list<int> Las carpetas que lee el agente: las de arriba que lo incluyen y todo lo que tienen adentro. */
    public static function queLee(Agente $agente): array
    {
        $ids = [];
        foreach (self::query()->whereNull('padre_id')->get() as $raiz) {
            if ($raiz->laLee($agente)) {
                array_push($ids, $raiz->id, ...$raiz->descendientes());
            }
        }

        return $ids;
    }

    /** @return HasMany<Fuente, $this> */
    public function documentos(): HasMany
    {
        return $this->hasMany(Fuente::class, 'carpeta_id');
    }

    /** @return BelongsTo<self, $this> */
    public function padre(): BelongsTo
    {
        return $this->belongsTo(self::class, 'padre_id');
    }

    /** 1 la de arriba, 2 una subcarpeta, 3 la de adentro de ésa. */
    public function nivel(): int
    {
        $nivel = 1;
        for ($c = $this; $c->padre_id; $c = $c->padre) {
            $nivel++;
        }

        return $nivel;
    }

    /** @return list<int> Las subcarpetas, a cualquier profundidad. */
    public function descendientes(): array
    {
        $ids = [];
        $nivel = [$this->id];
        while ($nivel = self::whereIn('padre_id', $nivel)->pluck('id')->all()) {
            array_push($ids, ...$nivel);
        }

        return $ids;
    }

    /** Cuántos niveles ocupa con sus subcarpetas (1 si no tiene). */
    public function alto(): int
    {
        $alto = 1;
        $nivel = [$this->id];
        while ($nivel = self::whereIn('padre_id', $nivel)->pluck('id')->all()) {
            $alto++;
        }

        return $alto;
    }

    /** Donde caen los documentos que no eligieron carpeta (el sitio de la bienvenida). */
    public static function general(): self
    {
        return self::firstOrCreate(['nombre' => 'General', 'padre_id' => null]);
    }
}
