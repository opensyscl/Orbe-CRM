import { cn } from '@/lib/utils';
import { type CSSProperties, type ReactNode } from 'react';

export type Tono = 'primary' | 'success' | 'warning' | 'danger' | 'purple' | 'info' | 'neutral';

const TONOS: Tono[] = ['success', 'purple', 'warning', 'danger', 'primary'];

/** Cada texto cae siempre en el mismo tono. */
export function tonoDeTexto(texto: string): Tono {
    let h = 0;
    for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return TONOS[h % TONOS.length];
}

/** Pastilla con relieve: fondo del tono, borde más fuerte y brillo arriba. */
export function Insignia({ tono, icono, children, className }: { tono: Tono; icono?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <span
            style={{ '--tono': `var(--${tono})` } as CSSProperties}
            className={cn(
                'insignia inline-flex max-w-full items-center gap-1 rounded-full px-1.5 text-[10.5px] leading-4 font-medium',
                className,
            )}
        >
            {icono}
            <span className="truncate">{children}</span>
        </span>
    );
}
