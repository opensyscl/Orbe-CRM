import { tonoDeTexto } from '@/components/insignia';
import { cn } from '@/lib/utils';
import { type CSSProperties, type ReactNode } from 'react';

/**
 * Una etiqueta con el look de los Calendar Event Chips de ui.hanami: un tinte del tono sobre la página, un anillo un poco
 * más fuerte, una línea fina del fondo alrededor y el texto en una sombra más oscura del mismo tono. Cada texto cae
 * siempre en el mismo tono.
 */
export function Etiqueta({ texto, children, className }: { texto: string; children?: ReactNode; className?: string }) {
    return (
        <span
            style={{ '--tono': `var(--${tonoDeTexto(texto)})` } as CSSProperties}
            className={cn(
                'border-background inline-flex max-w-full shrink-0 items-center gap-0.5 rounded-md border px-1.5 text-[11px] leading-4 font-semibold tracking-[-0.01em] ring-1',
                'bg-[color-mix(in_oklab,var(--tono)_14%,var(--background))] ring-[color-mix(in_oklab,var(--tono)_28%,var(--background))]',
                'text-[color-mix(in_oklab,var(--tono)_70%,var(--foreground))]',
                'shadow-[inset_0_-1px_0_color-mix(in_oklab,var(--tono)_24%,transparent)]',
                className,
            )}
        >
            <span className="truncate">{texto}</span>
            {children}
        </span>
    );
}
