<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Qué agente IA contesta cada conversación (null, el de su canal) y si está en pausa porque contesta una persona.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->foreignId('agente_ia_id')->nullable()->after('user_id')->constrained('agentes')->nullOnDelete();
            $table->boolean('bot_pausado')->default(false)->after('agente_ia_id');
        });
    }

    public function down(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->dropConstrainedForeignId('agente_ia_id');
            $table->dropColumn('bot_pausado');
        });
    }
};
