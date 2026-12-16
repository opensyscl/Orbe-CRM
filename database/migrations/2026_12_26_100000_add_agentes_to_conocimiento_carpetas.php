<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Qué agentes leen cada carpeta de arriba (las de adentro heredan): null es que la leen todos.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conocimiento_carpetas', function (Blueprint $table) {
            $table->json('agentes')->nullable()->after('nombre');
        });
    }

    public function down(): void
    {
        Schema::table('conocimiento_carpetas', function (Blueprint $table) {
            $table->dropColumn('agentes');
        });
    }
};
