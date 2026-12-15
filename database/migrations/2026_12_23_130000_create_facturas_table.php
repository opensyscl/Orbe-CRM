<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Los datos tributarios de cada empresa y los documentos de cobro de su plan. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('empresas', function (Blueprint $table) {
            $table->string('razon_social', 150)->nullable()->after('notas');
            $table->string('rut', 12)->nullable()->after('razon_social');
            $table->string('giro', 150)->nullable()->after('rut');
            $table->string('direccion', 200)->nullable()->after('giro');
            $table->string('comuna', 80)->nullable()->after('direccion');
            $table->string('correo_facturacion')->nullable()->after('comuna');
        });

        Schema::create('facturas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            // Una por cobro de Mercado Pago; las que emite a mano el super admin no tienen pago.
            $table->foreignId('pago_id')->nullable()->unique()->constrained('pagos')->nullOnDelete();
            // Correlativo propio, de todas las empresas. Al conectar el SII, el folio legal va en `sii_folio`.
            $table->unsignedInteger('numero')->unique();
            $table->string('concepto');
            $table->unsignedInteger('neto');
            $table->unsignedInteger('iva');
            $table->unsignedInteger('total');
            // Los datos del cliente tal como estaban al emitirla: si después los cambia, el documento no cambia.
            $table->json('receptor');
            $table->string('estado', 12)->default('emitida');
            $table->string('motivo_anulacion')->nullable();
            $table->timestamp('emitida_at');
            $table->timestamp('enviada_at')->nullable();
            $table->timestamp('anulada_at')->nullable();
            $table->string('sii_folio', 20)->nullable();
            $table->string('sii_estado', 20)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facturas');
        Schema::table('empresas', fn (Blueprint $table) => $table->dropColumn(['razon_social', 'rut', 'giro', 'direccion', 'comuna', 'correo_facturacion']));
    }
};
