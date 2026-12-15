<?php

namespace App\Jobs;

use App\Models\Actividad;
use App\Models\User;
use App\Support\GoogleCalendar;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Copia una actividad al Google Calendar de su responsable, o borra allá el evento de una que se borró. */
class SincronizarConGoogle implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 30;

    public function __construct(public ?int $actividadId, public ?int $usuarioId = null, public ?string $eventoId = null) {}

    public function handle(): void
    {
        if ($this->actividadId) {
            $actividad = Actividad::query()->with('responsable')->find($this->actividadId);
            if ($actividad) {
                GoogleCalendar::guardar($actividad);
            }

            return;
        }

        $usuario = User::query()->find($this->usuarioId);
        if ($usuario && $this->eventoId) {
            GoogleCalendar::borrar($usuario, $this->eventoId);
        }
    }
}
