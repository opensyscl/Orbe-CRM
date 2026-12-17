<?php

namespace Database\Seeders;

use App\Models\Local;
use App\Models\MovimientoStock;
use App\Models\OpcionProducto;
use App\Models\Producto;
use App\Models\User;
use App\Support\Inventario;
use Illuminate\Database\Seeder;

/**
 * Los productos de un centro de estética, con categoría, marca, formato, stock en cada local y unas semanas de
 * movimientos. Corre dentro de la empresa actual y no hace nada si ya hay productos.
 */
class ProductosSeeder extends Seeder
{
    public function run(): void
    {
        if (Producto::query()->exists() || ! Local::query()->exists()) {
            return;
        }
        $opcion = fn (string $tipo, string $nombre) => OpcionProducto::firstOrCreate(['tipo' => $tipo, 'nombre' => $nombre]);
        $quien = User::query()->orderBy('id')->first();
        $locales = Local::query()->orderBy('id')->get();

        // [nombre, categoría, marca, formato, precio, costo, stock, mínimo]
        $productos = [
            ['Shampoo reparador', 'Cuidado capilar', "L'Oréal Professionnel", '300 ml', 14990, 7200, 18, 5],
            ['Acondicionador nutritivo', 'Cuidado capilar', "L'Oréal Professionnel", '200 ml', 13990, 6800, 4, 5],
            ['Mascarilla Elixir Ultime', 'Cuidado capilar', 'Kérastase', '200 ml', 32990, 17500, 7, 3],
            ['Aceite capilar Elixir', 'Cuidado capilar', 'Kérastase', '100 ml', 29990, 15800, 0, 2],
            ['Tinte Majirel 7.1', 'Coloración', "L'Oréal Professionnel", '50 ml', 8990, 3900, 26, 10],
            ['Oxidante 20 vol.', 'Coloración', "L'Oréal Professionnel", '1 litro', 9990, 4500, 6, 4],
            ['Esmalte Big Apple Red', 'Manos y pies', 'OPI', '15 ml', 9490, 4200, 14, 4],
            ['Top coat brillo', 'Manos y pies', 'OPI', '15 ml', 8990, 3900, 3, 4],
            ['Crema de manos karité', 'Manos y pies', "L'Occitane", '30 ml', 11990, 6100, 9, 3],
            ['Aceite de masaje neutro', 'Insumos de cabina', 'Biolife', '1 litro', 15990, 7900, 5, 2],
            ['Guantes de nitrilo', 'Insumos de cabina', 'Biolife', 'Caja 100 u.', 6990, 3200, 11, 4],
            ['Toallas desechables', 'Insumos de cabina', 'Biolife', 'Paquete 50 u.', 5490, 2400, 2, 3],
        ];
        foreach ($productos as $i => [$nombre, $categoria, $marca, $formato, $precio, $costo, $stock, $minimo]) {
            $p = Producto::create([
                'nombre' => $nombre, 'codigo' => '78'.str_pad((string) (1234500 + $i * 37), 11, '0', STR_PAD_LEFT),
                'categoria_id' => $opcion('categoria', $categoria)->id, 'marca_id' => $opcion('marca', $marca)->id,
                'formato_id' => $opcion('formato', $formato)->id, 'precio' => $precio, 'costo' => $costo,
                'precio_interno' => (int) round($precio * 0.7, -1), 'comision_tipo' => '%', 'comision' => 10,
            ]);
            foreach ($locales as $j => $local) {
                $p->stock()->create(['local_id' => $local->id, 'minimo' => $minimo]);
                // Partió con más y se fue usando y vendiendo. La alarma se prende al final, para no avisar al sembrar.
                $inicial = $stock + 6 + $j * 3;
                Inventario::mover($p, $local, $inicial, 'inicial', quien: $quien);
                Inventario::mover($p, $local, -3, $i % 3 === 0 ? 'venta' : 'uso', quien: $quien);
                Inventario::fijar($p, $local, $stock + $j * 3, 'ajuste', 'Conteo de fin de mes', $quien);
            }
            $p->update(['alarma' => true]);
        }
        // Las fechas del historial, repartidas en las últimas semanas.
        foreach (MovimientoStock::query()->orderBy('id')->get() as $k => $m) {
            $m->timestamps = false;
            $m->forceFill(['created_at' => now()->subDays([21, 12, 3][$k % 3])->subMinutes($k * 7), 'updated_at' => now()])->save();
        }
    }
}
