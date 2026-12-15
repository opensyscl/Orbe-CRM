<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\Suscripcion;
use App\Support\EmpresaActual;
use App\Support\Plan;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Los planes que se venden y los clientes activos en cada uno, con lo que paga cada cual. */
class PlanesController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $planes = config('planes.planes');
        $filtro = array_key_exists((string) $request->query('plan'), $planes) ? (string) $request->query('plan') : '';

        $clientes = Empresa::query()->where('estado', 'activa')->withCount('usuarios')->orderBy('nombre')->get()
            ->map(function (Empresa $e) {
                [$plan, $s] = app(EmpresaActual::class)->en($e, fn () => [Plan::actual(), Suscripcion::vigente()]);
                $cobrada = $s && in_array($s->estado, ['activa', 'pausada'], true);

                return [
                    'id' => $e->id,
                    'nombre' => $e->nombre,
                    'plan' => $plan,
                    'usuarios' => $e->usuarios_count,
                    'cobro' => match (true) {
                        ! $s => 'sin',
                        $s->estado === 'manual' => 'manual',
                        default => $s->estado,
                    },
                    'periodo' => $cobrada ? $s->periodo : null,
                    // Lo que deja cada mes (el anual repartido en 12).
                    'mensual' => $cobrada && $s->estado === 'activa' ? (int) round($s->periodo === 'anual' ? $s->monto / 12 : $s->monto) : 0,
                    'proximoCobro' => $s?->proximo_cobro_at?->toIso8601String(),
                    'termina' => $s?->termina_at?->toIso8601String(),
                    'alta' => $e->created_at->toIso8601String(),
                ];
            });

        return Inertia::render('superadmin/planes', [
            'planes' => collect($planes)->map(fn (array $p, string $id) => [
                'id' => $id,
                'nombre' => $p['nombre'],
                'mensual' => $p['mensual'],
                'anual' => $p['anual'],
                'limites' => collect(Plan::LIMITES)->map(fn (string $nombre, string $clave) => ['nombre' => $nombre, 'valor' => $p['limites'][$clave] ?? null])->values(),
                'funciones' => collect($p['funciones'])->map(fn (string $f) => Plan::FUNCIONES[$f] ?? $f)->values(),
                'clientes' => $clientes->where('plan', $id)->count(),
                'ingreso' => $clientes->where('plan', $id)->sum('mensual'),
            ])->values(),
            'clientes' => $clientes->when($filtro !== '', fn ($c) => $c->where('plan', $filtro))->values(),
            'filtro' => $filtro,
            'total' => $clientes->count(),
        ]);
    }
}
