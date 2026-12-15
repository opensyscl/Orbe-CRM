<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            // La llave del visitante del widget: la guarda su navegador y con ella lee y escribe su conversación.
            $table->string('widget_token', 64)->nullable()->unique()->after('canal');
        });
    }

    public function down(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->dropUnique(['widget_token']);
            $table->dropColumn('widget_token');
        });
    }
};
