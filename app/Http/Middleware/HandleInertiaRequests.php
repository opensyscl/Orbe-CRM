<?php

namespace App\Http\Middleware;

use App\Enums\Rol;
use App\Http\Controllers\BienvenidaController;
use App\Models\Anuncio;
use App\Models\User;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use App\Support\Plan;
use App\Support\PorLeer;
use App\Support\Reservas;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');
        $empresa = app(EmpresaActual::class);

        return array_merge(parent::share($request), [
            ...parent::share($request),
            'name' => config('app.name'),
            'probador' => (bool) config('app.probador') && $request->user() !== null,
            // Lo que espera el agente antes de contestar (buffering), para mostrarlo en «Pensando…».
            'agenteEspera' => (int) config('services.agente.espera') * 1000,
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => $request->user(),
                'rol' => $request->user()?->getRoleNames()->first(),
                'puede' => ['gestionarEquipo' => (bool) $request->user()?->can(Rol::PERMISO_EQUIPO)],
                'superAdmin' => (bool) $request->user()?->super_admin,
            ],
            'flash' => [
                'estado' => fn () => $request->session()->get('estado'),
                'aviso' => fn () => $request->session()->get('aviso'),
            ],
            'bienvenida' => fn () => $empresa->hay() && BienvenidaController::pendiente($request),
            // La empresa de quien entra (sus canales en vivo) y su plan: la barra lateral marca lo que no incluye.
            'empresa' => fn () => $empresa->hay() ? $empresa->empresa()?->only(['id', 'nombre']) : null,
            // `prueba`: un plan activado sin pago con fecha de término (la bienvenida lo cuenta).
            'plan' => fn () => $request->user() && $empresa->hay() ? [
                'id' => Plan::actual(),
                'nombre' => Plan::datos()['nombre'],
                'funciones' => Plan::datos()['funciones'],
                'prueba' => Plan::prueba(),
            ] : null,
            // Los módulos prendidos: la barra lateral muestra su grupo.
            'modulos' => fn () => $request->user() && $empresa->hay() ? ['reservas' => Reservas::activo()] : null,
            // El super admin entró como alguien del equipo: la franja para volver.
            'suplantando' => fn () => $request->hasSession() && $request->session()->has('suplantador_id') ? ['nombre' => $request->user()?->name] : null,
            // Facturas por pagar que vencen pronto o ya vencieron: la franja para pagar (sólo a quien gestiona el equipo).
            'deuda' => fn () => $empresa->hay() && $request->user()?->can(Rol::PERMISO_EQUIPO) ? Facturador::deuda((int) $empresa->id()) : null,
            // Cuántas conversaciones tienen mensajes sin leer en cada lugar de la barra (Mi bandeja, Todas, Menciones, Sin atender, canales).
            'porLeer' => fn () => $empresa->hay() && $request->user() instanceof User ? PorLeer::para($request->user()) : null,
            'anuncios' => fn () => $request->user() ? Anuncio::query()->visibles()->latest('id')->limit(3)->get(['id', 'titulo', 'cuerpo', 'tono', 'link']) : [],
        ]);
    }
}
