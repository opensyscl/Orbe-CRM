<?php

namespace App\Support;

use App\Enums\Rol;
use App\Models\Local;
use App\Models\MovimientoStock;
use App\Models\Producto;
use App\Models\StockProducto;
use App\Models\User;
use App\Notifications\StockBajo;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/**
 * Mueve el stock de un producto en un local: deja el movimiento en el historial y, si el producto tiene alarma y cruza
 * su mínimo hacia abajo, avisa a los correos del local (o, si no tiene, a quienes administran el equipo).
 */
class Inventario
{
    /** Suma (o resta, si es negativa) `$cantidad`. */
    public static function mover(Producto $producto, Local $local, int $cantidad, string $motivo, ?string $nota = null, ?User $quien = null): MovimientoStock
    {
        return self::registrar($producto, $local, fn (int $antes) => $antes + $cantidad, $motivo, $nota, $quien);
    }

    /** Deja el stock en `$cantidad`, como al contar lo que hay en la bodega. */
    public static function fijar(Producto $producto, Local $local, int $cantidad, string $motivo = 'ajuste', ?string $nota = null, ?User $quien = null): MovimientoStock
    {
        return self::registrar($producto, $local, fn () => $cantidad, $motivo, $nota, $quien);
    }

    /** @param  callable(int): int  $nuevo */
    private static function registrar(Producto $producto, Local $local, callable $nuevo, string $motivo, ?string $nota, ?User $quien): MovimientoStock
    {
        [$movimiento, $stock, $antes] = DB::transaction(function () use ($producto, $local, $nuevo, $motivo, $nota, $quien) {
            $stock = StockProducto::query()->lockForUpdate()->firstOrCreate(['producto_id' => $producto->id, 'local_id' => $local->id]);
            $antes = (int) $stock->cantidad;
            $saldo = $nuevo($antes);
            $stock->update(['cantidad' => $saldo]);
            $movimiento = MovimientoStock::create([
                'producto_id' => $producto->id, 'local_id' => $local->id, 'user_id' => $quien?->id,
                'cantidad' => $saldo - $antes, 'saldo' => $saldo, 'motivo' => $motivo, 'nota' => $nota ? trim($nota) : null,
            ]);

            return [$movimiento, $stock, $antes];
        });

        if ($producto->alarma && $stock->minimo !== null && $antes > $stock->minimo && $stock->cantidad <= $stock->minimo) {
            self::avisar($producto, $local, $stock->cantidad, $stock->minimo);
        }

        return $movimiento;
    }

    private static function avisar(Producto $producto, Local $local, int $quedan, int $minimo): void
    {
        $aviso = new StockBajo($producto->nombre, $local->nombre, $quedan, $minimo);
        $correos = array_values(array_filter((array) $local->correos_stock));
        if ($correos) {
            foreach ($correos as $correo) {
                Notification::route('mail', $correo)->notify($aviso);
            }

            return;
        }
        Notification::send(User::query()->get()->filter(fn (User $u) => $u->can(Rol::PERMISO_EQUIPO)), $aviso);
    }
}
