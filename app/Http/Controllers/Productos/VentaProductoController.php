<?php

namespace App\Http\Controllers\Productos;

use App\Http\Controllers\Controller;
use App\Models\Contacto;
use App\Models\Local;
use App\Models\Producto;
use App\Models\StockProducto;
use App\Models\VentaProducto;
use App\Support\EmpresaActual;
use App\Support\Inventario;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Productos › Venta de productos: vender descuenta el stock del local y deja la comisión de quien vendió; anular lo
 * devuelve. El informe va por producto, por vendedor y venta por venta, como en AgendaPro.
 */
class VentaProductoController extends Controller
{
    public function index(Request $request): Response
    {
        [$desde, $hasta, $local] = $this->filtros($request);
        $ventas = $this->ventas($desde, $hasta, $local)->get();
        $validas = $ventas->whereNull('anulada_at');

        return Inertia::render('productos/ventas', [
            'filtros' => ['desde' => $desde, 'hasta' => $hasta, 'local' => $local],
            'totales' => ['ventas' => $validas->count(), 'unidades' => $validas->sum('cantidad'), 'total' => $validas->sum('total'), 'comision' => $validas->sum('comision')],
            'porProducto' => $validas->groupBy('producto_id')->map(fn ($g) => [
                'nombre' => $g->first()->producto?->nombre ?? 'Producto eliminado', 'foto' => $g->first()->producto?->foto_url,
                'unidades' => $g->sum('cantidad'), 'total' => $g->sum('total'), 'comision' => $g->sum('comision'),
            ])->sortByDesc('total')->values(),
            'porVendedor' => $validas->groupBy(fn (VentaProducto $v) => $v->vendedor_id ?? 0)->map(fn ($g) => [
                'nombre' => $g->first()->vendedor?->name ?? 'Sin vendedor',
                'ventas' => $g->count(), 'unidades' => $g->sum('cantidad'), 'total' => $g->sum('total'), 'comision' => $g->sum('comision'),
            ])->sortByDesc('total')->values(),
            'detalle' => $ventas->take(200)->map(fn (VentaProducto $v) => [
                'id' => $v->id, 'fecha' => $v->created_at->toIso8601String(), 'producto' => $v->producto?->nombre ?? 'Producto eliminado', 'foto' => $v->producto?->foto_url,
                'local' => $v->local?->nombre, 'vendedor' => $v->vendedor?->name, 'cliente' => $v->interna ? 'Venta interna' : $v->contacto?->nombre,
                'cantidad' => $v->cantidad, 'precio' => $v->precio, 'total' => $v->total, 'comision' => $v->comision, 'anulada' => $v->anulada_at !== null,
                'nota' => $v->nota,
            ])->values(),
            'locales' => Local::query()->orderBy('nombre')->get(['id', 'nombre']),
        ]);
    }

    public function vender(Request $request, Producto $producto): RedirectResponse
    {
        $empresa = app(EmpresaActual::class)->id();
        $datos = $request->validate([
            'local_id' => ['required', 'integer', Rule::exists('locales', 'id')->where('empresa_id', $empresa)],
            'cantidad' => ['required', 'integer', 'min:1', 'max:10000'],
            'precio' => ['required', 'integer', 'min:0', 'max:100000000'],
            'interna' => ['boolean'],
            'contacto_id' => ['nullable', 'integer', Rule::exists('contactos', 'id')->where('empresa_id', $empresa)],
            'nota' => ['nullable', 'string', 'max:200'],
        ], ['cantidad.min' => 'Vende al menos 1.', 'precio.required' => 'Pon el precio.']);
        abort_unless($producto->activo, 422, 'Ese producto está inactivo.');
        $local = Local::query()->findOrFail($datos['local_id']);
        $cantidad = (int) $datos['cantidad'];
        $hay = (int) StockProducto::query()->where('producto_id', $producto->id)->where('local_id', $local->id)->value('cantidad');
        if ($cantidad > $hay) {
            return back()->withErrors(['cantidad' => $hay > 0 ? "Solo quedan {$hay} en {$local->nombre}." : "No queda en {$local->nombre}: ajusta el stock primero."]);
        }
        $interna = (bool) ($datos['interna'] ?? false);
        $total = (int) $datos['precio'] * $cantidad;
        $comision = match (true) {
            ! $producto->comision => 0,
            $producto->comision_tipo === '%' => (int) round($total * $producto->comision / 100),
            default => $producto->comision * $cantidad,
        };
        $contacto = $interna || empty($datos['contacto_id']) ? null : Contacto::query()->find($datos['contacto_id']);

        DB::transaction(function () use ($producto, $local, $cantidad, $datos, $total, $comision, $interna, $contacto, $request) {
            VentaProducto::create([
                'producto_id' => $producto->id, 'local_id' => $local->id, 'vendedor_id' => $request->user()?->id, 'contacto_id' => $contacto?->id,
                'cantidad' => $cantidad, 'precio' => (int) $datos['precio'], 'total' => $total, 'comision' => $comision, 'interna' => $interna,
                'nota' => isset($datos['nota']) ? trim($datos['nota']) ?: null : null,
            ]);
            Inventario::mover($producto, $local, -$cantidad, 'venta', $contacto ? "A {$contacto->nombre}" : ($interna ? 'Venta interna' : null), $request->user());
        });
        $unidades = $cantidad === 1 ? '1 unidad' : "{$cantidad} unidades";

        return back()->with('estado', "Vendiste {$unidades} de {$producto->nombre} por $".number_format($total, 0, ',', '.').'.');
    }

    /** El stock vuelve al local; la venta queda, tachada, en el informe. */
    public function anular(Request $request, VentaProducto $venta): RedirectResponse
    {
        abort_if($venta->anulada_at !== null, 422, 'Esa venta ya está anulada.');
        DB::transaction(function () use ($venta, $request) {
            $venta->update(['anulada_at' => now()]);
            if ($venta->producto && $venta->local) {
                Inventario::mover($venta->producto, $venta->local, $venta->cantidad, 'devolucion', "Venta #{$venta->id}", $request->user());
            }
        });

        return back()->with('estado', 'Venta anulada: el stock volvió al local.');
    }

    public function descargar(Request $request): StreamedResponse
    {
        [$desde, $hasta, $local] = $this->filtros($request);
        $ventas = $this->ventas($desde, $hasta, $local)->get();

        return response()->streamDownload(function () use ($ventas) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM, para que Excel lea las tildes
            fputcsv($out, ['Fecha', 'Producto', 'Local', 'Vendedor', 'Cliente', 'Cantidad', 'Precio', 'Total', 'Comisión', 'Estado'], ';');
            foreach ($ventas as $v) {
                fputcsv($out, [
                    $v->created_at->format('Y-m-d H:i'), $v->producto?->nombre, $v->local?->nombre, $v->vendedor?->name,
                    $v->interna ? 'Venta interna' : $v->contacto?->nombre, $v->cantidad, $v->precio, $v->total, $v->comision,
                    $v->anulada_at ? 'Anulada' : 'Vendida',
                ], ';');
            }
            fclose($out);
        }, 'ventas-de-productos.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return array{0: string, 1: string, 2: int|null} */
    private function filtros(Request $request): array
    {
        $f = $request->validate([
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d'],
            'local' => ['nullable', 'integer'],
        ]);

        return [$f['desde'] ?? now()->subMonth()->format('Y-m-d'), $f['hasta'] ?? now()->format('Y-m-d'), isset($f['local']) ? (int) $f['local'] : null];
    }

    /** @return Builder<VentaProducto> */
    private function ventas(string $desde, string $hasta, ?int $local): Builder
    {
        return VentaProducto::query()->with(['producto:id,nombre,foto', 'local:id,nombre', 'vendedor:id,name', 'contacto:id,nombre'])
            ->whereBetween('created_at', [Carbon::parse($desde)->startOfDay(), Carbon::parse($hasta)->endOfDay()])
            ->when($local, fn ($q, $id) => $q->where('local_id', $id))
            ->latest()->latest('id');
    }
}
