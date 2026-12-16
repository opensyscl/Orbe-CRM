import { router } from '@inertiajs/react';
import { useCanalDeEmpresa } from '@/hooks/use-canal-de-empresa';
import { useEcho } from '@laravel/echo-react';
import { useEffect, useRef } from 'react';

type Cambio = { conversacionId: number; tipo: 'mensaje' | 'estado' | 'asignacion' | 'datos'; porUsuario: number | null };

/**
 * Escucha `bandeja.cambio` (App\Events\BandejaCambio) y recarga la lista, los conteos y la
 * conversación abierta. Lo que hizo uno mismo ya llegó con la respuesta del formulario.
 * Varios cambios seguidos se juntan en una sola recarga.
 */
export function useBandejaEnVivo(yo: number) {
    const espera = useRef<number | null>(null);

    const canalEnVivo = useCanalDeEmpresa('bandeja');
    useEcho<Cambio>(
        canalEnVivo,
        '.bandeja.cambio',
        (cambio) => {
            if (cambio.porUsuario === yo) return;
            if (espera.current !== null) window.clearTimeout(espera.current);
            espera.current = window.setTimeout(() => {
                espera.current = null;
                router.reload({ only: ['conversaciones', 'siguiente', 'conteos', 'porEstado', 'cuantasArchivadas', 'conversacion'] });
            }, 150);
        },
        [yo],
    );

    useEffect(
        () => () => {
            if (espera.current !== null) window.clearTimeout(espera.current);
        },
        [],
    );
}
