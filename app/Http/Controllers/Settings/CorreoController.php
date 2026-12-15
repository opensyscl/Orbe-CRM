<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Ajuste;
use App\Models\DireccionCorreo;
use App\Models\User;
use App\Notifications\Remitente;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Ajustes > Canales > Correo electrónico: las direcciones de soporte, el remitente de los correos
// que manda nuevo-crm y los avisos por correo de cada persona.
class CorreoController extends Controller
{
    /** @return array<string, mixed> Lo que muestra la página del canal. */
    public static function datos(User $usuario): array
    {
        $direcciones = DireccionCorreo::query()->orderBy('direccion')->get();

        return [
            'direcciones' => $direcciones->map(fn (DireccionCorreo $d) => [
                'id' => $d->id,
                'direccion' => $d->direccion,
                'nombre' => $d->nombre,
                'entrada' => $d->entrada(),
                'recibido' => $d->recibido_at?->toIso8601String(),
            ])->values(),
            'remitente' => Remitente::leer(),
            'avisos' => $usuario->avisos(),
        ];
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'direccion' => ['required', 'email:rfc', 'max:191', Rule::unique('direcciones_correo', 'direccion')],
            'nombre' => ['nullable', 'string', 'max:80'],
        ], [
            'direccion.unique' => 'Esa dirección ya está agregada.',
        ]);

        DireccionCorreo::create(['direccion' => mb_strtolower($datos['direccion']), 'nombre' => $datos['nombre'] ?? null]);

        return back();
    }

    public function destroy(DireccionCorreo $direccion): RedirectResponse
    {
        $direccion->delete();

        return back();
    }

    public function remitente(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:80'],
            'responder_a' => ['nullable', 'email:rfc', 'max:191'],
        ]);

        Ajuste::guardar(Remitente::AJUSTE, ['nombre' => trim($datos['nombre']), 'responder_a' => $datos['responder_a'] ?: null]);

        return back();
    }

    /** Cada uno prende o apaga sus propios avisos. */
    public function avisos(Request $request): RedirectResponse
    {
        $reglas = collect(User::AVISOS)->mapWithKeys(fn ($_, string $aviso) => [$aviso => ['required', 'boolean']])->all();
        $usuario = $request->user();
        abort_unless($usuario instanceof User, 403);

        $usuario->forceFill(['avisos_correo' => array_map('boolval', $request->validate($reglas))])->save();

        return back();
    }
}
