<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Google Calendar en la agenda: cada persona conecta su calendario (los tokens van cifrados en `google_calendar`) y
 * sus actividades quedan copiadas allá con el id del evento.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('google_calendar')->nullable()->after('google_id');
        });

        Schema::table('actividades', function (Blueprint $table) {
            $table->string('google_event_id')->nullable()->after('contacto_id');
        });
    }

    public function down(): void
    {
        Schema::table('actividades', fn (Blueprint $table) => $table->dropColumn('google_event_id'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('google_calendar'));
    }
};
