<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profesionales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('nombre', 120);
            $table->string('correo')->nullable();
            $table->string('telefono', 40)->nullable();
            $table->string('cargo', 80)->nullable();
            $table->string('grupo', 60)->nullable();
            $table->boolean('activo')->default(true);
            $table->json('horario');
            $table->unsignedInteger('orden')->default(0);
            $table->timestamps();

            $table->index(['empresa_id', 'grupo']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profesionales');
    }
};
