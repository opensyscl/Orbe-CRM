<?php

namespace App\Models;

use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Cada vez que un negocio cambió de etapa; con de_etapa_id null, cuando se creó. */
class NegocioMovimiento extends Model
{
    use DeEmpresa;

    public const UPDATED_AT = null;

    protected $fillable = ['de_etapa_id', 'a_etapa_id', 'user_id'];

    /** @return BelongsTo<Etapa, $this> */
    public function de(): BelongsTo
    {
        return $this->belongsTo(Etapa::class, 'de_etapa_id');
    }

    /** @return BelongsTo<Etapa, $this> */
    public function a(): BelongsTo
    {
        return $this->belongsTo(Etapa::class, 'a_etapa_id');
    }

    /** @return BelongsTo<User, $this> */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * De dónde sale la empresa cuando se crea sin empresa actual.
     *
     * @return BelongsTo<Etapa, $this>
     */
    public function padreConEmpresa(): BelongsTo
    {
        return $this->a();
    }
}
