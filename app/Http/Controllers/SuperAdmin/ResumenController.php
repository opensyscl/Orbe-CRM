<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\ErrorCapturado;
use App\Models\Factura;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Support\Plan;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** La portada del panel: cuántas empresas hay, cuánto entra al mes y qué está fallando. */
class ResumenController extends Controller
{
    public function __invoke(): Response
    {
        $empresas = Empresa::query()->get(['id', 'nombre', 'estado', 'created_at']);

        // Lo que entra cada mes: Mercado Pago y planes cobrados por transferencia (la anual se reparte en 12).
        $cobradas = Suscripcion::query()->withoutGlobalScopes()->whereNull('termina_at')
            ->where(fn ($q) => $q->where('estado', 'activa')->orWhere(fn ($q) => $q->where('estado', 'manual')->where('monto', '>', 0)))
            ->get(['periodo', 'monto', 'estado']);
        $mrr = (int) round($cobradas->sum(fn (Suscripcion $s) => $s->periodo === 'anual' ? $s->monto / 12 : $s->monto));

        $pagosDelMes = Pago::query()->withoutGlobalScopes()->where('estado', 'approved')->where('pagado_at', '>=', now()->startOfMonth());

        $porPlan = $empresas->countBy(fn (Empresa $e) => Plan::de($e->id));

        return Inertia::render('superadmin/resumen', [
            'empresas' => [
                'total' => $empresas->count(),
                'activas' => $empresas->where('estado', 'activa')->count(),
                'suspendidas' => $empresas->where('estado', 'suspendida')->count(),
                'nuevas' => $empresas->where('created_at', '>=', now()->subDays(30))->count(),
            ],
            'cobros' => [
                'mrr' => $mrr,
                'suscripciones' => $cobradas->where('estado', 'activa')->count(),
                'transferencias' => $cobradas->where('estado', 'manual')->count(),
                'mes' => (int) (clone $pagosDelMes)->sum('monto'),
                'pagosDelMes' => (clone $pagosDelMes)->count(),
                'pausadas' => Suscripcion::query()->withoutGlobalScopes()->where('estado', 'pausada')->count(),
                'rechazados' => Pago::query()->withoutGlobalScopes()->where('estado', 'rejected')->where('created_at', '>=', now()->subDays(30))->count(),
            ],
            'facturas' => [
                'porCobrar' => (int) ($porPagar = Factura::query()->withoutGlobalScopes()->where('estado', 'pendiente'))->sum('total'),
                'vencido' => (int) (clone $porPagar)->where('vence_at', '<', now())->sum('total'),
                'morosas' => Empresa::query()->whereIn('id', (clone $porPagar)->where('vence_at', '<', now())->select('empresa_id'))
                    ->get(['id', 'nombre'])->map(fn (Empresa $e) => [
                        'id' => $e->id,
                        'nombre' => $e->nombre,
                        'debe' => (int) Factura::query()->withoutGlobalScopes()->where('empresa_id', $e->id)->where('estado', 'pendiente')->where('vence_at', '<', now())->sum('total'),
                        'desde' => Factura::query()->withoutGlobalScopes()->where('empresa_id', $e->id)->where('estado', 'pendiente')->min('vence_at'),
                    ])->sortByDesc('debe')->values()->take(6),
                'suspenderTras' => (int) config('facturacion.suspender_tras_dias'),
            ],
            'planes' => collect(config('planes.planes'))
                ->map(fn (array $p, string $id) => ['id' => $id, 'nombre' => $p['nombre'], 'empresas' => $porPlan[$id] ?? 0])
                ->values(),
            'altas' => $empresas->sortByDesc('created_at')->take(6)->map(fn (Empresa $e) => [
                'id' => $e->id,
                'nombre' => $e->nombre,
                'plan' => Plan::datos(Plan::de($e->id))['nombre'],
                'fecha' => $e->created_at->toIso8601String(),
            ])->values(),
            'sistema' => [
                'errores' => ErrorCapturado::query()->whereNull('resuelto_at')->count(),
                'fallidos' => DB::table('failed_jobs')->count(),
                'enCola' => DB::table('jobs')->count(),
            ],
        ]);
    }
}
