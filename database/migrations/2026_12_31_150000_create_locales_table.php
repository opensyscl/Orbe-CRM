<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Los locales (sucursales) de Reservas. Cada grupo de profesionales es de un local. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('locales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained()->cascadeOnDelete();
            $table->string('nombre', 80);
            $table->timestamps();

            $table->unique(['empresa_id', 'nombre']);
        });

        Schema::table('grupos_profesionales', function (Blueprint $table) {
            $table->foreignId('local_id')->nullable()->after('empresa_id')->constrained('locales')->nullOnDelete();
        });

        // Las empresas que ya usan Reservas arrancan con un local con su nombre, y sus grupos quedan en él.
        $empresas = DB::table('ajustes')->where('clave', 'reservas')->pluck('empresa_id')
            ->merge(DB::table('profesionales')->pluck('empresa_id'))->filter()->unique();
        foreach ($empresas as $empresaId) {
            $nombre = DB::table('empresas')->where('id', $empresaId)->value('nombre');
            if (! $nombre) {
                continue;
            }
            $local = DB::table('locales')->insertGetId(['empresa_id' => $empresaId, 'nombre' => $nombre, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('grupos_profesionales')->where('empresa_id', $empresaId)->update(['local_id' => $local]);
        }
    }

    public function down(): void
    {
        Schema::table('grupos_profesionales', function (Blueprint $table) {
            $table->dropConstrainedForeignId('local_id');
        });
        Schema::dropIfExists('locales');
    }
};
