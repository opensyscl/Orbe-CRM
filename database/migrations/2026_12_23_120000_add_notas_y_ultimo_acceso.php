<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Notas internas del super admin sobre cada empresa, y la última vez que cada persona usó la app. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('empresas', function (Blueprint $table) {
            $table->text('notas')->nullable()->after('widget_clave');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('ultimo_acceso_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('ultimo_acceso_at'));
        Schema::table('empresas', fn (Blueprint $table) => $table->dropColumn('notas'));
    }
};
