import { cn } from '@/lib/utils';
import { type ReactNode } from 'react';
import { Skeleton } from 'skullet/react';

/**
 * El Skeleton de skullet para una columna con scroll: ocupa el alto que le deja el padre (flex-1) y se lo pasa al
 * contenido. Skullet mete el contenido en un div propio (`[skullet-pane]`, con `display: block` fuera de las capas de
 * Tailwind, por eso el `!`); sin flex, ese div crece con la lista y la zona de scroll de adentro nunca tiene nada que
 * desplazar.
 */
export function EsqueletoQueLlena({
    loading,
    label,
    className,
    children,
}: {
    loading: boolean;
    label: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <Skeleton
            loading={loading}
            label={label}
            className={cn('flex min-h-0 flex-1 flex-col *:flex! *:min-h-0 *:min-w-0 *:flex-1 *:flex-col', className)}
        >
            {children}
        </Skeleton>
    );
}
