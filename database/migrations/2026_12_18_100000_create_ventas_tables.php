<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** El embudo de ventas: sus etapas, los negocios y cada vez que un negocio cambió de etapa. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('etapas', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 40);
            $table->unsignedSmallInteger('posicion')->default(0);
            // normal, ganado o perdido: las dos últimas cierran el negocio.
            $table->string('desenlace', 10)->default('normal');
            $table->timestamps();
        });

        Schema::create('negocios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contacto_id')->constrained('contactos')->cascadeOnDelete();
            $table->foreignId('conversacion_id')->nullable()->constrained('conversaciones')->nullOnDelete();
            $table->foreignId('etapa_id')->constrained('etapas')->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('titulo', 120);
            $table->unsignedBigInteger('monto')->default(0);
            $table->unsignedInteger('posicion')->default(0);
            $table->text('notas')->nullable();
            $table->string('motivo_perdida', 200)->nullable();
            $table->timestamp('cerrado_at')->nullable();
            $table->timestamps();

            $table->index(['etapa_id', 'posicion']);
            $table->index('cerrado_at');
        });

        Schema::create('negocio_movimientos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('negocio_id')->constrained('negocios')->cascadeOnDelete();
            $table->foreignId('de_etapa_id')->nullable()->constrained('etapas')->nullOnDelete();
            $table->foreignId('a_etapa_id')->nullable()->constrained('etapas')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->nullable();
        });

        $ahora = now();
        DB::table('etapas')->insert(array_map(fn ($e) => $e + ['created_at' => $ahora, 'updated_at' => $ahora], [
            ['nombre' => 'Nuevo', 'posicion' => 0, 'desenlace' => 'normal'],
            ['nombre' => 'Calificado', 'posicion' => 1, 'desenlace' => 'normal'],
            ['nombre' => 'Cotizado', 'posicion' => 2, 'desenlace' => 'normal'],
            ['nombre' => 'Ganado', 'posicion' => 3, 'desenlace' => 'ganado'],
            ['nombre' => 'Perdido', 'posicion' => 4, 'desenlace' => 'perdido'],
        ]));
    }

    public function down(): void
    {
        Schema::dropIfExists('negocio_movimientos');
        Schema::dropIfExists('negocios');
        Schema::dropIfExists('etapas');
    }
};
