<?php

namespace App\Support;

use App\Enums\AutorMensaje;
use App\Enums\EstadoConversacion;
use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * Los números de la barra lateral: cuántas conversaciones abiertas tienen mensajes sin leer en cada lugar
 * (Mi bandeja, Todas, Menciones, Sin atender y cada canal). Son los mismos filtros que la bandeja.
 */
class PorLeer
{
    /** @return array{mias: int, todas: int, menciones: int, sinAtender: int, whatsapp: int, web: int} */
    public static function para(User $usuario): array
    {
        $base = fn (): Builder => Conversacion::query()->where('estado', EstadoConversacion::Abierta)->where('no_leidos', '>', 0);

        $fila = $base()
            ->selectRaw('count(*) as todas')
            ->selectRaw('coalesce(sum(user_id = ?), 0) as mias', [$usuario->id])
            ->selectRaw("coalesce(sum(canal = 'whatsapp'), 0) as whatsapp")
            ->selectRaw("coalesce(sum(canal = 'web'), 0) as web")
            ->toBase()->first();

        return [
            'mias' => (int) ($fila->mias ?? 0),
            'todas' => (int) ($fila->todas ?? 0),
            'menciones' => $base()->whereHas('mensajes.mencionados', fn (Builder $u) => $u->whereKey($usuario->id))->count(),
            'sinAtender' => $base()->whereHas('ultimoMensaje', fn (Builder $m) => $m->where('autor', AutorMensaje::Contacto))->count(),
            'whatsapp' => (int) ($fila->whatsapp ?? 0),
            'web' => (int) ($fila->web ?? 0),
        ];
    }
}
