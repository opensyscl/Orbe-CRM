<?php

namespace App\Http\Middleware;

use App\Support\Reservas;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** `modulo:reservas`: la ruta sólo abre si la empresa prendió el módulo; si no, lleva a Ajustes › Empresa a prenderlo. */
class PideModulo
{
    public function handle(Request $request, Closure $next, string $modulo): Response
    {
        $activo = match ($modulo) {
            'reservas' => Reservas::activo(),
            default => false,
        };
        if ($activo) {
            return $next($request);
        }

        return to_route('empresa.edit')->with('aviso', [
            'estado' => 'atencion',
            'titulo' => 'Reservas está apagado',
            'descripcion' => 'Préndelo en Módulos, aquí abajo, para usar Profesionales.',
        ]);
    }
}
