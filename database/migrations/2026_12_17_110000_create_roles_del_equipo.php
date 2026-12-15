<?php

use App\Enums\Rol;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/** Los roles van en una migración y no en un seeder: sin ellos no se puede registrar nadie. */
return new class extends Migration
{
    public function up(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permiso = Permission::findOrCreate(Rol::PERMISO_EQUIPO, 'web');
        Role::findOrCreate(Rol::Admin->value, 'web')->givePermissionTo($permiso);
        Role::findOrCreate(Rol::Agente->value, 'web');
    }

    public function down(): void
    {
        Role::query()->whereIn('name', [Rol::Admin->value, Rol::Agente->value])->delete();
        Permission::query()->where('name', Rol::PERMISO_EQUIPO)->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
