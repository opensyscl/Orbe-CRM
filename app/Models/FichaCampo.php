<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Un dato de la ficha del negocio, con su fuente y su confianza (alta, media o baja). Sin valor está pendiente: el
 * agente lo pregunta, no lo inventa. Sin fuente y con valor, lo escribió la persona.
 *
 * @property int $id
 * @property string $clave
 * @property string $etiqueta
 * @property string|null $valor
 * @property int|null $fuente_id
 * @property string|null $confianza
 * @property bool $confirmado
 */
class FichaCampo extends Model
{
    use DeEmpresa;

    protected $table = 'ficha_campos';

    protected $fillable = ['clave', 'etiqueta', 'valor', 'fuente_id', 'confianza', 'confirmado'];

    protected function casts(): array
    {
        return ['confirmado' => 'boolean'];
    }

    /** @return BelongsTo<Fuente, $this> */
    public function fuente(): BelongsTo
    {
        return $this->belongsTo(Fuente::class);
    }
}
