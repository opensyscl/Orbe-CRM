<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Las facturas pasan a ser de cobro: nacen por pagar, con vencimiento, y se marcan pagadas. Sin nada del SII. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('facturas', function (Blueprint $table) {
            $table->timestamp('vence_at')->nullable()->after('emitida_at');
            $table->timestamp('pagada_at')->nullable()->after('vence_at');
            $table->string('forma_pago', 60)->nullable()->after('pagada_at');
            $table->dropColumn(['sii_folio', 'sii_estado']);
        });

        DB::table('facturas')->where('estado', 'emitida')->whereNotNull('pago_id')
            ->update(['estado' => 'pagada', 'pagada_at' => DB::raw('emitida_at'), 'forma_pago' => 'Mercado Pago']);
        DB::table('facturas')->where('estado', 'emitida')->update(['estado' => 'pendiente', 'vence_at' => DB::raw('emitida_at')]);
    }

    public function down(): void
    {
        Schema::table('facturas', function (Blueprint $table) {
            $table->dropColumn(['vence_at', 'pagada_at', 'forma_pago']);
            $table->string('sii_folio', 20)->nullable();
            $table->string('sii_estado', 20)->nullable();
        });
    }
};
