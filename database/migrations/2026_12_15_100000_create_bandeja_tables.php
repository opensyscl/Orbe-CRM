<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contactos', function (Blueprint $table) {
            $table->id();
            $table->string('nombre');
            $table->string('cargo')->nullable();
            $table->string('empresa')->nullable();
            $table->string('correo')->nullable();
            $table->string('telefono', 40)->nullable();
            $table->string('ubicacion')->nullable();
            $table->json('atributos')->nullable();
            $table->timestamps();
        });

        Schema::create('conversaciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contacto_id')->constrained('contactos')->cascadeOnDelete();
            $table->string('canal', 20);
            $table->string('estado', 20)->default('abierta');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('equipo')->nullable();
            $table->string('prioridad', 20)->nullable();
            $table->json('etiquetas')->nullable();
            $table->unsignedInteger('no_leidos')->default(0);
            $table->timestamp('ultimo_mensaje_at')->nullable();
            $table->timestamps();

            $table->index(['estado', 'ultimo_mensaje_at']);
        });

        Schema::create('mensajes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversacion_id')->constrained('conversaciones')->cascadeOnDelete();
            $table->string('autor', 20);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('cuerpo');
            $table->boolean('privado')->default(false);
            $table->timestamp('leido_at')->nullable();
            $table->timestamps();

            $table->index(['conversacion_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mensajes');
        Schema::dropIfExists('conversaciones');
        Schema::dropIfExists('contactos');
    }
};
