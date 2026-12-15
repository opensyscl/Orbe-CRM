<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // La suscripción de esta instalación. Se guarda el historial: vale la última que esté vigente.
        Schema::create('suscripciones', function (Blueprint $table) {
            $table->id();
            $table->string('plan', 20);
            $table->string('periodo', 10)->default('mensual');
            // pendiente (esperando el pago), activa, pausada (cobro fallido), cancelada, manual (la activó el equipo).
            $table->string('estado', 12)->default('pendiente');
            $table->unsignedInteger('usuarios')->default(1);
            $table->unsignedInteger('monto')->default(0);
            $table->string('mp_preapproval_id')->nullable()->unique();
            $table->string('correo_pagador')->nullable();
            $table->timestamp('proximo_cobro_at')->nullable();
            // Hasta cuándo vale lo pagado. Vacío en una activa o manual: vale hasta que cambie el estado.
            $table->timestamp('termina_at')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('pagos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('suscripcion_id')->constrained('suscripciones')->cascadeOnDelete();
            $table->string('mp_pago_id')->unique();
            $table->unsignedInteger('monto');
            $table->string('estado', 20);
            $table->timestamp('pagado_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagos');
        Schema::dropIfExists('suscripciones');
    }
};
