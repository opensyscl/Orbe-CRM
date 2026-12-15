<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Anuncio;
use App\Models\Bitacora;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Avisos para todos los clientes: salen como franja arriba de la app mientras estén activos y en fecha. */
class AnunciosController extends Controller
{
    public function index(): Response
    {
        $visibles = Anuncio::query()->visibles()->pluck('id')->all();

        return Inertia::render('superadmin/anuncios', [
            'anuncios' => Anuncio::query()->latest('id')->get()->map(fn (Anuncio $a) => [
                'id' => $a->id,
                'titulo' => $a->titulo,
                'cuerpo' => $a->cuerpo,
                'tono' => $a->tono,
                'link' => $a->link,
                'activo' => $a->activo,
                'desde' => $a->desde?->toDateString(),
                'hasta' => $a->hasta?->toDateString(),
                'visible' => in_array($a->id, $visibles, true),
            ]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $anuncio = Anuncio::query()->create($this->validar($request) + ['activo' => true]);
        Bitacora::anotar('superadmin.anuncio', "Publicó el anuncio «{$anuncio->titulo}»");

        return back()->with('estado', 'Publicaste el anuncio.');
    }

    public function update(Request $request, Anuncio $anuncio): RedirectResponse
    {
        if ($request->has('activo') && count($request->all()) === 1) {
            $anuncio->update(['activo' => $request->boolean('activo')]);

            return back()->with('estado', $anuncio->activo ? 'El anuncio volvió a salir.' : 'Ocultaste el anuncio.');
        }
        $anuncio->update($this->validar($request));

        return back()->with('estado', 'Guardaste el anuncio.');
    }

    public function destroy(Anuncio $anuncio): RedirectResponse
    {
        $anuncio->delete();
        Bitacora::anotar('superadmin.anuncio', "Borró el anuncio «{$anuncio->titulo}»");

        return back()->with('estado', 'Borraste el anuncio.');
    }

    /** @return array<string, mixed> */
    private function validar(Request $request): array
    {
        return $request->validate([
            'titulo' => ['required', 'string', 'max:120'],
            'cuerpo' => ['nullable', 'string', 'max:500'],
            'tono' => ['required', Rule::in(['info', 'success', 'warning', 'danger'])],
            'link' => ['nullable', 'url', 'max:255'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
        ]);
    }
}
