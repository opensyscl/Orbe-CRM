<?php

namespace App\Http\Controllers;

use App\Models\Conversacion;
use App\Models\Mensaje;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** El buscador (Ctrl K): conversaciones por nombre, correo o teléfono del contacto, o por lo que se escribió. */
class BuscarController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $texto = trim((string) $request->query('q'));
        if (mb_strlen($texto) < 2) {
            return response()->json(['resultados' => []]);
        }

        $patron = '%'.addcslashes($texto, '\\%_').'%';

        $conversaciones = Conversacion::query()
            ->where(fn (Builder $q) => $q
                ->whereHas('contacto', fn (Builder $c) => $c
                    ->where('nombre', 'like', $patron)
                    ->orWhere('correo', 'like', $patron)
                    ->orWhere('telefono', 'like', $patron)
                    ->orWhere('empresa', 'like', $patron))
                ->orWhereHas('mensajes', fn (Builder $m) => $m->where('cuerpo', 'like', $patron)))
            ->with(['contacto', 'mensajes' => fn ($m) => $m->where('cuerpo', 'like', $patron)->latest('id')->limit(1)])
            ->latest('ultimo_mensaje_at')
            ->limit(8)
            ->get();

        return response()->json([
            'resultados' => $conversaciones->map(function (Conversacion $c) use ($texto) {
                /** @var Mensaje|null $mensaje */
                $mensaje = $c->mensajes->first();

                return [
                    'id' => $c->id,
                    'contacto' => $c->contacto->nombre,
                    'canal' => $c->canal->value,
                    'estado' => $c->estado->value,
                    'fragmento' => $mensaje ? $this->fragmento($mensaje->cuerpo, $texto) : ($c->contacto->correo ?? $c->contacto->telefono),
                ];
            })->values(),
        ]);
    }

    /** El pedazo del mensaje alrededor de lo buscado. */
    private function fragmento(string $cuerpo, string $texto): string
    {
        $donde = mb_stripos($cuerpo, $texto);
        if ($donde === false || $donde < 30) {
            return Str::limit($cuerpo, 90);
        }

        return '…'.Str::limit(mb_substr($cuerpo, $donde - 25), 85);
    }
}
