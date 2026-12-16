<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agentes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->nullable()->constrained('empresas')->cascadeOnDelete();
            $table->string('nombre', 80);
            $table->string('plantilla', 30)->default('blanco');
            $table->string('rol', 120)->nullable();
            $table->string('tono', 20)->default('cercano');
            $table->string('largo', 20)->default('corto');
            $table->string('emojis', 20)->default('no');
            $table->text('instrucciones')->nullable();
            $table->json('pasos')->nullable();
            $table->json('nunca')->nullable();
            $table->json('canales')->nullable();
            $table->boolean('puede_agendar')->default(false);
            $table->boolean('publicado')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agentes');
    }
};
