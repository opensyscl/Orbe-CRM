<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Metricas;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Informes de la bandeja: lo que entró, lo que se resolvió y cuánto se tardó, por canal, persona y etiqueta. */
class InformesController extends Controller
{
    private const RANGOS = [7, 30, 90];

    public function __invoke(Request $request): Response
    {
        $dias = in_array($request->integer('dias'), self::RANGOS, true) ? $request->integer('dias') : 30;

        /** @var array<int, string> $equipo */
        $equipo = User::query()->orderBy('name')->pluck('name', 'id')->all();

        return Inertia::render('informes', ['rango' => $dias] + (new Metricas($dias))->informe($equipo));
    }
}
