<?php

namespace App\Support;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Ajuste;
use App\Models\Contacto;
use App\Models\User;
use Illuminate\Support\Carbon;

/**
 * Los horarios en que el agente IA puede agendar una reunión: dentro del horario de atención, sin chocar con las
 * actividades de quien atiende ni con su Google Calendar, y nunca con menos de una hora de aviso.
 */
class Disponibilidad
{
    public const AJUSTE = 'agenda.horario';

    /** @var array{dias: list<int>, desde: string, hasta: string, duracion: int} */
    public const HORARIO = ['dias' => [1, 2, 3, 4, 5], 'desde' => '09:00', 'hasta' => '18:00', 'duracion' => 30];

    /** @return array{dias: list<int>, desde: string, hasta: string, duracion: int} */
    public static function horario(): array
    {
        return [...self::HORARIO, ...(array) Ajuste::leer(self::AJUSTE, [])];
    }

    /** Quien recibe las reuniones que agenda el agente: el primero con Google conectado o, si no, el primero del equipo. */
    public static function quienAtiende(): ?User
    {
        $usuarios = User::query()->orderBy('id')->get();

        return $usuarios->first(fn (User $u) => GoogleCalendar::conectado($u)) ?? $usuarios->first();
    }

    /**
     * Los próximos horarios libres, desde un día (hoy si no se dice) y por una semana.
     *
     * @return list<Carbon>
     */
    public static function libres(?Carbon $dia = null, int $maximo = 12): array
    {
        $horario = self::horario();
        $zona = config('app.timezone');
        $minimo = now($zona)->addHour();
        $desde = ($dia ?? now($zona))->copy()->setTimezone($zona)->startOfDay();
        $hasta = $desde->copy()->addDays(7);
        $ocupado = self::ocupado($desde, $hasta);

        $libres = [];
        for ($d = $desde->copy(); $d < $hasta && count($libres) < $maximo; $d->addDay()) {
            if (! in_array($d->dayOfWeekIso, $horario['dias'], true)) {
                continue;
            }
            $fin = $d->copy()->setTimeFromTimeString($horario['hasta']);
            for ($t = $d->copy()->setTimeFromTimeString($horario['desde']); $t->copy()->addMinutes($horario['duracion']) <= $fin; $t->addMinutes($horario['duracion'])) {
                if ($t >= $minimo && ! self::choca($ocupado, $t, $t->copy()->addMinutes($horario['duracion']))) {
                    $libres[] = $t->copy();
                    if (count($libres) >= $maximo) {
                        break;
                    }
                }
            }
        }

        return $libres;
    }

    /** Si ese inicio está dentro del horario, con aviso suficiente y libre. */
    public static function estaLibre(Carbon $inicio): bool
    {
        $horario = self::horario();
        $zona = config('app.timezone');
        $inicio = $inicio->copy()->setTimezone($zona);
        $fin = $inicio->copy()->addMinutes($horario['duracion']);
        $abre = $inicio->copy()->setTimeFromTimeString($horario['desde']);
        $cierra = $inicio->copy()->setTimeFromTimeString($horario['hasta']);

        return in_array($inicio->dayOfWeekIso, $horario['dias'], true)
            && $inicio >= $abre && $fin <= $cierra
            && $inicio >= now($zona)->addHour()
            && ! self::choca(self::ocupado($inicio->copy()->startOfDay(), $inicio->copy()->endOfDay()), $inicio, $fin);
    }

    /** Agenda la reunión para quien atiende y la deja en el contacto, si ya existe uno con ese correo o teléfono. */
    public static function agendar(Carbon $inicio, string $nombre, string $medio, ?string $motivo): Actividad
    {
        $medio = trim($medio);
        $contacto = Contacto::query()
            ->where('correo', $medio)
            ->orWhere('telefono', $medio)
            ->first();

        $actividad = new Actividad([
            'titulo' => "Reunión con {$nombre}",
            'tipo' => TipoActividad::Reunion,
            'notas' => collect([$motivo, "Contacto: {$medio}", 'La agendó el agente IA en el chat.'])->filter()->implode("\n"),
            'vence_at' => $inicio,
            'termina_at' => $inicio->copy()->addMinutes(self::horario()['duracion']),
            'user_id' => self::quienAtiende()?->id,
            'contacto_id' => $contacto?->id,
        ]);
        $actividad->desdeFuera = true;
        $actividad->save();

        return $actividad;
    }

    /** @return list<array{0: Carbon, 1: Carbon}> */
    private static function ocupado(Carbon $desde, Carbon $hasta): array
    {
        $quien = self::quienAtiende();
        $propias = Actividad::query()
            ->when($quien, fn ($q) => $q->where('user_id', $quien->id))
            ->whereNull('hecha_at')
            ->where(fn ($q) => $q->whereNull('estado')->orWhereNotIn('estado', ['cancelada', 'no_vino']))
            ->where('vence_at', '<', $hasta)
            ->where(fn ($q) => $q->where('termina_at', '>', $desde)->orWhere(fn ($q) => $q->whereNull('termina_at')->where('vence_at', '>=', $desde->copy()->subMinutes(30))))
            ->get()
            ->map(fn (Actividad $a) => [$a->vence_at, $a->termina_at ?? $a->vence_at->copy()->addMinutes(30)]);

        $google = collect($quien ? GoogleCalendar::eventos($quien, $desde, $hasta) : [])
            ->map(fn (array $e) => [$e['vence'], $e['termina']]);

        return $propias->concat($google)->values()->all();
    }

    /** @param  list<array{0: Carbon, 1: Carbon}>  $ocupado */
    private static function choca(array $ocupado, Carbon $inicio, Carbon $fin): bool
    {
        foreach ($ocupado as [$a, $b]) {
            if ($inicio < $b && $fin > $a) {
                return true;
            }
        }

        return false;
    }
}
