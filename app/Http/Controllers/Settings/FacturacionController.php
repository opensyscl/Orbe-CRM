<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\Factura;
use App\Rules\Rut;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Los datos tributarios de la empresa y la descarga de sus facturas. */
class FacturacionController extends Controller
{
    public function datos(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'razon_social' => ['required', 'string', 'max:150'],
            'rut' => ['required', 'string', 'max:15', new Rut],
            'giro' => ['nullable', 'string', 'max:150'],
            'direccion' => ['nullable', 'string', 'max:200'],
            'comuna' => ['nullable', 'string', 'max:80'],
            'correo_facturacion' => ['nullable', 'email', 'max:255'],
        ], [], ['razon_social' => 'razón social', 'correo_facturacion' => 'correo de facturación']);
        $datos['rut'] = Rut::normalizar($datos['rut']);

        $empresa = app(EmpresaActual::class)->empresa();
        abort_unless($empresa, 404);
        $empresa->update($datos);
        Bitacora::anotar('plan.facturacion', 'Cambió los datos de facturación', ['rut' => $datos['rut']]);

        return back()->with('estado', 'Guardaste los datos de facturación. Las próximas facturas salen con ellos.');
    }

    /** El PDF de una factura de esta empresa (el filtro de empresa deja fuera los de otras: 404). */
    public function pdf(Factura $factura): Response
    {
        return Facturador::pdf($factura)->download($factura->archivo());
    }
}
