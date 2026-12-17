<?php

namespace App\Http\Controllers\Reservas;

use App\Enums\Rol;
use App\Http\Controllers\Controller;
use App\Jobs\AjustarCobro;
use App\Models\Bitacora;
use App\Models\GrupoProfesional;
use App\Models\JornadaEspecial;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\User;
use App\Support\JornadasEspeciales;
use App\Support\Plan;
use App\Support\Semana;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Reservas › Profesionales: quién atiende, en qué grupo está y en qué horario. */
class ProfesionalController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('reservas/profesionales', [
            // `foto`: la que se le subió o la de perfil de quien está vinculado; sin ninguna, la vista usa un dibujo.
            'profesionales' => Profesional::query()
                ->with(['usuario', 'grupo', 'jornadas' => fn ($q) => JornadasEspeciales::proximas($q)])
                ->orderBy('orden')->orderBy('nombre')
                ->get()
                ->map(fn (Profesional $p) => [
                    ...$p->only(['id', 'user_id', 'nombre', 'correo', 'telefono', 'cargo', 'descripcion', 'grupo_id', 'local_id', 'activo', 'en_linea', 'horario']),
                    'grupo' => $p->grupo?->nombre,
                    'foto' => $p->foto_url,
                    'foto_propia' => (bool) $p->foto,
                    'dibujo' => $p->dibujo,
                    // Solo las de hoy en adelante: las pasadas ya no cambian nada.
                    'jornadas' => $p->jornadas->map(JornadasEspeciales::vista(...)),
                ]),
            'grupos' => GrupoProfesional::query()->orderBy('nombre')->get(['id', 'nombre', 'local_id']),
            // Con su horario, para que el editor no deje atender cuando el local está cerrado.
            'locales' => Local::query()->orderBy('nombre')->get(['id', 'nombre', 'horario']),
            // Para vincular a alguien del equipo (así sus reservas le llegan a su agenda).
            'equipo' => User::query()->delEquipo()->orderBy('name')->get(['id', 'name', 'email'])
                ->map(fn (User $u) => ['id' => $u->id, 'nombre' => $u->name, 'correo' => $u->email, 'foto' => $u->avatar]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $p = Profesional::create([
            ...$this->validados($request),
            'foto' => $request->file('foto')?->store('profesionales', 'public'),
            'orden' => (int) Profesional::query()->max('orden') + 1,
        ]);

        return back()->with('estado', "{$p->nombre} quedó en tu equipo de reservas.");
    }

    public function update(Request $request, Profesional $profesional): RedirectResponse
    {
        $datos = $this->validados($request);
        // Una foto nueva reemplaza a la anterior; `quitar_foto` la borra y vuelve a la de perfil o al dibujo.
        if ($request->hasFile('foto') || $request->boolean('quitar_foto')) {
            if ($profesional->foto) {
                Storage::disk('public')->delete($profesional->foto);
            }
            $datos['foto'] = $request->file('foto')?->store('profesionales', 'public');
        }
        $profesional->update($datos);

        return back()->with('estado', "{$profesional->nombre} quedó guardado.");
    }

    /** Activa o desactiva: el inactivo no recibe reservas, pero se guarda con su horario. */
    public function estado(Request $request, Profesional $profesional): RedirectResponse
    {
        $profesional->update(['activo' => $request->boolean('activo')]);

        return back()->with('estado', $profesional->activo ? "{$profesional->nombre} está activo." : "{$profesional->nombre} quedó inactivo.");
    }

    /** Habilita (o reemplaza) un día especial: con otras horas o sin atender. */
    public function jornada(Request $request, Profesional $profesional): RedirectResponse
    {
        $j = JornadasEspeciales::guardar($profesional->jornadas(), $request);

        return back()->with('estado', $j['atiende'] ? "{$profesional->nombre} atiende el {$j['dia']} de {$j['desde']} a {$j['hasta']}." : "{$profesional->nombre} no atiende el {$j['dia']}.");
    }

    public function quitarJornada(Profesional $profesional, JornadaEspecial $jornada): RedirectResponse
    {
        $jornada->delete();

        return back()->with('estado', 'El día vuelve a su horario de siempre.');
    }

    public function destroy(Profesional $profesional): RedirectResponse
    {
        if ($profesional->foto) {
            Storage::disk('public')->delete($profesional->foto);
        }
        $profesional->delete();

        return back()->with('estado', "{$profesional->nombre} salió de Profesionales.");
    }

    /** @return array<string, mixed> */
    private function validados(Request $request): array
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'correo' => ['nullable', 'email', 'max:255'],
            'telefono' => ['nullable', 'string', 'max:40'],
            'cargo' => ['nullable', 'string', 'max:80'],
            'descripcion' => ['nullable', 'string', 'max:500'],
            'en_linea' => ['boolean'],
            'crear_usuario' => ['boolean'],
            'correo_usuario' => ['nullable', 'required_if_accepted:crear_usuario', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'grupo_id' => ['nullable', 'integer', Rule::in(GrupoProfesional::query()->pluck('id')->all())],
            'user_id' => ['nullable', 'integer', Rule::in(User::query()->delEquipo()->pluck('id')->all())],
            'activo' => ['boolean'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'quitar_foto' => ['boolean'],
            'dibujo' => ['nullable', 'integer', 'between:1,15'],
            'local_id' => ['nullable', 'integer', Rule::in(Local::query()->pluck('id')->all())],
            ...Semana::reglas(),
        ], [
            'nombre.required' => 'Ponle nombre.',
            'correo.email' => 'Escribe el correo como nombre@empresa.cl.',
            'user_id.exists' => 'Esa persona no está en tu equipo.',
            'foto.image' => 'Tiene que ser una imagen.',
            'foto.mimes' => 'Sube un JPG, PNG o WebP.',
            'foto.max' => 'La foto pesa más de 2 MB.',
            'correo_usuario.required_if_accepted' => 'Escribe el correo con que va a entrar.',
            'correo_usuario.email' => 'Escribe el correo como nombre@empresa.cl.',
            'correo_usuario.unique' => 'Ese correo ya tiene usuario en Orbe: elígelo en la lista.',
        ]);

        $horario = Semana::limpia($datos['horario']);
        // Sin elegir (la empresa tiene un solo local), queda en el primero.
        $local = isset($datos['local_id']) ? Local::query()->find($datos['local_id']) : Local::query()->orderBy('id')->first();
        if ($local) {
            Semana::dentroDe($horario, $local->horario, $local->nombre);
        }

        return [
            'nombre' => trim($datos['nombre']),
            'correo' => $datos['correo'] ?? null,
            'telefono' => $datos['telefono'] ?? null,
            'cargo' => filled($datos['cargo'] ?? null) ? trim($datos['cargo']) : null,
            'descripcion' => filled($datos['descripcion'] ?? null) ? trim($datos['descripcion']) : null,
            'en_linea' => $datos['en_linea'] ?? true,
            'dibujo' => $datos['dibujo'] ?? null,
            'grupo_id' => $datos['grupo_id'] ?? null,
            'local_id' => $local?->id,
            'user_id' => ($datos['crear_usuario'] ?? false) ? $this->crearUsuario(trim($datos['nombre']), $datos['correo_usuario']) : ($datos['user_id'] ?? null),
            'activo' => $datos['activo'] ?? true,
            'horario' => $horario,
        ];
    }

    /**
     * Le crea su usuario (agente) para que vea su propia agenda, igual que al sumar a alguien en Ajustes › Equipo:
     * entra con una clave al azar y le llega un correo para elegir la suya.
     */
    private function crearUsuario(string $nombre, string $correo): int
    {
        if (Plan::lleno('usuarios')) {
            throw ValidationException::withMessages(['correo_usuario' => Plan::avisoDeLimite('usuarios')]);
        }

        $persona = User::create(['name' => $nombre, 'email' => $correo, 'password' => Str::password(32)]);
        $persona->assignRole(Rol::Agente->value);
        Password::sendResetLink(['email' => $persona->email]);
        AjustarCobro::dispatch();
        Bitacora::anotar('equipo.sumar', "Sumó a {$persona->name} como agente desde Profesionales", ['correo' => $persona->email]);

        return $persona->id;
    }
}
