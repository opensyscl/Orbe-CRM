import { IconoKubai } from '@/components/icono-kubai';
import { cn } from '@/lib/utils';
import { type CSSProperties } from 'react';

export const NOMBRE_CANAL: Record<string, string> = { whatsapp: 'WhatsApp', web: 'Web', prueba: 'Prueba' };

/** Cada plantilla con su tono, para el ícono del agente. */
export const TONO_PLANTILLA: Record<string, string> = {
    recepcion: 'var(--info)',
    ventas: 'var(--success)',
    soporte: 'var(--purple)',
    blanco: 'var(--muted-foreground)',
};

/** El ícono del agente en un cuadro teñido con el tono de su plantilla. */
export function IconoAgente({ plantilla, grande = false }: { plantilla: string; grande?: boolean }) {
    return (
        <span
            style={{ '--tono': TONO_PLANTILLA[plantilla] ?? 'var(--primary)' } as CSSProperties}
            className={cn(
                'grid shrink-0 place-items-center bg-[color-mix(in_oklab,var(--tono)_12%,var(--background))] text-(--tono)',
                grande ? 'size-11 rounded-2xl' : 'size-9 rounded-xl',
            )}
        >
            <IconoKubai icono="bot" size={grande ? 22 : 18} />
        </span>
    );
}
