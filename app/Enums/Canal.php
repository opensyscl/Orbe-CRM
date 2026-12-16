<?php

namespace App\Enums;

enum Canal: string
{
    case WhatsApp = 'whatsapp';
    case Web = 'web';
    // Donde se prueban los agentes: las conversaciones las escribes tú desde el probador.
    case Prueba = 'prueba';

    public function nombre(): string
    {
        return match ($this) {
            self::WhatsApp => 'WhatsApp',
            self::Web => 'Web',
            self::Prueba => 'Prueba',
        };
    }
}
