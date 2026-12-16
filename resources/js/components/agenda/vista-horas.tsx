import { ZonaScroll } from '@/components/zona-scroll';
import { cn } from '@/lib/utils';
import { type Actividad } from '@/types/agenda';
import { router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent as PE } from 'react';
import { ALTO_HORA, claveDia, enCarriles, estadoChip, fechaHora, horaLegible, minutosDelDia, PASO, titulo, tonoChip } from './calendario';
import { type Edicion } from './editor-actividad';
import { HoraChip } from './hora-chip';

type Arrastre = {
    id: number;
    modo: 'mover' | 'estirar';
    x: number;
    y: number;
    dia: number;
    ini: number;
    fin: number;
    movio: boolean;
    ancla: DOMRect;
};
type Vista = { id: number; dia: string; ini: number; fin: number };

const ajustar = (min: number) => Math.round(min / PASO) * PASO;
const rayado = {
    backgroundImage: 'repeating-linear-gradient(-45deg, color-mix(in oklab, var(--border) 80%, transparent) 0 1px, transparent 1px 9px)',
};

/** Rejilla de horas para uno o varios días. Clic en un hueco agenda; arrastrar mueve; el borde de abajo cambia la duración. */
export function VistaHoras({
    dias,
    actividades,
    borrador,
    onEditar,
    onDia,
}: {
    dias: string[];
    actividades: Actividad[];
    borrador: { dia: string; inicio: number; fin: number } | null;
    onEditar: (e: Edicion) => void;
    onDia: (dia: string) => void;
}) {
    const [ahora, setAhora] = useState(() => new Date());
    useEffect(() => {
        const t = window.setInterval(() => setAhora(new Date()), 60000);
        return () => window.clearInterval(t);
    }, []);
    const hoy = claveDia(ahora);

    const scroll = useRef<HTMLDivElement>(null);
    const columnas = useRef<HTMLDivElement>(null);
    useEffect(() => {
        // Arranca mostrando desde una hora antes de ahora (o las 8:00).
        const desde = dias.includes(hoy) ? Math.max(0, ahora.getHours() - 1) : 8;
        scroll.current?.scrollTo({ top: desde * ALTO_HORA });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dias.join()]);

    const [arrastre, setArrastre] = useState<Arrastre | null>(null);
    const [previa, setPrevia] = useState<Vista | null>(null);

    const porDia = useMemo(() => {
        const mapa = new Map<string, Actividad[]>(dias.map((d) => [d, []]));
        for (const a of actividades) {
            if (previa?.id === a.id) continue;
            mapa.get(claveDia(new Date(a.vence)))?.push(a);
        }
        return mapa;
    }, [actividades, dias, previa]);

    const minutosEn = (clientY: number) => {
        const caja = columnas.current!.getBoundingClientRect();
        return ((clientY - caja.top) / ALTO_HORA) * 60;
    };
    const columnaEn = (clientX: number) => {
        const caja = columnas.current!.getBoundingClientRect();
        return Math.min(dias.length - 1, Math.max(0, Math.floor(((clientX - caja.left) / caja.width) * dias.length)));
    };

    const nuevoEn = (e: MouseEvent<HTMLDivElement>, dia: string) => {
        if ((e.target as Element).closest('[data-actividad]')) return;
        const inicio = Math.min(23 * 60 + 30, Math.floor(minutosEn(e.clientY) / 30) * 30);
        const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const top = caja.top + (inicio / 60) * ALTO_HORA;
        onEditar({ dia, inicio, fin: inicio + 30, ancla: new DOMRect(caja.left, top, caja.width, ALTO_HORA / 2) });
    };

    // El arrastre escucha en la ventana: el bloque original se desmonta en cuanto aparece la vista previa.
    const empezar = (e: PE<HTMLElement>, a: Actividad, modo: Arrastre['modo']) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        // Los eventos de Google no se mueven: el clic los abre en Google.
        if (a.google !== undefined) return;
        e.preventDefault();
        const ini = minutosDelDia(new Date(a.vence));
        const fin = Math.max(ini + PASO, ini + (new Date(a.termina).getTime() - new Date(a.vence).getTime()) / 60000);
        const ancla = (e.currentTarget as HTMLElement).closest('[data-actividad]')!.getBoundingClientRect();
        setArrastre({ id: a.id, modo, x: e.clientX, y: e.clientY, dia: dias.indexOf(claveDia(new Date(a.vence))), ini, fin, movio: false, ancla });
    };

    const ultimaPrevia = useRef<Vista | null>(null);
    useEffect(() => {
        if (!arrastre) return;
        let movio = false;
        const mover = (e: PointerEvent) => {
            const dy = e.clientY - arrastre.y;
            if (!movio && Math.abs(dy) < 4 && Math.abs(e.clientX - arrastre.x) < 4) return;
            movio = true;
            const delta = ajustar((dy / ALTO_HORA) * 60);
            let vista: Vista;
            if (arrastre.modo === 'estirar') {
                vista = {
                    id: arrastre.id,
                    dia: dias[arrastre.dia],
                    ini: arrastre.ini,
                    fin: Math.min(24 * 60, Math.max(arrastre.ini + PASO, arrastre.fin + delta)),
                };
            } else {
                const largo = arrastre.fin - arrastre.ini;
                const ini = Math.min(24 * 60 - largo, Math.max(0, arrastre.ini + delta));
                vista = { id: arrastre.id, dia: dias[columnaEn(e.clientX)], ini, fin: ini + largo };
            }
            ultimaPrevia.current = vista;
            setPrevia(vista);
        };
        const soltar = () => {
            setArrastre(null);
            const vista = ultimaPrevia.current;
            ultimaPrevia.current = null;
            const a = actividades.find((x) => x.id === arrastre.id);
            if (!a) return setPrevia(null);
            if (!movio || !vista) {
                setPrevia(null);
                onEditar({ actividad: a, ancla: arrastre.ancla });
                return;
            }
            const igual = vista.dia === dias[arrastre.dia] && vista.ini === arrastre.ini && vista.fin === arrastre.fin;
            if (igual) return setPrevia(null);
            router.patch(
                `/agenda/${a.id}`,
                { vence: fechaHora(vista.dia, vista.ini), termina: fechaHora(vista.dia, vista.fin) },
                { preserveScroll: true, preserveState: true, onFinish: () => setPrevia(null) },
            );
        };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar, { once: true });
        return () => {
            window.removeEventListener('pointermove', mover);
            window.removeEventListener('pointerup', soltar);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [arrastre]);

    const bloque = (a: Actividad, ini: number, fin: number, carril: number, carriles: number, fantasma = false) => {
        const alto = Math.max(((fin - ini) / 60) * ALTO_HORA - 2, 18);
        // Bajo 52 px no caben título y pastilla en dos líneas: van en una.
        const corto = alto < 52;
        const estado = estadoChip(a, ahora);
        return (
            <div
                key={`${a.id}${fantasma ? 'p' : ''}`}
                data-actividad={a.id}
                role="button"
                tabIndex={0}
                aria-label={`${a.titulo}, ${horaLegible(ini)} a ${horaLegible(fin)}`}
                onKeyDown={(e) => e.key === 'Enter' && onEditar({ actividad: a, ancla: e.currentTarget.getBoundingClientRect() })}
                onPointerDown={(e) => empezar(e, a, 'mover')}
                onClick={a.google !== undefined ? (e) => onEditar({ actividad: a, ancla: e.currentTarget.getBoundingClientRect() }) : undefined}
                data-estado={estado}
                style={{
                    ...tonoChip(a),
                    top: (ini / 60) * ALTO_HORA + 1,
                    height: alto,
                    left: `calc(${(carril / carriles) * 100}% + 2px)`,
                    width: `calc(${100 / carriles}% - 5px)`,
                }}
                className={cn(
                    'chip-evento group/bloque absolute cursor-pointer touch-none overflow-hidden pr-2 pl-2 text-left select-none focus-visible:outline-2',
                    corto ? 'flex items-center gap-1.5 py-0' : 'flex flex-col items-start gap-1 py-1.5',
                    fantasma && 'ring-foreground/20 z-20 shadow-lg ring-1',
                    arrastre?.id === a.id && 'cursor-grabbing',
                )}
            >
                <span className={cn('chip-evento-titulo block max-w-full min-w-0 truncate', corto && 'flex-1')}>{a.titulo}</span>
                <HoraChip estado={estado} sinIcono={corto}>
                    {corto ? horaLegible(ini) : `${horaLegible(ini)} – ${horaLegible(fin)}`}
                </HoraChip>
                {a.google === undefined && (
                    <span aria-hidden onPointerDown={(e) => empezar(e, a, 'estirar')} className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize" />
                )}
            </div>
        );
    };

    const minutoAhora = minutosDelDia(ahora);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {/* Cabecera con los días */}
            <div className="border-border flex border-b">
                <div className="text-muted-foreground flex w-16 shrink-0 items-end justify-center pb-3 text-[11px]">
                    GMT{-ahora.getTimezoneOffset() / 60}
                </div>
                <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
                    {dias.map((d) => {
                        const esHoy = d === hoy;
                        return (
                            <button
                                key={d}
                                type="button"
                                aria-label={`Ver el día ${titulo(d, { weekday: 'long', day: 'numeric', month: 'long' })}`}
                                onClick={() => onDia(d)}
                                className="hover:bg-muted/60 flex items-center justify-center gap-2 border-0! bg-transparent py-3 text-sm uppercase shadow-none!"
                            >
                                <span className="text-muted-foreground">{titulo(d, { weekday: 'short' }).replace('.', '')}</span>
                                <span
                                    className={cn(
                                        'grid size-8 place-items-center rounded-full text-base font-semibold tabular-nums',
                                        esHoy && 'bg-foreground text-background',
                                    )}
                                >
                                    {Number(d.slice(8))}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Rejilla */}
            <ZonaScroll etiqueta="Horas del día" refZona={scroll}>
                <div className="relative flex" style={{ height: 24 * ALTO_HORA }}>
                    <div className="relative w-16 shrink-0">
                        {Array.from({ length: 23 }, (_, i) => i + 1)
                            // La hora que queda bajo la etiqueta de «ahora» no se muestra.
                            .filter((h) => !dias.includes(hoy) || Math.abs(h * 60 - minutoAhora) > 12)
                            .map((h) => (
                                <span
                                    key={h}
                                    style={{ top: h * ALTO_HORA }}
                                    className="text-muted-foreground absolute right-3 -translate-y-1/2 text-[11px] tabular-nums"
                                >
                                    {horaLegible(h * 60)}
                                </span>
                            ))}
                        {dias.includes(hoy) && (
                            <span
                                style={{ top: (minutoAhora / 60) * ALTO_HORA }}
                                className="bg-danger text-primary-foreground absolute right-1.5 z-10 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums"
                            >
                                {horaLegible(minutoAhora)}
                            </span>
                        )}
                    </div>

                    <div
                        ref={columnas}
                        className="border-border relative grid flex-1 border-l"
                        style={{
                            gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))`,
                            backgroundImage: `linear-gradient(to bottom, var(--border) 1px, transparent 1px)`,
                            backgroundSize: `100% ${ALTO_HORA}px`,
                        }}
                    >
                        {dias.map((d) => {
                            const finde = [0, 6].includes(new Date(`${d}T12:00`).getDay());
                            const carriles = enCarriles(porDia.get(d) ?? []);
                            return (
                                <div
                                    key={d}
                                    aria-label={`Horas del ${titulo(d, { weekday: 'long', day: 'numeric' })}`}
                                    onClick={(e) => nuevoEn(e, d)}
                                    style={finde ? rayado : undefined}
                                    className="border-border relative border-r last:border-r-0"
                                >
                                    {carriles.map(({ actividad: a, carril, carriles: n }) => {
                                        const ini = minutosDelDia(new Date(a.vence));
                                        const fin = Math.max(ini + PASO, ini + (new Date(a.termina).getTime() - new Date(a.vence).getTime()) / 60000);
                                        return bloque(a, ini, Math.min(fin, 24 * 60), carril, n);
                                    })}
                                    {previa?.dia === d &&
                                        (() => {
                                            const a = actividades.find((x) => x.id === previa.id);
                                            return a ? bloque(a, previa.ini, previa.fin, 0, 1, true) : null;
                                        })()}
                                    {borrador?.dia === d && (
                                        <div
                                            aria-hidden
                                            style={{
                                                top: (borrador.inicio / 60) * ALTO_HORA + 1,
                                                height: ((borrador.fin - borrador.inicio) / 60) * ALTO_HORA - 2,
                                            }}
                                            className={cn(
                                                'border-info bg-info/12 absolute inset-x-0.5 z-10 overflow-hidden rounded-lg border-2 px-2 text-[13px]',
                                                borrador.fin - borrador.inicio < 45 ? 'flex items-center gap-1.5' : 'py-1',
                                            )}
                                        >
                                            <span className="truncate font-semibold">(sin título)</span>
                                            <span className="text-muted-foreground block shrink-0 text-xs tabular-nums">
                                                {horaLegible(borrador.inicio)}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {dias.includes(hoy) && (
                            <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10" style={{ top: (minutoAhora / 60) * ALTO_HORA }}>
                                <div className="border-danger/50 border-t border-dashed" />
                                <div
                                    className="absolute -top-px h-0.5"
                                    style={{ left: `${(dias.indexOf(hoy) / dias.length) * 100}%`, width: `${100 / dias.length}%` }}
                                >
                                    <div className="bg-danger h-full w-full" />
                                    <span className="bg-danger absolute -top-[5px] -left-[5px] size-3 rounded-full" />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </ZonaScroll>
        </div>
    );
}
