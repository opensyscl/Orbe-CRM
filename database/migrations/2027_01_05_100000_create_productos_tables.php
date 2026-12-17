<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Las categorías, marcas y formatos de los productos: listas cortas que elige cada empresa.
        Schema::create('opciones_producto', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->string('tipo', 10); // categoria · marca · formato
            $table->string('nombre', 60);
            $table->timestamps();
            $table->unique(['empresa_id', 'tipo', 'nombre']);
        });

        Schema::create('productos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->string('nombre', 120);
            $table->string('codigo', 60)->nullable();
            $table->foreignId('categoria_id')->nullable()->constrained('opciones_producto')->nullOnDelete();
            $table->foreignId('marca_id')->nullable()->constrained('opciones_producto')->nullOnDelete();
            $table->foreignId('formato_id')->nullable()->constrained('opciones_producto')->nullOnDelete();
            $table->unsignedInteger('precio')->default(0);
            $table->unsignedInteger('costo')->nullable();
            $table->unsignedInteger('precio_interno')->nullable();
            $table->string('comision_tipo', 1)->default('%'); // % · $
            $table->unsignedInteger('comision')->nullable();
            $table->boolean('iva_incluido')->default(true);
            $table->boolean('alarma')->default(false);
            $table->boolean('activo')->default(true);
            $table->timestamps();
        });

        // Cuánto hay en cada local y desde cuánto avisar.
        Schema::create('stock_productos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
            $table->foreignId('local_id')->constrained('locales')->cascadeOnDelete();
            $table->integer('cantidad')->default(0);
            $table->unsignedInteger('minimo')->nullable();
            $table->timestamps();
            $table->unique(['producto_id', 'local_id']);
        });

        Schema::create('movimientos_stock', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->constrained('empresas')->cascadeOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
            $table->foreignId('local_id')->constrained('locales')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->integer('cantidad'); // + entra, − sale
            $table->integer('saldo');
            $table->string('motivo', 12); // inicial · compra · ajuste · uso · venta · merma
            $table->string('nota', 200)->nullable();
            $table->timestamps();
            $table->index(['empresa_id', 'created_at']);
        });

        // Quiénes reciben el aviso cuando un producto del local baja de su mínimo.
        Schema::table('locales', function (Blueprint $table) {
            $table->json('correos_stock')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('locales', fn (Blueprint $table) => $table->dropColumn('correos_stock'));
        Schema::dropIfExists('movimientos_stock');
        Schema::dropIfExists('stock_productos');
        Schema::dropIfExists('productos');
        Schema::dropIfExists('opciones_producto');
    }
};
