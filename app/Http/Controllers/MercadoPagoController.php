<?php

namespace App\Http\Controllers;

use App\Support\MercadoPago;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Los avisos de Mercado Pago sobre las suscripciones y sus cobros. */
class MercadoPagoController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless(MercadoPago::firmaValida($request), 401);

        $tipo = (string) ($request->input('type') ?? $request->query('type', ''));
        $id = (string) ($request->input('data.id') ?? $request->query('data_id', ''));
        if ($id === '') {
            return response()->json(['ok' => true]);
        }

        try {
            if ($tipo === 'subscription_preapproval') {
                MercadoPago::sincronizar($id);
            } elseif ($tipo === 'subscription_authorized_payment') {
                // Tras un cobro cambia la fecha del próximo (o se pausa si falló): se relee la suscripción.
                $preapproval = MercadoPago::registrarCobro($id)?->suscripcion?->mp_preapproval_id;
                if ($preapproval) {
                    MercadoPago::sincronizar($preapproval);
                }
            }
        } catch (Throwable $e) {
            // Con un error, MP vuelve a avisar más tarde.
            Log::warning('Aviso de Mercado Pago sin procesar', ['tipo' => $tipo, 'id' => $id, 'error' => $e->getMessage()]);

            return response()->json(['ok' => false], 500);
        }

        return response()->json(['ok' => true]);
    }
}
