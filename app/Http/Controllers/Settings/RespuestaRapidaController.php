<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\RespuestaRapida;
use App\Support\Plan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Las respuestas que el equipo inserta con «/atajo» en la bandeja. Cualquiera del equipo las edita. */
class RespuestaRapidaController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('settings/respuestas', [
            'respuestas' => RespuestaRapida::query()->orderBy('atajo')->get(['id', 'atajo', 'texto']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validados($request);
        if (Plan::lleno('respuestas_rapidas')) {
            return back()->withErrors(['atajo' => Plan::avisoDeLimite('respuestas_rapidas')]);
        }
        $r = RespuestaRapida::create($datos);

        return back()->with('estado', "Respuesta «/{$r->atajo}» creada.");
    }

    public function update(Request $request, RespuestaRapida $respuesta): RedirectResponse
    {
        $respuesta->update($this->validados($request, $respuesta));

        return back()->with('estado', "Respuesta «/{$respuesta->atajo}» guardada.");
    }

    public function destroy(RespuestaRapida $respuesta): RedirectResponse
    {
        $respuesta->delete();

        return back()->with('estado', "Respuesta «/{$respuesta->atajo}» eliminada.");
    }

    /** @return array{atajo: string, texto: string} */
    private function validados(Request $request, ?RespuestaRapida $actual = null): array
    {
        // El atajo se escribe sin la barra y en minúsculas: «/Saludo» queda «saludo».
        $request->merge(['atajo' => mb_strtolower(ltrim(trim((string) $request->input('atajo')), '/'))]);

        /** @var array{atajo: string, texto: string} $datos */
        $datos = $request->validate([
            'atajo' => ['required', 'string', 'max:40', 'regex:/^[a-z0-9ñ_-]+$/u', Rule::unique('respuestas_rapidas', 'atajo')->ignore($actual)],
            'texto' => ['required', 'string', 'max:2000'],
        ], [
            'atajo.regex' => 'Usa solo letras, números, guion o guion bajo, sin espacios.',
            'atajo.unique' => 'Ya hay una respuesta con ese atajo.',
        ]);

        return ['atajo' => $datos['atajo'], 'texto' => trim($datos['texto'])];
    }
}
