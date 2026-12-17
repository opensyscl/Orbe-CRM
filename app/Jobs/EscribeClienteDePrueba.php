<?php

namespace App\Jobs;

use App\Enums\Canal;
use App\Support\ClienteDePrueba;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Un cliente simulado del probador que escribe su primer mensaje (`ProbadorController::simular`). */
class EscribeClienteDePrueba implements ShouldQueue
{
    use Queueable;

    /** @param  array{nombre: string, telefono: string}  $persona */
    public function __construct(public Canal $canal, public array $persona, public string $cuerpo) {}

    public function handle(): void
    {
        ClienteDePrueba::escribe($this->canal, null, $this->persona, $this->cuerpo);
    }
}
