<?php

namespace App\Http\Middleware;

use App\Support\Plan;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** `plan:ventas`: la ruta sólo abre si el plan incluye esa función; si no, lleva a cambiar de plan. */
class PideFuncionDelPlan
{
    public function handle(Request $request, Closure $next, string $funcion): Response
    {
        if (Plan::permite($funcion)) {
            return $next($request);
        }

        $nombre = Plan::FUNCIONES[$funcion] ?? $funcion;
        $plan = Plan::datos()['nombre'];
        abort_if($request->expectsJson() && ! $request->header('X-Inertia'), 402, "Tu plan {$plan} no incluye {$nombre}.");

        // Un aviso de «atención» con título corto; el detalle va en el cuerpo de la isla.
        $desde = Plan::desde($funcion);
        $corto = Plan::NOMBRES_CORTOS[$funcion] ?? ucfirst($nombre);

        return to_route('plan.index')->with('aviso', [
            'estado' => 'atencion',
            'titulo' => $desde ? "{$corto} es del plan {$desde}" : "{$corto} no está en tu plan",
            'descripcion' => "Estás en el plan {$plan}. Elige uno aquí abajo y lo activas al tiro.",
        ]);
    }
}
