<?php

namespace App\Http\Controllers\Reservas;

use App\Http\Controllers\Controller;
use App\Models\Local;
use App\Models\Recurso;
use App\Support\EmpresaActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Reservas › Recursos: los boxes, camillas o sillones que hacen falta para atender, y qué servicios los usan. */
class RecursoController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('reservas/recursos', [
            'recursos' => Recurso::query()->with('servicios:id,nombre')->orderBy('nombre')->get()
                ->map(fn (Recurso $r) => [...$r->only(['id', 'nombre', 'local_id', 'cantidad', 'activo']), 'servicios' => $r->servicios->pluck('nombre')]),
            'locales' => Local::query()->orderBy('nombre')->get(['id', 'nombre']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $recurso = Recurso::create($this->validados($request));

        return back()->with('estado', "{$recurso->nombre} quedó en tus recursos.");
    }

    public function update(Request $request, Recurso $recurso): RedirectResponse
    {
        $recurso->update($this->validados($request, $recurso));

        return back()->with('estado', "{$recurso->nombre} quedó guardado.");
    }

    public function estado(Request $request, Recurso $recurso): RedirectResponse
    {
        $recurso->update(['activo' => $request->boolean('activo')]);

        return back()->with('estado', $recurso->activo ? "{$recurso->nombre} está activo." : "{$recurso->nombre} quedó inactivo.");
    }

    /** Los servicios que lo usaban dejan de pedirlo. */
    public function destroy(Recurso $recurso): RedirectResponse
    {
        $recurso->delete();

        return back()->with('estado', "{$recurso->nombre} salió de tus recursos.");
    }

    /** @return array<string, mixed> */
    private function validados(Request $request, ?Recurso $recurso = null): array
    {
        $empresa = app(EmpresaActual::class)->id();
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:80',
                Rule::unique('recursos', 'nombre')->where('empresa_id', $empresa)->where('local_id', $request->input('local_id'))->ignore($recurso?->id)],
            'local_id' => ['nullable', 'integer', Rule::exists('locales', 'id')->where('empresa_id', $empresa)],
            'cantidad' => ['required', 'integer', 'min:1', 'max:100'],
        ], [
            'nombre.required' => 'Ponle nombre al recurso.',
            'nombre.unique' => 'Ya tienes un recurso con ese nombre en ese local.',
            'cantidad.required' => 'Pon cuántos tienes.',
            'cantidad.min' => 'Tienes al menos 1.',
        ]);

        return ['nombre' => trim($datos['nombre']), 'local_id' => $datos['local_id'] ?? null, 'cantidad' => (int) $datos['cantidad']];
    }
}
