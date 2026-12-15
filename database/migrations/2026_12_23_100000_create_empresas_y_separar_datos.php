<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Multiempresa: cada cliente es una empresa y todo lo del CRM cuelga de una. Lo que ya había pasa a la empresa 1.
 */
return new class extends Migration
{
    /** Las tablas que se separan por empresa. */
    private const TABLAS = [
        'users', 'contactos', 'conversaciones', 'mensajes', 'menciones', 'respuestas_rapidas', 'direcciones_correo',
        'actividades', 'conocimiento_carpetas', 'fuentes', 'ficha_campos', 'etapas', 'negocios', 'negocio_movimientos',
        'suscripciones', 'pagos',
    ];

    public function up(): void
    {
        Schema::create('empresas', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 120);
            // activa o suspendida (la suspende el super admin: nadie del equipo puede entrar).
            $table->string('estado', 12)->default('activa');
            // La clave pública del chat para la web (`data-clave` en widget.js).
            $table->string('widget_clave', 32)->unique();
            $table->timestamps();
        });

        foreach (self::TABLAS as $tabla) {
            Schema::table($tabla, function (Blueprint $table) {
                $table->foreignId('empresa_id')->nullable()->after('id')->constrained('empresas')->cascadeOnDelete();
            });
        }

        // Ajustes: la clave era la llave primaria; ahora la llave es (empresa, clave). Se rehace la tabla.
        Schema::rename('ajustes', 'ajustes_viejos');
        Schema::create('ajustes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('empresa_id')->nullable()->constrained('empresas')->cascadeOnDelete();
            $table->string('clave', 60);
            $table->json('valor')->nullable();
            $table->timestamps();
            $table->unique(['empresa_id', 'clave']);
        });

        Schema::table('ficha_campos', function (Blueprint $table) {
            $table->dropUnique(['clave']);
            $table->unique(['empresa_id', 'clave']);
        });
        Schema::table('respuestas_rapidas', function (Blueprint $table) {
            $table->dropUnique(['atajo']);
            $table->unique(['empresa_id', 'atajo']);
        });

        // Lo que ya existía es de la empresa 1.
        $hayDatos = DB::table('users')->exists() || DB::table('etapas')->exists() || DB::table('ajustes_viejos')->exists();
        if ($hayDatos) {
            $nombre = json_decode((string) DB::table('ajustes_viejos')->where('clave', 'empresa')->value('valor'), true)['nombre'] ?? null;
            $id = DB::table('empresas')->insertGetId([
                'nombre' => $nombre ?: config('app.name'),
                'estado' => 'activa',
                'widget_clave' => Str::random(32),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            foreach (self::TABLAS as $tabla) {
                DB::table($tabla)->update(['empresa_id' => $id]);
            }
            DB::table('ajustes_viejos')->orderBy('clave')->get()->each(fn ($a) => DB::table('ajustes')->insert([
                'empresa_id' => $id, 'clave' => $a->clave, 'valor' => $a->valor, 'created_at' => $a->created_at, 'updated_at' => $a->updated_at,
            ]));
        }
        Schema::drop('ajustes_viejos');
    }

    public function down(): void
    {
        // Volver atrás junta todo de nuevo en una sola empresa: no se deshace.
    }
};
