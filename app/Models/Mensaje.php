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
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $conversacion_id
 * @property AutorMensaje $autor
 * @property int|null $user_id
 * @property string $cuerpo
 * @property list<array{tipo: string, nombre: string, mime: string, bytes: int, ruta: string, segundos?: int|null, muestras?: list<float>|null}>|null $adjuntos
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

    protected $fillable = ['conversacion_id', 'autor', 'user_id', 'cuerpo', 'adjuntos', 'privado', 'leido_at'];

    /** Si el cliente vuelve a escribir, la conversación sale de Archivadas y vuelve a la bandeja. */
    protected static function booted(): void
    {
        static::created(function (Mensaje $mensaje) {
            if ($mensaje->autor === AutorMensaje::Contacto) {
                Conversacion::query()->whereKey($mensaje->conversacion_id)->whereNotNull('archivada_at')->update(['archivada_at' => null]);
            }
        });
    }

    protected function casts(): array
    {
        return [
            'autor' => AutorMensaje::class,
            'adjuntos' => 'array',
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
     * Los adjuntos con su URL pública, para la bandeja y el widget.
     *
     * @return list<array{tipo: string, nombre: string, mime: string, bytes: int, url: string, segundos: int|null, muestras: list<float>|null}>
     */
    public function adjuntosParaVer(): array
    {
        return array_map(fn (array $a) => [
            'tipo' => $a['tipo'],
            'nombre' => $a['nombre'],
            'mime' => $a['mime'],
            'bytes' => $a['bytes'],
            'url' => Storage::disk('public')->url($a['ruta']),
            'segundos' => $a['segundos'] ?? null,
            'muestras' => $a['muestras'] ?? null,
        ], $this->adjuntos ?? []);
    }

    /** El texto del mensaje o, si sólo lleva adjuntos, qué lleva («Nota de voz», «Foto», «Archivo»). */
    public function resumen(): string
    {
        if ($this->cuerpo !== '' || empty($this->adjuntos)) {
            return $this->cuerpo;
        }

        $tipos = array_unique(array_column($this->adjuntos, 'tipo'));
        $n = count($this->adjuntos);

        return match (true) {
            in_array('audio', $tipos, true) => 'Nota de voz',
            $tipos === ['imagen'] => $n > 1 ? "{$n} fotos" : 'Foto',
            default => $n > 1 ? "{$n} archivos" : $this->adjuntos[0]['nombre'],
        };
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
