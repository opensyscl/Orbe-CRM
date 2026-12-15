<?php

namespace App\Enums;

enum EstadoConversacion: string
{
    case Abierta = 'abierta';
    case Pendiente = 'pendiente';
    case Resuelta = 'resuelta';
    case Pospuesta = 'pospuesta';
}
