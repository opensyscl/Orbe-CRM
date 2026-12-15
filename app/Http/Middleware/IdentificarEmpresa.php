<?php

namespace App\Http\Middleware;

use App\Models\Empresa;
use App\Support\EmpresaActual;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Fija la empresa de quien entra: todo lo que se lea o cree en esta petición es de ella. Si la empresa está
 * suspendida, cierra la sesión (salvo al super admin).
 */
class IdentificarEmpresa
{
    public function __construct(private EmpresaActual $actual) {}

    public function handle(Request $request, Closure $next): Response
    {
        $usuario = $request->user();
        if (! $usuario) {
            return $next($request);
        }

        // El usuario del panel no es de ninguna empresa: sólo usa el panel (en el CRM vería los datos de todas mezclados).
        if ($usuario->esDelPanel() && ! $request->routeIs('superadmin.*', 'logout', 'soporte.volver')) {
            return to_route('superadmin.resumen');
        }

        // En el panel el super admin ve todas las empresas: sin filtro desde antes de resolver los modelos de la ruta.
        $this->actual->poner($usuario->super_admin && $request->routeIs('superadmin.*') ? null : $usuario->empresa_id);

        $empresa = $usuario->empresa_id ? Empresa::query()->find($usuario->empresa_id) : null;
        if ($empresa && ! $empresa->activa() && ! $usuario->super_admin && ! $request->session()->has('suplantador_id')) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return to_route('login')->with('status', $empresa->motivo_suspension === 'mora'
                ? 'La cuenta de tu empresa está suspendida por facturas vencidas. Se reactiva sola apenas registremos el pago.'
                : 'La cuenta de tu empresa está suspendida. Escríbenos para reactivarla.');
        }

        // La última vez que usó la app (a lo más una escritura cada 5 minutos; no se cuenta al super admin viendo como otro).
        if (! $request->session()->has('suplantador_id') && (! $usuario->ultimo_acceso_at || $usuario->ultimo_acceso_at->lt(now()->subMinutes(5)))) {
            $usuario->forceFill(['ultimo_acceso_at' => now()])->saveQuietly();
        }

        return $next($request);
    }
}
