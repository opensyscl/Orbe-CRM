<?php

namespace App\Http\Controllers\Settings;

use App\Enums\EstadoConversacion;
use App\Enums\Rol;
use App\Http\Controllers\Controller;
use App\Models\Ajuste;
use App\Models\User;
use App\Support\Reparto;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Las personas del equipo y su rol. Todos lo ven; sólo un admin suma, cambia o saca personas. */
class EquipoController extends Controller
{
    public function index(Request $request): Response
    {
        $personas = User::query()
            ->with('roles')
            ->withCount(['conversaciones as abiertas' => fn ($q) => $q->where('estado', EstadoConversacion::Abierta)])
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'nombre' => $u->name,
                'correo' => $u->email,
                'rol' => $u->getRoleNames()->first() ?? Rol::Agente->value,
                'abiertas' => $u->abiertas,
                'yo' => $u->is($request->user()),
                'ausente' => (bool) $u->ausente,
                'foto' => $u->avatar,
            ]);

        return Inertia::render('settings/equipo', [
            'personas' => $personas,
            'reparto' => Reparto::activo(),
            'roles' => collect(Rol::cases())->map(fn (Rol $r) => ['value' => $r->value, 'label' => $r->nombre()]),
        ]);
    }

    /** Prende o apaga el reparto automático de las conversaciones nuevas. */
    public function reparto(Request $request): RedirectResponse
    {
        $activo = $request->validate(['activo' => ['required', 'boolean']])['activo'];
        Ajuste::guardar(Reparto::AJUSTE, (bool) $activo);

        return back()->with('estado', $activo ? 'Las conversaciones nuevas se reparten solas.' : 'Las conversaciones nuevas llegan sin asignar.');
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:80'],
            'correo' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'rol' => ['required', Rule::enum(Rol::class)],
        ], [
            'correo.unique' => 'Esa persona ya está en el equipo.',
        ], ['nombre' => 'nombre', 'correo' => 'correo']);

        // Entra con una clave al azar y le llega un correo para elegir la suya.
        $persona = User::create(['name' => $datos['nombre'], 'email' => $datos['correo'], 'password' => Str::password(32)]);
        $persona->assignRole($datos['rol']);
        Password::sendResetLink(['email' => $persona->email]);

        return back()->with('estado', "Sumaste a {$persona->name}. Le llegó un correo para elegir su contraseña.");
    }

    public function update(Request $request, User $persona): RedirectResponse
    {
        $rol = $request->validate(['rol' => ['required', Rule::enum(Rol::class)]])['rol'];
        abort_if($rol !== Rol::Admin->value && $this->ultimoAdmin($persona), 422, 'El equipo necesita al menos un administrador.');

        $persona->syncRoles([$rol]);

        return back();
    }

    public function destroy(Request $request, User $persona): RedirectResponse
    {
        abort_if($persona->is($request->user()), 422, 'No puedes sacarte a ti.');
        abort_if($this->ultimoAdmin($persona), 422, 'El equipo necesita al menos un administrador.');

        // Sus conversaciones quedan sin asignar (la llave hace nullOnDelete).
        $persona->delete();

        return back()->with('estado', "{$persona->name} ya no está en el equipo.");
    }

    private function ultimoAdmin(User $persona): bool
    {
        return $persona->hasRole(Rol::Admin->value) && User::role(Rol::Admin->value)->count() === 1;
    }
}
