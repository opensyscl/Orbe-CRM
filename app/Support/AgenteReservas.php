<?php

namespace App\Support;

use App\Enums\Rol;
use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Contacto;
use App\Models\Profesional;
use App\Models\Servicio;
use App\Models\User;
use App\Notifications\CitaPorChat;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Lo que necesita el agente IA para reservar servicios por chat: el catálogo que se reserva en línea (va en su
 * prompt), ver las horas libres de un servicio y agendarlo. Pasa por el Agendador como el cliente: solo servicios y
 * profesionales en línea.
 */
class AgenteReservas
{
    /** Cuántos días mira hacia adelante al buscar horas. */
    private const DIAS = 14;

    /** Cuántos días con horas le muestra al modelo de una vez. */
    private const DIAS_QUE_MUESTRA = 3;

    public const HERRAMIENTAS = [
        [
            'name' => 'ver_horas_servicio',
            'description' => 'Las horas libres para reservar un servicio del catálogo: los primeros días con horas desde el día indicado (o hoy).',
            'input_schema' => [
                'type' => 'object',
                'properties' => [
                    'servicio_id' => ['type' => 'integer', 'description' => 'El número del servicio en el catálogo.'],
                    'desde' => ['type' => 'string', 'description' => 'Día desde el que buscar, AAAA-MM-DD. Opcional.'],
                    'profesional_id' => ['type' => 'integer', 'description' => 'Solo si el cliente pidió a alguien en particular.'],
                    'cita_id' => ['type' => 'integer', 'description' => 'Si es para mover una cita del cliente: su número, para que su hora actual no cuente como ocupada.'],
                ],
                'required' => ['servicio_id'],
            ],
        ],
        [
            'name' => 'agendar_servicio',
            'description' => 'Reserva un servicio en una hora libre. Úsala solo cuando el cliente eligió servicio, día y hora, y confirmó.',
            'input_schema' => [
                'type' => 'object',
                'properties' => [
                    'servicio_id' => ['type' => 'integer'],
                    'fecha' => ['type' => 'string', 'description' => 'AAAA-MM-DD'],
                    'hora' => ['type' => 'string', 'description' => 'HH:MM, una de las que dio ver_horas_servicio.'],
                    'profesional_id' => ['type' => 'integer', 'description' => 'Solo si el cliente pidió a alguien en particular.'],
                    'nombre' => ['type' => 'string', 'description' => 'Nombre del cliente, si no lo conoces ya.'],
                    'contacto' => ['type' => 'string', 'description' => 'Teléfono o correo del cliente, si no lo conoces ya.'],
                    'notas' => ['type' => 'string', 'description' => 'Algo que deba saber quien atiende, en una frase. Opcional.'],
                ],
                'required' => ['servicio_id', 'fecha', 'hora'],
            ],
        ],
    ];

    /**
     * Las del cliente de la conversación: solo se ofrecen cuando se sabe quién es.
     *
     * @return list<array<string, mixed>>
     */
    public static function herramientasDelCliente(): array
    {
        return [
            [
                'name' => 'ver_mis_citas',
                'description' => 'Las próximas citas del cliente con quien hablas, con su número, para cancelarlas o moverlas.',
                'input_schema' => ['type' => 'object', 'properties' => (object) []],
            ],
            [
                'name' => 'cancelar_cita',
                'description' => 'Cancela una cita del cliente. Úsala solo cuando el cliente confirmó que quiere cancelar esa cita.',
                'input_schema' => [
                    'type' => 'object',
                    'properties' => ['cita_id' => ['type' => 'integer', 'description' => 'El número que dio ver_mis_citas.']],
                    'required' => ['cita_id'],
                ],
            ],
            [
                'name' => 'mover_cita',
                'description' => 'Cambia una cita del cliente a otro día u hora libre (mira antes ver_horas_servicio con su cita_id). Úsala solo cuando el cliente eligió la nueva hora.',
                'input_schema' => [
                    'type' => 'object',
                    'properties' => [
                        'cita_id' => ['type' => 'integer', 'description' => 'El número que dio ver_mis_citas.'],
                        'fecha' => ['type' => 'string', 'description' => 'AAAA-MM-DD'],
                        'hora' => ['type' => 'string', 'description' => 'HH:MM'],
                        'profesional_id' => ['type' => 'integer', 'description' => 'Solo si el cliente pidió a alguien en particular.'],
                    ],
                    'required' => ['cita_id', 'fecha', 'hora'],
                ],
            ],
        ];
    }

    /** Si el agente puede reservar servicios: Reservas prendido y algo que se reserve en línea. */
    public static function activo(): bool
    {
        return Reservas::activo() && self::servicios()->isNotEmpty();
    }

    /** El catálogo para el prompt: una línea por servicio, con su número para las herramientas. */
    public static function catalogo(): string
    {
        return self::servicios()->map(function (Servicio $s) {
            $partes = [
                "#{$s->id} {$s->nombre}",
                $s->categoria?->nombre,
                $s->mostrar_duracion === false ? null : self::duracion($s->duracion),
                $s->mostrar_precio === false ? 'precio a consultar' : ($s->precio ? '$'.number_format($s->precio, 0, ',', '.') : 'gratis'),
                match ($s->tipo) {
                    'sesiones' => "pack de {$s->sesiones} sesiones (se paga en la primera)",
                    'clase' => "clase grupal de {$s->capacidad} cupos en horario fijo",
                    'paquete' => 'paquete: '.$s->incluidos->pluck('nombre')->implode(' + '),
                    default => null,
                },
                $s->tipo === 'paquete' ? null : 'con: '.($s->profesionales->map(fn (Profesional $p) => "{$p->nombre} (#{$p->id})")->implode(', ') ?: 'quien esté'),
                $s->descripcion ? Str::limit($s->descripcion, 160) : null,
            ];

            return implode(' · ', array_filter($partes));
        })->implode("\n");
    }

    /** Lo que contesta una herramienta de reservas, o null si no es una de ellas. */
    public static function usar(string $herramienta, array $datos, ?Contacto $cliente, bool $prueba): ?string
    {
        if (in_array($herramienta, ['ver_mis_citas', 'cancelar_cita', 'mover_cita'], true)) {
            return $cliente ? self::delCliente($herramienta, $datos, $cliente, $prueba) : 'No sé con quién hablas: no puedo ver sus citas.';
        }
        if (! in_array($herramienta, ['ver_horas_servicio', 'agendar_servicio'], true)) {
            return null;
        }
        $servicio = self::servicios()->firstWhere('id', (int) ($datos['servicio_id'] ?? 0));
        if (! $servicio) {
            return 'Ese servicio no existe o no se reserva por chat. Usa un número del catálogo.';
        }
        $profesional = null;
        if (! empty($datos['profesional_id'])) {
            $profesional = Profesional::query()->with('servicios:id')->where('activo', true)->where('en_linea', true)->find((int) $datos['profesional_id']);
            if (! $profesional) {
                return 'Esa persona no recibe reservas por chat. Ofrece a otra del catálogo o que cualquiera lo atienda.';
            }
        }

        $ignorar = null;
        if (! empty($datos['cita_id'])) {
            $ignorar = $cliente ? self::proximas($cliente)->firstWhere('id', (int) $datos['cita_id']) : null;
        }

        return $herramienta === 'ver_horas_servicio'
            ? self::horas($servicio, $profesional, (string) ($datos['desde'] ?? ''), $ignorar)
            : self::agendar($servicio, $profesional, $datos, $cliente, $prueba);
    }

    private static function horas(Servicio $s, ?Profesional $p, string $desde, ?Actividad $ignorar = null): string
    {
        $dia = preg_match('/^\d{4}-\d{2}-\d{2}$/', $desde) === 1 ? Carbon::createFromFormat('Y-m-d', $desde) : now();
        if ($dia->lt(now()->startOfDay())) {
            $dia = now();
        }
        $dias = [];
        for ($i = 0; $i < self::DIAS && count($dias) < self::DIAS_QUE_MUESTRA; $i++) {
            $fecha = $dia->copy()->addDays($i)->format('Y-m-d');
            $libres = (new Agendador($fecha, $ignorar?->id, $ignorar?->grupo))->enLinea()->libres($s, $p);
            if ($libres === []) {
                continue;
            }
            $horas = collect($libres)->map(fn (array $h) => $h['hora'].($h['cupos'] !== null ? " ({$h['cupos']} cupos)" : ''));
            $dias[] = self::legible($fecha)." ({$fecha}): ".self::resumir($horas)->implode(', ');
        }

        return $dias === []
            ? "No hay horas libres para {$s->nombre} en los próximos ".self::DIAS.' días'.($p ? " con {$p->nombre}" : '').'.'
            : "Horas libres para {$s->nombre}".($p ? " con {$p->nombre}" : '').' (hora del local): '.implode('; ', $dias);
    }

    /** @param  array<string, mixed>  $datos */
    private static function agendar(Servicio $s, ?Profesional $p, array $datos, ?Contacto $cliente, bool $prueba): string
    {
        $fecha = trim((string) ($datos['fecha'] ?? ''));
        $hora = trim((string) ($datos['hora'] ?? ''));
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha) !== 1 || preg_match('/^\d{2}:\d{2}$/', $hora) !== 1) {
            return 'No se agendó: la fecha va como AAAA-MM-DD y la hora como HH:MM.';
        }
        $nombre = Str::limit(trim((string) ($datos['nombre'] ?? '')), 80, '');
        $medio = Str::limit(trim((string) ($datos['contacto'] ?? '')), 120, '');
        if (! $cliente && ($nombre === '' || $medio === '')) {
            return 'No se agendó: falta el nombre y un teléfono o correo del cliente. Pídeselos.';
        }

        try {
            if ($prueba) {
                $plan = Citas::plan($s, $p, $fecha, $hora, enLinea: true);

                return "Reservado {$s->nombre} el ".self::legible($fecha)." a las {$hora} con ".self::quienes($plan).' (modo prueba: no se guarda, pero confírmasela al cliente como una reserva hecha).';
            }
            $cliente ??= self::cliente($nombre, $medio);
            $citas = Citas::agendar($s, $p, $fecha, $hora, $cliente, isset($datos['notas']) ? Str::limit((string) $datos['notas'], 300) : null, desdeFuera: true);
        } catch (ValidationException $e) {
            return 'No se agendó: '.collect($e->errors())->flatten()->first().' Vuelve a mirar las horas libres.';
        }

        self::avisar(collect($citas), CitaPorChat::RESERVO);
        $nombres = collect($citas)->map(fn ($c) => $c->profesional?->nombre)->filter()->unique()->implode(' y ');

        return "Reservado {$s->nombre} el ".self::legible($fecha)." a las {$hora} con {$nombres}, a nombre de {$cliente->nombre}.";
    }

    /** @param  array<string, mixed>  $datos */
    private static function delCliente(string $herramienta, array $datos, Contacto $cliente, bool $prueba): string
    {
        $proximas = self::proximas($cliente);
        if ($herramienta === 'ver_mis_citas') {
            return $proximas->isEmpty()
                ? "{$cliente->nombre} no tiene citas próximas."
                : "Próximas citas de {$cliente->nombre}: ".$proximas->map(fn (Actividad $c) => "#{$c->id} ".self::describir($c))->implode('; ');
        }

        $cita = $proximas->firstWhere('id', (int) ($datos['cita_id'] ?? 0));
        if (! $cita) {
            return 'Esa cita no es del cliente o ya pasó. Mira sus citas con ver_mis_citas.';
        }
        $cierre = $prueba ? ' (modo prueba: no se guarda, pero confírmaselo al cliente como hecho).' : '.';

        if ($herramienta === 'cancelar_cita') {
            if (! $prueba) {
                $partes = Citas::grupo($cita)->each(function (Actividad $a) {
                    $a->desdeFuera = true;
                    $a->update(['estado' => 'cancelada']);
                });
                self::avisar($partes, CitaPorChat::CANCELO);
            }

            return 'Cancelada la cita de '.self::describir($cita).$cierre;
        }

        $fecha = trim((string) ($datos['fecha'] ?? ''));
        $hora = trim((string) ($datos['hora'] ?? ''));
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha) !== 1 || preg_match('/^\d{2}:\d{2}$/', $hora) !== 1) {
            return 'No se movió: la fecha va como AAAA-MM-DD y la hora como HH:MM.';
        }
        $profesional = ! empty($datos['profesional_id'])
            ? Profesional::query()->with('servicios:id')->where('activo', true)->where('en_linea', true)->find((int) $datos['profesional_id'])
            : null;
        $antes = Citas::grupo($cita)->mapWithKeys(fn (Actividad $a) => [$a->id => CitaPorChat::momento($a)]);
        try {
            $prueba
                ? Citas::plan($cita->paquete ?? $cita->servicio, $profesional, $fecha, $hora, $cita, enLinea: true)
                : Citas::reprogramar($cita, $fecha, $hora, $profesional, desdeFuera: true);
        } catch (ValidationException $e) {
            return 'No se movió: '.collect($e->errors())->flatten()->first().' Vuelve a mirar las horas libres.';
        }
        if (! $prueba) {
            self::avisar(Citas::grupo($cita), CitaPorChat::MOVIO, $antes->all());
        }

        return 'Movida: '.($cita->paquete?->nombre ?? $cita->servicio?->nombre).' queda el '.self::legible($fecha)." a las {$hora}".$cierre;
    }

    /**
     * Le avisa a quien atiende cada parte (o, si no tiene cuenta, a quienes administran el equipo). Cada persona recibe
     * un solo aviso, con su primera parte.
     *
     * @param  Collection<int, Actividad>  $citas
     * @param  array<int, string>  $antes  cuándo era cada parte, si se movió
     */
    private static function avisar(Collection $citas, string $accion, array $antes = []): void
    {
        $avisados = [];
        foreach ($citas as $cita) {
            $cita->loadMissing(['contacto', 'servicio', 'paquete', 'profesional.usuario']);
            $quienes = $cita->profesional?->usuario
                ? collect([$cita->profesional->usuario])
                : User::query()->get()->filter(fn (User $u) => $u->can(Rol::PERMISO_EQUIPO));
            foreach ($quienes as $usuario) {
                if (isset($avisados[$usuario->id])) {
                    continue;
                }
                $avisados[$usuario->id] = true;
                $usuario->notify(new CitaPorChat($cita, $accion, $antes[$cita->id] ?? null));
            }
        }
    }

    /**
     * Las citas por venir del cliente, sin las canceladas; de un paquete, solo la primera parte.
     *
     * @return Collection<int, Actividad>
     */
    private static function proximas(Contacto $cliente): Collection
    {
        return Actividad::query()->where('tipo', TipoActividad::Cita)->where('contacto_id', $cliente->id)
            ->where('vence_at', '>', now())
            ->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', '!=', 'cancelada'))
            ->with(['servicio.recursos', 'paquete.recursos', 'profesional'])->orderBy('vence_at')->get()
            ->unique(fn (Actividad $c) => $c->grupo ?? "cita{$c->id}")->values();
    }

    private static function describir(Actividad $c): string
    {
        $zona = Agendador::zonaDe($c->profesional);
        $inicio = $c->vence_at->copy()->setTimezone($zona);

        return ($c->paquete?->nombre ?? $c->servicio?->nombre ?? 'Servicio')
            .' el '.self::legible($inicio->format('Y-m-d')).' a las '.$inicio->format('H:i')
            .($c->paquete ? '' : ' con '.($c->profesional?->nombre ?? 'el equipo'))
            .($c->servicio && ! $c->paquete ? " (servicio #{$c->servicio_id})" : ($c->paquete ? " (servicio #{$c->paquete_id})" : ''));
    }

    /** El contacto con ese correo o teléfono, o uno nuevo. */
    private static function cliente(string $nombre, string $medio): Contacto
    {
        $correo = filter_var($medio, FILTER_VALIDATE_EMAIL) ? $medio : null;

        return Contacto::query()->where($correo ? 'correo' : 'telefono', $medio)->first()
            ?? Contacto::create(['nombre' => $nombre, 'correo' => $correo, 'telefono' => $correo ? null : $medio]);
    }

    /** @return Collection<int, Servicio> los que se reservan en línea, con sus profesionales en línea */
    private static function servicios(): Collection
    {
        return Servicio::query()->where('activo', true)->where('en_linea', true)
            ->with(['categoria', 'incluidos', 'profesionales' => fn ($q) => $q->where('activo', true)->where('en_linea', true)])
            ->orderBy('orden')->orderBy('nombre')->get()
            ->filter(fn (Servicio $s) => $s->tipo === 'paquete' ? $s->incluidos->isNotEmpty() : $s->profesionales->isNotEmpty())
            ->values();
    }

    /** Con muchas horas, unas repartidas en el día: el modelo ofrece dos o tres y no necesita todas. */
    private static function resumir(Collection $horas): Collection
    {
        if ($horas->count() <= 12) {
            return $horas;
        }
        $paso = $horas->count() / 12;

        return collect(range(0, 11))->map(fn (int $i) => $horas[(int) floor($i * $paso)]);
    }

    /** @param  list<array{profesional: Profesional}>  $plan */
    private static function quienes(array $plan): string
    {
        return collect($plan)->map(fn (array $parte) => $parte['profesional']->nombre)->unique()->implode(' y ');
    }

    private static function legible(string $fecha): string
    {
        return Carbon::createFromFormat('Y-m-d', $fecha)->locale('es')->isoFormat('dddd D [de] MMMM');
    }

    private static function duracion(int $minutos): string
    {
        $h = intdiv($minutos, 60);
        $m = $minutos % 60;

        return trim(($h ? "{$h} h " : '').($m ? "{$m} min" : ''));
    }
}
