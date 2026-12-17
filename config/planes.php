<?php

/*
 * Los planes que se venden. Montos en pesos chilenos por usuario al mes, IVA incluido; `anual` es lo que sale cada mes
 * pagando el año completo. La landing lee los precios de aquí. `null` en un límite: sin tope.
 */
return [

    // El plan de una instalación sin suscripción (o con la suscripción vencida).
    'inicial' => env('PLAN_INICIAL', 'gratis'),

    // Días que se sigue usando el plan si un cobro falla, mientras Mercado Pago reintenta.
    'gracia' => 3,

    'planes' => [
        'gratis' => [
            'nombre' => 'Gratis',
            'mensual' => 0,
            'anual' => 0,
            'limites' => ['usuarios' => 2, 'documentos' => 0, 'respuestas_agente' => 0, 'respuestas_rapidas' => 10, 'locales' => 1],
            'funciones' => [],
        ],
        'pyme' => [
            'nombre' => 'Pyme',
            'mensual' => 9990,
            'anual' => 8490,
            'limites' => ['usuarios' => 10, 'documentos' => 50, 'respuestas_agente' => 1000, 'respuestas_rapidas' => null, 'locales' => 1],
            'funciones' => ['agente', 'conocimiento', 'ventas', 'agenda'],
        ],
        'negocio' => [
            'nombre' => 'Negocio',
            'mensual' => 19990,
            'anual' => 16990,
            'limites' => ['usuarios' => 30, 'documentos' => null, 'respuestas_agente' => 5000, 'respuestas_rapidas' => null, 'locales' => 5],
            'funciones' => ['agente', 'conocimiento', 'ventas', 'agenda', 'reparto', 'informes', 'canales_sociales'],
        ],
        // Se cotiza: lo activa el super admin desde el panel (o `php artisan plan:asignar <empresa> empresa`).
        'empresa' => [
            'nombre' => 'Empresa',
            'mensual' => null,
            'anual' => null,
            'limites' => ['usuarios' => null, 'documentos' => null, 'respuestas_agente' => null, 'respuestas_rapidas' => null, 'locales' => null],
            'funciones' => ['agente', 'conocimiento', 'ventas', 'agenda', 'reparto', 'informes', 'canales_sociales'],
        ],
    ],

];
