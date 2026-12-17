<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\IdentificarEmpresa;
use App\Http\Middleware\PideEmpresa;
use App\Http\Middleware\PideFuncionDelPlan;
use App\Http\Middleware\PideModulo;
use App\Http\Middleware\SoloSuperAdmin;
use App\Models\ErrorCapturado;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // El widget se va a incrustar en otras webs: no trae la cookie CSRF, se identifica con su token.
        $middleware->validateCsrfTokens(except: ['widget/api/*', 'webhooks/*']);

        $middleware->alias([
            'plan' => PideFuncionDelPlan::class,
            'modulo' => PideModulo::class,
            'empresa' => PideEmpresa::class,
            'superadmin' => SoloSuperAdmin::class,
        ]);

        // La empresa se fija antes de resolver los modelos de la ruta: si no, `/conversaciones/{id}` traería la de otra.
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: IdentificarEmpresa::class);

        $middleware->web(append: [
            IdentificarEmpresa::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Cada error que se informa queda también en el panel del super admin (Sistema › Errores).
        $exceptions->report(fn (Throwable $e) => ErrorCapturado::capturar($e));

        // Con la sesión vencida (o renovada en otra pestaña) el token CSRF queda viejo. En vez de la pantalla
        // «419 Page expired» encima, una visita de Inertia vuelve a cargar la página con el token nuevo. Con 303, para
        // que un PATCH o DELETE vuelva como GET (con 302 el navegador repite el método y da 405).
        $exceptions->respond(function (Response $respuesta, Throwable $e, Request $request) {
            if ($respuesta->getStatusCode() === 419 && $request->header('X-Inertia')) {
                return back(303)->with('estado', 'La página estuvo abierta mucho rato. Vuelve a intentarlo.');
            }

            return $respuesta;
        });
    })->create();
