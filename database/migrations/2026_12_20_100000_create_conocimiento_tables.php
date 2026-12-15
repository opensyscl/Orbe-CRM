<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Conocimiento: lo que sabe el agente IA. Documentos en carpetas (hasta 3 niveles) y la ficha del negocio, que la IA
 * llena leyendo los documentos. Un dato sin valor está pendiente: se pregunta, no se inventa.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conocimiento_carpetas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('padre_id')->nullable()->constrained('conocimiento_carpetas')->cascadeOnDelete();
            $table->string('nombre');
            $table->timestamps();
        });

        // `formato`: escrito, pdf, word, excel, texto o web. `contenido` es lo que lee el agente.
        Schema::create('fuentes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('carpeta_id')->constrained('conocimiento_carpetas')->cascadeOnDelete();
            $table->string('formato');
            $table->string('nombre');
            $table->string('url', 500)->nullable();
            $table->string('archivo')->nullable();
            $table->unsignedInteger('bytes')->nullable();
            $table->longText('contenido')->nullable();
            $table->string('estado')->default('pendiente');
            $table->string('error')->nullable();
            $table->json('descartados')->nullable();
            $table->timestamp('procesada_at')->nullable();
            $table->foreignId('creada_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('ficha_campos', function (Blueprint $table) {
            $table->id();
            $table->string('clave')->unique();
            $table->string('etiqueta');
            $table->text('valor')->nullable();
            $table->foreignId('fuente_id')->nullable()->constrained('fuentes')->nullOnDelete();
            $table->string('confianza')->nullable();
            $table->boolean('confirmado')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ficha_campos');
        Schema::dropIfExists('fuentes');
        Schema::dropIfExists('conocimiento_carpetas');
    }
};
