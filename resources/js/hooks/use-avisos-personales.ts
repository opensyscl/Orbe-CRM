import { aviso } from '@/lib/aviso';
import { router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';

type Notificacion = { tipo?: string; titulo?: string; detalle?: string; url?: string };

/**
 * Lo que le llega solo a esta persona por su canal privado (las notificaciones `broadcast` de Laravel): por ahora,
 * las citas que el agente IA reserva, cancela o mueve por chat. Se muestran como aviso con un enlace a la agenda.
 */
export function useAvisosPersonales(yo: number) {
    useEcho<Notificacion>(
        `App.Models.User.${yo}`,
        '.Illuminate\\Notifications\\Events\\BroadcastNotificationCreated',
        (n) => {
            if (n.tipo !== 'cita' || !n.titulo) return;
            const url = n.url;
            aviso.info({
                titulo: n.titulo,
                descripcion: n.detalle,
                duracion: 12000,
                accion: url ? { texto: 'Ver en la agenda', alHacer: () => router.visit(url) } : undefined,
            });
        },
        [yo],
    );
}
