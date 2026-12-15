<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\Empresa;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Quién hizo qué y cuándo, en todas las empresas. */
class BitacoraController extends Controller
{
    /** Los grupos del filtro: el prefijo de la acción. */
    private const GRUPOS = ['superadmin' => 'Super admin', 'soporte' => 'Entrar como', 'plan' => 'Plan', 'equipo' => 'Equipo', 'empresa' => 'Altas'];

    public function __invoke(Request $request): Response
    {
        $grupo = (string) $request->query('grupo', '');
        $empresa = $request->integer('empresa') ?: null;
        $buscar = trim((string) $request->query('q', ''));

        $filas = Bitacora::query()->with(['usuario:id,name,email', 'empresa:id,nombre'])
            ->when(array_key_exists($grupo, self::GRUPOS), fn ($q) => $q->where('accion', 'like', "{$grupo}.%"))
            ->when($empresa, fn ($q) => $q->where('empresa_id', $empresa))
            ->when($buscar !== '', fn ($q) => $q->where('descripcion', 'like', "%{$buscar}%"))
            ->latest('id')
            ->paginate(40)
            ->withQueryString()
            ->through(fn (Bitacora $b) => [
                'id' => $b->id,
                'accion' => $b->accion,
                'descripcion' => $b->descripcion,
                'detalle' => $b->detalle,
                'quien' => $b->usuario?->name ?? 'Sistema',
                'empresa' => $b->empresa ? ['id' => $b->empresa->id, 'nombre' => $b->empresa->nombre] : null,
                'ip' => $b->ip,
                'fecha' => $b->created_at->toIso8601String(),
            ]);

        return Inertia::render('superadmin/bitacora', [
            'filas' => $filas,
            'filtros' => ['grupo' => $grupo, 'empresa' => $empresa, 'q' => $buscar],
            'grupos' => collect(self::GRUPOS)->map(fn (string $nombre, string $id) => ['id' => $id, 'nombre' => $nombre])->values(),
            'empresas' => Empresa::query()->orderBy('nombre')->get(['id', 'nombre']),
        ]);
    }
}
