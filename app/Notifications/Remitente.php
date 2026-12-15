<?php

namespace App\Notifications;

use App\Models\Ajuste;
use Illuminate\Notifications\Messages\MailMessage;

/** El nombre y la dirección de respuesta de los correos que manda nuevo-crm (Ajustes > Canales > Correo). */
class Remitente
{
    public const AJUSTE = 'correo.remitente';

    /** @return array{nombre: string, responder_a: string|null} */
    public static function leer(): array
    {
        $guardado = (array) Ajuste::leer(self::AJUSTE, []);

        return [
            'nombre' => (string) ($guardado['nombre'] ?? config('app.name')),
            'responder_a' => isset($guardado['responder_a']) ? (string) $guardado['responder_a'] : null,
        ];
    }

    public static function aplicar(MailMessage $correo): MailMessage
    {
        $remitente = self::leer();
        $correo->from((string) config('mail.from.address'), $remitente['nombre']);

        return $remitente['responder_a'] ? $correo->replyTo($remitente['responder_a']) : $correo;
    }
}
