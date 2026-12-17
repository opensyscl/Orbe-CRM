<?php

namespace App\Http\Controllers\Productos;

use App\Http\Controllers\Controller;
use App\Models\Local;
use App\Models\MovimientoStock;
use App\Models\OpcionProducto;
use App\Models\Producto;
use App\Models\StockProducto;
use App\Support\EmpresaActual;
use App\Support\Inventario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Productos › Inventario y Movimiento de stock, como en AgendaPro: los productos con su stock en cada local, sus
 * categorías, marcas y formatos, las alarmas de stock bajo y el historial de entradas y salidas.
 */
class ProductoController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('productos/inventario', [
            'productos' => Producto::query()->with('stock')->orderBy('nombre')->get()->map(fn (Producto $p) => [
                ...$p->only(['id', 'nombre', 'codigo', 'categoria_id', 'marca_id', 'formato_id', 'precio', 'costo', 'precio_interno',
                    'comision_tipo', 'comision', 'iva_incluido', 'alarma', 'activo']),
                'foto' => $p->foto_url,
                'stock' => $p->stock->map(fn (StockProducto $s) => $s->only(['local_id', 'cantidad', 'minimo']))->values(),
            ]),
            'opciones' => OpcionProducto::query()->orderBy('nombre')->get(['id', 'tipo', 'nombre']),
            'locales' => Local::query()->orderBy('nombre')->get(['id', 'nombre', 'correos_stock']),
            'motivos' => MovimientoStock::MOTIVOS,
        ]);
    }

    public function movimientos(Request $request): Response
    {
        $filtros = $request->validate([
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d'],
            'local' => ['nullable', 'integer'],
            'producto' => ['nullable', 'integer'],
        ]);
        $desde = $filtros['desde'] ?? now()->subMonth()->format('Y-m-d');
        $hasta = $filtros['hasta'] ?? now()->format('Y-m-d');
        $movimientos = MovimientoStock::query()->with(['producto:id,nombre', 'local:id,nombre', 'usuario:id,name'])
            ->whereBetween('created_at', [Carbon::parse($desde)->startOfDay(), Carbon::parse($hasta)->endOfDay()])
            ->when($filtros['local'] ?? null, fn ($q, $id) => $q->where('local_id', $id))
            ->when($filtros['producto'] ?? null, fn ($q, $id) => $q->where('producto_id', $id))
            ->latest()->latest('id')->paginate(50)->withQueryString()
            ->through(fn (MovimientoStock $m) => [
                'id' => $m->id, 'fecha' => $m->created_at->toIso8601String(), 'producto' => $m->producto?->nombre, 'local' => $m->local?->nombre,
                'quien' => $m->usuario?->name, 'cantidad' => $m->cantidad, 'saldo' => $m->saldo,
                'motivo' => MovimientoStock::MOTIVOS[$m->motivo] ?? $m->motivo, 'nota' => $m->nota,
            ]);

        return Inertia::render('productos/movimientos', [
            'movimientos' => $movimientos,
            'filtros' => ['desde' => $desde, 'hasta' => $hasta, 'local' => $filtros['local'] ?? null, 'producto' => $filtros['producto'] ?? null],
            'locales' => Local::query()->orderBy('nombre')->get(['id', 'nombre']),
            'productos' => Producto::query()->orderBy('nombre')->get(['id', 'nombre']),
        ]);
    }

    /** El stock con que parte cada local queda como «Stock inicial» en el historial. */
    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validados($request);
        DB::transaction(function () use ($datos, $request) {
            $producto = Producto::create([...$datos['producto'], 'foto' => $request->file('foto')?->store('productos', 'public')]);
            $locales = Local::query()->get()->keyBy('id');
            foreach ($datos['stock'] as $s) {
                $producto->stock()->updateOrCreate(['local_id' => $s['local_id']], ['minimo' => $s['minimo']]);
                if ($s['cantidad'] && $locales->has($s['local_id'])) {
                    Inventario::mover($producto, $locales[$s['local_id']], $s['cantidad'], 'inicial', quien: $request->user());
                }
            }
        });

        return back()->with('estado', "{$datos['producto']['nombre']} quedó en tu inventario.");
    }

    /** Aquí no cambia la cantidad (eso es un ajuste, con su movimiento); sí el mínimo de cada local. */
    public function update(Request $request, Producto $producto): RedirectResponse
    {
        $datos = $this->validados($request, $producto);
        // Una foto nueva reemplaza a la anterior; `quitar_foto` la borra.
        if ($request->hasFile('foto') || $request->boolean('quitar_foto')) {
            if ($producto->foto) {
                Storage::disk('public')->delete($producto->foto);
            }
            $datos['producto']['foto'] = $request->file('foto')?->store('productos', 'public');
        }
        DB::transaction(function () use ($producto, $datos) {
            $producto->update($datos['producto']);
            foreach ($datos['stock'] as $s) {
                $producto->stock()->updateOrCreate(['local_id' => $s['local_id']], ['minimo' => $s['minimo']]);
            }
        });

        return back()->with('estado', "{$producto->nombre} quedó guardado.");
    }

    public function estado(Request $request, Producto $producto): RedirectResponse
    {
        $producto->update(['activo' => $request->boolean('activo')]);

        return back()->with('estado', $producto->activo ? "{$producto->nombre} está activo." : "{$producto->nombre} quedó inactivo.");
    }

    /** Se lleva su historial de movimientos. */
    public function destroy(Producto $producto): RedirectResponse
    {
        $producto->delete();
        if ($producto->foto) {
            Storage::disk('public')->delete($producto->foto);
        }

        return back()->with('estado', "{$producto->nombre} salió de tu inventario.");
    }

    /** Entra, sale o se cuenta lo que hay en un local. */
    public function ajustar(Request $request, Producto $producto): RedirectResponse
    {
        $empresa = app(EmpresaActual::class)->id();
        $datos = $request->validate([
            'local_id' => ['required', 'integer', Rule::exists('locales', 'id')->where('empresa_id', $empresa)],
            'modo' => ['required', Rule::in(['entrada', 'salida', 'fijar'])],
            'cantidad' => ['required', 'integer', 'min:0', 'max:1000000'],
            'motivo' => ['required', Rule::in(array_keys(MovimientoStock::MOTIVOS))],
            'nota' => ['nullable', 'string', 'max:200'],
        ], [
            'local_id.required' => 'Elige el local.',
            'cantidad.required' => 'Pon cuántos.',
            'cantidad.integer' => 'La cantidad va en unidades enteras.',
        ]);
        if ($datos['modo'] !== 'fijar' && (int) $datos['cantidad'] === 0) {
            return back()->withErrors(['cantidad' => 'Pon cuántos entran o salen.']);
        }
        $local = Local::query()->findOrFail($datos['local_id']);
        $cantidad = (int) $datos['cantidad'];
        $movimiento = $datos['modo'] === 'fijar'
            ? Inventario::fijar($producto, $local, $cantidad, $datos['motivo'], $datos['nota'] ?? null, $request->user())
            : Inventario::mover($producto, $local, $datos['modo'] === 'salida' ? -$cantidad : $cantidad, $datos['motivo'], $datos['nota'] ?? null, $request->user());

        return back()->with('estado', "{$producto->nombre} en {$local->nombre}: quedan {$movimiento->saldo}.");
    }

    public function opcion(Request $request): RedirectResponse
    {
        $tipo = (string) $request->input('tipo');
        $opcion = OpcionProducto::create(['tipo' => $tipo, 'nombre' => $this->nombreDeOpcion($request, $tipo)]);

        return back()->with('estado', ucfirst(OpcionProducto::TIPOS[$tipo])." «{$opcion->nombre}» creada.");
    }

    /** Los productos que la tenían quedan sin ella. */
    public function quitarOpcion(OpcionProducto $opcion): RedirectResponse
    {
        $opcion->delete();

        return back()->with('estado', "«{$opcion->nombre}» se eliminó.");
    }

    /** Alarmas de local: a qué correos avisar cuando algo baja de su mínimo en cada local. */
    public function alarmas(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'locales' => ['present', 'array'],
            'locales.*.id' => ['required', 'integer'],
            'locales.*.correos' => ['present', 'array', 'max:10'],
            'locales.*.correos.*' => ['email:rfc', 'max:120'],
        ], ['locales.*.correos.*.email' => 'Revisa el correo «:input».', 'locales.*.correos.max' => 'Hasta 10 correos por local.']);
        $locales = Local::query()->get()->keyBy('id');
        foreach ($datos['locales'] as $l) {
            $locales->get($l['id'])?->update(['correos_stock' => array_values(array_unique(array_map('mb_strtolower', array_map('trim', $l['correos']))))]);
        }

        return back()->with('estado', 'Alarmas de local guardadas.');
    }

    public function descargar(): StreamedResponse
    {
        $locales = Local::query()->orderBy('nombre')->get(['id', 'nombre']);
        $opciones = OpcionProducto::query()->pluck('nombre', 'id');
        $productos = Producto::query()->with('stock')->orderBy('nombre')->get();

        return response()->streamDownload(function () use ($locales, $opciones, $productos) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM, para que Excel lea las tildes
            fputcsv($out, ['Producto', 'Código', 'Categoría', 'Marca', 'Formato', 'Precio', 'Costo', 'Estado', ...$locales->pluck('nombre')->all()], ';');
            foreach ($productos as $p) {
                $stock = $p->stock->keyBy('local_id');
                fputcsv($out, [
                    $p->nombre, $p->codigo, $opciones[$p->categoria_id] ?? '', $opciones[$p->marca_id] ?? '', $opciones[$p->formato_id] ?? '',
                    $p->precio, $p->costo, $p->activo ? 'Activo' : 'Inactivo',
                    ...$locales->map(fn (Local $l) => $stock->get($l->id)->cantidad ?? 0)->all(),
                ], ';');
            }
            fclose($out);
        }, 'inventario.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return array{producto: array<string, mixed>, stock: list<array{local_id: int, cantidad: int, minimo: int|null}>} */
    private function validados(Request $request, ?Producto $producto = null): array
    {
        $empresa = app(EmpresaActual::class)->id();
        $opcion = fn (string $tipo) => ['nullable', 'integer', Rule::exists('opciones_producto', 'id')->where('empresa_id', $empresa)->where('tipo', $tipo)];
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'codigo' => ['nullable', 'string', 'max:60',
                Rule::unique('productos', 'codigo')->where('empresa_id', $empresa)->ignore($producto?->id)],
            'categoria_id' => $opcion('categoria'),
            'marca_id' => $opcion('marca'),
            'formato_id' => $opcion('formato'),
            'precio' => ['required', 'integer', 'min:0', 'max:100000000'],
            'costo' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'precio_interno' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'comision_tipo' => ['required', Rule::in(['%', '$'])],
            'comision' => ['nullable', 'integer', 'min:0', $request->input('comision_tipo') === '%' ? 'max:100' : 'max:100000000'],
            'iva_incluido' => ['boolean'],
            'alarma' => ['boolean'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'quitar_foto' => ['boolean'],
            'stock' => ['present', 'array'],
            'stock.*.local_id' => ['required', 'integer', Rule::exists('locales', 'id')->where('empresa_id', $empresa)],
            'stock.*.cantidad' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'stock.*.minimo' => ['nullable', 'integer', 'min:0', 'max:1000000'],
        ], [
            'nombre.required' => 'Ponle nombre al producto.',
            'foto.image' => 'Tiene que ser una imagen.',
            'foto.mimes' => 'Sube un JPG, PNG o WebP.',
            'foto.max' => 'La foto pesa más de 3 MB.',
            'codigo.unique' => 'Ya tienes un producto con ese código.',
            'precio.required' => 'Pon el precio de venta (0 si no se vende).',
            'comision.max' => $request->input('comision_tipo') === '%' ? 'La comisión en % va hasta 100.' : 'Revisa la comisión.',
        ]);

        return [
            'producto' => [
                'nombre' => trim($datos['nombre']), 'codigo' => isset($datos['codigo']) ? trim($datos['codigo']) ?: null : null,
                'categoria_id' => $datos['categoria_id'] ?? null, 'marca_id' => $datos['marca_id'] ?? null, 'formato_id' => $datos['formato_id'] ?? null,
                'precio' => (int) $datos['precio'], 'costo' => $datos['costo'] ?? null, 'precio_interno' => $datos['precio_interno'] ?? null,
                'comision_tipo' => $datos['comision_tipo'], 'comision' => $datos['comision'] ?? null,
                'iva_incluido' => (bool) ($datos['iva_incluido'] ?? true), 'alarma' => (bool) ($datos['alarma'] ?? false),
            ],
            'stock' => array_map(fn (array $s) => [
                'local_id' => (int) $s['local_id'], 'cantidad' => (int) ($s['cantidad'] ?? 0), 'minimo' => isset($s['minimo']) ? (int) $s['minimo'] : null,
            ], $datos['stock']),
        ];
    }

    private function nombreDeOpcion(Request $request, string $tipo): string
    {
        abort_unless(isset(OpcionProducto::TIPOS[$tipo]), 422);
        $cual = OpcionProducto::TIPOS[$tipo];
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:60',
                Rule::unique('opciones_producto', 'nombre')->where('empresa_id', app(EmpresaActual::class)->id())->where('tipo', $tipo)],
        ], ['nombre.required' => "Ponle nombre a la {$cual}.", 'nombre.unique' => "Ya tienes esa {$cual}."]);

        return trim($datos['nombre']);
    }
}
