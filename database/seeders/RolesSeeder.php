<?php

namespace Database\Seeders;

use App\Enums\Rol;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Le da rol a quien no tenga: ti@wasin.ai (o el primero) queda de admin. Los roles los crea una migración. */
class RolesSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where('email', 'ti@wasin.ai')->first() ?? User::query()->orderBy('id')->first();
        $admin?->syncRoles([Rol::Admin->value]);

        User::query()->whereDoesntHave('roles')->each(fn (User $u) => $u->assignRole(Rol::Agente->value));
    }
}
