/**
 * Lo que se ve mientras el agente IA piensa: el texto con un brillo que lo recorre y el trace de pasos desplegable
 * («Pensando…» con sus pasos, que se van marcando), igual que el ThinkingState de wasin-lite.
 */
import { cn } from '@/lib/utils';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// La regla de movimiento reducido va con el componente: el barrido es un estilo en línea y por eso lleva !important.
const BRILLO_KEYFRAMES =
    '@keyframes pensando-brillo{from{background-position:200% 0}to{background-position:-200% 0}}' +
    '@media (prefers-reduced-motion: reduce){.pensando-brillo{animation:none !important}}';
const BRILLO =
    'pensando-brillo bg-[length:200%_100%] bg-clip-text text-transparent bg-[linear-gradient(90deg,var(--muted-foreground)_35%,var(--foreground)_50%,var(--muted-foreground)_65%)]';
const barrido = (duracion: number): CSSProperties => ({ animation: `pensando-brillo ${duracion}s linear infinite` });

/** Un texto con el brillo que lo recorre. */
export function TextoPensando({
    children = 'Pensando…',
    duracion = 1.4,
    className,
}: {
    children?: ReactNode;
    duracion?: number;
    className?: string;
}) {
    return (
        <>
            <style>{BRILLO_KEYFRAMES}</style>
            <span style={barrido(duracion)} className={cn('inline-block font-medium', BRILLO, className)}>
                {children}
            </span>
        </>
    );
}

export const PASOS_DEL_AGENTE = ['Leyendo la conversación', 'Buscando en lo que sabe', 'Revisando la agenda', 'Redactando la respuesta'];

// Cuándo aparece cada paso (ms desde que empieza): el último queda girando hasta que llega la respuesta.
const TIEMPOS = [500, 1300, 2600, 4200];

/**
 * «Pensando…» con brillo y, debajo, los pasos que se van marcando con una línea a la izquierda. Se despliega solo y
 * se puede plegar con el encabezado. Mientras está montado sigue trabajando: el último paso gira hasta que se va.
 * Con `espera` (ms), parte con «Esperando a que termine de escribir»: el agente junta los mensajes seguidos del cliente.
 */
export function PasosDelAgente({
    pasos: propios = PASOS_DEL_AGENTE,
    titulo = 'Pensando…',
    espera = 0,
    className,
}: {
    pasos?: string[];
    titulo?: string;
    espera?: number;
    className?: string;
}) {
    const pasos = espera > 0 ? ['Esperando a que termine de escribir', ...propios] : propios;
    const tiempos = espera > 0 ? [200, ...TIEMPOS.map((t) => t + espera)] : TIEMPOS;
    const reducir = useReducedMotion() ?? false;
    const [visibles, setVisibles] = useState(0);
    const [abierto, setAbierto] = useState<boolean | null>(null);
    const traza = useRef<HTMLDivElement>(null);
    const [alto, setAlto] = useState(0);

    useEffect(() => {
        const ts = pasos.map((_, i) => window.setTimeout(() => setVisibles(i + 1), tiempos[i] ?? tiempos[tiempos.length - 1] + i * 1200));
        return () => ts.forEach(window.clearTimeout);
        // Sólo cuando cambian los pasos de verdad, no en cada render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pasos.join('|'), espera]);

    const expandido = abierto ?? visibles > 0;
    useLayoutEffect(() => {
        if (traza.current) setAlto(traza.current.offsetHeight);
    }, [visibles, expandido]);

    return (
        <div className={cn('flex w-full max-w-80 flex-col', className)}>
            <button
                type="button"
                data-slot="pensando-tab"
                aria-expanded={expandido}
                aria-label={expandido ? 'Ocultar lo que está haciendo el agente' : 'Ver lo que está haciendo el agente'}
                onClick={() => setAbierto(!expandido)}
                className="hover:bg-muted -mx-1.5 flex h-auto! min-h-0! w-fit items-center gap-2 rounded-lg border-0! bg-transparent! px-1.5! py-1! transition-colors duration-100"
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-muted-foreground size-4 shrink-0" aria-hidden>
                    <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
                </svg>
                <span role="status" className="contents">
                    <TextoPensando className="text-[13px] whitespace-nowrap">{titulo}</TextoPensando>
                </span>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                    className="text-muted-foreground size-3.5 transition-transform duration-300"
                    style={{ transform: expandido ? 'rotate(180deg)' : 'rotate(0)' }}
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </button>

            <div
                className="grid transition-[grid-template-rows,opacity] duration-400"
                style={{
                    gridTemplateRows: expandido ? '1fr' : '0fr',
                    opacity: expandido ? 1 : 0,
                    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
                }}
            >
                <div className="overflow-hidden">
                    <div className="relative mt-1 ml-[5px] pl-4">
                        <span
                            aria-hidden
                            className="bg-border absolute left-[3px] w-px"
                            style={{ top: -8, height: alto ? alto - 2 : 0, transition: 'height 500ms cubic-bezier(0.23,1,0.32,1)' }}
                        />
                        <div ref={traza} className="flex flex-col gap-1 py-1">
                            <AnimatePresence initial={false}>
                                {pasos.slice(0, visibles).map((paso, i) => (
                                    <motion.div
                                        key={paso}
                                        initial={reducir ? { opacity: 0 } : { opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.32, ease: EASE_OUT }}
                                        className="flex min-h-7 items-center gap-2 rounded-md px-1.5 py-0.5"
                                    >
                                        {i < visibles - 1 ? (
                                            <svg
                                                width="14"
                                                height="14"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.5"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                                className="text-muted-foreground size-3.5 shrink-0"
                                            >
                                                <path d="M20 6L9 17l-5-5" />
                                            </svg>
                                        ) : (
                                            <span
                                                aria-hidden
                                                className="border-border border-t-foreground/60 size-3 shrink-0 animate-spin rounded-full border-[1.5px] [animation-duration:700ms]"
                                            />
                                        )}
                                        <span
                                            className={cn(
                                                'min-w-0 truncate text-[12.5px] font-medium',
                                                i < visibles - 1 ? 'text-muted-foreground' : 'text-foreground',
                                            )}
                                        >
                                            {paso}
                                        </span>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
