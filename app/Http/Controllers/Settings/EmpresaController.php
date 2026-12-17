<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\BienvenidaController;
use App\Http\Controllers\Controller;
use App\Models\Ajuste;
use App\Support\EmpresaActual;
use App\Support\Plan;
use App\Support\Reservas;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Ajustes › Empresa: lo básico del negocio. El sitio, el rubro y el tamaño son los mismos de la bienvenida. */
class EmpresaController extends Controller
{
    public function edit(EmpresaActual $actual): Response
    {
        $guardado = BienvenidaController::empresa();
        $empresa = $actual->empresa();

        // `datos` y no `empresa`: ese nombre ya lo comparte HandleInertiaRequests (con el id de los canales en vivo).
        return Inertia::render('settings/empresa', [
            'datos' => [
                'nombre' => $empresa->nombre ?? '',
                'logo' => $empresa?->logo_url,
                'slug' => $empresa->slug ?? '',
                'sitio' => $guardado['sitio'] ?? '',
                'descripcion' => $guardado['descripcion'] ?? '',
                'rubro' => $guardado['perfil']['rubro'] ?? null,
                'tamano' => $guardado['perfil']['tamano'] ?? null,
            ],
            // Lo que va antes del slug en «Dirección de tu chat».
            'baseChat' => url('/c').'/',
            // Lo que se prende aparte. Reservas pide un plan con agenda.
            'modulos' => ['reservas' => ['activo' => Reservas::activo(), 'permitido' => Plan::permite('agenda'), 'desde' => Plan::desde('agenda')]],
        ]);
    }

    public function update(Request $request, EmpresaActual $actual): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'min:3', 'max:40', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('empresas', 'slug')->ignore($actual->id())],
            'sitio' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?([\pL\pN-]+\.)+[\pL]{2,}(\/\S*)?$/u'],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'rubro' => ['nullable', Rule::in(BienvenidaController::PERFIL['rubro'])],
            'tamano' => ['nullable', Rule::in(BienvenidaController::PERFIL['tamano'])],
        ], [
            'nombre.required' => 'Ponle nombre a tu empresa.',
            'slug.required' => 'Elige la dirección de tu chat.',
            'slug.min' => 'Usa al menos 3 letras.',
            'slug.regex' => 'Sólo minúsculas, números y guiones, como ferreteria-sur.',
            'slug.unique' => 'Esa dirección ya la usa otra empresa.',
            'sitio.regex' => 'Escribe el sitio como tuempresa.cl.',
        ]);

        $actual->empresa()?->update(['nombre' => $datos['nombre'], 'slug' => $datos['slug']]);

        $guardado = BienvenidaController::empresa();
        Ajuste::guardar(BienvenidaController::AJUSTE, [
            ...$guardado,
            'nombre' => $datos['nombre'],
            'sitio' => $datos['sitio'] ?? null,
            'descripcion' => $datos['descripcion'] ?? null,
            'perfil' => [...($guardado['perfil'] ?? []), 'rubro' => $datos['rubro'] ?? null, 'tamano' => $datos['tamano'] ?? null],
        ]);

        return back();
    }

    /** Prende o apaga un módulo. */
    public function modulos(Request $request): RedirectResponse
    {
        $datos = $request->validate(['reservas' => ['required', 'boolean']]);
        if ($datos['reservas'] && ! Plan::permite('agenda')) {
            return back()->withErrors(['reservas' => 'Reservas es del plan '.Plan::desde('agenda').'.']);
        }
        Reservas::activar($datos['reservas'], $request->user());

        return back()->with('estado', $datos['reservas'] ? 'Reservas quedó prendido.' : 'Reservas quedó apagado.');
    }

    /** Sube o cambia el logo (y borra el anterior). */
    public function logo(Request $request, EmpresaActual $actual): RedirectResponse
    {
        $request->validate([
            'logo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp,svg', 'max:2048'],
        ], [
            'logo.image' => 'Tiene que ser una imagen.',
            'logo.mimes' => 'Sube un PNG, JPG, WebP o SVG.',
            'logo.max' => 'El logo pesa más de 2 MB.',
        ]);

        $empresa = $actual->empresa();
        abort_unless($empresa !== null, 404);
        $anterior = $empresa->logo;
        $empresa->update(['logo' => $request->file('logo')?->store('logos', 'public')]);
        if ($anterior) {
            Storage::disk('public')->delete($anterior);
        }

        return back();
    }

    public function quitarLogo(EmpresaActual $actual): RedirectResponse
    {
        $empresa = $actual->empresa();
        if ($empresa?->logo) {
            Storage::disk('public')->delete($empresa->logo);
            $empresa->update(['logo' => null]);
        }

        return back();
    }
}
