import { router } from '@inertiajs/react';
import { useCanalDeEmpresa } from '@/hooks/use-canal-de-empresa';
import { useEcho } from '@laravel/echo-react';
import { useEffect, useRef } from 'react';

/**
 * Escucha `agenda.cambio` (App\Events\AgendaCambio) y recarga lo que muestra la agenda. Llega cuando otra persona
 * del equipo, el agente IA o Google cambian una actividad; lo propio ya llegó con la respuesta.
 */
export function useAgendaEnVivo(yo: number) {
    const espera = useRef<number | null>(null);

    const canalEnVivo = useCanalDeEmpresa('agenda');
    useEcho<{ porUsuario: number | null }>(
        canalEnVivo,
        '.agenda.cambio',
        (cambio) => {
            if (cambio.porUsuario === yo) return;
            if (espera.current !== null) window.clearTimeout(espera.current);
            espera.current = window.setTimeout(() => {
                espera.current = null;
                router.reload({ only: ['calendario', 'pendientes', 'hechas', 'google'] });
            }, 250);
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
