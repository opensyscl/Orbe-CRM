<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jornadas_especiales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained()->cascadeOnDelete();
            $table->foreignId('profesional_id')->constrained('profesionales')->cascadeOnDelete();
            $table->date('fecha');
            $table->boolean('atiende')->default(true);
            $table->string('desde', 5)->nullable();
            $table->string('hasta', 5)->nullable();
            $table->string('nota', 120)->nullable();
            $table->timestamps();

            $table->unique(['profesional_id', 'fecha']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jornadas_especiales');
    }
};
