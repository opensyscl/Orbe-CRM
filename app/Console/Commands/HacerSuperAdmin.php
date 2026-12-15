<?php

namespace App\Console\Commands;

use App\Enums\Rol;
use App\Models\User;
use Illuminate\Console\Command;

/** Da (o quita) el super admin: pasa todos los permisos, cambia el plan sin pagar y no cuenta en el cobro. */
class HacerSuperAdmin extends Command
{
    protected $signature = 'usuario:super-admin {correo} {--quitar : Le saca el super admin}';

    protected $description = 'Hace super admin a una persona (el dueño del producto)';

    public function handle(): int
    {
        $usuario = User::query()->where('email', (string) $this->argument('correo'))->first();
        if (! $usuario) {
            $this->error('No hay nadie con ese correo.');

            return self::FAILURE;
        }

        $quitar = (bool) $this->option('quitar');
        $usuario->forceFill(['super_admin' => ! $quitar])->save();
        if (! $quitar && ! $usuario->hasRole(Rol::Admin->value)) {
            $usuario->syncRoles([Rol::Admin->value]);
        }

        $this->info($quitar ? "{$usuario->name} ya no es super admin." : "{$usuario->name} es super admin.");

        return self::SUCCESS;
    }
}
