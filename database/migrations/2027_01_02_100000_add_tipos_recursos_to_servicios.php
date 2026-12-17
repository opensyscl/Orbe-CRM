<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('servicios', function (Blueprint $table) {
            $table->string('tipo', 10)->default('servicio')->after('categoria_id'); // servicio · sesiones · clase · paquete
            $table->unsignedSmallInteger('sesiones')->nullable()->after('duracion');
            $table->unsignedSmallInteger('capacidad')->nullable()->after('sesiones');
            $table->json('horario_clase')->nullable(); // [{dia, hora, profesional_id}]
            $table->string('paquete_modo', 10)->nullable(); // secuencial · paralelo
            $table->string('restriccion', 10)->default('ninguna'); // ninguna · rango · horas
            $table->json('restriccion_datos')->nullable();
            $table->unsignedInteger('orden')->default(0);
        });

        Schema::create('paquete_servicio', function (Blueprint $table) {
            $table->id();
            $table->foreignId('paquete_id')->constrained('servicios')->cascadeOnDelete();
            $table->foreignId('servicio_id')->constrained('servicios')->cascadeOnDelete();
            $table->unsignedInteger('precio');
            $table->unsignedSmallInteger('orden')->default(0);
        });

        Schema::create('recursos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->foreignId('local_id')->nullable()->constrained('locales')->nullOnDelete();
            $table->string('nombre', 80);
            $table->unsignedSmallInteger('cantidad')->default(1);
            $table->boolean('activo')->default(true);
            $table->timestamps();
        });

        Schema::create('recurso_servicio', function (Blueprint $table) {
            $table->foreignId('recurso_id')->constrained('recursos')->cascadeOnDelete();
            $table->foreignId('servicio_id')->constrained('servicios')->cascadeOnDelete();
            $table->primary(['recurso_id', 'servicio_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recurso_servicio');
        Schema::dropIfExists('recursos');
        Schema::dropIfExists('paquete_servicio');
        Schema::table('servicios', function (Blueprint $table) {
            $table->dropColumn(['tipo', 'sesiones', 'capacidad', 'horario_clase', 'paquete_modo', 'restriccion', 'restriccion_datos', 'orden']);
        });
    }
};
