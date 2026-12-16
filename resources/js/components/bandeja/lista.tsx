import { ActividadDelAgente } from '@/components/actividad-del-agente';
import { EsqueletoQueLlena } from '@/components/esqueleto-que-llena';
import { Etiqueta } from '@/components/etiqueta';
import { Subrayado } from '@/components/subrayado';
import { ZonaScroll } from '@/components/zona-scroll';
import {
    Archive02Icon,
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowUp02Icon,
    Cancel01Icon,
    CheckmarkCircle02Icon,
    FilterHorizontalIcon,
    SortingDownIcon,
    Tick02Icon,
} from '@/lib/iconos';
import { LLEGA, NUMERO } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type BandejaProps, type ConversacionResumen, type Estado, type Pestana } from '@/types/bandeja';
import { Button } from '@hanami/ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@hanami/ui/menu';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@hanami/ui/tabs';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router, usePage } from '@inertiajs/react';
import NumberFlow from '@number-flow/react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type Key } from 'react';
import { Avatar } from './avatar';
import { MenuFila } from './menu-fila';
import { CANALES, ESTADOS, VISTAS, conQuery, diaDe, haceCuanto, horaCorta, queryDe } from './util';

const PESTANAS: { valor: Pestana; texto: string; conteo: keyof BandejaProps['conteos'] }[] = [
    { valor: 'mias', texto: 'Mías', conteo: 'mias' },
    { valor: 'sin-asignar', texto: 'Sin asignar', conteo: 'sinAsignar' },
    { valor: 'todas', texto: 'Todas', conteo: 'todas' },
];

const botonIcono = 'size-8! shrink-0 rounded-lg border-0 bg-transparent p-0! text-muted-foreground hover:bg-accent hover:text-foreground';

function Marca({ activo }: { activo: boolean }) {
    return <HugeiconsIcon icon={Tick02Icon} size={14} className={cn('ml-auto size-3.5', !activo && 'invisible')} aria-hidden />;
}

/** Lleva más de un día esperando respuesta: lo último lo escribió el cliente y sigue abierta. */
function esperaRespuesta(c: ConversacionResumen) {
    return (
        c.estado === 'abierta' &&
        c.ultimoMensaje?.autor === 'contacto' &&
        !!c.ultimoMensajeAt &&
        Date.now() - new Date(c.ultimoMensajeAt).getTime() > 86400000
    );
}

function Fila({ c, activa, href, nombre, yo }: { c: ConversacionResumen; activa: boolean; href: string; nombre: string; yo: number }) {
    const canal = CANALES[c.canal];
    // Las resueltas muestran a qué hora se resolvieron: el día ya lo dice el separador.
    const resuelta = c.estado === 'resuelta' && c.resueltaAt;
    const ultimo = c.ultimoMensaje;
    // La que está abierta ya se leyó: se marca al tiro, sin esperar la respuesta del servidor.
    const noLeidos = activa ? 0 : c.noLeidos;
    const espera = esperaRespuesta(c);
    // Lo asignado a uno mismo no se repite en cada fila; sí quién la tiene si es otra persona o nadie.
    const quien = c.agente ? (c.agente.id === yo ? null : c.agente.nombre) : 'Sin asignar';

    return (
        <Button
            render={<Link href={href} preserveScroll preserveState />}
            aria-label={nombre}
            aria-current={activa ? 'page' : undefined}
            className={cn(
                'relative grid w-full grid-cols-[36px_1fr] items-start gap-3 rounded-xl py-2.5 pr-3 pl-4 text-left no-underline transition-colors duration-150',
                // Línea fina entre filas, desde el texto (no bajo el avatar); la última del día no la lleva.
                'after:bg-border/70 after:absolute after:right-3 after:bottom-0 after:left-[64px] after:h-px',
                activa ? 'bg-success/8 hover:bg-success/8 after:hidden' : 'hover:bg-muted/60 hover:after:hidden',
            )}
        >
            {noLeidos > 0 && <span aria-hidden className="bg-success absolute top-[26px] left-1.5 size-1.5 rounded-full" />}
            <Avatar nombre={c.contacto.nombre} semilla={c.contacto.id} className="ring-foreground/5 size-9 self-start ring-1" />
            <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex h-5 items-center gap-1.5">
                    <span className={cn('text-foreground min-w-0 truncate text-sm', noLeidos > 0 ? 'font-semibold' : 'font-medium')}>
                        {c.contacto.nombre}
                    </span>
                    <HugeiconsIcon icon={canal.icono} size={12} className="text-muted-foreground/70 size-3 shrink-0" aria-label={canal.nombre} />
                    {c.piensa && <ActividadDelAgente desde={c.ultimoMensajeAt} className="shrink-0" />}
                    {/* Al pasar por encima, ahí va el botón «…» del menú de la fila. */}
                    {resuelta ? (
                        <time
                            dateTime={c.resueltaAt ?? undefined}
                            title={`Resuelta a las ${horaCorta(c.resueltaAt!)}`}
                            className="text-success ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-medium tabular-nums group-hover/fila:invisible group-has-[[aria-expanded=true]]/fila:invisible"
                        >
                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} className="size-3" aria-hidden />
                            {horaCorta(c.resueltaAt!)}
                        </time>
                    ) : (
                        <time
                            dateTime={c.ultimoMensajeAt ?? undefined}
                            title={espera ? 'Esperando respuesta' : undefined}
                            className={cn(
                                'ml-auto shrink-0 text-xs tabular-nums group-hover/fila:invisible group-has-[[aria-expanded=true]]/fila:invisible',
                                espera ? 'text-foreground/70 font-semibold' : 'text-muted-foreground',
                            )}
                        >
                            {haceCuanto(c.ultimoMensajeAt)}
                        </time>
                    )}
                </span>
                <span className={cn('truncate text-[13px] leading-[18px]', noLeidos > 0 ? 'text-foreground/85' : 'text-muted-foreground')}>
                    {ultimo ? (
                        <>
                            {ultimo.autor !== 'contacto' && (
                                <span className="text-muted-foreground/80">{ultimo.autor === 'bot' ? 'IA' : 'Equipo'}: </span>
                            )}
                            {ultimo.cuerpo}
                        </>
                    ) : (
                        'Sin mensajes'
                    )}
                </span>
                {noLeidos > 0 && <span className="sr-only">{noLeidos > 99 ? '99+' : noLeidos} sin leer</span>}
                {espera && <span className="sr-only">Esperando respuesta</span>}
                {(quien || c.etiquetas.length > 0) && (
                    <span className="mt-1.5 flex h-4 min-w-0 items-center gap-1 overflow-hidden">
                        {quien && (
                            <span className="text-muted-foreground/80 mr-0.5 inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium">
                                <span aria-hidden className={cn('size-1.5 rounded-full', c.agente ? 'bg-success/60' : 'bg-muted-foreground/40')} />
                                {quien}
                            </span>
                        )}
                        {c.etiquetas.map((e) => (
                            <Etiqueta key={e} texto={e} className="rounded-[5px] px-1 text-[10px] leading-3.5" />
                        ))}
                    </span>
                )}
            </span>
        </Button>
    );
}

/** Una fila con la forma de una conversación, mientras llega la página que sigue. */
function FilaFantasma() {
    const bloque = 'bg-(--skullet-base) motion-safe:animate-pulse rounded';
    return (
        <div aria-hidden className="flex gap-3 py-3 pr-3 pl-4">
            <span className={cn(bloque, 'size-9 shrink-0 rounded-full')} />
            <span className="flex flex-1 flex-col gap-2 py-0.5">
                <span className="flex justify-between">
                    <span className={cn(bloque, 'h-2.5 w-20')} />
                    <span className={cn(bloque, 'h-2.5 w-16')} />
                </span>
                <span className="flex justify-between">
                    <span className={cn(bloque, 'h-3 w-32')} />
                    <span className={cn(bloque, 'h-2.5 w-10')} />
                </span>
                <span className={cn(bloque, 'h-3 w-4/5')} />
            </span>
        </div>
    );
}

const POR_PAGINA_FANTASMA = 4;

/**
 * La lista completa: la primera página llega con la visita y las que siguen (de a 100) se piden al acercarse al final.
 * Si cambia el filtro, vuelve a la primera. Lo que llega en vivo recarga la primera y no repite filas.
 */
function usePaginas(primera: ConversacionResumen[], siguiente: number | null, query: Record<string, string>) {
    const clave = JSON.stringify(query);
    const [mas, setMas] = useState({ clave, filas: [] as ConversacionResumen[], siguiente });
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState(false);
    if (mas.clave !== clave) setMas({ clave, filas: [], siguiente });

    const ids = new Set(primera.map((c) => c.id));
    const lista = [...primera, ...mas.filas.filter((c) => !ids.has(c.id))];
    const pendiente = mas.clave === clave ? mas.siguiente : siguiente;

    const cargarMas = async () => {
        if (pendiente === null || cargando) return;
        setCargando(true);
        setError(false);
        try {
            const r = await fetch(conQuery('/conversaciones/lista', { ...query, pagina: String(pendiente) }), {
                headers: { Accept: 'application/json' },
            });
            if (!r.ok) throw new Error(String(r.status));
            const datos: { conversaciones: ConversacionResumen[]; siguiente: number | null } = await r.json();
            setMas((m) => (m.clave === clave ? { clave, filas: [...m.filas, ...datos.conversaciones], siguiente: datos.siguiente } : m));
        } catch {
            setError(true);
        } finally {
            setCargando(false);
        }
    };

    return { lista, hayMas: pendiente !== null, cargando, error, cargarMas };
}

/** Sólo se dibujan las filas que se ven (y unas pocas más): con cientos de conversaciones el scroll sigue liviano. */
type Item = { tipo: 'conversacion'; c: ConversacionResumen; ultimaDelDia: boolean } | { tipo: 'dia'; texto: string; cuantas: number };

/** Las filas, con un separador cada vez que cambia el día en que se resolvieron (sólo en Resueltas). */
function conDias(lista: ConversacionResumen[], porDia: boolean): Item[] {
    if (!porDia) return lista.map((c) => ({ tipo: 'conversacion', c, ultimaDelDia: false }));
    const items: Item[] = [];
    let dia = null as Extract<Item, { tipo: 'dia' }> | null;
    for (const c of lista) {
        const fecha = c.resueltaAt ?? c.ultimoMensajeAt;
        const texto = fecha ? diaDe(fecha) : 'Sin fecha';
        if (dia?.texto !== texto) {
            const anterior = items[items.length - 1];
            if (anterior?.tipo === 'conversacion') anterior.ultimaDelDia = true;
            dia = { tipo: 'dia', texto, cuantas: 0 };
            items.push(dia);
        }
        dia.cuantas++;
        items.push({ tipo: 'conversacion', c, ultimaDelDia: false });
    }
    return items;
}

function SeparadorDia({ texto, cuantas, primero }: { texto: string; cuantas: number; primero: boolean }) {
    return (
        <div role="heading" aria-level={2} className={cn('flex items-center gap-2 pr-3 pb-1 pl-4', primero ? 'pt-1' : 'pt-4')}>
            <span className="text-foreground/80 text-xs font-semibold">{texto}</span>
            <span className="text-muted-foreground text-xs font-medium tabular-nums">{cuantas}</span>
            <span aria-hidden className="bg-border h-px flex-1" />
        </div>
    );
}

/** Fija al pie de la lista, como en wasin-lite: la entrada a Archivadas con su cifra, se mueva lo que se mueva arriba. */
function EntradaArchivadas({ cuantas, onAbrir }: { cuantas: number; onAbrir: () => void }) {
    return (
        <div className="border-border shrink-0 border-t px-1.5 py-1.5">
            <Button
                aria-label={`Ver archivadas (${cuantas})`}
                onClick={onAbrir}
                className="text-muted-foreground hover:text-foreground hover:bg-muted/60 flex h-11! w-full items-center justify-start gap-3 rounded-xl border-0! bg-transparent! px-4! text-left text-sm font-medium shadow-none!"
            >
                <span className="grid size-9 shrink-0 place-items-center">
                    <HugeiconsIcon icon={Archive02Icon} size={17} className="size-[17px]" aria-hidden />
                </span>
                <span className="flex-1">Archivadas</span>
                <span className="text-xs tabular-nums">{cuantas}</span>
            </Button>
        </div>
    );
}

function FilasVirtuales({
    lista,
    hayMas,
    cargando,
    error,
    cargarMas,
    abierta,
    query,
    nombreDe,
    porDia,
}: ReturnType<typeof usePaginas> & {
    abierta: number | null;
    query: Record<string, string>;
    nombreDe: (c: ConversacionResumen) => string;
    porDia: boolean;
}) {
    const zona = useRef<HTMLDivElement>(null);
    const { auth } = usePage<SharedData>().props;
    const reducir = useReducedMotion() ?? false;
    const fantasmas = hayMas && !error ? POR_PAGINA_FANTASMA : 0;

    // Con la lista bajada, lo que llega no la mueve: se congela el orden que se está leyendo (los datos de cada fila
    // sí se actualizan) y arriba aparece «N nuevas». Al volver arriba, o con ese botón, se suelta y todo sube.
    const [congelada, setCongelada] = useState<{ orden: number[]; hasta: string; vistas: Map<number, string | null> } | null>(null);
    const { mostrada, nuevas } = useMemo(() => {
        if (!congelada) return { mostrada: lista, nuevas: [] as ConversacionResumen[] };
        const porId = new Map(lista.map((c) => [c.id, c]));
        const fijas = congelada.orden.flatMap((id) => porId.get(id) ?? []);
        const enOrden = new Set(congelada.orden);
        // Las de páginas que se cargan después son más viejas que lo congelado: van al final. Las más nuevas esperan.
        const resto = lista.filter((c) => !enOrden.has(c.id));
        const esperan = resto.filter((c) => (c.ultimoMensajeAt ?? '') > congelada.hasta);
        const cambiaron = fijas.filter((c) => congelada.vistas.get(c.id) !== c.ultimoMensajeAt && c.ultimoMensaje?.autor === 'contacto');
        return {
            mostrada: [...fijas, ...resto.filter((c) => !esperan.includes(c))],
            nuevas: [...esperan, ...cambiaron].sort((a, b) => ((b.ultimoMensajeAt ?? '') > (a.ultimoMensajeAt ?? '') ? 1 : -1)),
        };
    }, [lista, congelada]);
    const items = conDias(mostrada, porDia);
    const virtual = useVirtualizer({
        count: items.length + fantasmas,
        getScrollElement: () => zona.current,
        estimateSize: (i) => (items[i]?.tipo === 'dia' ? 36 : 80),
        overscan: 8,
        // Aire arriba y abajo, como el px-1.5 de los lados, así la primera fila no toca las pestañas.
        paddingStart: 6,
        paddingEnd: 6,
        getItemKey: (i) => {
            const item = items[i];
            if (!item) return `fantasma-${i}`;
            return item.tipo === 'dia' ? `dia-${item.texto}` : item.c.id;
        },
    });
    const filas = virtual.getVirtualItems();
    const ultima = filas[filas.length - 1]?.index ?? 0;

    const bajada = (virtual.scrollOffset ?? 0) > 120;
    const arriba = (virtual.scrollOffset ?? 0) < 24;
    useEffect(() => {
        if (bajada && !congelada) {
            setCongelada({
                orden: lista.map((c) => c.id),
                hasta: lista.reduce((max, c) => ((c.ultimoMensajeAt ?? '') > max ? (c.ultimoMensajeAt ?? '') : max), ''),
                vistas: new Map(lista.map((c) => [c.id, c.ultimoMensajeAt])),
            });
        } else if (arriba && congelada) {
            setCongelada(null);
        }
    }, [bajada, arriba, congelada, lista]);

    // El último mensaje que se vio de cada conversación. Entra con LLEGA sólo la que ya estaba en la lista y recibió
    // un mensaje del contacto: no la que se acaba de crear ni la que cambió porque respondió el equipo. La key de la
    // fila lleva la hora, así la animación corre una sola vez por mensaje.
    const vistas = useRef<Map<number, string | null> | null>(null);
    const llego = (c: ConversacionResumen) => {
        const antes = vistas.current?.get(c.id);
        return antes !== undefined && antes !== c.ultimoMensajeAt && c.ultimoMensaje?.autor === 'contacto';
    };
    useEffect(() => {
        vistas.current = new Map(mostrada.map((c) => [c.id, c.ultimoMensajeAt]));
    }, [mostrada]);

    // Como en WhatsApp Web: cuando una conversación sube al primer lugar, se desliza y las demás bajan. Parte apagado
    // para que las filas no se acomoden con animación mientras se miden al entrar.
    const [mover, setMover] = useState(false);
    useEffect(() => {
        const t = window.setTimeout(() => setMover(true), 600);
        return () => window.clearTimeout(t);
    }, []);

    // Las que están subiendo van por encima hasta que llegan. Se marca la hora en que se vio subir, porque la lista
    // se vuelve a pintar durante el viaje (llega «Razonando», cambian los conteos) y ahí ya no hay posición anterior.
    const posiciones = useRef(new Map<Key, number>());
    const subiendo = useRef(new Map<Key, number>());
    const sube = (key: Key, start: number) => {
        const antes = posiciones.current.get(key);
        if (antes !== undefined && start < antes - 1) subiendo.current.set(key, performance.now());
        const desde = subiendo.current.get(key);
        return desde !== undefined && performance.now() - desde < 600;
    };
    useEffect(() => {
        posiciones.current = new Map(filas.map((f) => [f.key, f.start]));
    });

    // Cuando faltan 20 filas para el final, la página que sigue: al llegar abajo normalmente ya está.
    useEffect(() => {
        if (hayMas && !cargando && !error && ultima >= items.length - 20) void cargarMas();
    }, [ultima, items.length, hayMas, cargando, error, cargarMas]);

    return (
        <div className="relative flex min-h-0 flex-1 flex-col">
            <AnimatePresence>
                {nuevas.length > 0 && (
                    <motion.div
                        key="nuevas"
                        initial={{ opacity: 0, y: reducir ? 0 : -8, scale: reducir ? 1 : 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: reducir ? 0 : -8, scale: reducir ? 1 : 0.96 }}
                        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                        className="pointer-events-none absolute inset-x-0 top-2.5 z-30 flex justify-center"
                    >
                        <Button
                            aria-label={`Ver ${nuevas.length === 1 ? 'la conversación nueva' : `las ${nuevas.length} conversaciones nuevas`}`}
                            onClick={() => virtual.scrollToOffset(0, { behavior: reducir ? 'auto' : 'smooth' })}
                            className="bg-success! hover:bg-success/90! pointer-events-auto h-9! gap-2! rounded-full! border-0! py-0! pr-3.5! pl-2.5! text-[13px] font-semibold text-white! shadow-[0_6px_18px_-6px_color-mix(in_oklab,var(--success)_60%,transparent)]!"
                        >
                            <HugeiconsIcon icon={ArrowUp02Icon} size={16} strokeWidth={2} className="size-4" aria-hidden />
                            {/* Las caras de quienes escribieron, como en X: hasta tres, montadas. */}
                            <span className="flex -space-x-2">
                                <AnimatePresence initial={false}>
                                    {nuevas.slice(0, 3).map((c) => (
                                        <motion.span
                                            key={c.id}
                                            layout
                                            initial={{ opacity: 0, scale: reducir ? 1 : 0.6 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: reducir ? 1 : 0.6 }}
                                            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                                            className="ring-success rounded-full ring-2"
                                        >
                                            <Avatar nombre={c.contacto.nombre} semilla={c.contacto.id} className="size-6" />
                                        </motion.span>
                                    ))}
                                </AnimatePresence>
                            </span>
                            {nuevas.length > 3 && <span className="tabular-nums">+{nuevas.length - 3}</span>}
                            {nuevas.length === 1 ? 'escribió' : 'escribieron'}
                        </Button>
                    </motion.div>
                )}
            </AnimatePresence>
            <ZonaScroll etiqueta="Conversaciones de la pestaña" refZona={zona}>
                <ul aria-label="Conversaciones" aria-busy={cargando} className="relative" style={{ height: virtual.getTotalSize() }}>
                    {filas.map((f) => {
                        const item = items[f.index];
                        const c = item?.tipo === 'conversacion' ? item.c : null;
                        return (
                            <li
                                key={f.key}
                                data-index={f.index}
                                ref={virtual.measureElement}
                                className={cn(
                                    'absolute inset-x-0 top-0 px-1.5',
                                    mover && 'transition-transform duration-[460ms] ease-(--ease-mueve) motion-reduce:transition-none',
                                    // Opacas: al cruzarse ninguna deja ver a la otra. La que sube pasa por encima de las que bajan.
                                    'bg-background',
                                    mover && sube(f.key, f.start) && 'z-10',
                                )}
                                style={{ transform: `translateY(${f.start}px)` }}
                            >
                                {item?.tipo === 'dia' ? (
                                    <SeparadorDia texto={item.texto} cuantas={item.cuantas} primero={f.index === 0} />
                                ) : c ? (
                                    <motion.div
                                        key={c.ultimoMensajeAt ?? ''}
                                        {...LLEGA}
                                        // La que sube ya se ve deslizándose: entra sin desvanecerse, sólo con el barrido de luz.
                                        initial={false}
                                        // Al llegar un mensaje del cliente: una luz que cruza la fila una vez (fila-llega, en app.css).
                                        className={cn(
                                            item?.tipo === 'conversacion' && item.ultimaDelDia && '[&_a]:after:hidden',
                                            llego(c) && 'fila-llega',
                                        )}
                                    >
                                        <MenuFila
                                            c={c}
                                            nombre={nombreDe(c)}
                                            yo={auth.user.id}
                                            abierta={abierta}
                                            lista={conQuery('/conversaciones', query)}
                                        >
                                            <Fila
                                                c={c}
                                                yo={auth.user.id}
                                                activa={c.id === abierta}
                                                href={conQuery(`/conversaciones/${c.id}`, query)}
                                                nombre={nombreDe(c)}
                                            />
                                        </MenuFila>
                                    </motion.div>
                                ) : (
                                    <FilaFantasma />
                                )}
                            </li>
                        );
                    })}
                </ul>
                {error && (
                    <p className="text-muted-foreground flex items-center justify-center gap-2 px-4 py-4 text-sm">
                        No se pudieron traer más conversaciones.
                        <Button onClick={() => void cargarMas()} className="h-7! rounded-lg! px-2.5! text-sm">
                            Reintentar
                        </Button>
                    </p>
                )}
            </ZonaScroll>
        </div>
    );
}

/** La columna de la lista: cabecera con filtros, pestañas Mías / Sin asignar / Todas y las filas. */
export function ListaConversaciones({
    filtros,
    conteos,
    conversaciones,
    siguiente,
    abierta,
    cuantasArchivadas,
    filtrosAlLado,
    onAlternarFiltros,
    className,
}: Omit<BandejaProps, 'conversacion' | 'agentes' | 'etiquetasUsadas' | 'respuestasRapidas' | 'porEstado'> & {
    abierta: number | null;
    /** Si el panel de filtros está a la izquierda (sólo en pantallas anchas). */
    filtrosAlLado?: boolean;
    onAlternarFiltros?: () => void;
    className?: string;
}) {
    const ruta = abierta ? `/conversaciones/${abierta}` : '/conversaciones';
    const ir = (cambios: Parameters<typeof queryDe>[1]) =>
        router.get(ruta, queryDe(filtros, cambios), { preserveState: true, preserveScroll: true, replace: true });
    const query = queryDe(filtros);

    // La pestaña cambia al tiro (y su línea se desliza); la lista nueva llega del servidor y mientras tanto va el
    // esqueleto de Skullet con la forma de la que había.
    const [pestana, setPestana] = useState(filtros.pestana);
    const [confirmada, setConfirmada] = useState(filtros.pestana);
    if (confirmada !== filtros.pestana) {
        setConfirmada(filtros.pestana);
        setPestana(filtros.pestana);
    }

    // Si un nombre se repite en la lista, el número de la conversación los distingue para el agente.
    const paginas = usePaginas(conversaciones, siguiente, query);
    const repetidos = new Set(paginas.lista.map((c) => c.contacto.nombre).filter((n, i, todos) => todos.indexOf(n) !== i));
    const nombreDe = (c: ConversacionResumen) => `Conversación con ${c.contacto.nombre}${repetidos.has(c.contacto.nombre) ? ` (#${c.id})` : ''}`;

    return (
        <section aria-label="Lista de conversaciones" className={cn('flex min-h-0 flex-col', className)}>
            <header className="flex h-14 shrink-0 items-center gap-2 px-4">
                {/* El estado se lee como parte del título («Conversaciones abiertas») y se cambia ahí mismo. */}
                {filtros.archivadas ? (
                    <h1 className="flex min-w-0 items-center gap-1 text-base font-semibold tracking-[-0.01em]">
                        <Button
                            aria-label="Volver a la bandeja"
                            onClick={() => ir({ archivadas: false })}
                            className="text-muted-foreground hover:text-foreground hover:bg-accent -ml-1.5 size-8! shrink-0 rounded-lg border-0 bg-transparent p-0!"
                        >
                            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} className="size-4" aria-hidden />
                        </Button>
                        Archivadas
                        <span className="text-muted-foreground ml-1 text-sm font-medium tabular-nums">{cuantasArchivadas}</span>
                    </h1>
                ) : (
                    <h1 className="flex min-w-0 items-baseline gap-1.5 text-base font-semibold tracking-[-0.01em]">
                        <span className="truncate">{filtros.vista ? VISTAS[filtros.vista] : 'Conversaciones'}</span>
                        <Menu onAction={(v) => ir({ estado: v as Estado })}>
                            <MenuTrigger
                                aria-label={`Estado: ${ESTADOS[filtros.estado].plural}`}
                                className="text-success hover:bg-success/10 -mr-1 h-auto! w-auto! shrink-0 gap-0.5! rounded-md border-0 bg-transparent px-1! py-0.5! text-base font-semibold lowercase shadow-none!"
                            >
                                {ESTADOS[filtros.estado].plural}
                                <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="size-3.5" aria-hidden />
                            </MenuTrigger>
                            <MenuContent align="start">
                                <p className="text-muted-foreground px-2 pt-1.5 pb-1 text-[11px] font-semibold uppercase">Mostrar</p>
                                {(Object.keys(ESTADOS) as Estado[]).map((e) => (
                                    <MenuItem key={e} value={e} label={ESTADOS[e].plural}>
                                        {ESTADOS[e].plural}
                                        <Marca activo={filtros.estado === e} />
                                    </MenuItem>
                                ))}
                            </MenuContent>
                        </Menu>
                    </h1>
                )}
                {filtros.vista && (
                    <Button
                        aria-label={`Quitar el filtro ${VISTAS[filtros.vista]}`}
                        onClick={() => ir({ vista: null })}
                        className="text-muted-foreground hover:bg-accent size-6! shrink-0 rounded-full! border-0 bg-transparent! p-0!"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={12} className="size-3" aria-hidden />
                    </Button>
                )}
                <div className="ml-auto flex items-center gap-0.5">
                    {onAlternarFiltros && (
                        <Button
                            aria-label={filtrosAlLado ? 'Ocultar el panel de filtros' : 'Mostrar el panel de filtros'}
                            title={filtrosAlLado ? 'Ocultar filtros' : 'Mostrar filtros'}
                            onClick={onAlternarFiltros}
                            className={cn(botonIcono, 'hidden! xl:inline-flex!', (filtrosAlLado || filtros.canal) && 'text-success bg-success/10')}
                        >
                            <HugeiconsIcon icon={FilterHorizontalIcon} size={16} className="size-4" aria-hidden />
                        </Button>
                    )}
                    <Menu onAction={(v) => ir({ canal: v === 'todos' ? null : (v as 'whatsapp' | 'web') })}>
                        <MenuTrigger
                            aria-label="Filtrar por canal"
                            title="Filtrar por canal"
                            className={cn(botonIcono, filtros.canal && 'text-success bg-success/10', onAlternarFiltros && 'xl:hidden!')}
                        >
                            <HugeiconsIcon icon={FilterHorizontalIcon} size={16} className="size-4" aria-hidden />
                        </MenuTrigger>
                        <MenuContent align="end">
                            <MenuItem value="todos" label="Todos los canales">
                                Todos los canales
                                <Marca activo={!filtros.canal} />
                            </MenuItem>
                            <MenuSeparator />
                            {(['whatsapp', 'web'] as const).map((canal) => (
                                <MenuItem key={canal} value={canal} label={CANALES[canal].nombre}>
                                    <HugeiconsIcon icon={CANALES[canal].icono} size={14} className="size-3.5" aria-hidden />
                                    {CANALES[canal].nombre}
                                    <Marca activo={filtros.canal === canal} />
                                </MenuItem>
                            ))}
                        </MenuContent>
                    </Menu>
                    <Menu onAction={(v) => ir({ orden: v as 'recientes' | 'antiguas' })}>
                        <MenuTrigger aria-label="Ordenar conversaciones" title="Ordenar" className={botonIcono}>
                            <HugeiconsIcon icon={SortingDownIcon} size={16} className="size-4" aria-hidden />
                        </MenuTrigger>
                        <MenuContent align="end">
                            <MenuItem value="recientes" label="Más recientes primero">
                                Más recientes primero
                                <Marca activo={filtros.orden === 'recientes'} />
                            </MenuItem>
                            <MenuItem value="antiguas" label="Más antiguas primero">
                                Más antiguas primero
                                <Marca activo={filtros.orden === 'antiguas'} />
                            </MenuItem>
                        </MenuContent>
                    </Menu>
                </div>
            </header>

            <Tabs
                value={pestana}
                onValueChange={(v) => {
                    if (!v) return;
                    setPestana(v as Pestana);
                    ir({ pestana: v as Pestana });
                }}
                className="flex min-h-0 flex-1 flex-col"
            >
                <TabsList
                    aria-label="Bandejas"
                    className="border-border relative flex! h-10 shrink-0 gap-5! rounded-none! border-b bg-transparent! p-0! px-4!"
                >
                    {PESTANAS.map((p) => (
                        <TabsTab
                            key={p.valor}
                            value={p.valor}
                            className="text-muted-foreground hover:text-foreground aria-selected:text-foreground flex h-10! items-center gap-1.5 rounded-none! border-0! bg-transparent! px-0! text-sm font-semibold shadow-none!"
                        >
                            {p.texto}
                            <span className="text-muted-foreground text-[13px] font-semibold tabular-nums">
                                <NumberFlow value={conteos[p.conteo]} {...NUMERO} />
                            </span>
                        </TabsTab>
                    ))}
                    <Subrayado />
                </TabsList>
                {PESTANAS.map((p) => (
                    <TabsPanel key={p.valor} value={p.valor} className="flex min-h-0 flex-1 flex-col p-0! data-hidden:hidden">
                        {p.valor === pestana && (
                            <EsqueletoQueLlena loading={pestana !== filtros.pestana} label="Cargando conversaciones">
                                {conversaciones.length === 0 ? (
                                    <p className="text-muted-foreground px-6 py-16 text-center text-sm">
                                        {filtros.archivadas ? 'No hay conversaciones archivadas aquí.' : 'No hay conversaciones en este grupo.'}
                                    </p>
                                ) : (
                                    <FilasVirtuales
                                        key={JSON.stringify(query)}
                                        {...paginas}
                                        abierta={abierta}
                                        query={query}
                                        nombreDe={nombreDe}
                                        porDia={filtros.estado === 'resuelta' && !filtros.archivadas}
                                    />
                                )}
                            </EsqueletoQueLlena>
                        )}
                    </TabsPanel>
                ))}
            </Tabs>
            {!filtros.archivadas && <EntradaArchivadas cuantas={cuantasArchivadas} onAbrir={() => ir({ archivadas: true })} />}
        </section>
    );
}
