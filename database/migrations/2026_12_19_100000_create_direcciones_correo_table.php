<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Las direcciones de soporte del canal de correo (hola@tuempresa.cl) y su dirección de reenvío.
        Schema::create('direcciones_correo', function (Blueprint $table) {
            $table->id();
            $table->string('direccion')->unique();
            $table->string('nombre', 80)->nullable();
            $table->string('token', 32)->unique();
            $table->timestamp('recibido_at')->nullable();
            $table->timestamps();
        });

        // Qué avisos por correo quiere cada persona (null: los de siempre).
        Schema::table('users', function (Blueprint $table) {
            $table->json('avisos_correo')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('direcciones_correo');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('avisos_correo');
        });
    }
};
