<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Inertia\Inertia;
use Inertia\Response;

/** Las personas de todas las empresas: buscarlas, mandarles el link de contraseña y entrar como ellas. */
class UsuariosController extends Controller
{
    public function index(Request $request): Response
    {
        $buscar = trim((string) $request->query('q', ''));

        $usuarios = User::query()->withoutGlobalScopes()->with(['empresa', 'roles'])
            ->when($buscar !== '', fn ($q) => $q->where(fn ($q) => $q->where('name', 'like', "%{$buscar}%")->orWhere('email', 'like', "%{$buscar}%")))
            ->latest('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (User $u) => [
                'id' => $u->id,
                'nombre' => $u->name,
                'correo' => $u->email,
                'rol' => $u->roles->first()?->name,
                'superAdmin' => $u->super_admin,
                'empresa' => $u->empresa ? ['id' => $u->empresa->id, 'nombre' => $u->empresa->nombre] : null,
                'alta' => $u->created_at?->toIso8601String(),
            ]);

        return Inertia::render('superadmin/usuarios', ['usuarios' => $usuarios, 'filtros' => ['q' => $buscar]]);
    }

    public function enlace(User $usuario): RedirectResponse
    {
        $estado = Password::sendResetLink(['email' => $usuario->email]);
        if ($estado !== Password::RESET_LINK_SENT) {
            return back()->withErrors(['enlace' => __($estado)]);
        }
        Bitacora::anotar('superadmin.enlace', "Le mandó a {$usuario->name} el link para cambiar la contraseña", ['correo' => $usuario->email], $usuario->empresa_id);

        return back()->with('estado', "Le mandamos a {$usuario->email} el link para cambiar la contraseña.");
    }

    /** Entra a la app como esa persona, para ver lo que ve. La franja de arriba deja volver. */
    public function entrar(Request $request, User $usuario): RedirectResponse
    {
        abort_if($usuario->super_admin, 403, 'No se puede entrar como otro super admin.');
        abort_unless($usuario->empresa_id, 422, 'Esa persona no tiene empresa.');

        Bitacora::anotar('soporte.entrar', "Entró como {$usuario->name}", ['correo' => $usuario->email], $usuario->empresa_id);
        $request->session()->put('suplantador_id', $request->user()?->id);
        Auth::guard('web')->login($usuario);
        $request->session()->regenerate();

        return to_route('conversaciones.index');
    }

    /** Termina el «entrar como» y vuelve al panel con la sesión del super admin. */
    public function volver(Request $request): RedirectResponse
    {
        $id = $request->session()->pull('suplantador_id');
        abort_unless($id, 403);

        $como = $request->user();
        $admin = User::query()->withoutGlobalScopes()->findOrFail($id);
        Auth::guard('web')->login($admin);
        $request->session()->regenerate();
        if ($como) {
            Bitacora::anotar('soporte.salir', "Dejó de ver la app como {$como->name}", ['correo' => $como->email], $como->empresa_id);
        }

        return $como?->empresa_id ? to_route('superadmin.empresas.show', $como->empresa_id) : to_route('superadmin.resumen');
    }
}
