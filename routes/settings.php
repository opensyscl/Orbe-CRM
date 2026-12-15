<?php

use App\Enums\Rol;
use App\Http\Controllers\Settings\EquipoController;
use App\Http\Controllers\Settings\PasswordController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\RespuestaRapidaController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware('auth')->group(function () {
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

    Route::get('settings/equipo', [EquipoController::class, 'index'])->name('equipo.index');
    Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
        Route::post('settings/equipo', [EquipoController::class, 'store'])->name('equipo.store');
        Route::patch('settings/equipo/reparto', [EquipoController::class, 'reparto'])->name('equipo.reparto');
        Route::patch('settings/equipo/{persona}', [EquipoController::class, 'update'])->name('equipo.update');
        Route::delete('settings/equipo/{persona}', [EquipoController::class, 'destroy'])->name('equipo.destroy');
    });

    // Modo ausente: lo cambia cada uno para sí, desde el menú de su cuenta.
    Route::patch('cuenta/ausente', function (Request $request) {
        $request->user()?->forceFill(['ausente' => $request->validate(['ausente' => ['required', 'boolean']])['ausente']])->save();

        return back();
    })->name('cuenta.ausente');

    Route::get('settings/respuestas', [RespuestaRapidaController::class, 'index'])->name('respuestas.index');
    Route::post('settings/respuestas', [RespuestaRapidaController::class, 'store'])->name('respuestas.store');
    Route::patch('settings/respuestas/{respuesta}', [RespuestaRapidaController::class, 'update'])->name('respuestas.update');
    Route::delete('settings/respuestas/{respuesta}', [RespuestaRapidaController::class, 'destroy'])->name('respuestas.destroy');

    Route::get('settings/widget', fn () => Inertia::render('settings/widget', [
        'script' => url('/widget.js'),
        'empresa' => config('app.name'),
    ]))->name('widget.ajustes');
});
