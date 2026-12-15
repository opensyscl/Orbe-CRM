<?php

namespace App\Http\Middleware;

use App\Support\EmpresaActual;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Las pantallas del CRM necesitan una empresa: un super admin sin empresa va a su panel. */
class PideEmpresa
{
    public function handle(Request $request, Closure $next): Response
    {
        if (app(EmpresaActual::class)->hay()) {
            return $next($request);
        }
        abort_unless((bool) $request->user()?->super_admin, 403, 'Tu usuario no está en ninguna empresa.');

        return to_route('superadmin.resumen');
    }
}
