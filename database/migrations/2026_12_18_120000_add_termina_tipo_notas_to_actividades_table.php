<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Para el calendario por horas: cuándo termina, de qué tipo es y una descripción. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('actividades', function (Blueprint $table) {
            $table->timestamp('termina_at')->nullable()->after('vence_at');
            $table->string('tipo', 20)->default('tarea')->after('titulo');
            $table->text('notas')->nullable()->after('tipo');
        });
        // Las que ya existen duran media hora.
        DB::table('actividades')->orderBy('id')->each(fn (object $a) => DB::table('actividades')
            ->where('id', $a->id)
            ->update(['termina_at' => Carbon::parse($a->vence_at)->addMinutes(30)]));
    }

    public function down(): void
    {
        Schema::table('actividades', function (Blueprint $table) {
            $table->dropColumn(['termina_at', 'tipo', 'notas']);
        });
    }
};
