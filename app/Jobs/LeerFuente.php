<?php

namespace App\Jobs;

use App\Models\Fuente;
use App\Support\Conocimiento\ArmadorDeFicha;
use App\Support\Conocimiento\LectorDeFuentes;
use App\Support\Conocimiento\NoSePudoLeer;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

/**
 * Lee un documento de Conocimiento y llena la ficha con lo que encuentre. Mientras, queda «pendiente» (en la página,
 * «Leyendo…»). Un documento escrito se lee un rato después de la última edición: si cambió de nuevo, esta lectura se
 * salta y la hace la de la edición siguiente.
 */
class LeerFuente implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 120;

    public function __construct(public Fuente $fuente, public ?string $version = null) {}

    public function handle(LectorDeFuentes $lector, ArmadorDeFicha $armador): void
    {
        $fuente = $this->fuente->fresh();
        if (! $fuente || ($this->version !== null && $fuente->updated_at?->toIso8601String() !== $this->version)) {
            return;
        }

        try {
            $texto = $lector->leer($fuente);
            // Lo escrito ya está en `contenido` tal como lo dejó la persona; de un archivo o una página, `contenido`
            // es el texto que se sacó.
            if ($fuente->formato !== 'escrito') {
                $fuente->contenido = $texto;
            }
            if (trim($texto) !== '') {
                $armador->armar($fuente, $texto);
            }
            $fuente->forceFill(['estado' => Fuente::PROCESADA, 'error' => null, 'procesada_at' => now()])->saveQuietly();
        } catch (NoSePudoLeer $e) {
            $fuente->forceFill(['estado' => Fuente::FALLIDA, 'error' => $e->getMessage()])->saveQuietly();
        } catch (Throwable $e) {
            report($e);
            $fuente->forceFill(['estado' => Fuente::FALLIDA, 'error' => 'No pudimos leerlo. Vuelve a intentarlo en un rato.'])->saveQuietly();
        }
    }
}
