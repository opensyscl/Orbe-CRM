<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Enums\Rol;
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
use App\Support\Plan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Los clientes: la lista, el detalle de cada uno, su plan y si pueden entrar. */
class EmpresasController extends Controller
{
    public function index(Request $request): Response
    {
        $buscar = trim((string) $request->query('q', ''));
        $estado = (string) $request->query('estado', '');

        $empresas = Empresa::query()
            ->withCount(['usuarios', 'conversaciones'])
            ->withMax('usuarios', 'ultimo_acceso_at')
            ->when($buscar !== '', fn ($q) => $q->where('nombre', 'like', "%{$buscar}%"))
            ->when(in_array($estado, ['activa', 'suspendida'], true), fn ($q) => $q->where('estado', $estado))
            ->latest('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Empresa $e) => [
                'id' => $e->id,
                'nombre' => $e->nombre,
                'estado' => $e->estado,
                'plan' => Plan::datos(Plan::de($e->id))['nombre'],
                'usuarios' => $e->usuarios_count,
                'conversaciones' => $e->conversaciones_count,
                'alta' => $e->created_at->toIso8601String(),
                'ultimoAcceso' => $e->usuarios_max_ultimo_acceso_at ? Carbon::parse($e->usuarios_max_ultimo_acceso_at)->toIso8601String() : null,
            ]);

        return Inertia::render('superadmin/empresas/index', [
            'empresas' => $empresas,
            'filtros' => ['q' => $buscar, 'estado' => $estado],
            'planes' => collect(config('planes.planes'))->map(fn (array $p, string $id) => ['id' => $id, 'nombre' => $p['nombre']])->values(),
        ]);
    }

    /** Da de alta a un cliente: la empresa, su administrador (le llega el link para poner su contraseña) y su plan. */
    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'admin_nombre' => ['required', 'string', 'max:255'],
            'admin_correo' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:'.User::class.',email'],
            'plan' => ['required', Rule::in(array_keys(config('planes.planes')))],
            'hasta' => ['nullable', 'date', 'after:today'],
        ], [], ['admin_nombre' => 'nombre del administrador', 'admin_correo' => 'correo del administrador']);

        $empresa = Empresa::query()->create(['nombre' => trim($datos['nombre'])]);
        $admin = app(EmpresaActual::class)->en($empresa, function () use ($datos, $request) {
            $admin = User::query()->create([
                'name' => $datos['admin_nombre'],
                'email' => $datos['admin_correo'],
                'password' => Hash::make(Str::random(40)),
            ]);
            $admin->assignRole(Rol::Admin->value);
            if ($datos['plan'] !== config('planes.inicial')) {
                Plan::asignarAMano($datos['plan'], isset($datos['hasta']) ? Carbon::parse($datos['hasta']) : null, $request->user()?->id);
            }

            return $admin;
        });
        Password::sendResetLink(['email' => $admin->email]);
        Bitacora::anotar('superadmin.alta', "Dio de alta a {$empresa->nombre} con el plan ".Plan::datos($datos['plan'])['nombre'], ['admin' => $admin->email], $empresa);

        return to_route('superadmin.empresas.show', $empresa)->with('estado', "Creaste {$empresa->nombre}. A {$admin->email} le llegó el link para poner su contraseña.");
    }

    /** Cambia el nombre o las notas internas (sólo las ve el super admin). */
    public function update(Request $request, Empresa $empresa): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:120'],
            'notas' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);
        $antes = $empresa->nombre;
        $empresa->update($datos);
        if (isset($datos['nombre']) && $datos['nombre'] !== $antes) {
            Bitacora::anotar('superadmin.renombrar', "Cambió el nombre de {$antes} a {$empresa->nombre}", [], $empresa);
        }

        return back()->with('estado', array_key_exists('notas', $datos) && ! isset($datos['nombre']) ? 'Guardaste las notas.' : 'Guardaste los cambios.');
    }

    public function show(Empresa $empresa): Response
    {
        $datos = app(EmpresaActual::class)->en($empresa, fn () => [
            'plan' => Plan::actual(),
            'suscripcion' => Suscripcion::vigente(),
            'uso' => collect(Plan::LIMITES)->map(fn (string $nombre, string $clave) => [
                'clave' => $clave,
                'nombre' => $nombre,
                'usado' => Plan::uso($clave),
                'limite' => Plan::limite($clave),
            ])->values(),
        ]);
        $s = $datos['suscripcion'];

        return Inertia::render('superadmin/empresas/show', [
            'empresa' => [
                'id' => $empresa->id,
                'nombre' => $empresa->nombre,
                'estado' => $empresa->estado,
                'motivoSuspension' => $empresa->motivo_suspension,
                'alta' => $empresa->created_at->toIso8601String(),
                'widgetClave' => $empresa->widget_clave,
                'notas' => $empresa->notas,
                'facturacion' => [...$empresa->only(Empresa::DATOS_FACTURACION), 'rut' => Rut::formatear($empresa->rut)],
            ],
            'facturas' => $empresa->facturas()->latest('numero')->limit(20)->get()->map(fn (Factura $f) => FacturasController::fila($f)),
            'plan' => $datos['plan'],
            'suscripcion' => $s ? [
                'estado' => $s->estado,
                'periodo' => $s->periodo,
                'monto' => $s->monto,
                'usuarios' => $s->usuarios,
                'proximoCobro' => $s->proximo_cobro_at?->toIso8601String(),
                'termina' => $s->termina_at?->toIso8601String(),
            ] : null,
            'uso' => $datos['uso'],
            'planes' => collect(config('planes.planes'))->map(fn (array $p, string $id) => ['id' => $id, 'nombre' => $p['nombre'], 'mensual' => $p['mensual'], 'anual' => $p['anual'] ?? null])->values(),
            'usuarios' => $empresa->usuarios()->with('roles')->orderBy('name')->get()->map(fn (User $u) => [
                'id' => $u->id,
                'nombre' => $u->name,
                'correo' => $u->email,
                'rol' => $u->roles->first()?->name,
                'superAdmin' => $u->super_admin,
                'ultimoAcceso' => $u->ultimo_acceso_at?->toIso8601String(),
            ]),
            'pagos' => $empresa->pagos()->latest('id')->limit(12)->get()->map(fn (Pago $p) => [
                'id' => $p->id,
                'monto' => $p->monto,
                'estado' => $p->estado,
                'fecha' => ($p->pagado_at ?? $p->created_at)->toIso8601String(),
            ]),
            'bitacora' => Bitacora::query()->with('usuario:id,name')->where('empresa_id', $empresa->id)->latest('id')->limit(15)->get()
                ->map(fn (Bitacora $b) => [
                    'id' => $b->id,
                    'quien' => $b->usuario?->name ?? 'Sistema',
                    'descripcion' => $b->descripcion,
                    'fecha' => $b->created_at->toIso8601String(),
                ]),
        ]);
    }

    public function plan(Request $request, Empresa $empresa): RedirectResponse
    {
        $datos = $request->validate([
            'plan' => ['required', Rule::in(array_keys(config('planes.planes')))],
            'hasta' => ['nullable', 'date', 'after:today'],
            // Cuánto se le cobra por transferencia en cada período, con IVA. Vacío o 0: sin cobro (cortesía, prueba).
            'monto' => ['nullable', 'integer', 'min:0', 'max:999999999'],
            'periodo' => ['nullable', Rule::in(['mensual', 'anual'])],
        ]);
        $monto = (int) ($datos['monto'] ?? 0);

        $suscripcion = app(EmpresaActual::class)->en($empresa, fn () => Plan::asignarAMano(
            $datos['plan'],
            isset($datos['hasta']) ? Carbon::parse($datos['hasta']) : null,
            $request->user()?->id,
            $monto,
            $datos['periodo'] ?? 'mensual',
        ));
        $nombre = Plan::datos($datos['plan'])['nombre'];
        Bitacora::anotar('superadmin.plan', "Dejó a {$empresa->nombre} en el plan {$nombre}", ['hasta' => $datos['hasta'] ?? null, 'monto' => $monto], $empresa);

        $factura = $monto > 0 ? Facturador::cobrar($suscripcion->id) : null;

        return back()->with('estado', "{$empresa->nombre} quedó en el plan {$nombre}.".($factura ? " Le emitimos la {$factura->titulo()} por el primer período." : ''));
    }

    public function estado(Request $request, Empresa $empresa): RedirectResponse
    {
        $datos = $request->validate(['estado' => ['required', Rule::in(['activa', 'suspendida'])]]);
        $empresa->update(['estado' => $datos['estado'], 'motivo_suspension' => $datos['estado'] === 'suspendida' ? 'manual' : null]);

        $suspendida = $datos['estado'] === 'suspendida';
        Bitacora::anotar($suspendida ? 'superadmin.suspender' : 'superadmin.activar', ($suspendida ? 'Suspendió a ' : 'Reactivó a ').$empresa->nombre, [], $empresa);

        return back()->with('estado', $suspendida ? "Suspendiste a {$empresa->nombre}: su equipo ya no puede entrar." : "{$empresa->nombre} puede volver a entrar.");
    }
}
