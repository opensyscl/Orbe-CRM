<?php

namespace App\Http\Controllers\Productos;

use App\Http\Controllers\Controller;
use App\Models\Local;
use App\Models\OpcionProducto;
use App\Models\Producto;
use App\Support\Inventario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Carga masiva de productos, como en AgendaPro: se baja la planilla con lo que hay, se cambia o se agregan filas y se
 * sube. Las filas con ID cambian ese producto; las sin ID crean uno (o cambian el que tenga el mismo código). El stock
 * que cambie queda en el historial como «Carga masiva».
 */
class CargaProductosController extends Controller
{
    private const FIJAS = ['ID', 'Producto', 'Código', 'Categoría', 'Marca', 'Formato', 'Precio', 'Costo', 'Precio interno'];

    public function plantilla(): StreamedResponse
    {
        $locales = Local::query()->orderBy('nombre')->get(['id', 'nombre']);
        $opciones = OpcionProducto::query()->pluck('nombre', 'id');
        $productos = Producto::query()->with('stock')->orderBy('nombre')->get();

        return response()->streamDownload(function () use ($locales, $opciones, $productos) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM, para que Excel lea las tildes
            fputcsv($out, [...self::FIJAS, ...$locales->map(fn (Local $l) => "Stock {$l->nombre}")->all()], ';');
            foreach ($productos as $p) {
                $stock = $p->stock->keyBy('local_id');
                fputcsv($out, [
                    $p->id, $p->nombre, $p->codigo, $opciones[$p->categoria_id] ?? '', $opciones[$p->marca_id] ?? '', $opciones[$p->formato_id] ?? '',
                    $p->precio, $p->costo, $p->precio_interno, ...$locales->map(fn (Local $l) => $stock->get($l->id)->cantidad ?? 0)->all(),
                ], ';');
            }
            fclose($out);
        }, 'productos.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function cargar(Request $request): RedirectResponse
    {
        $request->validate(['archivo' => ['required', 'file', 'mimes:csv,txt', 'max:2048']], [
            'archivo.required' => 'Elige la planilla.',
            'archivo.mimes' => 'Sube la planilla en CSV, como la descargaste.',
        ]);
        $texto = trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $request->file('archivo')->get()));
        // Sin las filas vacías, pero con su número de fila de la planilla para avisar cuáles no se leyeron.
        $lineas = array_filter(preg_split('/\r\n|\n|\r/', $texto) ?: [], fn (string $l) => trim($l, " ;,\t") !== '');
        $clave = array_key_first($lineas);
        $primera = $clave === null ? '' : $lineas[$clave];
        unset($lineas[$clave ?? -1]);
        $sep = substr_count($primera, ';') >= substr_count($primera, ',') ? ';' : ',';
        $encabezado = array_map(fn ($c) => $this->clave((string) $c), str_getcsv($primera, $sep));
        $col = array_flip($encabezado);
        if (! isset($col['producto'])) {
            throw ValidationException::withMessages(['archivo' => 'A la planilla le falta la columna «Producto». Descarga la planilla de nuevo y úsala de base.']);
        }
        // «Stock Fynup» → el local Fynup.
        $locales = Local::query()->get()->keyBy(fn (Local $l) => $this->clave("Stock {$l->nombre}"));
        $columnasDeStock = collect($encabezado)->filter(fn ($c) => $locales->has($c));
        $productos = Producto::query()->get();
        $opciones = OpcionProducto::query()->get();

        $creados = 0;
        $cambiados = 0;
        $malas = [];
        foreach ($lineas as $i => $linea) {
            $fila = str_getcsv($linea, $sep);
            $dato = fn (string $nombre) => trim((string) ($fila[$col[$nombre] ?? -1] ?? ''));
            $numero = function (string $nombre) use ($dato): ?int {
                $v = preg_replace('/[.\s$]/', '', $dato($nombre));

                return $v === '' || ! ctype_digit($v) ? null : min((int) $v, 100000000);
            };
            $nombre = $dato('producto');
            $id = $dato('id');
            $codigo = $dato('codigo');
            $producto = $id !== '' ? $productos->firstWhere('id', (int) $id) : ($codigo !== '' ? $productos->firstWhere('codigo', $codigo) : null);
            $malPrecio = collect(['precio', 'costo', 'precio interno'])->first(fn ($c) => $dato($c) !== '' && $numero($c) === null);
            if (($id !== '' && ! $producto) || ($nombre === '' && ! $producto) || $malPrecio || ($codigo !== '' && $productos->contains(fn (Producto $p) => $p->codigo === $codigo && $p->id !== $producto?->id))) {
                $malas[] = $i + 1;

                continue;
            }
            $cambios = array_filter([
                'nombre' => $nombre !== '' ? Str::limit($nombre, 120, '') : null,
                'codigo' => $codigo !== '' ? Str::limit($codigo, 60, '') : null,
                'precio' => $numero('precio'), 'costo' => $numero('costo'), 'precio_interno' => $numero('precio interno'),
                'categoria_id' => $this->opcion($opciones, 'categoria', $dato('categoria')),
                'marca_id' => $this->opcion($opciones, 'marca', $dato('marca')),
                'formato_id' => $this->opcion($opciones, 'formato', $dato('formato')),
            ], fn ($v) => $v !== null);

            DB::transaction(function () use (&$producto, &$creados, &$cambiados, $cambios, $columnasDeStock, $locales, $fila, $request, $productos) {
                $nuevo = ! $producto;
                if ($nuevo) {
                    $producto = Producto::create(['precio' => 0, ...$cambios]);
                    $productos->push($producto);
                    $creados++;
                } else {
                    $producto->fill($cambios);
                    if ($producto->isDirty()) {
                        $producto->save();
                        $cambiados++;
                    }
                }
                foreach ($columnasDeStock as $indice => $clave) {
                    $valor = preg_replace('/[.\s]/', '', trim((string) ($fila[$indice] ?? '')));
                    if ($valor === '' || ! ctype_digit($valor)) {
                        continue;
                    }
                    $local = $locales[$clave];
                    $actual = $producto->stock()->where('local_id', $local->id)->value('cantidad');
                    if ($actual === null || (int) $actual !== (int) $valor) {
                        Inventario::fijar($producto, $local, min((int) $valor, 1000000), $nuevo ? 'inicial' : 'carga', 'Carga masiva', $request->user());
                        if (! $nuevo && $actual !== null) {
                            $cambiados++;
                        }
                    }
                }
            });
        }

        if ($creados + $cambiados === 0 && $malas) {
            throw ValidationException::withMessages(['archivo' => 'No se pudo leer ninguna fila. Revisa las filas '.implode(', ', array_slice($malas, 0, 10)).'.']);
        }
        $aviso = match (true) {
            $creados + $cambiados === 0 => 'La planilla no traía cambios.',
            default => trim(($creados ? ($creados === 1 ? '1 producto nuevo. ' : "{$creados} productos nuevos. ") : '')
                .($cambiados ? ($cambiados === 1 ? '1 cambio.' : "{$cambiados} cambios.") : '')),
        };

        return back()->with('estado', $malas ? "{$aviso} No se leyeron las filas ".implode(', ', array_slice($malas, 0, 10)).'.' : $aviso);
    }

    /** El nombre de la columna sin tildes, mayúsculas ni espacios de más: «Categoría» → «categoria». */
    private function clave(string $texto): string
    {
        return Str::of($texto)->ascii()->lower()->squish()->toString();
    }

    /** La categoría, marca o formato con ese nombre; si no existe, se crea. Vacío: no cambia. */
    private function opcion(Collection $opciones, string $tipo, string $nombre): ?int
    {
        if ($nombre === '') {
            return null;
        }
        $nombre = Str::limit($nombre, 60, '');
        $opcion = $opciones->first(fn (OpcionProducto $o) => $o->tipo === $tipo && mb_strtolower($o->nombre) === mb_strtolower($nombre));
        if (! $opcion) {
            $opcion = OpcionProducto::create(['tipo' => $tipo, 'nombre' => $nombre]);
            $opciones->push($opcion);
        }

        return $opcion->id;
    }
}
