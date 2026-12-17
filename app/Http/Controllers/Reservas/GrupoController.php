<?php

namespace App\Http\Controllers\Reservas;

use App\Http\Controllers\Controller;
use App\Models\GrupoProfesional;
use App\Models\Local;
use App\Models\Profesional;
use App\Support\EmpresaActual;
use App\Support\Plan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Reservas › Profesionales › Grupos personalizados: crear, renombrar, armar y borrar grupos. */
class GrupoController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validados($request);
        $grupo = GrupoProfesional::create(['nombre' => $datos['nombre'], 'local_id' => $datos['local_id']]);
        $this->armar($grupo, $datos['profesionales']);

        return back()->with('estado', "Creaste el grupo {$grupo->nombre}.");
    }

    public function update(Request $request, GrupoProfesional $grupo): RedirectResponse
    {
        $datos = $this->validados($request, $grupo);
        $grupo->update(['nombre' => $datos['nombre'], 'local_id' => $datos['local_id']]);
        $this->armar($grupo, $datos['profesionales']);

        return back()->with('estado', "{$grupo->nombre} quedó guardado.");
    }

    /** Borra el grupo; sus profesionales quedan sin grupo. */
    public function destroy(GrupoProfesional $grupo): RedirectResponse
    {
        $grupo->delete();

        return back()->with('estado', "Borraste el grupo {$grupo->nombre}. Sus profesionales quedaron sin grupo.");
    }

    /**
     * Quedan en el grupo los elegidos (salen del que tenían); los que se desmarcan, quedan sin grupo.
     *
     * @param  list<int>  $ids
     */
    private function armar(GrupoProfesional $grupo, array $ids): void
    {
        Profesional::query()->where('grupo_id', $grupo->id)->whereNotIn('id', $ids)->update(['grupo_id' => null]);
        Profesional::query()->whereIn('id', $ids)->update(['grupo_id' => $grupo->id]);
    }

    /** @return array{nombre: string, local_id: int, profesionales: list<int>} */
    private function validados(Request $request, ?GrupoProfesional $grupo = null): array
    {
        $request->merge(['nombre' => trim((string) $request->input('nombre'))]);
        $datos = $request->validate([
            'nombre' => [
                'required', 'string', 'max:60',
                Rule::unique('grupos_profesionales', 'nombre')->where('empresa_id', app(EmpresaActual::class)->id())->ignore($grupo?->id),
            ],
            // `nuevo` crea el local ahí mismo con `local_nombre`.
            'local_id' => ['required', Rule::in(['nuevo', ...Local::query()->pluck('id')->map(fn ($id) => (string) $id)->all()])],
            'local_nombre' => [
                'nullable', 'required_if:local_id,nuevo', 'string', 'max:80',
                Rule::unique('locales', 'nombre')->where('empresa_id', app(EmpresaActual::class)->id()),
            ],
            'profesionales' => ['array'],
            'profesionales.*' => ['integer', Rule::in(Profesional::query()->pluck('id')->all())],
        ], [
            'nombre.required' => 'Ponle nombre al grupo.',
            'nombre.unique' => 'Ya tienes un grupo con ese nombre.',
            'local_id.required' => 'Elige el local.',
            'local_id.in' => 'Elige uno de tus locales.',
            'local_nombre.required_if' => 'Ponle nombre al local.',
            'local_nombre.unique' => 'Ya tienes un local con ese nombre: elígelo en la lista.',
        ]);

        if ($datos['local_id'] === 'nuevo' && Plan::lleno('locales')) {
            throw ValidationException::withMessages(['local_id' => Plan::avisoDeLimite('locales')]);
        }
        $local = $datos['local_id'] === 'nuevo'
            ? Local::create(['nombre' => trim((string) $datos['local_nombre'])])->id
            : (int) $datos['local_id'];

        return ['nombre' => $datos['nombre'], 'local_id' => $local, 'profesionales' => array_values(array_map('intval', $datos['profesionales'] ?? []))];
    }
}
