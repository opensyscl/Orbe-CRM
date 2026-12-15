<?php

use App\Http\Controllers\SuperAdmin\AnunciosController;
use App\Http\Controllers\SuperAdmin\BitacoraController;
use App\Http\Controllers\SuperAdmin\CobrosController;
use App\Http\Controllers\SuperAdmin\EmpresasController;
use App\Http\Controllers\SuperAdmin\FacturasController;
use App\Http\Controllers\SuperAdmin\PlanesController;
use App\Http\Controllers\SuperAdmin\ResumenController;
use App\Http\Controllers\SuperAdmin\SistemaController;
use App\Http\Controllers\SuperAdmin\UsuariosController;
use Illuminate\Support\Facades\Route;

// El panel del dueño del producto: ve y gestiona a todas las empresas.
Route::middleware(['auth', 'superadmin'])->prefix('superadmin')->name('superadmin.')->group(function () {
    Route::get('/', ResumenController::class)->name('resumen');

    Route::get('planes', PlanesController::class)->name('planes');

    Route::get('empresas', [EmpresasController::class, 'index'])->name('empresas.index');
    Route::post('empresas', [EmpresasController::class, 'store'])->name('empresas.store');
    Route::get('empresas/{empresa}', [EmpresasController::class, 'show'])->name('empresas.show');
    Route::patch('empresas/{empresa}', [EmpresasController::class, 'update'])->name('empresas.update');
    Route::post('empresas/{empresa}/plan', [EmpresasController::class, 'plan'])->name('empresas.plan');
    Route::patch('empresas/{empresa}/estado', [EmpresasController::class, 'estado'])->name('empresas.estado');

    Route::get('cobros', CobrosController::class)->name('cobros');

    Route::get('facturas', [FacturasController::class, 'index'])->name('facturas.index');
    Route::get('facturas/exportar', [FacturasController::class, 'exportar'])->name('facturas.exportar');
    Route::get('facturas/{factura}/pdf', [FacturasController::class, 'pdf'])->name('facturas.pdf');
    Route::post('empresas/{empresa}/facturas', [FacturasController::class, 'emitir'])->name('facturas.emitir');
    Route::post('facturas/{factura}/reenviar', [FacturasController::class, 'reenviar'])->name('facturas.reenviar');
    Route::post('facturas/{factura}/pagada', [FacturasController::class, 'pagada'])->name('facturas.pagada');
    Route::post('facturas/{factura}/anular', [FacturasController::class, 'anular'])->name('facturas.anular');

    Route::get('usuarios', [UsuariosController::class, 'index'])->name('usuarios.index');
    Route::post('usuarios/{usuario}/enlace', [UsuariosController::class, 'enlace'])->name('usuarios.enlace');
    Route::post('usuarios/{usuario}/entrar', [UsuariosController::class, 'entrar'])->name('usuarios.entrar');

    Route::get('sistema', [SistemaController::class, 'index'])->name('sistema');
    Route::patch('sistema/errores/{error}', [SistemaController::class, 'resolverError'])->name('errores.resolver');
    Route::delete('sistema/errores/{error}', [SistemaController::class, 'borrarError'])->name('errores.borrar');
    Route::post('sistema/fallidos/{uuid}', [SistemaController::class, 'reintentar'])->name('fallidos.reintentar');
    Route::delete('sistema/fallidos/{uuid}', [SistemaController::class, 'olvidar'])->name('fallidos.olvidar');

    Route::get('anuncios', [AnunciosController::class, 'index'])->name('anuncios.index');
    Route::post('anuncios', [AnunciosController::class, 'store'])->name('anuncios.store');
    Route::patch('anuncios/{anuncio}', [AnunciosController::class, 'update'])->name('anuncios.update');
    Route::delete('anuncios/{anuncio}', [AnunciosController::class, 'destroy'])->name('anuncios.destroy');

    Route::get('bitacora', BitacoraController::class)->name('bitacora');
});

// Fuera del grupo: mientras «entra como» alguien, la sesión es de esa persona.
Route::post('soporte/volver', [UsuariosController::class, 'volver'])->middleware('auth')->name('soporte.volver');
