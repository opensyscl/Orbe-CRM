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

        $aviso = 'Tu plan '.Plan::datos()['nombre'].' no incluye '.(Plan::FUNCIONES[$funcion] ?? $funcion).'. Cámbiate de plan para usarlo.';
        abort_if($request->expectsJson() && ! $request->header('X-Inertia'), 402, $aviso);

        return to_route('plan.index')->with('estado', $aviso);
    }
}
