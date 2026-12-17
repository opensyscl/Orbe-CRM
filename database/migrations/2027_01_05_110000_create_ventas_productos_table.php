<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ventas_productos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
            $table->foreignId('local_id')->constrained('locales')->cascadeOnDelete();
            $table->foreignId('vendedor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('contacto_id')->nullable()->constrained('contactos')->nullOnDelete();
            $table->unsignedInteger('cantidad');
            $table->unsignedInteger('precio'); // por unidad
            $table->unsignedInteger('total');
            $table->unsignedInteger('comision')->default(0); // en pesos, para quien vendió
            $table->boolean('interna')->default(false); // al equipo, a precio interno
            $table->string('nota', 200)->nullable();
            $table->timestamp('anulada_at')->nullable();
            $table->timestamps();
            $table->index(['empresa_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ventas_productos');
    }
};
