<?php

use App\Http\Controllers\AgendaController;
use App\Http\Controllers\BuscarController;
use App\Http\Controllers\ContactoController;
use App\Http\Controllers\ConversacionAccionesController;
use App\Http\Controllers\ConversacionController;
use App\Http\Controllers\InformesController;
use App\Http\Controllers\InicioController;
use App\Http\Controllers\ProbadorController;
use App\Http\Controllers\VentasController;
use App\Http\Controllers\WidgetController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

// El chat de la web: público, el visitante se identifica con el token de su conversación.
Route::get('widget/demo', [WidgetController::class, 'demo'])->name('widget.demo');
Route::get('widget/marco', [WidgetController::class, 'marco'])->name('widget.marco');
Route::prefix('widget/api')->middleware('throttle:60,1')->group(function () {
    Route::get('conversacion', [WidgetController::class, 'conversacion'])->name('widget.conversacion');
    Route::post('mensajes', [WidgetController::class, 'enviar'])->middleware('throttle:20,1')->name('widget.mensajes');
});

Route::middleware(['auth'])->group(function () {
    Route::redirect('dashboard', '/conversaciones')->name('dashboard');
    Route::get('inicio', InicioController::class)->name('inicio');
    Route::get('informes', InformesController::class)->name('informes');

    Route::get('agenda', [AgendaController::class, 'index'])->name('agenda.index');
    Route::post('agenda', [AgendaController::class, 'store'])->name('agenda.store');
    Route::patch('agenda/{actividad}', [AgendaController::class, 'update'])->name('agenda.update');
    Route::delete('agenda/{actividad}', [AgendaController::class, 'destroy'])->name('agenda.destroy');

    Route::get('ventas', [VentasController::class, 'index'])->name('ventas.index');
    Route::get('ventas/contactos', [VentasController::class, 'contactos'])->name('ventas.contactos');
    Route::post('ventas', [VentasController::class, 'store'])->name('ventas.store');
    Route::get('ventas/{negocio}', [VentasController::class, 'index'])->name('ventas.show');
    Route::patch('ventas/{negocio}', [VentasController::class, 'update'])->name('ventas.update');
    Route::patch('ventas/{negocio}/etapa', [VentasController::class, 'mover'])->name('ventas.mover');
    Route::delete('ventas/{negocio}', [VentasController::class, 'destroy'])->name('ventas.destroy');
    Route::get('probador/estado', [ProbadorController::class, 'estado'])->name('probador.estado');
    Route::post('probador/mensajes', [ProbadorController::class, 'escribir'])->middleware('throttle:60,1')->name('probador.mensajes');

    Route::get('buscar', BuscarController::class)->middleware('throttle:120,1')->name('buscar');

    Route::get('contactos', [ContactoController::class, 'index'])->name('contactos.index');
    Route::get('contactos/{contacto}', [ContactoController::class, 'show'])->name('contactos.show');
    Route::post('contactos', [ContactoController::class, 'store'])->name('contactos.store');
    Route::patch('contactos/{contacto}', [ContactoController::class, 'update'])->name('contactos.update');
    Route::delete('contactos/{contacto}', [ContactoController::class, 'destroy'])->name('contactos.destroy');

    Route::get('conversaciones', [ConversacionController::class, 'index'])->name('conversaciones.index');
    Route::get('conversaciones/lista', [ConversacionController::class, 'lista'])->name('conversaciones.lista');
    Route::get('conversaciones/{conversacion}', [ConversacionController::class, 'show'])->name('conversaciones.show');
    Route::post('conversaciones/{conversacion}/mensajes', [ConversacionAccionesController::class, 'enviarMensaje'])->name('conversaciones.mensajes.store');
    Route::patch('conversaciones/{conversacion}/estado', [ConversacionAccionesController::class, 'cambiarEstado'])->name('conversaciones.estado');
    Route::patch('conversaciones/{conversacion}/datos', [ConversacionAccionesController::class, 'cambiarDatos'])->name('conversaciones.datos');
    Route::patch('conversaciones/{conversacion}/asignacion', [ConversacionAccionesController::class, 'asignar'])->name('conversaciones.asignacion');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
