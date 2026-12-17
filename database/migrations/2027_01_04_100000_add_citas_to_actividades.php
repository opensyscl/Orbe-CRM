<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Las citas de Reservas son actividades de tipo `cita`: así salen en la Agenda, en vivo y en Google Calendar. Llevan el
 * servicio, quién lo hace, dónde, el precio y en qué va. Un paquete se agenda como una cita por servicio, con el mismo
 * `grupo`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('actividades', function (Blueprint $table) {
            $table->foreignId('servicio_id')->nullable()->after('contacto_id')->constrained('servicios')->nullOnDelete();
            $table->foreignId('profesional_id')->nullable()->after('servicio_id')->constrained('profesionales')->nullOnDelete();
            $table->foreignId('local_id')->nullable()->after('profesional_id')->constrained('locales')->nullOnDelete();
            $table->foreignId('paquete_id')->nullable()->after('local_id')->constrained('servicios')->nullOnDelete();
            $table->uuid('grupo')->nullable()->after('paquete_id');
            $table->unsignedInteger('precio')->nullable()->after('grupo');
            $table->unsignedSmallInteger('sesion')->nullable()->after('precio'); // la N de «sesión N de M»
            $table->string('estado', 12)->nullable()->after('sesion'); // reservada · confirmada · cancelada · no_vino
            $table->index(['profesional_id', 'vence_at']);
        });
    }

    public function down(): void
    {
        Schema::table('actividades', function (Blueprint $table) {
            $table->dropIndex(['profesional_id', 'vence_at']);
            foreach (['servicio_id', 'profesional_id', 'local_id', 'paquete_id'] as $c) {
                $table->dropConstrainedForeignId($c);
            }
            $table->dropColumn(['grupo', 'precio', 'sesion', 'estado']);
        });
    }
};
