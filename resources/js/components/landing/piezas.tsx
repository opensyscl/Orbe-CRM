import { ArrowUpRight01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** El nombre del producto, en un solo lugar mientras se define. */
export const MARCA = 'nuevo-crm';

/** El marco de la página: 1200 px con líneas a los lados, como un plano. */
export function Marco({ children, className }: { children: ReactNode; className?: string }) {
    return <div className={cn('border-border mx-auto w-full max-w-[1200px] border-x', className)}>{children}</div>;
}

/**
 * La etiqueta de cada sección, como en Chatwoot: una cinta con punta de flecha, borde oscuro y sombra dura (el
 * `drop-shadow` sigue la forma completa, punta incluida).
 */
export function Etiqueta({ icono, children }: { icono: IconSvgElement; children: ReactNode }) {
    return (
        <span className="inline-flex h-9 items-stretch drop-shadow-[3px_3px_0_var(--foreground)]">
            <span className="border-foreground bg-card flex items-center gap-2 rounded-l-lg border border-r-0 py-1 pr-1.5 pl-1 text-[15px] font-semibold">
                <span className="bg-primary text-primary-foreground grid size-[26px] place-items-center rounded-md">
                    <HugeiconsIcon icon={icono} size={15} aria-hidden />
                </span>
                {children}
            </span>
            <svg aria-hidden viewBox="0 0 14 36" className="text-card h-9 w-3.5 shrink-0 overflow-visible">
                <path d="M0 0.5 H3 L13 18 L3 35.5 H0" fill="currentColor" stroke="var(--foreground)" strokeWidth="1" strokeLinejoin="round" />
            </svg>
        </span>
    );
}

/** Un sello inclinado con sombra dura, que se apoya sobre una ilustración (como los de GitHub y G2 en Chatwoot). */
export function Sello({ rotulo, children, icono, className }: { rotulo: string; children: ReactNode; icono: IconSvgElement; className?: string }) {
    return (
        <div
            className={cn(
                'border-foreground bg-card absolute z-10 flex items-center gap-2.5 rounded-xl border-[1.5px] px-3 py-2 shadow-[3px_3px_0_var(--foreground)]',
                className,
            )}
        >
            <span className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg">
                <HugeiconsIcon icon={icono} size={17} aria-hidden />
            </span>
            <span className="leading-tight">
                <span className="text-muted-foreground block text-[10px] font-bold tracking-[0.08em] uppercase">{rotulo}</span>
                <b className="text-[15px]">{children}</b>
            </span>
        </div>
    );
}

/** Encabezado de sección: etiqueta, título y bajada. */
export function Encabezado({
    icono,
    etiqueta,
    titulo,
    children,
}: {
    icono: IconSvgElement;
    etiqueta: string;
    titulo: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="px-6 pt-14 pb-10 md:px-10">
            <Etiqueta icono={icono}>{etiqueta}</Etiqueta>
            <h2 className="mt-7 max-w-[720px] text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance md:text-[44px]">{titulo}</h2>
            <p className="text-muted-foreground mt-3 max-w-[520px] text-[17px] leading-relaxed text-pretty">{children}</p>
        </div>
    );
}

/** Generador pseudoaleatorio con semilla: los píxeles salen iguales en el servidor y en el navegador. */
function azar(semilla: number) {
    let s = semilla;
    return () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
}

/**
 * Mosaico de píxeles en el color primario, más denso hacia un borde. Es la textura de la página (fondo del hero,
 * bandas entre secciones y marcos de las ilustraciones).
 */
export function Pixeles({
    columnas,
    filas,
    hacia = 'abajo',
    semilla = 7,
    recortar = false,
    animar = false,
    className,
}: {
    columnas: number;
    filas: number;
    hacia?: 'abajo' | 'arriba' | 'izquierda' | 'derecha';
    semilla?: number;
    /** Cuadros siempre cuadrados: recorta lo que sobra en vez de estirar. */
    recortar?: boolean;
    /** Unos pocos cuadros titilan despacio, a destiempo (sólo si el sistema no pide menos movimiento). */
    animar?: boolean;
    className?: string;
}) {
    const cuadros = useMemo(() => {
        const r = azar(semilla);
        const lista: { x: number; y: number; o: number }[] = [];
        const vivos: { x: number; y: number; o: number; brillo: number; dura: number; desfase: number }[] = [];
        for (let y = 0; y < filas; y++) {
            for (let x = 0; x < columnas; x++) {
                const t = { abajo: y / filas, arriba: 1 - y / filas, derecha: x / columnas, izquierda: 1 - x / columnas }[hacia];
                const p = r();
                if (p < t * 0.9) lista.push({ x, y, o: 0.12 + r() * 0.72 * t });
                // Aparte, y sólo si se anima: así el azar de los cuadros quietos no cambia.
                else if (animar && p > 0.985 && t > 0.15) vivos.push({ x, y, o: 0, brillo: 0.25 + 0.6 * t, dura: 3 + r() * 4, desfase: -r() * 7 });
            }
        }
        return { lista, vivos };
    }, [columnas, filas, hacia, semilla, animar]);

    // Los que titilan se pausan cuando el fondo sale de la pantalla.
    const lienzo = useRef<SVGSVGElement>(null);
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        if (!animar || !lienzo.current) return;
        const ojo = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
        ojo.observe(lienzo.current);
        return () => ojo.disconnect();
    }, [animar]);

    return (
        <svg
            ref={lienzo}
            aria-hidden
            viewBox={`0 0 ${columnas * 10} ${filas * 10}`}
            preserveAspectRatio={recortar ? 'xMidYMax slice' : 'none'}
            data-quieto={visible ? undefined : ''}
            className={cn('text-primary pointer-events-none block', className)}
        >
            {cuadros.lista.map((c) => (
                <rect key={`${c.x}-${c.y}`} x={c.x * 10 + 1} y={c.y * 10 + 1} width={8} height={8} fill="currentColor" opacity={c.o} />
            ))}
            {cuadros.vivos.map((c) => (
                <rect
                    key={`v${c.x}-${c.y}`}
                    x={c.x * 10 + 1}
                    y={c.y * 10 + 1}
                    width={8}
                    height={8}
                    fill="currentColor"
                    className="lp-destello"
                    style={{ '--brillo': c.brillo, animationDuration: `${c.dura}s`, animationDelay: `${c.desfase}s` } as CSSProperties}
                />
            ))}
        </svg>
    );
}

/** Banda de píxeles que separa una sección de la siguiente. */
export function Banda({ semilla }: { semilla: number }) {
    return (
        <Marco>
            <Pixeles columnas={120} filas={4} hacia="arriba" semilla={semilla} className="h-6 w-full" />
        </Marco>
    );
}

/**
 * Tarjeta de detalle (fila de tres al final de cada sección): cabecera con rótulo y flecha, la mini interfaz sobre
 * puntos, el texto y una trama de líneas al pie.
 */
export function Tarjeta({ rotulo, titulo, children, ilustracion }: { rotulo: string; titulo: string; children: ReactNode; ilustracion: ReactNode }) {
    return (
        <article className="border-border bg-card flex flex-col overflow-hidden rounded-3xl border shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <div className="border-border flex items-stretch border-b">
                <p className="flex-1 px-5 py-3 text-[13px] font-bold tracking-[0.1em] uppercase">{rotulo}</p>
                <span aria-hidden className="border-border text-muted-foreground grid w-11 place-items-center border-l">
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} />
                </span>
            </div>
            <div className="lp-puntos flex min-h-[188px] items-center px-5 py-6">{ilustracion}</div>
            <div className="border-border border-t px-6 pt-6 pb-7">
                <h3 className="text-[22px] leading-[1.15] font-semibold tracking-[-0.02em] text-balance">{titulo}</h3>
                <p className="text-muted-foreground mt-3 text-[15px] leading-relaxed text-pretty">{children}</p>
            </div>
            <div aria-hidden className="lp-trama border-border mt-auto h-9 border-t" />
        </article>
    );
}

/** Lista numerada que se recorre sola (01, 02…): el activo abre su texto y muestra una barra de avance. */
export function Pasos({
    pasos,
    activo,
    onElegir,
    duracion,
    pausado,
}: {
    pasos: { titulo: string; texto: string }[];
    activo: number;
    onElegir: (i: number) => void;
    duracion: number;
    pausado: boolean;
}) {
    return (
        <ol className="divide-border divide-y">
            {pasos.map((p, i) => {
                const es = i === activo;
                return (
                    <li key={p.titulo}>
                        <button
                            type="button"
                            aria-expanded={es}
                            onClick={() => onElegir(i)}
                            className="group relative block w-full px-6 py-6 text-left md:px-10"
                        >
                            <span className="flex items-baseline gap-4">
                                <span className={cn('text-sm tabular-nums', es ? 'text-primary font-semibold' : 'text-muted-foreground')}>
                                    {String(i + 1).padStart(2, '0')}
                                </span>
                                <span className={cn('text-lg font-semibold', !es && 'text-foreground/70 group-hover:text-foreground')}>
                                    {p.titulo}
                                </span>
                            </span>
                            <span
                                className={cn(
                                    'text-muted-foreground grid pl-9 text-[15px] leading-relaxed transition-[grid-template-rows,opacity] duration-300',
                                    es ? 'mt-1.5 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                                )}
                            >
                                <span className="overflow-hidden">{p.texto}</span>
                            </span>
                            {es && (
                                <span aria-hidden className="bg-border absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
                                    <span
                                        key={`${activo}`}
                                        className="lp-avance bg-primary block h-full origin-left"
                                        style={{ animationDuration: `${duracion}ms`, animationPlayState: pausado ? 'paused' : 'running' }}
                                        onAnimationEnd={() => onElegir((activo + 1) % pasos.length)}
                                    />
                                </span>
                            )}
                        </button>
                    </li>
                );
            })}
        </ol>
    );
}
