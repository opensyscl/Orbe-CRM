<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** La agenda: llamadas, reuniones y seguimientos con fecha, de un negocio o de un contacto. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('actividades', function (Blueprint $table) {
            $table->id();
            $table->string('titulo', 160);
            $table->timestamp('vence_at');
            $table->timestamp('hecha_at')->nullable();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('negocio_id')->nullable()->constrained('negocios')->cascadeOnDelete();
            $table->foreignId('contacto_id')->nullable()->constrained('contactos')->cascadeOnDelete();
            $table->timestamps();

            $table->index(['user_id', 'hecha_at', 'vence_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('actividades');
    }
};
