<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->timestamp('resuelta_at')->nullable()->after('ultimo_mensaje_at');
            $table->index('created_at');
        });

        // Las que ya estaban resueltas: la última vez que se tocaron es lo más cercano que hay.
        DB::table('conversaciones')->where('estado', 'resuelta')->update(['resuelta_at' => DB::raw('updated_at')]);
    }

    public function down(): void
    {
        Schema::table('conversaciones', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
            $table->dropColumn('resuelta_at');
        });
    }
};
