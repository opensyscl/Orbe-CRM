<?php

namespace App\Support;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\JornadaEspecial;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\Servicio;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Cuándo se puede agendar un servicio, un día: cruza el horario del profesional y el de su local (con sus días
 * especiales), el horario especial del servicio, el horario fijo y los cupos de una clase, las citas que ya hay (con su
 * descanso), los clientes a la vez y los recursos que pide. Un paquete se arma como una cita por servicio: uno tras otro
 * o a la vez, con quien esté libre.
 *
 * Las horas son las del reloj de cada local (su zona horaria): «10:00» en un local de Santiago y en uno de Lima son
 * momentos distintos. Al profesional también lo ocupan sus reuniones y llamadas del CRM y su Google Calendar.
 *
 * Carga las citas y los días especiales de ese día una sola vez; para otro día, otro Agendador.
 */
class Agendador
{
    /** Cada cuántos minutos se ofrecen horas. */
    public const PASO = 15;

    private const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

    /** El día, como Y-m-d: en cada local es su propio día. */
    private string $fecha;

    private int $diaSemana;

    /** @var Collection<int, Actividad> las citas del día que ocupan (no las canceladas ni la que se reprograma) */
    private Collection $citas;

    /** @var Collection<int, Actividad> las reuniones y llamadas del equipo que caen cerca de ese día */
    private Collection $otras;

    /** @var array<int, list<array{0: Carbon, 1: Carbon}>> los eventos de Google de cada usuario, ya pedidos */
    private array $google = [];

    /** Agenda el cliente (o el agente IA por él): solo los profesionales que reciben reservas en línea. */
    private bool $enLinea = false;

    /** @var Collection<int, JornadaEspecial> */
    private Collection $jornadas;

    /** @var Collection<int, Local> */
    private Collection $locales;

    /** @param  string|null  $ignorarGrupo  las citas que se están reprogramando: no chocan consigo mismas */
    public function __construct(string $fecha, ?int $ignorar = null, ?string $ignorarGrupo = null)
    {
        $this->fecha = $fecha;
        $this->diaSemana = Carbon::createFromFormat('Y-m-d', $fecha)->dayOfWeekIso;
        // Con un día de margen a cada lado: cubre cualquier zona horaria y lo que viene del día anterior.
        [$desde, $hasta] = $this->margen();
        $this->citas = Actividad::query()
            ->where('tipo', TipoActividad::Cita)
            ->where(fn ($q) => $q->whereNull('estado')->orWhereNotIn('estado', ['cancelada']))
            ->whereBetween('vence_at', [$desde->copy()->subDay(), $hasta])
            ->when($ignorar, fn ($q) => $q->whereKeyNot($ignorar))
            ->when($ignorarGrupo, fn ($q) => $q->where(fn ($w) => $w->whereNull('grupo')->orWhere('grupo', '!=', $ignorarGrupo)))
            ->with('servicio.recursos')
            ->get();
        $this->otras = Actividad::query()
            ->whereIn('tipo', [TipoActividad::Reunion, TipoActividad::Llamada])
            ->whereNotNull('user_id')->whereNull('hecha_at')
            ->where('vence_at', '<', $hasta)
            ->where(fn ($q) => $q->where('termina_at', '>', $desde)->orWhere(fn ($w) => $w->whereNull('termina_at')->where('vence_at', '>=', $desde->copy()->subMinutes(30))))
            ->get();
        $this->jornadas = JornadaEspecial::query()->whereDate('fecha', $fecha)->get();
        $this->locales = Local::query()->get()->keyBy('id');
    }

    /** Como reserva el cliente: sin los profesionales que solo agenda el equipo. */
    public function enLinea(): static
    {
        $this->enLinea = true;

        return $this;
    }

    /** La zona horaria en que atiende: la de su local o, sin local, la de la app. */
    public static function zonaDe(?Profesional $p): string
    {
        $zona = $p?->local_id ? $p->local?->zona_horaria : null;

        return $zona ?: config('app.timezone');
    }

    /**
     * Ese día a esa hora en el reloj del local de quien atiende, como momento en la zona de la app (Eloquent guarda las
     * fechas sin convertirlas).
     */
    public function en(?Profesional $p, string $hora): Carbon
    {
        return Carbon::createFromFormat('Y-m-d H:i', "{$this->fecha} {$hora}", $p ? $this->zona($p) : config('app.timezone'))
            ->setSecond(0)->setTimezone(config('app.timezone'));
    }

    /**
     * Las horas libres del día. Sin profesional, cualquiera que lo haga: cada hora con el primero libre.
     *
     * @return list<array{hora: string, profesional_id: int|null, cupos: int|null}>
     */
    public function libres(Servicio $s, ?Profesional $p = null): array
    {
        if ($s->tipo === 'paquete') {
            return $this->libresDePaquete($s, $p);
        }
        $quienes = $p ? collect([$p]) : $this->quienesHacen($s);
        $horas = [];
        foreach ($quienes as $prof) {
            foreach ($this->candidatas($s, $prof) as $hora) {
                if (isset($horas[$hora])) {
                    continue;
                }
                $inicio = $this->en($prof, $hora);
                if ($this->motivo($s, $prof, $inicio) === null) {
                    $horas[$hora] = ['hora' => $hora, 'profesional_id' => $prof->id, 'cupos' => $s->tipo === 'clase' ? $this->cuposLibres($s, $inicio) : null];
                }
            }
        }
        ksort($horas);

        return array_values($horas);
    }

    /** Por qué no se puede agendar ahí, o null si se puede. */
    public function motivo(Servicio $s, Profesional $p, Carbon $inicio): ?string
    {
        $inicio = $inicio->copy()->setTimezone($this->zona($p));
        $fin = $inicio->copy()->addMinutes($s->duracion);
        $hora = $inicio->format('H:i');
        $diaSemana = $inicio->dayOfWeekIso;
        $nombreDia = self::DIAS[$diaSemana - 1];

        if (! $s->activo) {
            return "{$s->nombre} está inactivo.";
        }
        if (! $p->activo) {
            return "{$p->nombre} está inactivo.";
        }
        if ($this->enLinea && ! $p->en_linea) {
            return "A {$p->nombre} solo le agenda el equipo.";
        }
        if (! $p->servicios->contains('id', $s->id)) {
            return "{$p->nombre} no hace {$s->nombre}.";
        }
        if ($inicio->lt(now())) {
            return 'Esa hora ya pasó.';
        }

        $ventana = $this->ventana($p);
        if ($ventana === null) {
            return "{$p->nombre} no atiende el {$nombreDia}.";
        }
        if ($hora < $ventana[0] || $fin->format('H:i') > $ventana[1] || ! $fin->isSameDay($inicio)) {
            return "El {$nombreDia} {$p->nombre} atiende de {$ventana[0]} a {$ventana[1]}.";
        }

        if ($s->tipo === 'clase') {
            $toca = collect($s->horario_clase ?? [])->first(fn (array $h) => $h['dia'] === $diaSemana && $h['hora'] === $hora
                && ($h['profesional_id'] === null || $h['profesional_id'] === $p->id));
            if (! $toca) {
                return "{$s->nombre} no se da el {$nombreDia} a las {$hora}.";
            }
            if ($this->cuposLibres($s, $inicio) < 1) {
                return "{$s->nombre} de las {$hora} está llena.";
            }
        } elseif ($s->restriccion === 'rango') {
            $d = collect($s->restriccion_datos['semana'] ?? [])->firstWhere('dia', $diaSemana);
            if (! $d || ! $d['activo']) {
                return "{$s->nombre} no se reserva el {$nombreDia}.";
            }
            if ($hora < $d['desde'] || $fin->format('H:i') > $d['hasta']) {
                return "El {$nombreDia} {$s->nombre} se reserva de {$d['desde']} a {$d['hasta']}.";
            }
        } elseif ($s->restriccion === 'horas') {
            $datos = $s->restriccion_datos ?? [];
            if (! in_array($diaSemana, $datos['dias'] ?? [], true) || ! in_array($hora, $datos['horas'] ?? [], true)) {
                return "{$s->nombre} solo se reserva a las ".implode(', ', $datos['horas'] ?? []).'.';
            }
        }

        // Lo que ya tiene el profesional, con el descanso de cada servicio. La misma clase, o un servicio con varios
        // clientes a la vez, comparte la hora.
        $ocupadoHasta = $fin->copy()->addMinutes($s->descanso);
        $mismos = 0;
        foreach ($this->citas->where('profesional_id', $p->id) as $c) {
            $finC = ($c->termina_at ?? $c->vence_at->copy()->addMinutes(30))->copy()->addMinutes($c->servicio->descanso ?? 0);
            if (! ($inicio->lt($finC) && $ocupadoHasta->gt($c->vence_at))) {
                continue;
            }
            $comparte = $c->servicio_id === $s->id && $c->vence_at->eq($inicio) && ($s->tipo === 'clase' || $s->simultaneos);
            if (! $comparte) {
                return "{$p->nombre} ya tiene una cita a esa hora.";
            }
            $mismos++;
        }
        if ($s->simultaneos && $s->tipo !== 'clase' && $mismos >= $s->simultaneos) {
            return "Ya no quedan cupos a las {$hora} con {$p->nombre}.";
        }

        // Sus reuniones y llamadas del CRM, y lo que tiene en Google Calendar.
        if ($p->user_id) {
            foreach ($this->ocupacionDe($p->user_id) as [$a, $b]) {
                if ($inicio->lt($b) && $ocupadoHasta->gt($a)) {
                    return "{$p->nombre} tiene otra cosa agendada a esa hora.";
                }
            }
        }

        foreach ($s->recursos->where('activo', true) as $r) {
            if ($r->local_id && $p->local_id && $r->local_id !== $p->local_id) {
                continue;
            }
            // Los de una misma clase, o de un servicio con varios clientes a la vez, comparten el recurso: cuentan una vez.
            $usados = $this->citas->filter(fn (Actividad $c) => $c->servicio?->recursos->contains('id', $r->id)
                && (! $r->local_id || ! $c->local_id || $c->local_id === $r->local_id)
                && $inicio->lt($c->termina_at ?? $c->vence_at) && $fin->gt($c->vence_at))
                ->map(fn (Actividad $c) => $this->comparte($c->servicio) ? "{$c->servicio_id}@{$c->vence_at->timestamp}" : "cita{$c->id}")
                ->unique()
                ->reject(fn (string $clave) => $this->comparte($s) && $clave === "{$s->id}@{$inicio->timestamp}")
                ->count();
            if ($usados >= $r->cantidad) {
                return "No queda {$r->nombre} libre a esa hora.";
            }
        }

        return null;
    }

    /**
     * Las citas que hay que crear: una, o una por servicio si es un paquete. Null si no se puede, con el motivo en
     * `$porQue`.
     *
     * @return list<array{servicio: Servicio, profesional: Profesional, inicio: Carbon, fin: Carbon, precio: int}>|null
     */
    public function plan(Servicio $s, ?Profesional $p, string $hora, ?string &$porQue = null): ?array
    {
        if ($s->tipo !== 'paquete') {
            $quienes = $p ? collect([$p]) : $this->quienesHacen($s);
            foreach ($quienes as $prof) {
                $inicio = $this->en($prof, $hora);
                $porQue = $this->motivo($s, $prof, $inicio);
                if ($porQue === null) {
                    return [['servicio' => $s, 'profesional' => $prof, 'inicio' => $inicio, 'fin' => $inicio->copy()->addMinutes($s->duracion), 'precio' => $s->precio]];
                }
            }
            $porQue ??= "Nadie hace {$s->nombre}.";
            if (! $p && $quienes->count() > 1) {
                $porQue = "No hay nadie libre para {$s->nombre} a las {$hora}.";
            }

            return null;
        }

        if (! $s->activo) {
            $porQue = "{$s->nombre} está inactivo.";

            return null;
        }
        // Cada parte elegida entra como cita provisoria: las siguientes la ven al revisar profesional y recursos.
        $guardadas = $this->citas;
        try {
            $partes = [];
            $inicio = null;
            $t = null;
            foreach ($s->incluidos()->with(['profesionales.servicios', 'recursos'])->get() as $sub) {
                $candidatos = $this->quienesHacen($sub)->sortByDesc(fn (Profesional $x) => $p && $x->id === $p->id);
                // La primera parte empieza a esa hora en el reloj de su local; las demás, a la misma (paralelo) o al terminar la anterior.
                $empiezaCon = fn (Profesional $x) => $inicio === null ? $this->en($x, $hora) : ($s->paquete_modo === 'paralelo' ? $inicio->copy() : $t->copy());
                $elegido = $candidatos->first(fn (Profesional $x) => $this->motivo($sub, $x, $empiezaCon($x)) === null);
                if (! $elegido) {
                    $cuando = $inicio === null ? $hora : ($s->paquete_modo === 'paralelo' ? $inicio : $t)->format('H:i');
                    $porQue = "No hay nadie libre para {$sub->nombre} a las {$cuando}.";

                    return null;
                }
                $empieza = $empiezaCon($elegido);
                $inicio ??= $empieza->copy();
                $fin = $empieza->copy()->addMinutes($sub->duracion);
                $partes[] = ['servicio' => $sub, 'profesional' => $elegido, 'inicio' => $empieza, 'fin' => $fin, 'precio' => (int) $sub->pivot->precio];
                $this->citas = $this->citas->concat([$this->provisoria($sub, $elegido, $empieza, $fin)]);
                $t = $fin;
            }

            return $partes;
        } finally {
            $this->citas = $guardadas;
        }
    }

    private function comparte(?Servicio $s): bool
    {
        return $s !== null && ($s->tipo === 'clase' || $s->simultaneos > 1);
    }

    private function provisoria(Servicio $s, Profesional $p, Carbon $inicio, Carbon $fin): Actividad
    {
        $c = new Actividad([
            'tipo' => TipoActividad::Cita, 'servicio_id' => $s->id, 'profesional_id' => $p->id, 'local_id' => $p->local_id,
            'vence_at' => $inicio, 'termina_at' => $fin,
        ]);
        $c->setRelation('servicio', $s);

        return $c;
    }

    /** @return list<array{0: Carbon, 1: Carbon}> */
    private function ocupacionDe(int $userId): array
    {
        $propias = $this->otras->where('user_id', $userId)
            ->map(fn (Actividad $a) => [$a->vence_at, $a->termina_at ?? $a->vence_at->copy()->addMinutes(30)])->values()->all();
        if (! array_key_exists($userId, $this->google)) {
            $usuario = User::query()->find($userId);
            [$desde, $hasta] = $this->margen();
            $this->google[$userId] = $usuario && GoogleCalendar::conectado($usuario)
                ? collect(GoogleCalendar::eventos($usuario, $desde, $hasta))
                    ->reject(fn (array $e) => $e['todoElDia'] ?? false)
                    ->map(fn (array $e) => [$e['vence'], $e['termina']])->values()->all()
                : [];
        }

        return [...$propias, ...$this->google[$userId]];
    }

    /** @return array{0: Carbon, 1: Carbon} el día con un margen que cubre cualquier zona horaria */
    private function margen(): array
    {
        $dia = Carbon::createFromFormat('Y-m-d', $this->fecha, 'UTC')->startOfDay();

        return [$dia->copy()->subDay(), $dia->copy()->addDays(2)];
    }

    private function zona(Profesional $p): string
    {
        $local = $p->local_id ? $this->locales->get($p->local_id) : null;

        return $local?->zona_horaria ?: config('app.timezone');
    }

    /** @return list<array{hora: string, profesional_id: int|null, cupos: int|null}> */
    private function libresDePaquete(Servicio $s, ?Profesional $p): array
    {
        $subs = $s->incluidos()->with('profesionales')->get();
        $ventanas = $subs->flatMap(fn (Servicio $x) => $x->profesionales)->map(fn (Profesional $x) => $this->ventana($x))->filter();
        if ($ventanas->isEmpty()) {
            return [];
        }
        $horas = [];
        foreach ($this->pasos($ventanas->min(0), $ventanas->max(1)) as $hora) {
            if ($this->plan($s, $p, $hora) !== null) {
                $horas[] = ['hora' => $hora, 'profesional_id' => null, 'cupos' => null];
            }
        }

        return $horas;
    }

    /** @return list<string> las horas en que se prueba empezar */
    private function candidatas(Servicio $s, Profesional $p): array
    {
        if ($s->tipo === 'clase') {
            return collect($s->horario_clase ?? [])->where('dia', $this->diaSemana)->pluck('hora')->unique()->sort()->values()->all();
        }
        $ventana = $this->ventana($p);
        if (! $ventana) {
            return [];
        }
        if ($s->restriccion === 'horas') {
            return $s->restriccion_datos['horas'] ?? [];
        }

        return $this->pasos($ventana[0], $ventana[1]);
    }

    /** @return list<string> */
    private function pasos(string $desde, string $hasta): array
    {
        $minutos = fn (string $h) => (int) substr($h, 0, 2) * 60 + (int) substr($h, 3, 2);
        $horas = [];
        for ($m = $minutos($desde); $m < $minutos($hasta); $m += self::PASO) {
            $horas[] = sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
        }

        return $horas;
    }

    /** @return Collection<int, Profesional> */
    private function quienesHacen(Servicio $s): Collection
    {
        return $s->profesionales()->where('activo', true)->when($this->enLinea, fn ($q) => $q->where('en_linea', true))->with('servicios:id')->orderBy('orden')->orderBy('nombre')->get();
    }

    private function cuposLibres(Servicio $s, Carbon $inicio): int
    {
        return (int) $s->capacidad - $this->citas->filter(fn (Actividad $c) => $c->servicio_id === $s->id && $c->vence_at->eq($inicio))->count();
    }

    /**
     * Las horas en que atiende ese día: las de su semana o su día especial, recortadas por las del local o su día especial.
     *
     * @return array{0: string, 1: string}|null
     */
    private function ventana(Profesional $p): ?array
    {
        $propia = $this->delDia($this->jornadas->firstWhere('profesional_id', $p->id), $p->horario);
        if (! $propia) {
            return null;
        }
        $local = $p->local_id ? $this->locales->get($p->local_id) : null;
        if (! $local) {
            return $propia;
        }
        if (! $local->activo) {
            return null;
        }
        $delLocal = $this->delDia($this->jornadas->firstWhere('local_id', $local->id), $local->horario, sinHorario: true);
        if ($delLocal === null) {
            return null;
        }
        $desde = max($propia[0], $delLocal[0]);
        $hasta = min($propia[1], $delLocal[1]);

        return $desde < $hasta ? [$desde, $hasta] : null;
    }

    /**
     * @param  list<array{dia: int, activo: bool, desde: string, hasta: string}>|null  $semana
     * @return array{0: string, 1: string}|null
     */
    private function delDia(?JornadaEspecial $especial, ?array $semana, bool $sinHorario = false): ?array
    {
        if ($especial) {
            return $especial->atiende && $especial->desde && $especial->hasta ? [substr($especial->desde, 0, 5), substr($especial->hasta, 0, 5)] : null;
        }
        if ($semana === null) {
            // Un local sin horario cargado no recorta nada.
            return $sinHorario ? ['00:00', '23:59'] : null;
        }
        $d = collect($semana)->firstWhere('dia', $this->diaSemana);

        return $d && $d['activo'] ? [$d['desde'], $d['hasta']] : null;
    }
}
