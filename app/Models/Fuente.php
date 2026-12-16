<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * Un documento de Conocimiento: escrito acá, un archivo subido (PDF, Word, Excel, texto) o una página web. Vive en una
 * carpeta; `contenido` es lo que lee el agente (lo escrito o el texto sacado del archivo o la página). `estado`:
 * pendiente (se está leyendo), procesada o fallida (con `error` para la persona).
 *
 * @property int $id
 * @property int $carpeta_id
 * @property string $formato
 * @property string $nombre
 * @property string|null $url
 * @property string|null $archivo
 * @property int|null $bytes
 * @property string|null $contenido
 * @property string $estado
 * @property string|null $error
 * @property list<array{etiqueta: string, valor: string, motivo: string}>|null $descartados
 */
class Fuente extends Model
{
    use DeEmpresa;

    public const PENDIENTE = 'pendiente';

    public const PROCESADA = 'procesada';

    public const FALLIDA = 'fallida';

    protected $table = 'fuentes';

    protected $fillable = ['carpeta_id', 'formato', 'nombre', 'url', 'archivo', 'bytes', 'contenido', 'estado', 'error',
        'descartados', 'procesada_at', 'creada_por'];

    protected function casts(): array
    {
        return ['procesada_at' => 'datetime', 'descartados' => 'array'];
    }

    /** @return BelongsTo<CarpetaDeConocimiento, $this> */
    public function carpeta(): BelongsTo
    {
        return $this->belongsTo(CarpetaDeConocimiento::class, 'carpeta_id');
    }

    /** @return BelongsTo<User, $this> */
    public function autor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creada_por');
    }

    /** @return HasMany<FichaCampo, $this> */
    public function campos(): HasMany
    {
        return $this->hasMany(FichaCampo::class);
    }

    /**
     * Lo que sabe el agente: la ficha con valor y el texto de los documentos leídos, hasta `$tope` caracteres. Con un
     * `Agente`, sólo los documentos de las carpetas que lee.
     */
    public static function paraElAgente(int $tope = 12000, ?Agente $agente = null): string
    {
        $ficha = FichaCampo::query()->whereNotNull('valor')->orderBy('id')->get()
            ->map(fn (FichaCampo $c) => "- {$c->etiqueta}: {$c->valor}")->implode("\n");

        $documentos = self::query()->where('estado', self::PROCESADA)->whereNotNull('contenido')->where('contenido', '!=', '')
            ->when($agente, fn ($q) => $q->whereIn('carpeta_id', CarpetaDeConocimiento::queLee($agente)))
            ->latest('updated_at')->get(['nombre', 'contenido'])
            ->map(fn (self $f) => "## {$f->nombre}\n".trim((string) $f->contenido))->implode("\n\n");

        return Str::limit(collect([
            $ficha !== '' ? "Ficha del negocio:\n{$ficha}" : null,
            $documentos !== '' ? "Documentos:\n{$documentos}" : null,
        ])->filter()->implode("\n\n"), $tope, '');
    }
}
