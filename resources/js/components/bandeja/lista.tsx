import { EsqueletoQueLlena } from '@/components/esqueleto-que-llena';
import { Insignia, tonoDeTexto } from '@/components/insignia';
import { Subrayado } from '@/components/subrayado';
import { ZonaScroll } from '@/components/zona-scroll';
import { ArrowDown01Icon, Cancel01Icon, FilterHorizontalIcon, SortingDownIcon, Tick02Icon } from '@/lib/iconos';
import { LLEGA, NUMERO, REACOMODA } from '@/lib/movimiento';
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
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from './avatar';
import { MenuFila } from './menu-fila';
import { CANALES, ESTADOS, VISTAS, conQuery, haceCuanto, queryDe } from './util';

const PESTANAS: { valor: Pestana; texto: string; conteo: keyof BandejaProps['conteos'] }[] = [
    { valor: 'mias', texto: 'Mías', conteo: 'mias' },
    { valor: 'sin-asignar', texto: 'Sin asignar', conteo: 'sinAsignar' },
    { valor: 'todas', texto: 'Todas', conteo: 'todas' },
];

const botonIcono = 'size-8! shrink-0 rounded-lg border-0 bg-transparent p-0! text-muted-foreground hover:bg-accent hover:text-foreground';

function Marca({ activo }: { activo: boolean }) {
    return <HugeiconsIcon icon={Tick02Icon} size={14} className={cn('ml-auto size-3.5', !activo && 'invisible')} aria-hidden />;
}

function Fila({ c, activa, href, nombre }: { c: ConversacionResumen; activa: boolean; href: string; nombre: string }) {
    const canal = CANALES[c.canal];
    const ultimo = c.ultimoMensaje;
    // La que está abierta ya se leyó: el contador se va al tiro, sin esperar la respuesta del servidor.
    const noLeidos = activa ? 0 : c.noLeidos;

    return (
        <Button
            render={<Link href={href} preserveScroll preserveState />}
            aria-label={nombre}
            aria-current={activa ? 'page' : undefined}
            className={cn(
                'border-border hover:bg-accent/60 relative flex w-full gap-3 border-b px-4 py-3 text-left no-underline transition-colors',
                activa && 'bg-accent hover:bg-accent',
            )}
        >
            {activa && (
                <motion.span layoutId="bandeja-activa" transition={REACOMODA} aria-hidden className="bg-primary absolute inset-y-0 left-0 w-0.5" />
            )}
            <Avatar nombre={c.contacto.nombre} semilla={c.contacto.id} className="mt-0.5 self-start" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-muted-foreground flex items-center gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1">
                        <HugeiconsIcon icon={canal.icono} size={12} className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">{canal.nombre}</span>
                    </span>
                    {/* Al pasar por encima, ahí va el botón «…» del menú de la fila. */}
                    <span className="ml-auto max-w-[45%] truncate group-hover/fila:invisible group-has-[[aria-expanded=true]]/fila:invisible">
                        {c.agente ? c.agente.nombre : 'Sin asignar'}
                    </span>
                </span>
                <span className="flex items-baseline gap-2">
                    <span className={cn('min-w-0 flex-1 truncate text-sm', noLeidos > 0 ? 'font-semibold' : 'font-medium')}>{c.contacto.nombre}</span>
                    <time dateTime={c.ultimoMensajeAt ?? undefined} className="text-muted-foreground shrink-0 text-xs tabular-nums">
                        {haceCuanto(c.ultimoMensajeAt)}
                    </time>
                </span>
                <span className="flex items-center gap-2">
                    <span className={cn('min-w-0 flex-1 truncate text-[13px]', noLeidos > 0 ? 'text-foreground' : 'text-muted-foreground')}>
                        {ultimo ? { contacto: '', agente: 'Equipo: ', bot: 'Bot: ' }[ultimo.autor] + ultimo.cuerpo : 'Sin mensajes'}
                    </span>
                    {noLeidos > 0 && (
                        <span className="bg-primary text-primary-foreground grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full px-1 text-[11px] font-semibold tabular-nums">
                            {noLeidos > 99 ? '99+' : noLeidos}
                            <span className="sr-only"> sin leer</span>
                        </span>
                    )}
                </span>
                {c.etiquetas.length > 0 && (
                    <span className="mt-1 flex flex-wrap gap-1">
                        {c.etiquetas.slice(0, 3).map((e) => (
                            <Insignia key={e} tono={tonoDeTexto(e)}>
                                {e}
                            </Insignia>
                        ))}
                        {c.etiquetas.length > 3 && (
                            <span className="text-muted-foreground px-1 py-px text-[11px] font-medium" title={c.etiquetas.slice(3).join(', ')}>
                                +{c.etiquetas.length - 3}
                            </span>
                        )}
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
        <div aria-hidden className="border-border flex gap-3 border-b px-4 py-3">
            <span className={cn(bloque, 'mt-0.5 size-8 shrink-0 rounded-full')} />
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
function FilasVirtuales({
    lista,
    hayMas,
    cargando,
    error,
    cargarMas,
    abierta,
    query,
    nombreDe,
}: ReturnType<typeof usePaginas> & {
    abierta: number | null;
    query: Record<string, string>;
    nombreDe: (c: ConversacionResumen) => string;
}) {
    const zona = useRef<HTMLDivElement>(null);
    const { auth } = usePage<SharedData>().props;
    const fantasmas = hayMas && !error ? POR_PAGINA_FANTASMA : 0;
    const virtual = useVirtualizer({
        count: lista.length + fantasmas,
        getScrollElement: () => zona.current,
        estimateSize: () => 86,
        overscan: 8,
        getItemKey: (i) => lista[i]?.id ?? `fantasma-${i}`,
    });
    const filas = virtual.getVirtualItems();
    const ultima = filas[filas.length - 1]?.index ?? 0;

    // El último mensaje que se vio de cada conversación. Entra con LLEGA sólo la que ya estaba en la lista y recibió
    // un mensaje del contacto: no la que se acaba de crear ni la que cambió porque respondió el equipo. La key de la
    // fila lleva la hora, así la animación corre una sola vez por mensaje.
    const vistas = useRef<Map<number, string | null> | null>(null);
    const llego = (c: ConversacionResumen) => {
        const antes = vistas.current?.get(c.id);
        return antes !== undefined && antes !== c.ultimoMensajeAt && c.ultimoMensaje?.autor === 'contacto';
    };
    useEffect(() => {
        vistas.current = new Map(lista.map((c) => [c.id, c.ultimoMensajeAt]));
    }, [lista]);

    // Cuando faltan 20 filas para el final, la página que sigue: al llegar abajo normalmente ya está.
    useEffect(() => {
        if (hayMas && !cargando && !error && ultima >= lista.length - 20) void cargarMas();
    }, [ultima, lista.length, hayMas, cargando, error, cargarMas]);

    return (
        <ZonaScroll etiqueta="Conversaciones de la pestaña" refZona={zona}>
            <ul aria-label="Conversaciones" aria-busy={cargando} className="relative" style={{ height: virtual.getTotalSize() }}>
                {filas.map((f) => {
                    const c = lista[f.index];
                    return (
                        <li
                            key={f.key}
                            data-index={f.index}
                            ref={virtual.measureElement}
                            className="absolute inset-x-0 top-0"
                            style={{ transform: `translateY(${f.start}px)` }}
                        >
                            {c ? (
                                <motion.div key={c.ultimoMensajeAt ?? ''} {...LLEGA} initial={llego(c) ? LLEGA.initial : false}>
                                    <MenuFila
                                        c={c}
                                        nombre={nombreDe(c)}
                                        yo={auth.user.id}
                                        abierta={abierta}
                                        lista={conQuery('/conversaciones', query)}
                                    >
                                        <Fila
                                            c={c}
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
    );
}

/** La columna de la lista: cabecera con filtros, pestañas Mías / Sin asignar / Todas y las filas. */
export function ListaConversaciones({
    filtros,
    conteos,
    conversaciones,
    siguiente,
    abierta,
    className,
}: Omit<BandejaProps, 'conversacion' | 'agentes' | 'etiquetasUsadas' | 'respuestasRapidas'> & { abierta: number | null; className?: string }) {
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
                <h1 className="text-base font-semibold">{filtros.vista ? VISTAS[filtros.vista] : 'Conversaciones'}</h1>
                {filtros.vista && (
                    <Button
                        aria-label={`Quitar el filtro ${VISTAS[filtros.vista]}`}
                        onClick={() => ir({ vista: null })}
                        className="text-muted-foreground hover:bg-accent size-6! rounded-full! border-0 bg-transparent! p-0!"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={12} className="size-3" aria-hidden />
                    </Button>
                )}
                <Menu onAction={(v) => ir({ estado: v as Estado })}>
                    <MenuTrigger
                        aria-label={`Estado: ${ESTADOS[filtros.estado].plural}`}
                        className="bg-muted text-muted-foreground hover:bg-accent h-6! w-auto! gap-1! rounded-full border-0 px-2! text-xs font-medium"
                    >
                        {ESTADOS[filtros.estado].plural}
                        <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="size-3" aria-hidden />
                    </MenuTrigger>
                    <MenuContent align="start">
                        {(Object.keys(ESTADOS) as Estado[]).map((e) => (
                            <MenuItem key={e} value={e} label={ESTADOS[e].plural}>
                                {ESTADOS[e].plural}
                                <Marca activo={filtros.estado === e} />
                            </MenuItem>
                        ))}
                    </MenuContent>
                </Menu>
                <div className="ml-auto flex items-center gap-0.5">
                    <Menu onAction={(v) => ir({ canal: v === 'todos' ? null : (v as 'whatsapp' | 'web') })}>
                        <MenuTrigger
                            aria-label="Filtrar por canal"
                            title="Filtrar por canal"
                            className={cn(botonIcono, filtros.canal && 'text-primary')}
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
                            className="text-muted-foreground hover:text-foreground aria-selected:text-foreground flex h-10! items-center gap-1.5 rounded-none! border-0! bg-transparent! px-0! text-sm font-medium shadow-none!"
                        >
                            {p.texto}
                            <span
                                className={cn(
                                    'rounded-full px-1.5 text-[11px] font-semibold tabular-nums transition-colors duration-150',
                                    pestana === p.valor ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
                                )}
                            >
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
                                    <p className="text-muted-foreground px-6 py-16 text-center text-sm">No hay conversaciones en este grupo.</p>
                                ) : (
                                    <FilasVirtuales key={JSON.stringify(query)} {...paginas} abierta={abierta} query={query} nombreDe={nombreDe} />
                                )}
                            </EsqueletoQueLlena>
                        )}
                    </TabsPanel>
                ))}
            </Tabs>
        </section>
    );
}
