<?php

use App\Enums\Rol;
use App\Http\Controllers\AgendaController;
use App\Http\Controllers\AgentesController;
use App\Http\Controllers\BienvenidaController;
use App\Http\Controllers\BuscarController;
use App\Http\Controllers\CitaController;
use App\Http\Controllers\ConocimientoController;
use App\Http\Controllers\ContactoController;
use App\Http\Controllers\ConversacionAccionesController;
use App\Http\Controllers\ConversacionController;
use App\Http\Controllers\GoogleCalendarController;
use App\Http\Controllers\InformesController;
use App\Http\Controllers\InicioController;
use App\Http\Controllers\MercadoPagoController;
use App\Http\Controllers\PolarController;
use App\Http\Controllers\ProbadorController;
use App\Http\Controllers\Productos\CargaProductosController;
use App\Http\Controllers\Productos\ProductoController;
use App\Http\Controllers\Productos\VentaProductoController;
use App\Http\Controllers\Reservas\GrupoController;
use App\Http\Controllers\Reservas\LocalController;
use App\Http\Controllers\Reservas\ProfesionalController;
use App\Http\Controllers\Reservas\RecursoController;
use App\Http\Controllers\Reservas\ServicioController;
use App\Http\Controllers\VentasController;
use App\Http\Controllers\WidgetController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// La landing: la misma página para quien entra y para quien ya tiene sesión (le ofrece ir a su bandeja).
Route::get('/', fn () => Inertia::render('welcome', [
    'registro' => Route::has('register'),
    'precios' => collect(config('planes.planes'))->map(fn (array $p) => ['mensual' => $p['mensual'], 'anual' => $p['anual']]),
]))->name('home');

// El chat de la web: público, el visitante se identifica con el token de su conversación.
// Los avisos de Mercado Pago (suscripciones y cobros): sin sesión ni CSRF, se validan por firma.
Route::post('webhooks/mercadopago', MercadoPagoController::class)->middleware('throttle:120,1')->name('webhooks.mercadopago');
Route::post('webhooks/polar', PolarController::class)->middleware('throttle:120,1')->name('webhooks.polar');

Route::get('widget/demo', [WidgetController::class, 'demo'])->name('widget.demo');
Route::get('widget/marco', [WidgetController::class, 'marco'])->name('widget.marco');
// La página pública del chat de cada empresa: el link que se comparte (Ajustes › Empresa).
Route::get('c/{slug}', [WidgetController::class, 'pagina'])->name('widget.pagina');
Route::prefix('widget/api')->middleware('throttle:60,1')->group(function () {
    Route::get('conversacion', [WidgetController::class, 'conversacion'])->name('widget.conversacion');
    Route::post('mensajes', [WidgetController::class, 'enviar'])->middleware('throttle:20,1')->name('widget.mensajes');
});

Route::middleware(['auth', 'empresa'])->group(function () {
    Route::redirect('dashboard', '/conversaciones')->name('dashboard');
    Route::get('inicio', InicioController::class)->name('inicio');
    Route::get('informes', InformesController::class)->middleware('plan:informes')->name('informes');

    // La bienvenida al crear la cuenta (sólo quien administra el espacio).
    Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
        Route::post('inicio/puesta-en-marcha/ocultar', [InicioController::class, 'ocultarPuestaEnMarcha'])->name('inicio.puesta-en-marcha.ocultar');
        Route::post('bienvenida', [BienvenidaController::class, 'store'])->name('bienvenida.store');
        Route::post('bienvenida/perfil', [BienvenidaController::class, 'perfil'])->name('bienvenida.perfil');
        Route::post('bienvenida/etapas', [BienvenidaController::class, 'etapas'])->middleware('plan:ventas')->name('bienvenida.etapas');
        Route::get('bienvenida/canales', [BienvenidaController::class, 'canales'])->name('bienvenida.canales');
        Route::post('bienvenida/omitir', [BienvenidaController::class, 'omitir'])->name('bienvenida.omitir');
        Route::post('bienvenida/preparar', [BienvenidaController::class, 'preparar'])->middleware('throttle:10,1')->name('bienvenida.preparar');
        Route::post('bienvenida/agente', [BienvenidaController::class, 'agente'])->middleware('throttle:30,1')->name('bienvenida.agente');
        Route::post('bienvenida/tono', [BienvenidaController::class, 'tono'])->name('bienvenida.tono');
        Route::post('bienvenida/terminar', [BienvenidaController::class, 'terminar'])->name('bienvenida.terminar');
    });

    // Los agentes IA: quién contesta por cada canal y cómo trabaja.
    Route::middleware(['can:'.Rol::PERMISO_EQUIPO, 'plan:agente'])->group(function () {
        Route::get('agentes', [AgentesController::class, 'index'])->name('agentes.index');
        Route::post('agentes', [AgentesController::class, 'store'])->name('agentes.store');
        Route::get('agentes/{agente}', [AgentesController::class, 'edit'])->name('agentes.edit');
        Route::put('agentes/{agente}', [AgentesController::class, 'update'])->name('agentes.update');
        Route::patch('agentes/{agente}/carpetas/{carpeta}', [AgentesController::class, 'carpeta'])->name('agentes.carpeta');
        Route::post('agentes/{agente}/duplicar', [AgentesController::class, 'duplicar'])->name('agentes.duplicar');
        Route::delete('agentes/{agente}', [AgentesController::class, 'destroy'])->name('agentes.destroy');
        Route::post('agentes/{agente}/probar', [AgentesController::class, 'probar'])->middleware('throttle:30,1')->name('agentes.probar');
    });

    // Conocimiento: lo que sabe el agente IA. Carpetas, documentos y la ficha del negocio.
    Route::middleware(['can:'.Rol::PERMISO_EQUIPO, 'plan:conocimiento'])->group(function () {
        Route::get('conocimiento', [ConocimientoController::class, 'index'])->name('conocimiento');
        Route::post('conocimiento/carpetas', [ConocimientoController::class, 'crearCarpeta'])->name('conocimiento.carpetas.store');
        Route::patch('conocimiento/carpetas/{carpeta}', [ConocimientoController::class, 'editarCarpeta'])->name('conocimiento.carpetas.update');
        Route::delete('conocimiento/carpetas/{carpeta}', [ConocimientoController::class, 'borrarCarpeta'])->name('conocimiento.carpetas.destroy');
        Route::post('conocimiento/documentos', [ConocimientoController::class, 'crearDocumento'])->middleware('throttle:30,1')->name('conocimiento.documentos.store');
        Route::patch('conocimiento/documentos/{fuente}', [ConocimientoController::class, 'editarDocumento'])->name('conocimiento.documentos.update');
        Route::post('conocimiento/documentos/{fuente}/leer', [ConocimientoController::class, 'leerDocumento'])->middleware('throttle:30,1')->name('conocimiento.documentos.leer');
        Route::get('conocimiento/documentos/{fuente}/archivo', [ConocimientoController::class, 'descargar'])->name('conocimiento.documentos.descargar');
        Route::delete('conocimiento/documentos/{fuente}', [ConocimientoController::class, 'borrarDocumento'])->name('conocimiento.documentos.destroy');
        Route::post('conocimiento/ficha', [ConocimientoController::class, 'crearDato'])->name('conocimiento.ficha.store');
        Route::post('conocimiento/ficha/confirmar', [ConocimientoController::class, 'confirmarDatos'])->name('conocimiento.ficha.confirmar');
        Route::patch('conocimiento/ficha/{campo}', [ConocimientoController::class, 'editarDato'])->name('conocimiento.ficha.update');
        Route::delete('conocimiento/ficha/{campo}', [ConocimientoController::class, 'borrarDato'])->name('conocimiento.ficha.destroy');
    });

    // Reservas: el módulo que se prende por empresa. Todo el equipo ve; sólo quien gestiona el equipo cambia.
    Route::middleware(['plan:agenda', 'modulo:reservas'])->prefix('reservas')->name('reservas.')->group(function () {
        Route::redirect('/', '/reservas/profesionales');
        Route::get('profesionales', [ProfesionalController::class, 'index'])->name('profesionales.index');
        Route::get('locales/direcciones', [LocalController::class, 'direcciones'])->middleware('throttle:60,1')->name('locales.direcciones');
        Route::get('locales', [LocalController::class, 'index'])->name('locales.index');
        Route::get('servicios', [ServicioController::class, 'index'])->name('servicios.index');
        Route::get('servicios/descargar', [ServicioController::class, 'descargar'])->name('servicios.descargar');
        Route::get('servicios/precios', [ServicioController::class, 'plantillaDePrecios'])->name('servicios.precios');
        Route::get('recursos', [RecursoController::class, 'index'])->name('recursos.index');
        Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
            Route::post('profesionales', [ProfesionalController::class, 'store'])->name('profesionales.store');
            Route::put('profesionales/{profesional}', [ProfesionalController::class, 'update'])->name('profesionales.update');
            Route::patch('profesionales/{profesional}/estado', [ProfesionalController::class, 'estado'])->name('profesionales.estado');
            Route::delete('profesionales/{profesional}', [ProfesionalController::class, 'destroy'])->name('profesionales.destroy');
            Route::post('locales', [LocalController::class, 'store'])->name('locales.store');
            Route::put('locales/{local}', [LocalController::class, 'update'])->name('locales.update');
            Route::patch('locales/{local}/estado', [LocalController::class, 'estado'])->name('locales.estado');
            Route::delete('locales/{local}', [LocalController::class, 'destroy'])->name('locales.destroy');
            Route::post('locales/{local}/jornadas', [LocalController::class, 'jornada'])->name('locales.jornadas.store');
            Route::delete('locales/{local}/jornadas/{jornada}', [LocalController::class, 'quitarJornada'])
                ->scopeBindings()->name('locales.jornadas.destroy');
            Route::post('servicios', [ServicioController::class, 'store'])->name('servicios.store');
            Route::put('servicios/{servicio}', [ServicioController::class, 'update'])->name('servicios.update');
            Route::patch('servicios/{servicio}/estado', [ServicioController::class, 'estado'])->name('servicios.estado');
            Route::delete('servicios/{servicio}', [ServicioController::class, 'destroy'])->name('servicios.destroy');
            Route::post('categorias-servicios', [ServicioController::class, 'categoria'])->name('categorias-servicios.store');
            Route::put('categorias-servicios/orden', [ServicioController::class, 'ordenarCategorias'])->name('categorias-servicios.orden');
            Route::put('categorias-servicios/{categoria}', [ServicioController::class, 'renombrarCategoria'])->name('categorias-servicios.update');
            Route::delete('categorias-servicios/{categoria}', [ServicioController::class, 'quitarCategoria'])->name('categorias-servicios.destroy');
            Route::patch('categorias-servicios/{categoria}/mover', [ServicioController::class, 'moverCategoria'])->name('categorias-servicios.mover');
            Route::post('servicios/precios', [ServicioController::class, 'cargarPrecios'])->middleware('throttle:10,1')->name('servicios.precios.cargar');
            Route::post('recursos', [RecursoController::class, 'store'])->name('recursos.store');
            Route::put('recursos/{recurso}', [RecursoController::class, 'update'])->name('recursos.update');
            Route::patch('recursos/{recurso}/estado', [RecursoController::class, 'estado'])->name('recursos.estado');
            Route::delete('recursos/{recurso}', [RecursoController::class, 'destroy'])->name('recursos.destroy');
            Route::post('grupos', [GrupoController::class, 'store'])->name('grupos.store');
            Route::put('grupos/{grupo}', [GrupoController::class, 'update'])->name('grupos.update');
            Route::delete('grupos/{grupo}', [GrupoController::class, 'destroy'])->name('grupos.destroy');
            Route::post('profesionales/{profesional}/jornadas', [ProfesionalController::class, 'jornada'])->name('profesionales.jornadas.store');
            Route::delete('profesionales/{profesional}/jornadas/{jornada}', [ProfesionalController::class, 'quitarJornada'])
                ->scopeBindings()->name('profesionales.jornadas.destroy');
        });
    });

    // Productos: el inventario de cada local y su historial. Todo el equipo ve y mueve stock; sólo quien gestiona el
    // equipo crea, edita o borra productos.
    Route::middleware(['plan:agenda', 'modulo:reservas'])->prefix('productos')->name('productos.')->group(function () {
        Route::get('/', [ProductoController::class, 'index'])->name('index');
        Route::get('movimientos', [ProductoController::class, 'movimientos'])->name('movimientos');
        Route::get('descargar', [ProductoController::class, 'descargar'])->name('descargar');
        Route::post('{producto}/stock', [ProductoController::class, 'ajustar'])->whereNumber('producto')->name('stock');
        Route::post('{producto}/vender', [VentaProductoController::class, 'vender'])->whereNumber('producto')->name('vender');
        Route::get('ventas', [VentaProductoController::class, 'index'])->name('ventas');
        Route::get('ventas/descargar', [VentaProductoController::class, 'descargar'])->name('ventas.descargar');
        Route::get('plantilla', [CargaProductosController::class, 'plantilla'])->name('plantilla');
        Route::middleware('can:'.Rol::PERMISO_EQUIPO)->group(function () {
            Route::post('/', [ProductoController::class, 'store'])->name('store');
            Route::put('alarmas', [ProductoController::class, 'alarmas'])->name('alarmas');
            Route::post('carga', [CargaProductosController::class, 'cargar'])->middleware('throttle:10,1')->name('carga');
            Route::patch('ventas/{venta}/anular', [VentaProductoController::class, 'anular'])->name('ventas.anular');
            Route::post('opciones', [ProductoController::class, 'opcion'])->name('opciones.store');
            Route::delete('opciones/{opcion}', [ProductoController::class, 'quitarOpcion'])->name('opciones.destroy');
            Route::put('{producto}', [ProductoController::class, 'update'])->whereNumber('producto')->name('update');
            Route::patch('{producto}/estado', [ProductoController::class, 'estado'])->whereNumber('producto')->name('estado');
            Route::delete('{producto}', [ProductoController::class, 'destroy'])->whereNumber('producto')->name('destroy');
        });
    });

    Route::middleware('plan:agenda')->group(function () {
        Route::get('agenda', [AgendaController::class, 'index'])->name('agenda.index');
        Route::post('agenda', [AgendaController::class, 'store'])->name('agenda.store');
        Route::patch('agenda/{actividad}', [AgendaController::class, 'update'])->whereNumber('actividad')->name('agenda.update');
        Route::delete('agenda/{actividad}', [AgendaController::class, 'destroy'])->whereNumber('actividad')->name('agenda.destroy');
        Route::put('agenda/horario', [AgendaController::class, 'horario'])->name('agenda.horario');
        Route::middleware('modulo:reservas')->group(function () {
            Route::get('agenda/citas/horas', [CitaController::class, 'horas'])->middleware('throttle:120,1')->name('agenda.citas.horas');
            Route::get('agenda/citas/clientes', [CitaController::class, 'clientes'])->middleware('throttle:120,1')->name('agenda.citas.clientes');
            Route::post('agenda/citas', [CitaController::class, 'store'])->name('agenda.citas.store');
            Route::patch('agenda/citas/{actividad}', [CitaController::class, 'update'])->whereNumber('actividad')->name('agenda.citas.update');
        });
        Route::get('agenda/google/conectar', [GoogleCalendarController::class, 'conectar'])->name('agenda.google.conectar');
        Route::get('agenda/google/volver', [GoogleCalendarController::class, 'volver'])->name('agenda.google.volver');
        Route::delete('agenda/google', [GoogleCalendarController::class, 'desconectar'])->name('agenda.google.desconectar');
    });

    Route::middleware('plan:ventas')->group(function () {
        Route::get('ventas', [VentasController::class, 'index'])->name('ventas.index');
        Route::get('ventas/contactos', [VentasController::class, 'contactos'])->name('ventas.contactos');
        Route::post('ventas', [VentasController::class, 'store'])->name('ventas.store');
        Route::get('ventas/{negocio}', [VentasController::class, 'index'])->name('ventas.show');
        Route::patch('ventas/{negocio}', [VentasController::class, 'update'])->name('ventas.update');
        Route::patch('ventas/{negocio}/etapa', [VentasController::class, 'mover'])->name('ventas.mover');
        Route::delete('ventas/{negocio}', [VentasController::class, 'destroy'])->name('ventas.destroy');
    });

    Route::get('probador', [ProbadorController::class, 'pagina'])->name('probador');
    Route::get('probador/estado', [ProbadorController::class, 'estado'])->name('probador.estado');
    Route::post('probador/mensajes', [ProbadorController::class, 'escribir'])->middleware('throttle:60,1')->name('probador.mensajes');
    Route::post('probador/simular', [ProbadorController::class, 'simular'])->middleware('throttle:6,1')->name('probador.simular');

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
    Route::patch('conversaciones/{conversacion}/archivar', [ConversacionAccionesController::class, 'archivar'])->name('conversaciones.archivar');
    Route::patch('conversaciones/{conversacion}/leida', [ConversacionAccionesController::class, 'marcarLeida'])->name('conversaciones.leida');
    Route::patch('conversaciones/{conversacion}/agente-ia', [ConversacionAccionesController::class, 'cambiarAgenteIa'])->name('conversaciones.agente-ia');
    Route::patch('conversaciones/{conversacion}/asignacion', [ConversacionAccionesController::class, 'asignar'])->name('conversaciones.asignacion');
});

require __DIR__.'/settings.php';
require __DIR__.'/superadmin.php';
require __DIR__.'/auth.php';
