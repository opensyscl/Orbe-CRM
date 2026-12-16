import { type ReactNode } from 'react';
import { type EstadoChip } from './calendario';

/** Los íconos de la pastilla de la hora, dibujados en 12 px y sin detalle fino (como los Calendar Event Chips). */
const glifo = (cuerpo: ReactNode) => (
    <svg
        aria-hidden
        width={10}
        height={10}
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-2.5 shrink-0"
    >
        {cuerpo}
    </svg>
);

const ICONO: Record<EstadoChip, ReactNode> = {
    agendada: glifo(
        <>
            <circle cx="6" cy="6" r="4.6" />
            <path d="M6 3.6V6l1.6 1" />
        </>,
    ),
    hecha: glifo(<path d="M2.4 6.3 4.8 8.6 9.6 3.6" strokeWidth={1.8} />),
    google: glifo(
        <>
            <rect x="1.6" y="2.4" width="8.8" height="8" rx="1.6" />
            <path d="M1.6 5h8.8M4 1.2v2M8 1.2v2" />
        </>,
    ),
    // Pasando ahora: un punto que late (quieto con movimiento reducido).
    ahora: (
        <span aria-hidden className="relative grid size-2.5 shrink-0 place-items-center">
            <span className="absolute size-1.5 animate-ping rounded-full bg-current opacity-60 [animation-duration:1400ms] motion-reduce:hidden" />
            <span className="size-[5px] rounded-full bg-current" />
        </span>
    ),
};

/** La pastilla sólida con la hora del chip de un evento; el ícono repite cómo va. */
/** `sinIcono`: en las celdas angostas del mes la hora va sola, para dejarle espacio al título. */
export function HoraChip({ estado, sinIcono = false, children }: { estado: EstadoChip; sinIcono?: boolean; children: ReactNode }) {
    return (
        <span className="chip-evento-hora">
            {!sinIcono && ICONO[estado]}
            <span className="tabular-nums">{children}</span>
        </span>
    );
}
