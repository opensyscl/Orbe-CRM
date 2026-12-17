<?php

namespace App\Support;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\Contacto;
use App\Models\Profesional;
use App\Models\Servicio;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Agendar un servicio: pide al Agendador quién y cuándo, y deja una cita por servicio (un paquete queda como varias
 * con el mismo `grupo`). La usan la Agenda y el agente IA.
 */
class Citas
{
    /**
     * Quién y cuándo, o falla en `hora` con el motivo. La fecha y la hora son las del reloj del local.
     *
     * @return list<array{servicio: Servicio, profesional: Profesional, inicio: Carbon, fin: Carbon, precio: int}>
     */
    public static function plan(Servicio $servicio, ?Profesional $profesional, string $fecha, string $hora, ?Actividad $ignorar = null, bool $enLinea = false): array
    {
        $servicio->loadMissing('recursos');
        $porQue = null;
        $agendador = new Agendador($fecha, $ignorar?->id, $ignorar?->grupo);
        $plan = ($enLinea ? $agendador->enLinea() : $agendador)->plan($servicio, $profesional, $hora, $porQue);
        if ($plan === null) {
            throw ValidationException::withMessages(['hora' => $porQue ?? 'Esa hora no está libre.']);
        }

        return $plan;
    }

    /**
     * Agenda el servicio para el cliente. `$desdeFuera`: lo agenda el agente o el cliente, no alguien del equipo; entonces
     * solo con profesionales que reciben reservas en línea.
     *
     * @return list<Actividad>
     */
    public static function agendar(Servicio $servicio, ?Profesional $profesional, string $fecha, string $hora, Contacto $cliente, ?string $notas = null, bool $desdeFuera = false): array
    {
        $plan = self::plan($servicio, $profesional, $fecha, $hora, enLinea: $desdeFuera);

        return DB::transaction(function () use ($plan, $servicio, $cliente, $notas, $desdeFuera) {
            $grupo = count($plan) > 1 ? (string) Str::uuid() : null;

            return array_map(fn (array $parte) => self::crear($parte, $cliente, $servicio->tipo === 'paquete' ? $servicio : null, $grupo, $notas, $desdeFuera), $plan);
        });
    }

    /**
     * La mueve a otra hora (y otro profesional, si se dice) solo si el Agendador la deja: dura lo del servicio y vuelve a
     * quedar reservada. Un paquete se mueve entero. La fecha y la hora son las del reloj del local. Con `$desdeFuera`
     * la mueve el agente o el cliente: solo con profesionales en línea.
     */
    public static function reprogramar(Actividad $cita, string $fecha, string $hora, ?Profesional $profesional, bool $desdeFuera = false): void
    {
        $servicio = $cita->paquete ?? $cita->servicio;
        if (! $servicio) {
            throw ValidationException::withMessages(['hora' => 'El servicio de esta cita ya no existe: no se puede mover.']);
        }
        $plan = self::plan($servicio, $profesional, $fecha, $hora, $cita, enLinea: $desdeFuera);
        DB::transaction(function () use ($cita, $plan, $desdeFuera) {
            foreach (self::grupo($cita) as $i => $parte) {
                if (! isset($plan[$i])) {
                    continue;
                }
                $parte->desdeFuera = $desdeFuera;
                $parte->update([
                    'vence_at' => $plan[$i]['inicio'], 'termina_at' => $plan[$i]['fin'],
                    'profesional_id' => $plan[$i]['profesional']->id, 'local_id' => $plan[$i]['profesional']->local_id,
                    'user_id' => $plan[$i]['profesional']->user_id, 'estado' => 'reservada',
                ]);
            }
        });
    }

    /**
     * La cita y, si es de un paquete, las demás partes, en orden.
     *
     * @return Collection<int, Actividad>
     */
    public static function grupo(Actividad $cita): Collection
    {
        return $cita->grupo ? Actividad::query()->where('grupo', $cita->grupo)->orderBy('vence_at')->get() : collect([$cita]);
    }

    /** @param  array{servicio: Servicio, profesional: Profesional, inicio: Carbon, fin: Carbon, precio: int}  $parte */
    private static function crear(array $parte, Contacto $cliente, ?Servicio $paquete, ?string $grupo, ?string $notas, bool $desdeFuera): Actividad
    {
        $s = $parte['servicio'];
        // En un servicio con sesiones, cuál le toca: al terminar un pack, parte otro.
        $sesion = null;
        if ($s->tipo === 'sesiones' && $s->sesiones) {
            $previas = Actividad::query()->where('servicio_id', $s->id)->where('contacto_id', $cliente->id)
                ->where(fn ($q) => $q->whereNull('estado')->orWhere('estado', '!=', 'cancelada'))->count();
            $sesion = $previas % $s->sesiones + 1;
        }

        $cita = new Actividad([
            'titulo' => "{$s->nombre} · {$cliente->nombre}",
            'tipo' => TipoActividad::Cita,
            'notas' => $notas ? trim($notas) : null,
            'vence_at' => $parte['inicio'],
            'termina_at' => $parte['fin'],
            'user_id' => $parte['profesional']->user_id,
            'contacto_id' => $cliente->id,
            'servicio_id' => $s->id,
            'profesional_id' => $parte['profesional']->id,
            'local_id' => $parte['profesional']->local_id,
            'paquete_id' => $paquete?->id,
            'grupo' => $grupo,
            // El pack de sesiones se cobra en la primera.
            'precio' => $sesion > 1 ? 0 : $parte['precio'],
            'sesion' => $sesion,
            'estado' => 'reservada',
        ]);
        $cita->desdeFuera = $desdeFuera;
        $cita->save();

        return $cita;
    }
}
