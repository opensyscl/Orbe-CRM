<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** El grupo deja de ser un texto en cada profesional y pasa a su propia tabla, para crearlo, renombrarlo y armarlo aparte. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grupos_profesionales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained()->cascadeOnDelete();
            $table->string('nombre', 60);
            $table->timestamps();

            $table->unique(['empresa_id', 'nombre']);
        });

        Schema::table('profesionales', function (Blueprint $table) {
            $table->foreignId('grupo_id')->nullable()->after('grupo')->constrained('grupos_profesionales')->nullOnDelete();
        });

        // Los grupos que ya estaban escritos.
        $existentes = DB::table('profesionales')->whereNotNull('grupo')->select('empresa_id', 'grupo')->distinct()->get();
        foreach ($existentes as $g) {
            $id = DB::table('grupos_profesionales')->insertGetId([
                'empresa_id' => $g->empresa_id, 'nombre' => $g->grupo, 'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('profesionales')->where('empresa_id', $g->empresa_id)->where('grupo', $g->grupo)->update(['grupo_id' => $id]);
        }

        Schema::table('profesionales', function (Blueprint $table) {
            // La llave foránea de `empresa_id` se apoyaba en el índice viejo: necesita uno propio antes de borrarlo.
            $table->index('empresa_id');
            $table->dropIndex(['empresa_id', 'grupo']);
            $table->dropColumn('grupo');
        });
    }

    public function down(): void
    {
        Schema::table('profesionales', function (Blueprint $table) {
            $table->string('grupo', 60)->nullable()->after('cargo');
        });
        foreach (DB::table('grupos_profesionales')->get() as $g) {
            DB::table('profesionales')->where('grupo_id', $g->id)->update(['grupo' => $g->nombre]);
        }
        Schema::table('profesionales', function (Blueprint $table) {
            $table->dropConstrainedForeignId('grupo_id');
            $table->index(['empresa_id', 'grupo']);
        });
        Schema::dropIfExists('grupos_profesionales');
    }
};
