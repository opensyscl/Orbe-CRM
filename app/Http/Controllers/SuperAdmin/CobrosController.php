<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Pago;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/** Todos los cobros de Mercado Pago, de todas las empresas. */
class CobrosController extends Controller
{
    private const ESTADOS = ['approved', 'rejected', 'pending', 'in_process'];

    public function __invoke(Request $request): Response
    {
        $estado = in_array($request->query('estado'), self::ESTADOS, true) ? (string) $request->query('estado') : '';
        $mes = preg_match('/^\d{4}-\d{2}$/', (string) $request->query('mes')) ? (string) $request->query('mes') : '';

        $filtrar = fn (Builder $q) => $q
            ->when($estado !== '', fn ($q) => $q->where('estado', $estado))
            ->when($mes !== '', fn ($q) => $q->whereYear('created_at', (int) substr($mes, 0, 4))->whereMonth('created_at', (int) substr($mes, 5, 2)));

        $base = Pago::query()->withoutGlobalScopes();

        $pagos = $filtrar((clone $base)->with(['empresa:id,nombre', 'suscripcion' => fn ($q) => $q->withoutGlobalScopes()->select('id', 'plan', 'periodo')]))
            ->latest('id')
            ->paginate(40)
            ->withQueryString()
            ->through(fn (Pago $p) => [
                'id' => $p->id,
                'empresa' => $p->empresa ? ['id' => $p->empresa->id, 'nombre' => $p->empresa->nombre] : null,
                'plan' => $p->suscripcion ? config("planes.planes.{$p->suscripcion->plan}.nombre", $p->suscripcion->plan) : null,
                'periodo' => $p->suscripcion?->periodo,
                'monto' => $p->monto,
                'estado' => $p->estado,
                'mpId' => $p->mp_pago_id,
                'fecha' => ($p->pagado_at ?? $p->created_at)->toIso8601String(),
            ]);

        // Los meses con cobros, para el filtro (del más nuevo al más viejo).
        $meses = (clone $base)->pluck('created_at')->map(fn ($f) => Carbon::parse($f)->format('Y-m'))->unique()->sortDesc()->values();

        return Inertia::render('superadmin/cobros', [
            'pagos' => $pagos,
            'totales' => [
                'aprobado' => (int) $filtrar((clone $base)->where('estado', 'approved'))->sum('monto'),
                'aprobados' => $filtrar((clone $base)->where('estado', 'approved'))->count(),
                'rechazados' => $filtrar((clone $base)->where('estado', 'rejected'))->count(),
            ],
            'filtros' => ['estado' => $estado, 'mes' => $mes],
            'meses' => $meses,
        ]);
    }
}
