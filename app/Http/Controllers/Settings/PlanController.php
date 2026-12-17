<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\Empresa;
use App\Models\Factura;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Models\User;
use App\Rules\Rut;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use App\Support\MercadoPago;
use App\Support\Plan;
use App\Support\Polar;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Throwable;

class PlanController extends Controller
{
    /** Los planes que se contratan solos; Empresa se cotiza. */
    private const CONTRATABLES = ['pyme', 'negocio'];

    public function index(): Response
    {
        self::revisarPendiente();
        $vigente = Suscripcion::vigente();

        return Inertia::render('settings/plan', [
            'actual' => Plan::actual(),
            'suscripcion' => $vigente ? [
                'estado' => $vigente->estado,
                'periodo' => $vigente->periodo,
                'monto' => $vigente->monto,
                'usuarios' => $vigente->usuarios,
                'proveedor' => $vigente->proveedor,
                'proximoCobro' => $vigente->proximo_cobro_at?->toIso8601String(),
                'termina' => $vigente->termina_at?->toIso8601String(),
                'manual' => $vigente->estado === 'manual',
            ] : null,
            'pendiente' => Suscripcion::query()->where('estado', 'pendiente')->where('created_at', '>', now()->subDay())->exists(),
            'planes' => collect(config('planes.planes'))->map(fn (array $p, string $id) => [
                'id' => $id,
                'nombre' => $p['nombre'],
                'mensual' => $p['mensual'],
                'anual' => $p['anual'],
                'limites' => $p['limites'],
                'funciones' => $p['funciones'],
                'contratable' => in_array($id, self::CONTRATABLES, true),
            ])->values(),
            'uso' => collect(Plan::LIMITES)->map(fn (string $nombre, string $clave) => [
                'clave' => $clave,
                'nombre' => $nombre,
                'usado' => Plan::uso($clave),
                'limite' => Plan::limite($clave),
            ])->values(),
            'usuarios' => User::query()->delEquipo()->count(),
            'superAdmin' => (bool) request()->user()?->super_admin,
            'pagos' => Pago::query()->latest('id')->limit(12)->get()->map(fn (Pago $p) => [
                'id' => $p->id,
                'monto' => $p->monto,
                'moneda' => $p->moneda,
                'estado' => $p->estado,
                'fecha' => ($p->pagado_at ?? $p->created_at)->toIso8601String(),
            ]),
            'mercadoPago' => MercadoPago::disponible(),
            'polar' => Polar::disponible() ? ['clpPorUsd' => (float) config('services.polar.clp_por_usd')] : null,
            'facturas' => Factura::query()->latest('id')->limit(24)->get()->map(fn (Factura $f) => [
                'id' => $f->id,
                'titulo' => $f->titulo(),
                'concepto' => $f->concepto,
                'total' => $f->total,
                'estado' => $f->situacion(),
                'fecha' => $f->emitida_at->toIso8601String(),
                'vence' => $f->vence_at?->toIso8601String(),
                'pagada' => $f->pagada_at?->toIso8601String(),
            ]),
            'datosPago' => config('facturacion.datos_pago'),
            'facturacion' => fn () => ($e = app(EmpresaActual::class)->empresa()) ? [
                ...$e->only(Empresa::DATOS_FACTURACION),
                'rut' => Rut::formatear($e->rut),
                'correoPorDefecto' => Facturador::correoDelAdmin($e),
            ] : null,
        ]);
    }

    /**
     * Si hay una suscripción de MP esperando, se pregunta cómo va: el aviso puede tardar (o no llegar, en local) y
     * así el plan se activa apenas se vuelve a esta página.
     */
    private static function revisarPendiente(): void
    {
        $pendiente = Suscripcion::query()->where('estado', 'pendiente')->where('proveedor', 'mercadopago')
            ->whereNotNull('mp_preapproval_id')->where('created_at', '>', now()->subDay())->latest('id')->first();
        if (! $pendiente || ! MercadoPago::disponible()) {
            return;
        }
        try {
            MercadoPago::sincronizar($pendiente->mp_preapproval_id);
        } catch (Throwable $e) {
            Log::info('No se pudo revisar la suscripción pendiente', ['error' => $e->getMessage()]);
        }
    }

    /** Crea la suscripción y manda a pagarla: Mercado Pago (CLP) o Polar (tarjeta internacional, USD). */
    public function suscribir(Request $request): HttpResponse
    {
        $datos = $request->validate([
            'plan' => ['required', Rule::in(self::CONTRATABLES)],
            'periodo' => ['required', Rule::in(['mensual', 'anual'])],
            'pasarela' => ['sometimes', Rule::in(['mercadopago', 'polar'])],
        ]);
        $polar = ($datos['pasarela'] ?? 'mercadopago') === 'polar';
        $nombre = $polar ? 'Polar' : 'Mercado Pago';

        if (! ($polar ? Polar::disponible() : MercadoPago::disponible())) {
            return back()->with('estado', "Los pagos con {$nombre} todavía no están configurados.");
        }

        $usuarios = User::query()->delEquipo()->count();
        $tope = Plan::datos($datos['plan'])['limites']['usuarios'];
        if ($tope !== null && $usuarios > $tope) {
            return back()->withErrors(['plan' => 'El plan '.Plan::datos($datos['plan'])['nombre']." llega hasta {$tope} personas y tu equipo tiene {$usuarios}."]);
        }

        $suscripcion = Suscripcion::query()->create([
            'plan' => $datos['plan'],
            'periodo' => $datos['periodo'],
            'proveedor' => $polar ? 'polar' : 'mercadopago',
            'usuarios' => $usuarios,
            'monto' => Plan::monto($datos['plan'], $datos['periodo'], $usuarios),
            'correo_pagador' => $request->user()?->email,
            'user_id' => $request->user()?->id,
        ]);

        try {
            $link = $polar ? Polar::suscribir($suscripcion) : MercadoPago::suscribir($suscripcion);
        } catch (Throwable $e) {
            Log::warning("{$nombre} no creó la suscripción", ['error' => $e->getMessage()]);
            $suscripcion->delete();

            return back()->with('estado', "{$nombre} no respondió. Vuelve a intentarlo en un rato.");
        }

        Bitacora::anotar('plan.contratar', 'Fue a pagar el plan '.Plan::datos($datos['plan'])['nombre']." ({$datos['periodo']}) con {$nombre}", ['monto' => $suscripcion->monto]);

        return Inertia::location($link);
    }

    /** Mercado Pago (`preapproval_id`) o Polar (`checkout_id`) devuelven aquí al cliente después de pagar (o no). */
    public function volver(Request $request): RedirectResponse
    {
        $preapproval = (string) $request->query('preapproval_id', '');
        $checkout = (string) $request->query('checkout_id', '');
        try {
            $suscripcion = match (true) {
                $checkout !== '' && Polar::disponible() => Polar::volver($checkout),
                $preapproval !== '' && MercadoPago::disponible() => MercadoPago::sincronizar($preapproval),
                default => null,
            };
        } catch (Throwable) {
            $suscripcion = null;
        }

        return to_route('plan.index')->with('estado', match ($suscripcion?->estado) {
            'activa' => '¡Listo! Ya tienes el plan '.Plan::datos($suscripcion->plan)['nombre'].'.',
            'pendiente' => ($checkout !== '' ? 'Polar' : 'Mercado Pago').' está confirmando el pago. El plan se activa apenas llegue.',
            default => 'No se completó el pago. Tu plan sigue igual.',
        });
    }

    /** Sólo el super admin: cambia el plan sin pagar (Empresa, cortesías, pruebas). */
    public function asignar(Request $request): RedirectResponse
    {
        abort_unless((bool) $request->user()?->super_admin, 403);
        $datos = $request->validate([
            'plan' => ['required', Rule::in(array_keys(config('planes.planes')))],
            'hasta' => ['nullable', 'date', 'after:today'],
        ]);

        Plan::asignarAMano($datos['plan'], isset($datos['hasta']) ? Carbon::parse($datos['hasta']) : null, $request->user()?->id);
        Bitacora::anotar('plan.asignar', 'Activó sin pago el plan '.Plan::datos($datos['plan'])['nombre'], ['hasta' => $datos['hasta'] ?? null]);

        return back()->with('estado', 'Activaste el plan '.Plan::datos($datos['plan'])['nombre'].'.');
    }

    /** Deja de renovar: se sigue usando hasta el final de lo pagado. */
    public function cancelar(): RedirectResponse
    {
        $vigente = Suscripcion::vigente();
        abort_if(! $vigente || $vigente->estado === 'manual', 422, 'Este plan no se paga por aquí. Escríbenos para cambiarlo.');

        $nombre = $vigente->proveedor === 'polar' ? 'Polar' : 'Mercado Pago';
        try {
            $vigente->cancelarCobro();
        } catch (Throwable $e) {
            Log::warning("{$nombre} no canceló la suscripción", ['error' => $e->getMessage()]);

            return back()->with('estado', "{$nombre} no respondió. Vuelve a intentarlo en un rato.");
        }

        Bitacora::anotar('plan.cancelar', 'Dejó de renovar el plan '.Plan::datos($vigente->plan)['nombre']);
        $hasta = $vigente->termina_at?->locale('es')->isoFormat('D [de] MMMM');

        return back()->with('estado', $hasta && $vigente->termina_at->isFuture()
            ? "Listo, no se renueva. Sigues con tu plan hasta el {$hasta}."
            : 'Listo, cancelaste el plan.');
    }
}
