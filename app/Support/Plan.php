<?php

namespace App\Support;

use App\Enums\AutorMensaje;
use App\Models\Fuente;
use App\Models\Local;
use App\Models\Mensaje;
use App\Models\RespuestaRapida;
use App\Models\Suscripcion;
use App\Models\User;
use Illuminate\Support\Carbon;

/**
 * El plan de la instalación: qué funciones abre y cuánto se puede usar. Los planes están en `config/planes.php`.
 */
class Plan
{
    /** Lo que se cuenta contra los límites, con cómo se dice en la pantalla. */
    public const LIMITES = [
        'usuarios' => 'Personas en el equipo',
        'documentos' => 'Documentos en Conocimiento',
        'respuestas_agente' => 'Respuestas del agente este mes',
        'respuestas_rapidas' => 'Respuestas rápidas',
        'locales' => 'Locales de Reservas',
    ];

    /** Qué abre cada función, para el aviso cuando falta. */
    public const FUNCIONES = [
        'agente' => 'el agente IA',
        'conocimiento' => 'Conocimiento',
        'ventas' => 'el pipeline de ventas',
        'agenda' => 'la agenda',
        'reparto' => 'el reparto automático',
        'informes' => 'los informes',
        'canales_sociales' => 'WhatsApp, Instagram y Facebook',
    ];

    /** Nombres cortos, para títulos como «Ventas es del plan Pyme». */
    public const NOMBRES_CORTOS = [
        'agente' => 'Agente IA',
        'conocimiento' => 'Conocimiento',
        'ventas' => 'Ventas',
        'agenda' => 'Agenda',
        'reparto' => 'Reparto automático',
        'informes' => 'Informes',
        'canales_sociales' => 'Redes sociales',
    ];

    /** El nombre del plan más barato que trae la función (los planes van de menor a mayor). */
    public static function desde(string $funcion): ?string
    {
        foreach (config('planes.planes') as $plan) {
            if (in_array($funcion, $plan['funciones'], true)) {
                return $plan['nombre'];
            }
        }

        return null;
    }

    public static function actual(): string
    {
        // Sin empresa (consola, panel) no hay plan que leer: se toma el inicial.
        $plan = app(EmpresaActual::class)->hay() ? (Suscripcion::vigente()->plan ?? config('planes.inicial')) : config('planes.inicial');

        return array_key_exists($plan, config('planes.planes')) ? $plan : 'gratis';
    }

    /** El plan de otra empresa (desde el panel, que corre sin empresa). */
    public static function de(int $empresaId): string
    {
        return app(EmpresaActual::class)->en($empresaId, fn () => self::actual());
    }

    /** @return array{nombre: string, mensual: int|null, anual: int|null, limites: array<string, int|null>, funciones: list<string>} */
    public static function datos(?string $plan = null): array
    {
        return config('planes.planes.'.($plan ?? self::actual()));
    }

    public static function permite(string $funcion): bool
    {
        return in_array($funcion, self::datos()['funciones'], true);
    }

    public static function limite(string $clave): ?int
    {
        return self::datos()['limites'][$clave] ?? null;
    }

    public static function uso(string $clave): int
    {
        return match ($clave) {
            'usuarios' => User::query()->delEquipo()->count(),
            'documentos' => Fuente::query()->count(),
            'respuestas_agente' => Mensaje::query()->where('autor', AutorMensaje::Bot)->where('created_at', '>=', now()->startOfMonth())->count(),
            'respuestas_rapidas' => RespuestaRapida::query()->count(),
            'locales' => Local::query()->count(),
        };
    }

    /** Si ya no cabe uno más (o `$mas` más) de lo que se cuenta en `$clave`. */
    public static function lleno(string $clave, int $mas = 1): bool
    {
        $limite = self::limite($clave);

        return $limite !== null && self::uso($clave) + $mas > $limite;
    }

    /** El aviso cuando se topa con el límite, con el plan que lo sube. */
    public static function avisoDeLimite(string $clave): string
    {
        $limite = (int) self::limite($clave);
        $nombre = self::datos()['nombre'];
        $que = mb_strtolower(self::LIMITES[$clave]);

        return "Tu plan {$nombre} llega hasta {$limite} en «{$que}». Cambia de plan en Ajustes › Plan para sumar más.";
    }

    /**
     * La prueba (un plan activado sin pago y con fecha de término): hasta cuándo, cuántos días quedan (0 el último
     * día) y desde cuánto se contrata. Pasada la fecha, el plan vuelve al inicial y queda `terminada` hasta que se
     * contrate otro.
     *
     * @return array{hasta: string, dias: int, desde: int, terminada: bool}|null
     */
    public static function prueba(): ?array
    {
        $vigente = Suscripcion::vigente();
        $s = $vigente ?? Suscripcion::query()->latest('id')->first();
        if (! $s || $s->estado !== 'manual' || ! $s->termina_at) {
            return null;
        }
        $terminada = ! $vigente;
        if (! $terminada && ! $s->termina_at->isFuture()) {
            return null;
        }

        // Lo más barato que se puede contratar, por persona al mes: «contrata desde $9.990».
        $desde = collect(config('planes.planes'))->pluck('mensual')->filter(fn ($m) => $m > 0)->min();

        return [
            'hasta' => $s->termina_at->toIso8601String(),
            'dias' => $terminada ? 0 : max(0, (int) now()->startOfDay()->diffInDays($s->termina_at->copy()->startOfDay())),
            'desde' => (int) $desde,
            'terminada' => $terminada,
        ];
    }

    /** Activa un plan sin pagar; lo anterior deja de valer (y si se pagaba por MP o Polar, se cancela allá). */
    public static function asignarAMano(string $plan, ?Carbon $hasta = null, ?int $porUsuario = null, int $monto = 0, string $periodo = 'mensual'): Suscripcion
    {
        // Sin empresa la consulta vería las suscripciones de todas y las cancelaría.
        throw_unless(app(EmpresaActual::class)->hay(), \LogicException::class, 'Asignar un plan necesita una empresa: usa EmpresaActual::en().');
        Suscripcion::query()->whereIn('estado', ['activa', 'pausada', 'manual', 'pendiente'])->get()
            ->each(fn (Suscripcion $s) => $s->cancelarCobro(ahora: true));

        return Suscripcion::query()->create([
            'plan' => $plan,
            'estado' => 'manual',
            'usuarios' => User::query()->delEquipo()->count(),
            'termina_at' => $hasta?->endOfDay(),
            'user_id' => $porUsuario,
            // Con monto, se cobra por transferencia: la primera factura sale hoy y después una por período.
            'monto' => max(0, $monto),
            'periodo' => $periodo,
            'proximo_cobro_at' => $monto > 0 ? now() : null,
        ]);
    }

    /** Lo que se cobra en cada cobro: mensual, o el año completo. Por usuario y con al menos uno. */
    public static function monto(string $plan, string $periodo, int $usuarios): int
    {
        $datos = self::datos($plan);
        $porMes = $periodo === 'anual' ? $datos['anual'] : $datos['mensual'];

        return (int) $porMes * max(1, $usuarios) * ($periodo === 'anual' ? 12 : 1);
    }
}
