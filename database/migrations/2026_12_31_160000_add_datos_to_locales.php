<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * El local completo, como en AgendaPro: dirección, contacto, horario y lo que ve el cliente en el sitio de reservas.
 * Los profesionales pasan a tener su local, y las jornadas especiales pueden ser de un local entero.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('locales', function (Blueprint $table) {
            $table->string('direccion', 200)->nullable()->after('nombre');
            $table->string('direccion_extra', 120)->nullable()->after('direccion');
            $table->string('zona_horaria', 64)->default('America/Santiago')->after('direccion_extra');
            $table->string('telefono', 40)->nullable()->after('zona_horaria');
            $table->boolean('whatsapp')->default(false)->after('telefono');
            $table->string('correo')->nullable()->after('whatsapp');
            $table->json('horario')->nullable()->after('correo');
            $table->boolean('activo')->default(true)->after('horario');
            $table->boolean('en_linea')->default(true)->after('activo');
            $table->boolean('a_domicilio')->default(false)->after('en_linea');
            $table->string('telefono_secundario', 40)->nullable()->after('a_domicilio');
            $table->text('descripcion')->nullable()->after('telefono_secundario');
            $table->string('portada')->nullable()->after('descripcion');
        });

        Schema::table('profesionales', function (Blueprint $table) {
            $table->foreignId('local_id')->nullable()->after('empresa_id')->constrained('locales')->nullOnDelete();
        });

        Schema::table('jornadas_especiales', function (Blueprint $table) {
            $table->foreignId('local_id')->nullable()->after('empresa_id')->constrained('locales')->cascadeOnDelete();
            $table->unsignedBigInteger('profesional_id')->nullable()->change();
            $table->unique(['local_id', 'fecha']);
        });

        // Cada profesional queda en el primer local de su empresa.
        foreach (DB::table('locales')->orderBy('id')->get(['id', 'empresa_id'])->unique('empresa_id') as $local) {
            DB::table('profesionales')->where('empresa_id', $local->empresa_id)->whereNull('local_id')->update(['local_id' => $local->id]);
        }
    }

    public function down(): void
    {
        Schema::table('jornadas_especiales', function (Blueprint $table) {
            $table->dropUnique(['local_id', 'fecha']);
            $table->dropConstrainedForeignId('local_id');
        });
        Schema::table('profesionales', fn (Blueprint $table) => $table->dropConstrainedForeignId('local_id'));
        Schema::table('locales', fn (Blueprint $table) => $table->dropColumn([
            'direccion', 'direccion_extra', 'zona_horaria', 'telefono', 'whatsapp', 'correo', 'horario', 'activo',
            'en_linea', 'a_domicilio', 'telefono_secundario', 'descripcion', 'portada',
        ]));
    }
};
