<?php

namespace App\Http\Middleware;

use App\Support\EmpresaActual;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** El panel /superadmin: sólo el dueño del producto, y ve a todas las empresas (sin filtro). */
class SoloSuperAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless((bool) $request->user()?->super_admin, 403, 'Esta sección es sólo para el super admin.');
        app(EmpresaActual::class)->poner(null);

        return $next($request);
    }
}
