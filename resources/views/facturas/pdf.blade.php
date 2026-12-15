@php
    $pesos = fn (int $n) => '$' . number_format($n, 0, ',', '.');
    $r = $factura->receptor;
@endphp
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{{ $factura->titulo() }}</title>
<style>
    @page { margin: 42px 48px; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1d2420; line-height: 1.45; }
    .fila { width: 100%; border-collapse: collapse; }
    .fila td { vertical-align: top; }
    .marca { font-size: 18px; font-weight: bold; color: #0f3b2c; }
    .gris { color: #6b736e; }
    .caja { border: 2px solid #0f3b2c; border-radius: 10px; padding: 12px 16px; text-align: center; width: 230px; }
    .caja .tipo { font-size: 13px; font-weight: bold; color: #0f3b2c; }
    .caja .numero { font-size: 16px; font-weight: bold; margin-top: 4px; }
    .seccion { margin-top: 26px; }
    .titulo { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #6b736e; margin-bottom: 6px; }
    .datos td { padding: 2px 12px 2px 0; }
    .detalle { width: 100%; border-collapse: collapse; margin-top: 8px; }
    .detalle th { text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #6b736e; border-bottom: 1px solid #d9ddd9; padding: 8px 0; }
    .detalle td { border-bottom: 1px solid #eceeec; padding: 10px 0; }
    .derecha { text-align: right; }
    .totales { width: 260px; margin-left: auto; margin-top: 14px; border-collapse: collapse; }
    .totales td { padding: 4px 0; }
    .totales .total td { font-size: 14px; font-weight: bold; border-top: 2px solid #0f3b2c; padding-top: 8px; }
    .anulada { margin-top: 18px; padding: 10px 14px; border-radius: 8px; background: #fbe9e9; color: #9b2c2c; font-weight: bold; }
    .pagada { margin-top: 18px; padding: 10px 14px; border-radius: 8px; background: #e6f4ea; color: #1e6b3a; font-weight: bold; }
    .pagar { margin-top: 22px; padding: 12px 16px; border-radius: 8px; background: #fff6de; border: 1px solid #f0e2b6; }
</style>
</head>
<body>
    <table class="fila">
        <tr>
            <td>
                <div class="marca">{{ $emisor['razon_social'] }}</div>
                @if ($emisor['rut'])<div>RUT {{ $emisor['rut'] }}</div>@endif
                @if ($emisor['giro'])<div class="gris">{{ $emisor['giro'] }}</div>@endif
                @if ($emisor['direccion'])<div class="gris">{{ $emisor['direccion'] }}</div>@endif
                @if ($emisor['correo'])<div class="gris">{{ $emisor['correo'] }}</div>@endif
            </td>
            <td style="text-align:right">
                <div class="caja" style="margin-left:auto">
                    <div class="tipo">FACTURA</div>
                    <div class="numero">N° {{ $factura->folio() }}</div>
                </div>
                <div class="gris" style="margin-top:8px">Emitida el {{ $factura->emitida_at->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}</div>
                @if ($factura->vence_at)<div style="margin-top:2px"><strong>Vence el {{ $factura->vence_at->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}</strong></div>@endif
            </td>
        </tr>
    </table>

    <div class="seccion">
        <div class="titulo">Cliente</div>
        <table class="datos">
            <tr><td class="gris">Razón social</td><td><strong>{{ $r['razon_social'] }}</strong></td></tr>
            @if ($r['rut'])<tr><td class="gris">RUT</td><td>{{ $r['rut'] }}</td></tr>@endif
            @if ($r['giro'])<tr><td class="gris">Giro</td><td>{{ $r['giro'] }}</td></tr>@endif
            @if ($r['direccion'])<tr><td class="gris">Dirección</td><td>{{ $r['direccion'] }}{{ $r['comuna'] ? ', ' . $r['comuna'] : '' }}</td></tr>@endif
            @if ($r['correo'])<tr><td class="gris">Correo</td><td>{{ $r['correo'] }}</td></tr>@endif
        </table>
    </div>

    <div class="seccion">
        <table class="detalle">
            <thead><tr><th>Detalle</th><th class="derecha">Cantidad</th><th class="derecha">Monto neto</th></tr></thead>
            <tbody><tr><td>{{ $factura->concepto }}</td><td class="derecha">1</td><td class="derecha">{{ $pesos($factura->neto) }}</td></tr></tbody>
        </table>
        <table class="totales">
            <tr><td class="gris">Neto</td><td class="derecha">{{ $pesos($factura->neto) }}</td></tr>
            <tr><td class="gris">IVA ({{ $tasa }}%)</td><td class="derecha">{{ $pesos($factura->iva) }}</td></tr>
            <tr class="total"><td>Total</td><td class="derecha">{{ $pesos($factura->total) }}</td></tr>
        </table>
    </div>

    @if ($factura->estado === 'pagada')
        <div class="pagada">PAGADA el {{ $factura->pagada_at?->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}{{ $factura->forma_pago ? ' · ' . $factura->forma_pago : '' }}{{ $factura->pago?->mp_pago_id ? ', operación ' . $factura->pago->mp_pago_id : '' }}</div>
    @elseif ($factura->estado === 'pendiente')
        <div class="pagar">
            <div class="titulo" style="color:#0f3b2c">Cómo pagar</div>
            <div>Paga <strong>{{ $pesos($factura->total) }}</strong> antes del {{ $factura->vence_at?->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}.</div>
            @foreach ($datosPago as $linea)<div>{{ $linea }}</div>@endforeach
            <div class="gris" style="margin-top:4px">Indica «Factura {{ $factura->folio() }}» en el comentario de la transferencia.</div>
        </div>
    @endif

    @if ($factura->estado === 'anulada')
        <div class="anulada">ANULADA el {{ $factura->anulada_at?->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}{{ $factura->motivo_anulacion ? ': ' . $factura->motivo_anulacion : '' }}</div>
    @endif

</body>
</html>
