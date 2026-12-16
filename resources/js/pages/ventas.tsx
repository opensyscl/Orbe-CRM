import { Avatar } from '@/components/bandeja/avatar';
import { haceCuanto } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { NuevoNegocio } from '@/components/ventas/nuevo-negocio';
import { PanelNegocio } from '@/components/ventas/panel-negocio';
import { dinero } from '@/components/ventas/util';
import { ZonaScroll } from '@/components/zona-scroll';
import AppLayout from '@/layouts/app-layout';
import { Add01Icon, MoreHorizontalIcon, Search01Icon } from '@/lib/iconos';
import { ENTRA, REACOMODA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type Columna, type NegocioTarjeta, type VentasProps } from '@/types/ventas';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@hanami/ui/menu';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { motion } from 'motion/react';
import { Fragment, useEffect, useRef, useState, type DragEvent } from 'react';

type Arrastre = { id: number; etapa: number; indice: number };

const colorColumna: Record<Columna['desenlace'], string> = {
    normal: 'bg-primary/40',
    ganado: 'bg-success',
    perdido: 'bg-danger',
};

/** Las columnas con el negocio ya movido, para que el tablero cambie antes de que conteste el servidor. */
function moverLocal(columnas: Columna[], id: number, etapa: number, indice: number): Columna[] {
    const negocio = columnas.flatMap((c) => c.negocios).find((n) => n.id === id);
    if (!negocio) return columnas;
    return columnas.map((c) => {
        const sin = c.negocios.filter((n) => n.id !== id);
        if (c.id !== etapa) return { ...c, negocios: sin, suma: sin.reduce((s, n) => s + n.monto, 0) };
        const con = [...sin.slice(0, indice), negocio, ...sin.slice(indice)];
        return { ...c, negocios: con, suma: con.reduce((s, n) => s + n.monto, 0) };
    });
}

function query(filtros: VentasProps['filtros']) {
    const q: Record<string, string> = {};
    if (filtros.q) q.q = filtros.q;
    if (filtros.mios) q.mios = '1';
    return q;
}

function Buscador({ filtros }: { filtros: VentasProps['filtros'] }) {
    const [texto, setTexto] = useState(filtros.q);

    useEffect(() => {
        if (texto === filtros.q) return;
        const espera = window.setTimeout(
            () => router.get('/ventas', query({ ...filtros, q: texto }), { preserveState: true, preserveScroll: true, replace: true }),
            250,
        );
        return () => window.clearTimeout(espera);
    }, [texto, filtros]);

    return (
        <div className="relative w-full sm:w-64">
            <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden
            />
            <Input
                aria-label="Buscar negocios"
                placeholder="Negocio, contacto o empresa"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                className="h-9! w-full pl-9!"
            />
        </div>
    );
}

function Tarjeta({
    negocio,
    columnas,
    etapa,
    href,
    arrastrando,
    onArrastrar,
    onSoltar,
    onMover,
    onAbrir,
}: {
    negocio: NegocioTarjeta;
    columnas: Columna[];
    etapa: number;
    href: string;
    arrastrando: boolean;
    onArrastrar: (e: DragEvent) => void;
    onSoltar: () => void;
    onMover: (etapa: number) => void;
    onAbrir: () => void;
}) {
    return (
        // Al llegar a otra columna entra suave; dentro de la columna, viaja a su lugar.
        <motion.li
            layout="position"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1, transition: ENTRA }}
            transition={REACOMODA}
            data-negocio={negocio.id}
        >
            {/* El arrastre nativo va en un div: motion se queda con onDragStart/onDragEnd del li. */}
            <div
                draggable
                onDragStart={onArrastrar}
                onDragEnd={onSoltar}
                className={cn(
                    'group border-border bg-card relative rounded-2xl border transition-[opacity,box-shadow] hover:shadow-sm',
                    arrastrando && 'opacity-40',
                )}
            >
                <Link href={href} preserveScroll preserveState onClick={onAbrir} className="grid gap-2 p-3 pr-9" draggable={false}>
                    <span className="text-sm leading-snug font-medium">{negocio.titulo}</span>
                    <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
                        <Avatar nombre={negocio.contacto.nombre} semilla={negocio.contacto.id} className="size-4" />
                        <span className="truncate">{negocio.contacto.empresa ?? negocio.contacto.nombre}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold tabular-nums">{dinero(negocio.monto)}</span>
                        <span className="flex items-center gap-1.5">
                            <span className="text-muted-foreground text-[11px]">{haceCuanto(negocio.actualizado)}</span>
                            {negocio.responsable && (
                                <span title={negocio.responsable.nombre}>
                                    <Avatar nombre={negocio.responsable.nombre} className="size-5 text-[9px]" />
                                </span>
                            )}
                        </span>
                    </span>
                </Link>
                <Menu onAction={(v) => onMover(Number(v))}>
                    <MenuTrigger
                        aria-label={`Mover «${negocio.titulo}» a otra etapa`}
                        className="text-muted-foreground hover:bg-accent absolute top-2 right-2 grid size-7! place-items-center rounded-lg! border-0 bg-transparent p-0! opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
                    >
                        <HugeiconsIcon icon={MoreHorizontalIcon} size={16} className="size-4" aria-hidden />
                    </MenuTrigger>
                    <MenuContent align="end">
                        {columnas
                            .filter((c) => c.id !== etapa)
                            .map((c) => (
                                <MenuItem key={c.id} value={String(c.id)} label={`Mover a ${c.nombre}`}>
                                    Mover a {c.nombre}
                                </MenuItem>
                            ))}
                    </MenuContent>
                </Menu>
            </div>
        </motion.li>
    );
}

export default function Ventas({ filtros, etapas, equipo, negocio, diasCerrados, nuevo }: VentasProps) {
    const { auth } = usePage<SharedData>().props;
    const [columnas, setColumnas] = useState(etapas);
    const [arrastre, setArrastre] = useState<Arrastre | null>(null);
    const [creando, setCreando] = useState(nuevo !== null);
    // La tarjeta tocada: el panel se abre con ella mientras llega el negocio.
    const [abriendo, setAbriendo] = useState<NegocioTarjeta | null>(null);
    const listas = useRef(new Map<number, HTMLOListElement>());

    // Lo que manda el servidor manda: al recargar, el tablero toma sus columnas.
    useEffect(() => setColumnas(etapas), [etapas]);

    const sufijo = new URLSearchParams(query(filtros)).toString();
    const enlace = (id: number) => `/ventas/${id}${sufijo ? `?${sufijo}` : ''}`;
    const cerrarPanel = () => {
        setAbriendo(null);
        router.get('/ventas', query(filtros), { preserveScroll: true, preserveState: true });
    };

    const mover = (id: number, etapa: number, indice: number) => {
        setColumnas((c) => moverLocal(c, id, etapa, indice));
        router.patch(`/ventas/${id}/etapa`, { etapa_id: etapa, posicion: indice }, { preserveScroll: true, preserveState: true });
    };

    /** En qué lugar de la columna caería la tarjeta, según la altura del puntero. */
    const indiceEn = (etapa: number, y: number, arrastrado: number) => {
        const tarjetas = [...(listas.current.get(etapa)?.querySelectorAll<HTMLElement>('[data-negocio]') ?? [])].filter(
            (el) => Number(el.dataset.negocio) !== arrastrado,
        );
        const i = tarjetas.findIndex((el) => {
            const r = el.getBoundingClientRect();
            return y < r.top + r.height / 2;
        });
        return i === -1 ? tarjetas.length : i;
    };

    const abiertas = columnas.filter((c) => c.desenlace === 'normal');
    const totalAbierto = abiertas.reduce((s, c) => s + c.suma, 0);
    const cantidadAbierta = abiertas.reduce((s, c) => s + c.negocios.length, 0);

    return (
        <AppLayout>
            <Head title={negocio ? negocio.titulo : 'Ventas'} />
            <HanamiZona className="flex h-full min-h-0 flex-col">
                <header className="flex flex-wrap items-center gap-3 px-4 pt-6 pb-4 md:px-6">
                    <div className="mr-auto">
                        <h1 className="text-2xl font-bold tracking-tight">Ventas</h1>
                        <p className="text-muted-foreground mt-0.5 text-sm">
                            {cantidadAbierta === 1 ? '1 negocio abierto' : `${cantidadAbierta} negocios abiertos`} ·{' '}
                            <span className="tabular-nums">{dinero(totalAbierto)}</span>
                        </p>
                    </div>
                    <Buscador filtros={filtros} />
                    <SegmentedControl
                        aria-label="De quién"
                        value={filtros.mios ? 'mios' : 'todos'}
                        onValueChange={(v) =>
                            v && router.get('/ventas', query({ ...filtros, mios: v === 'mios' }), { preserveState: true, preserveScroll: true })
                        }
                    >
                        <SegmentedControlIndicator />
                        <SegmentedControlItem value="todos">Todos</SegmentedControlItem>
                        <SegmentedControlItem value="mios">Míos</SegmentedControlItem>
                    </SegmentedControl>
                    <Button data-variant="solid" onClick={() => setCreando(true)} className="h-9! gap-1.5! px-4! text-[13px]">
                        <HugeiconsIcon icon={Add01Icon} size={16} className="size-4" aria-hidden />
                        Nuevo negocio
                    </Button>
                </header>

                <ZonaScroll horizontal etiqueta="Etapas de ventas" contenido="flex h-full gap-3 px-4 pb-6 md:px-6">
                    {columnas.map((c) => {
                        const aqui = arrastre?.etapa === c.id;
                        return (
                            <section
                                key={c.id}
                                aria-label={`Etapa ${c.nombre}`}
                                onDragOver={(e) => {
                                    if (!arrastre) return;
                                    e.preventDefault();
                                    const indice = indiceEn(c.id, e.clientY, arrastre.id);
                                    if (arrastre.etapa !== c.id || arrastre.indice !== indice) setArrastre({ ...arrastre, etapa: c.id, indice });
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    if (arrastre) mover(arrastre.id, c.id, arrastre.indice);
                                    setArrastre(null);
                                }}
                                className={cn(
                                    'bg-muted/60 flex max-h-full w-[272px] shrink-0 flex-col rounded-3xl p-2 transition-colors',
                                    aqui && 'bg-accent',
                                )}
                            >
                                <header className="px-2 pt-1.5 pb-2.5">
                                    <span aria-hidden className={cn('mb-2.5 block h-1 rounded-full', colorColumna[c.desenlace])} />
                                    <div className="flex items-baseline justify-between gap-2">
                                        <h2 className="text-sm font-semibold">
                                            {c.nombre} <span className="text-muted-foreground font-normal">{c.negocios.length}</span>
                                        </h2>
                                        <span className="text-muted-foreground text-xs tabular-nums">{dinero(c.suma)}</span>
                                    </div>
                                    {c.desenlace !== 'normal' && (
                                        <p className="text-muted-foreground mt-0.5 text-[11px]">Últimos {diasCerrados} días</p>
                                    )}
                                </header>
                                <ol
                                    ref={(el) => {
                                        if (el) listas.current.set(c.id, el);
                                        else listas.current.delete(c.id);
                                    }}
                                    aria-label={`Negocios en ${c.nombre}`}
                                    className="flex min-h-16 flex-col gap-2 overflow-y-auto"
                                >
                                    {c.negocios.map((n, i) => (
                                        <Fragment key={n.id}>
                                            {aqui && arrastre.indice === i && arrastre.id !== n.id && (
                                                <li aria-hidden className="bg-primary/50 h-0.5 rounded-full" />
                                            )}
                                            <Tarjeta
                                                negocio={n}
                                                columnas={columnas}
                                                etapa={c.id}
                                                href={enlace(n.id)}
                                                arrastrando={arrastre?.id === n.id}
                                                onArrastrar={(e) => {
                                                    e.dataTransfer.effectAllowed = 'move';
                                                    e.dataTransfer.setData('text/plain', String(n.id));
                                                    setArrastre({ id: n.id, etapa: c.id, indice: i });
                                                }}
                                                onSoltar={() => setArrastre(null)}
                                                onMover={(etapa) => mover(n.id, etapa, columnas.find((x) => x.id === etapa)?.negocios.length ?? 0)}
                                                onAbrir={() => n.id !== negocio?.id && setAbriendo(n)}
                                            />
                                        </Fragment>
                                    ))}
                                    {aqui && arrastre.indice >= c.negocios.filter((n) => n.id !== arrastre.id).length && (
                                        <li aria-hidden className="bg-primary/50 h-0.5 rounded-full" />
                                    )}
                                    {c.negocios.length === 0 && !aqui && (
                                        <li className="text-muted-foreground border-border rounded-2xl border border-dashed px-3 py-5 text-center text-xs">
                                            Arrastra un negocio aquí
                                        </li>
                                    )}
                                </ol>
                            </section>
                        );
                    })}
                </ZonaScroll>

                <PanelNegocio negocio={negocio} abriendo={abriendo} etapas={columnas} equipo={equipo} onCerrar={cerrarPanel} />
                <NuevoNegocio
                    abierto={creando}
                    onCerrar={() => setCreando(false)}
                    etapas={columnas}
                    equipo={equipo}
                    yo={auth.user.id}
                    borrador={nuevo}
                />
            </HanamiZona>
        </AppLayout>
    );
}
