<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Los recordatorios de cada factura por pagar y por qué se suspendió una empresa (a mano o por no pagar). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('facturas', function (Blueprint $table) {
            $table->unsignedTinyInteger('recordatorios')->default(0)->after('enviada_at');
            $table->timestamp('recordada_at')->nullable()->after('recordatorios');
        });
        Schema::table('empresas', function (Blueprint $table) {
            // 'manual' (desde el panel) o 'mora' (facturas vencidas): la de mora se levanta sola al pagar.
            $table->string('motivo_suspension', 10)->nullable()->after('estado');
        });
    }

    public function down(): void
    {
        Schema::table('facturas', fn (Blueprint $table) => $table->dropColumn(['recordatorios', 'recordada_at']));
        Schema::table('empresas', fn (Blueprint $table) => $table->dropColumn('motivo_suspension'));
    }
};
