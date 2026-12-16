<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Los archivos, fotos y notas de voz que van con un mensaje (en el disco público). */
    public function up(): void
    {
        Schema::table('mensajes', function (Blueprint $table) {
            $table->json('adjuntos')->nullable()->after('cuerpo');
        });
    }

    public function down(): void
    {
        Schema::table('mensajes', function (Blueprint $table) {
            $table->dropColumn('adjuntos');
        });
    }
};
