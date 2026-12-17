<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI', '/auth/google/callback'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Solo en local: el login viene relleno con el usuario de prueba.
    // El agente IA (bienvenida y respuestas): sin clave, no contesta.
    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
        'model' => env('ANTHROPIC_MODEL', 'claude-sonnet-5-5'),
    ],

    // Cuántos segundos espera el agente antes de contestar, por si el cliente sigue escribiendo.
    'agente' => [
        'espera' => env('AGENTE_ESPERA', 6),
    ],

    // Groq: plan gratis, API compatible con OpenAI. Se usa si no hay clave de Anthropic.
    'groq' => [
        'key' => env('GROQ_API_KEY'),
        'model' => env('GROQ_MODEL', 'openai/gpt-oss-120b'),
        'url' => env('GROQ_URL', 'https://api.groq.com/openai/v1'),
    ],

    // Cobro de los planes: suscripciones de Mercado Pago. La clave secreta firma los avisos del webhook.
    'mercadopago' => [
        'token' => env('MERCADOPAGO_ACCESS_TOKEN'),
        'webhook_secret' => env('MERCADOPAGO_WEBHOOK_SECRET'),
    ],

    // Segunda forma de pago: tarjeta internacional en USD. Los productos (mensual y anual) se crean en Polar.
    'polar' => [
        'token' => env('POLAR_ACCESS_TOKEN'),
        'webhook_secret' => env('POLAR_WEBHOOK_SECRET'),
        'sandbox' => (bool) env('POLAR_SANDBOX', true),
        'productos' => ['mensual' => env('POLAR_PRODUCTO_MENSUAL'), 'anual' => env('POLAR_PRODUCTO_ANUAL')],
        'clp_por_usd' => (float) env('POLAR_CLP_POR_USD', 950),
    ],

    'login_prueba' => [
        'email' => env('NUEVO_CRM_EMAIL', 'ti@wasin.ai'),
        'password' => env('NUEVO_CRM_PASSWORD'),
    ],

    // El canal de correo: los correos de soporte se reenvían a <token>@<dominio_entrada>.
    'correo' => [
        'dominio_entrada' => env('CORREO_DOMINIO_ENTRADA', 'entrada.'.parse_url((string) env('APP_URL', 'http://localhost'), PHP_URL_HOST)),
    ],

];
