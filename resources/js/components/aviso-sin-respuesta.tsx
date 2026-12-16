import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { type ReactNode } from 'react';

/** Por qué nadie le va a contestar al cliente (lo calcula `Conversacion::porQueNoContesta`). */
export type SinRespuesta = 'sin-agente' | 'sin-ia' | 'pausado';

/* Los glifos de los Calendar Event Chips de ui.hanami: grilla de 12 px y trazo grueso. */
const glifo = (cuerpo: ReactNode) => (
    <svg
        aria-hidden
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

const MOTIVOS: Record<SinRespuesta, (canal: string) => { titulo: string; pildora: string; glifo: ReactNode; accion: string; detalle: string }> = {
    'sin-agente': (canal) => ({
        titulo: 'Nadie le va a contestar',
        pildora: 'Sin agente',
        glifo: glifo(
            <>
                <path d="M6 2.4v4.4" strokeWidth={2} />
                <circle cx="6" cy="9.3" r="1.05" fill="currentColor" stroke="none" />
            </>,
        ),
        accion: 'Elegir un agente',
        detalle: `Ningún agente IA atiende el canal ${canal}. Márcalo en la pestaña Canales de un agente.`,
    }),
    pausado: () => ({
        titulo: 'El bot está en pausa',
        pildora: 'En pausa',
        glifo: glifo(<path d="M4.4 3v6M7.6 3v6" strokeWidth={1.9} />),
        accion: 'Volver a IA',
        detalle: 'Le contesta una persona del equipo hasta que lo devuelvas a la IA.',
    }),
    'sin-ia': () => ({
        titulo: 'El agente no puede contestar',
        pildora: 'Sin IA',
        glifo: glifo(<path d="M3.4 3.4 8.6 8.6M8.6 3.4 3.4 8.6" strokeWidth={1.8} />),
        accion: 'Falta la clave de la IA en el .env',
        detalle: 'Falta configurar la IA: agrega GROQ_API_KEY o ANTHROPIC_API_KEY en el .env.',
    }),
};

/* El look de los Calendar Event Chips en rojo: un tinte sobre la página, un anillo más hondo, una línea de la página
   alrededor, el título en una sombra más oscura y la píldora sólida con su glifo. En pausa va punteado. */
const CHIP = cn(
    'border-background mx-auto flex w-fit flex-col items-start gap-[3px] rounded-xl border-[1.5px] py-[5px] pr-2.5 pl-2 text-left ring-1 [--tono:var(--danger)]',
    'bg-[color-mix(in_oklab,var(--tono)_14%,var(--background))] ring-[color-mix(in_oklab,var(--tono)_28%,var(--background))]',
    'shadow-[inset_0_-1px_0_color-mix(in_oklab,var(--tono)_26%,transparent),0_1px_2px_color-mix(in_oklab,var(--foreground)_8%,transparent)]',
);
const PUNTEADO = 'border-dashed border-[color-mix(in_oklab,var(--tono)_60%,var(--background))] ring-0';
const APRETABLE = 'cursor-pointer transition-transform duration-150 ease-out active:scale-[0.97]';

/**
 * El aviso para el equipo, al final de la conversación: el cliente escribió y ningún agente va a contestar. Sin agente,
 * el chip lleva a Agentes; en pausa, `onVolverAIa` lo vuelve un botón (en la bandeja).
 */
export function AvisoSinRespuesta({
    motivo,
    canal,
    onVolverAIa,
    className,
}: {
    motivo: SinRespuesta;
    canal: string;
    onVolverAIa?: () => void;
    className?: string;
}) {
    const m = MOTIVOS[motivo](canal);
    const apretable = motivo === 'sin-agente' || (motivo === 'pausado' && onVolverAIa);

    const contenido = (
        <>
            <span className="text-[12.5px] leading-4 font-semibold tracking-[-0.01em] text-[color-mix(in_oklab,var(--tono)_55%,var(--foreground))]">
                {m.titulo}
            </span>
            <span className="flex items-center gap-1">
                <span className="text-background inline-flex h-[18px] items-center gap-1 rounded-full border border-[color-mix(in_oklab,var(--tono)_90%,var(--foreground)_10%)] bg-[color-mix(in_oklab,var(--tono)_70%,var(--background))] px-1.5 text-[10.5px] font-semibold whitespace-nowrap shadow-[inset_0_3px_4px_-3px_color-mix(in_oklab,var(--background)_70%,transparent)]">
                    {m.glifo}
                    {m.pildora}
                </span>
                <span className="text-[11.5px] font-semibold text-[color-mix(in_oklab,var(--tono)_40%,var(--muted-foreground))]">
                    {m.accion}
                    {apretable && ' →'}
                </span>
            </span>
        </>
    );

    const clases = cn(CHIP, motivo === 'pausado' && PUNTEADO, apretable && APRETABLE, className);

    return (
        <div role="status" className="before:bg-border after:bg-border flex items-center gap-2.5 before:h-px before:flex-1 after:h-px after:flex-1">
            {motivo === 'sin-agente' ? (
                <Link href="/agentes" title={m.detalle} aria-label={`${m.titulo}. ${m.detalle}`} className={clases}>
                    {contenido}
                </Link>
            ) : motivo === 'pausado' && onVolverAIa ? (
                <button type="button" data-slot="aviso-item" title={m.detalle} onClick={onVolverAIa} className={cn(clases, 'h-auto! min-h-0!')}>
                    {contenido}
                </button>
            ) : (
                <span title={m.detalle} className={clases}>
                    {contenido}
                </span>
            )}
        </div>
    );
}
