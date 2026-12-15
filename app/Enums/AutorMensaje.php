<?php

namespace App\Enums;

enum AutorMensaje: string
{
    case Contacto = 'contacto';
    case Agente = 'agente';
    case Bot = 'bot';
}
