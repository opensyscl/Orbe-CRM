<?php

use App\Models\Empresa;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('empresas', function (Blueprint $table) {
            $table->string('logo')->nullable()->after('nombre');
            $table->string('slug', 40)->nullable()->unique()->after('logo');
        });

        // Las que ya existen parten con una dirección sacada del nombre.
        Empresa::query()->whereNull('slug')->each(fn (Empresa $e) => $e->forceFill(['slug' => Empresa::slugLibre($e->nombre, $e->id)])->saveQuietly());
    }

    public function down(): void
    {
        Schema::table('empresas', function (Blueprint $table) {
            $table->dropUnique(['slug']);
            $table->dropColumn(['logo', 'slug']);
        });
    }
};
