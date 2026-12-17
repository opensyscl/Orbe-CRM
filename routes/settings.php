<?php

use App\Enums\Rol;
use App\Http\Controllers\Settings\CanalesController;
use App\Http\Controllers\Settings\CorreoController;
use App\Http\Controllers\Settings\EmpresaController;
use App\Http\Controllers\Settings\EquipoController;
use App\Http\Controllers\Settings\FacturacionController;
use App\Http\Controllers\Settings\PasswordController;
use App\Http\Controllers\Settings\PlanController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\RespuestaRapidaController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth', 'empresa'])->group(function () {
    Route::redirect('settings', 'settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    Route::post('settings/profile/foto', [ProfileController::class, 'foto'])->name('profile.foto');
    Route::delete('settings/profile/foto', [ProfileController::class, 'quitarFoto'])->name('profile.foto.quitar');

    Route::get('settings/password', [PasswordController::class, 'edit'])->name('password.edit');
    Route::put('settings/password', [PasswordController::class, 'update'])->name('password.update');

    Route::get('settings/appearance', function () {
        return Inertia::render('settings/appearance');
    })->name('appearance');

    Route::get('settings/empresa', [EmpresaController::class, 'edit'])->name('empresa.edit');
    Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
        Route::patch('settings/empresa', [EmpresaController::class, 'update'])->name('empresa.update');
        Route::post('settings/empresa/logo', [EmpresaController::class, 'logo'])->name('empresa.logo');
        Route::delete('settings/empresa/logo', [EmpresaController::class, 'quitarLogo'])->name('empresa.logo.quitar');
        Route::patch('settings/empresa/modulos', [EmpresaController::class, 'modulos'])->name('empresa.modulos');
    });

    Route::get('settings/equipo', [EquipoController::class, 'index'])->name('equipo.index');
    Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
        Route::post('settings/equipo', [EquipoController::class, 'store'])->name('equipo.store');
        Route::patch('settings/equipo/reparto', [EquipoController::class, 'reparto'])->middleware('plan:reparto')->name('equipo.reparto');
        Route::patch('settings/equipo/{persona}', [EquipoController::class, 'update'])->name('equipo.update');
        Route::delete('settings/equipo/{persona}', [EquipoController::class, 'destroy'])->name('equipo.destroy');
    });

    // Modo ausente: lo cambia cada uno para sí, desde el menú de su cuenta.
    Route::patch('cuenta/ausente', function (Request $request) {
        $request->user()?->forceFill(['ausente' => $request->validate(['ausente' => ['required', 'boolean']])['ausente']])->save();

        return back();
    })->name('cuenta.ausente');

    Route::get('settings/plan', [PlanController::class, 'index'])->name('plan.index');
    Route::get('settings/plan/volver', [PlanController::class, 'volver'])->name('plan.volver');
    Route::get('settings/facturas/{factura}/pdf', [FacturacionController::class, 'pdf'])->name('facturas.pdf');
    Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
        Route::post('settings/plan', [PlanController::class, 'suscribir'])->middleware('throttle:10,1')->name('plan.suscribir');
        Route::delete('settings/plan', [PlanController::class, 'cancelar'])->name('plan.cancelar');
        Route::post('settings/plan/asignar', [PlanController::class, 'asignar'])->name('plan.asignar');
        Route::patch('settings/plan/facturacion', [FacturacionController::class, 'datos'])->name('plan.facturacion');
    });

    Route::get('settings/respuestas', [RespuestaRapidaController::class, 'index'])->name('respuestas.index');
    Route::post('settings/respuestas', [RespuestaRapidaController::class, 'store'])->name('respuestas.store');
    Route::patch('settings/respuestas/{respuesta}', [RespuestaRapidaController::class, 'update'])->name('respuestas.update');
    Route::delete('settings/respuestas/{respuesta}', [RespuestaRapidaController::class, 'destroy'])->name('respuestas.destroy');

    Route::redirect('settings/conocimiento', '/conocimiento');

    Route::get('settings/canales', [CanalesController::class, 'index'])->name('canales.index');
    Route::patch('settings/canales/correo/avisos', [CorreoController::class, 'avisos'])->name('correo.avisos');
    Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
        Route::post('settings/canales/correo/direcciones', [CorreoController::class, 'store'])->name('correo.direcciones.store');
        Route::delete('settings/canales/correo/direcciones/{direccion}', [CorreoController::class, 'destroy'])->name('correo.direcciones.destroy');
        Route::patch('settings/canales/correo/remitente', [CorreoController::class, 'remitente'])->name('correo.remitente');
    });
    Route::get('settings/canales/{canal}', [CanalesController::class, 'show'])
        ->whereIn('canal', CanalesController::SLUGS)
        ->name('canales.show');
    // El chat para tu web ahora vive en Canales > Chat en vivo.
    Route::redirect('settings/widget', '/settings/canales/chat-en-vivo')->name('widget.ajustes');
});
