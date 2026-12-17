<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('suscripciones', function (Blueprint $table) {
            $table->string('proveedor', 20)->default('mercadopago')->after('estado');
            $table->string('polar_checkout_id')->nullable()->after('mp_preapproval_id');
            $table->string('polar_subscription_id')->nullable()->index()->after('polar_checkout_id');
        });

        Schema::table('pagos', function (Blueprint $table) {
            $table->string('proveedor', 20)->default('mercadopago')->after('suscripcion_id');
            $table->string('mp_pago_id')->nullable()->change();
            $table->string('polar_order_id')->nullable()->unique()->after('mp_pago_id');
            $table->string('moneda', 3)->default('clp')->after('monto');
        });
    }

    public function down(): void
    {
        Schema::table('pagos', function (Blueprint $table) {
            $table->dropColumn(['proveedor', 'polar_order_id', 'moneda']);
        });

        Schema::table('suscripciones', function (Blueprint $table) {
            $table->dropColumn(['proveedor', 'polar_checkout_id', 'polar_subscription_id']);
        });
    }
};
