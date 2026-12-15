import { mensajeRecibido } from '@/lib/sonidos';
import { useCanalDeEmpresa } from '@/hooks/use-canal-de-empresa';
import { useEcho } from '@laravel/echo-react';
import { useRef } from 'react';

/** Entre un sonido y el siguiente: una ráfaga de mensajes suena una sola vez. */
const PAUSA_MS = 1500;

/**
 * Suena «mensaje recibido» cuando un cliente escribe (los cambios sin `porUsuario`), en cualquier página.
 * Lo que manda el equipo no suena.
 */
export function useSonidoDeMensajes() {
    const ultimo = useRef(0);

    const canalEnVivo = useCanalDeEmpresa('bandeja');
    useEcho<{ tipo: string; porUsuario: number | null }>(
        canalEnVivo,
        '.bandeja.cambio',
        (cambio) => {
            if (cambio.tipo !== 'mensaje' || cambio.porUsuario !== null) return;
            const ahora = Date.now();
            if (ahora - ultimo.current < PAUSA_MS) return;
            ultimo.current = ahora;
            mensajeRecibido();
        },
        [],
    );
}
