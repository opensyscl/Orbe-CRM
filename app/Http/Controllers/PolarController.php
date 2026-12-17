<?php

namespace App\Http\Controllers;

use App\Support\Polar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Los avisos de Polar sobre las suscripciones en dólares y sus cobros. */
class PolarController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless(Polar::firmaValida($request), 401);

        $tipo = (string) $request->input('type', '');
        $datos = (array) $request->input('data', []);
        if (! isset($datos['id'])) {
            return response()->json(['ok' => true]);
        }

        try {
            match (true) {
                str_starts_with($tipo, 'subscription.') => Polar::sincronizar($datos),
                $tipo === 'order.paid' || $tipo === 'order.updated' => Polar::registrarCobro($datos),
                default => null,
            };
        } catch (Throwable $e) {
            // Con un error, Polar vuelve a avisar más tarde.
            Log::warning('Aviso de Polar sin procesar', ['tipo' => $tipo, 'id' => $datos['id'], 'error' => $e->getMessage()]);

            return response()->json(['ok' => false], 500);
        }

        return response()->json(['ok' => true]);
    }
}
