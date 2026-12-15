<?php

/*
 * Quién cobra (el dueño del producto) y cómo se arman las facturas de cobro de los planes. Los precios traen el IVA
 * incluido: el neto sale de dividir por (1 + iva).
 */
return [

    'iva' => 0.19,

    // Días que tiene el cliente para pagar una factura desde que se le emite.
    'dias_para_pagar' => (int) env('FACTURA_DIAS_PARA_PAGAR', 10),

    // Recordatorios: uno estos días antes de vencer y, ya vencida, uno cada `recordar_cada` días (hasta `recordar_maximo`).
    'recordar_dias_antes' => (int) env('FACTURA_RECORDAR_DIAS_ANTES', 3),
    'recordar_cada' => (int) env('FACTURA_RECORDAR_CADA', 7),
    'recordar_maximo' => (int) env('FACTURA_RECORDAR_MAXIMO', 4),

    // Días con una factura vencida antes de suspender la empresa. 0: nunca se suspende sola.
    'suspender_tras_dias' => (int) env('FACTURA_SUSPENDER_TRAS_DIAS', 0),

    'emisor' => [
        'razon_social' => env('FACTURA_RAZON_SOCIAL', env('APP_NAME', 'nuevo-crm')),
        'rut' => env('FACTURA_RUT'),
        'giro' => env('FACTURA_GIRO', 'Servicios de software'),
        'direccion' => env('FACTURA_DIRECCION'),
        'correo' => env('FACTURA_CORREO', env('MAIL_FROM_ADDRESS')),
    ],

    // Cómo se paga una factura por transferencia. Va en el PDF y en el correo. Las líneas se separan con «|».
    'datos_pago' => array_values(array_filter(explode('|', (string) env('FACTURA_DATOS_PAGO', '')))),

];
