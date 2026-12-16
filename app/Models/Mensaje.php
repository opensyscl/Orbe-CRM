<?php

namespace App\Models;

use App\Enums\AutorMensaje;
use App\Models\Concerns\DeEmpresa;
use Database\Factories\MensajeFactory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $conversacion_id
 * @property AutorMensaje $autor
 * @property int|null $user_id
 * @property string $cuerpo
 * @property bool $privado
 * @property Carbon|null $leido_at
 * @property Carbon $created_at
 * @property-read User|null $usuario
 * @property-read Collection<int, User> $mencionados
 */
class Mensaje extends Model
{
    /** @use HasFactory<MensajeFactory> */
    use DeEmpresa, HasFactory;

    protected $table = 'mensajes';

    protected $fillable = ['conversacion_id', 'autor', 'user_id', 'cuerpo', 'privado', 'leido_at'];

    protected function casts(): array
    {
        return [
            'autor' => AutorMensaje::class,
            'privado' => 'boolean',
            'leido_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Conversacion, $this> */
    public function conversacion(): BelongsTo
    {
        return $this->belongsTo(Conversacion::class);
    }

    /** @return BelongsTo<User, $this> */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsToMany<User, $this> */
    public function mencionados(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'menciones')->withTimestamps();
    }

    /**
     * Los del equipo nombrados con «@Nombre Completo» o «@Nombre» en el texto.
     *
     * @param  iterable<User>  $equipo
     * @return list<int>
     */
    public static function mencionesEn(string $texto, iterable $equipo): array
    {
        $ids = [];
        foreach ($equipo as $usuario) {
            $nombres = array_unique([$usuario->name, strtok($usuario->name, ' ') ?: $usuario->name]);
            foreach ($nombres as $nombre) {
                if (preg_match('/@'.preg_quote($nombre, '/').'(?![\p{L}\d])/iu', $texto) === 1) {
                    $ids[] = $usuario->id;
                    break;
                }
            }
        }

        return $ids;
    }

    /**
     * De dónde sale la empresa cuando se crea sin empresa actual.
     *
     * @return BelongsTo<Conversacion, $this>
     */
    public function padreConEmpresa(): BelongsTo
    {
        return $this->conversacion();
    }
}
