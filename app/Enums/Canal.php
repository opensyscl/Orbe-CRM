<?php

namespace App\Enums;

enum Canal: string
{
    case WhatsApp = 'whatsapp';
    case Web = 'web';

    public function nombre(): string
    {
        return match ($this) {
            self::WhatsApp => 'WhatsApp',
            self::Web => 'Web',
        };
    }
}
