<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** El horario especial del servicio pasa a ser por día: lo que había vale para los 7. */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('servicios')->whereIn('restriccion', ['rango', 'horas'])->orderBy('id')->each(function (object $s) {
            $datos = json_decode((string) $s->restriccion_datos, true) ?: [];
            $nuevo = match ($s->restriccion) {
                'rango' => isset($datos['semana']) ? $datos : ['semana' => array_map(fn (int $d) => [
                    'dia' => $d, 'activo' => true, 'desde' => $datos['desde'] ?? '09:00', 'hasta' => $datos['hasta'] ?? '18:00',
                ], range(1, 7))],
                default => ['horas' => $datos['horas'] ?? [], 'dias' => $datos['dias'] ?? range(1, 7)],
            };
            DB::table('servicios')->where('id', $s->id)->update(['restriccion_datos' => json_encode($nuevo)]);
        });
    }

    public function down(): void {}
};
