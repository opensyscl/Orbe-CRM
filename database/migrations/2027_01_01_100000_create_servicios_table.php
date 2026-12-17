<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categorias_servicios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->string('nombre', 60);
            $table->unsignedInteger('orden')->default(0);
            $table->timestamps();

            $table->unique(['empresa_id', 'nombre']);
        });

        Schema::create('servicios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->foreignId('categoria_id')->constrained('categorias_servicios')->restrictOnDelete();
            $table->string('nombre', 120);
            $table->unsignedInteger('precio');
            $table->unsignedSmallInteger('duracion');
            $table->boolean('activo')->default(true);
            // Sitio web
            $table->boolean('en_linea')->default(true);
            $table->boolean('mostrar_duracion')->default(true);
            $table->boolean('mostrar_precio')->default(true);
            $table->text('descripcion')->nullable();
            $table->string('pago', 10)->default('no'); // no · abono · total
            $table->unsignedInteger('abono')->nullable();
            $table->json('imagenes')->nullable();
            // Opciones avanzadas
            $table->boolean('videollamada')->default(false);
            $table->boolean('a_domicilio')->default(false);
            $table->unsignedSmallInteger('simultaneos')->nullable();
            $table->boolean('con_iva')->default(false);
            $table->unsignedSmallInteger('descanso')->default(0);
            $table->unsignedInteger('comision')->default(0);
            $table->string('comision_tipo', 1)->default('%'); // % · $
            $table->timestamps();

            $table->index(['empresa_id', 'categoria_id']);
        });

        Schema::create('profesional_servicio', function (Blueprint $table) {
            $table->foreignId('profesional_id')->constrained('profesionales')->cascadeOnDelete();
            $table->foreignId('servicio_id')->constrained('servicios')->cascadeOnDelete();
            $table->primary(['profesional_id', 'servicio_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profesional_servicio');
        Schema::dropIfExists('servicios');
        Schema::dropIfExists('categorias_servicios');
    }
};
