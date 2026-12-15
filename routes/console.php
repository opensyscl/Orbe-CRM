<?php

use App\Models\User;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Str;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('facturas:cobrar', function () {
    $this->info('Facturas emitidas: '.Facturador::cobrarPlanes());
    $this->info('Recordatorios enviados: '.Facturador::recordar());
    $this->info('Empresas suspendidas por mora: '.Facturador::suspenderMorosas());
})->purpose('El cobro del día: emite las facturas de los planes por transferencia, manda recordatorios y suspende a los morosos');

Schedule::command('facturas:cobrar')->dailyAt('08:00')->withoutOverlapping();

Artisan::command('superadmin:crear {correo} {--nombre=Super admin} {--clave=}', function (string $correo) {
    $clave = $this->option('clave') ?: $this->secret('Contraseña (vacía: se genera una)') ?: Str::password(16, symbols: false);
    // Sin empresa fijada: si no, al crearlo quedaría en la empresa actual.
    app(EmpresaActual::class)->en(null, function () use ($correo, $clave) {
        $usuario = User::query()->withoutGlobalScopes()->firstOrNew(['email' => $correo]);
        $usuario->forceFill(['name' => $this->option('nombre'), 'password' => $clave, 'empresa_id' => null, 'super_admin' => true, 'email_verified_at' => now()])->save();
    });
    $this->info("Listo: {$correo} entra al panel en ".url('/superadmin').'.');
    if (! $this->option('clave')) {
        $this->line("Contraseña: {$clave}");
    }
})->purpose('Crea (o deja al día) el usuario del panel de super admin, sin empresa');
