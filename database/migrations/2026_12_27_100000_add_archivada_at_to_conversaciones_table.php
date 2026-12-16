<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Archivar saca la conversación de la bandeja sin cambiarle el estado, hasta que el cliente vuelva a escribir. */
    public function up(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->timestamp('archivada_at')->nullable()->after('resuelta_at');
        });
    }

    public function down(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->dropColumn('archivada_at');
        });
    }
};
