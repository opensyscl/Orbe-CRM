<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Lo que usa el panel del super admin: anuncios para todos, la bitácora de acciones y los errores capturados. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('anuncios', function (Blueprint $table) {
            $table->id();
            $table->string('titulo', 120);
            $table->text('cuerpo')->nullable();
            // info, success, warning o danger: el color de la franja.
            $table->string('tono', 10)->default('info');
            $table->string('link')->nullable();
            $table->boolean('activo')->default(true);
            $table->timestamp('desde')->nullable();
            $table->timestamp('hasta')->nullable();
            $table->timestamps();
        });

        Schema::create('bitacora', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('empresa_id')->nullable()->constrained('empresas')->nullOnDelete();
            $table->string('accion', 60)->index();
            $table->string('descripcion');
            $table->json('detalle')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamp('created_at')->nullable()->index();
        });

        Schema::create('errores', function (Blueprint $table) {
            $table->id();
            // El mismo error (clase, archivo y línea) se junta en una fila y se cuentan las veces.
            $table->string('huella', 64)->unique();
            $table->string('clase');
            $table->text('mensaje');
            $table->string('archivo')->nullable();
            $table->unsignedInteger('linea')->nullable();
            $table->string('url')->nullable();
            $table->foreignId('empresa_id')->nullable()->constrained('empresas')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('veces')->default(1);
            $table->timestamp('ultimo_at')->nullable();
            $table->timestamp('resuelto_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('errores');
        Schema::dropIfExists('bitacora');
        Schema::dropIfExists('anuncios');
    }
};
