import { cn } from '@/lib/utils';
import { useId } from 'react';

// Píxeles que se desprenden del orbe, en una grilla de 4 sobre 40 (x, y, lado).
const PIXELES: [number, number, number][] = [
    [16.4, 4.4, 3.2],
    [12.4, 8.4, 3.2],
    [4.4, 16.4, 3.2],
    [20.4, 4.4, 3.2],
    [16.7, 0.7, 2.6],
    [8.6, 8.6, 2.8],
    [4.8, 12.8, 2.4],
    [9, 1, 2],
    [1.1, 9.1, 1.8],
];

/** El símbolo de Orbe CRM: un orbe que se arma con píxeles. Toma el color del texto (por defecto, `text-success`). */
export function SimboloOrbe({ className }: { className?: string }) {
    const id = useId();
    return (
        <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden className={cn('text-success size-6 shrink-0', className)}>
            <mask id={id}>
                <rect width="40" height="40" fill="#fff" />
                <path fill="#000" d="M0 0H24V8H20V12H16V16H12V20H8V24H0Z" />
            </mask>
            <circle cx="22.5" cy="22.5" r="17" mask={`url(#${id})`} />
            {PIXELES.map(([x, y, l]) => (
                <rect key={`${x}-${y}`} x={x} y={y} width={l} height={l} rx={l * 0.24} />
            ))}
        </svg>
    );
}

/** Símbolo + «orbe» + «CRM». El tamaño sale del `text-*` que le pases. */
export function MarcaOrbe({ className }: { className?: string }) {
    return (
        <span className={cn('inline-flex items-center gap-[0.35em] text-lg leading-none whitespace-nowrap', className)}>
            <SimboloOrbe className="size-[1.4em]" />
            <span className="text-success font-extrabold tracking-[-0.03em]">orbe</span>
            <span className="text-muted-foreground -ml-[0.1em] self-end pb-[0.12em] text-[0.5em] font-semibold tracking-[0.12em]">CRM</span>
        </span>
    );
}
