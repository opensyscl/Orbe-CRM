import { IconoAgente, NOMBRE_CANAL } from '@/components/agentes/piezas';
import { HanamiZona } from '@/components/hanami-zona';
import { IconoKubai } from '@/components/icono-kubai';
import { ZonaScroll } from '@/components/zona-scroll';
import AppLayout from '@/layouts/app-layout';
import {
    Add01Icon,
    ArrowDown01Icon,
    Cancel01Icon,
    Copy01Icon,
    Delete02Icon,
    GridViewIcon,
    LeftToRightListBulletIcon,
    MoreHorizontalIcon,
    PencilEdit02Icon,
    Search01Icon,
    ViewIcon,
} from '@/lib/iconos';
import { FILA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type FilaAgente, type Plantilla } from '@/types/agentes';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle } from '@hanami/ui/drawer';
import { Input } from '@hanami/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@hanami/ui/menu';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, Link, router } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

type Pestana = 'todos' | 'publicados' | 'borradores';
type Orden = { col: 'nombre' | 'publicado' | 'conversaciones' | 'editado'; sube: boolean };

const PESTANAS: [Pestana, string][] = [
    ['todos', 'Todos'],
    ['publicados', 'Publicados'],
    ['borradores', 'Borradores'],
];

const TONO: Record<string, string> = {
    cercano: 'Cercano y cálido, tuteando',
    formal: 'Formal, tratando de usted',
    directo: 'Directo y sin rodeos',
};

const BOTON_TEXTO =
    'text-muted-foreground hover:text-foreground hover:bg-muted h-9! gap-1.5! border-0! bg-transparent px-2.5! text-[13px] font-semibold shadow-none!';

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** «Hoy, 10:42», «Ayer, 18:05» o «28 nov.». */
function cuando(iso: string | null): string {
    if (!iso) return '';
    const fecha = new Date(iso);
    const hoy = new Date();
    const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
    const hora = fecha.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    if (fecha.toDateString() === hoy.toDateString()) return `Hoy, ${hora}`;
    if (fecha.toDateString() === ayer.toDateString()) return `Ayer, ${hora}`;
    return fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
}

const canales = (a: FilaAgente) => a.canales.map((c) => NOMBRE_CANAL[c] ?? c).join(', ');

function Estado({ publicado }: { publicado: boolean }) {
    return (
        <span className={cn('inline-flex items-center gap-2 text-[13px]', publicado ? 'text-foreground' : 'text-muted-foreground')}>
            <span
                aria-hidden
                className={cn('size-2 shrink-0 rounded-full', publicado ? 'bg-success' : 'border-muted-foreground/70 border-[1.5px]')}
            />
            {publicado ? 'Publicado' : 'Borrador'}
        </span>
    );
}

/** Las plantillas para partir: cada tarjeta crea el agente al tiro. */
function Plantillas({ plantillas }: { plantillas: Plantilla[] }) {
    const [creando, setCreando] = useState<string | null>(null);
    const crear = (valor: string) => {
        setCreando(valor);
        router.post('/agentes', { plantilla: valor }, { onFinish: () => setCreando(null) });
    };

    return (
        <ul aria-label="Plantillas" className="grid gap-2 sm:grid-cols-2">
            {plantillas.map((p) => (
                <li key={p.valor}>
                    <button
                        type="button"
                        onClick={() => crear(p.valor)}
                        disabled={creando !== null}
                        aria-label={`Crear desde «${p.nombre}»`}
                        className="border-border hover:border-foreground/20 hover:bg-muted/40 grid h-full w-full grid-cols-[auto_1fr] items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60"
                    >
                        {creando === p.valor ? (
                            <span className="bg-muted grid size-9 place-items-center rounded-xl">
                                <LoaderCircle className="size-4 animate-spin" aria-hidden />
                            </span>
                        ) : (
                            <IconoAgente plantilla={p.valor} />
                        )}
                        <span className="grid gap-0.5">
                            <span className="text-sm font-semibold">{p.nombre}</span>
                            <span className="text-muted-foreground text-[13px] leading-snug text-pretty">{p.descripcion}</span>
                        </span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

/** Ver, Editar y el menú con Duplicar y Eliminar. */
function Acciones({ agente, onVer }: { agente: FilaAgente; onVer: (id: number) => void }) {
    const confirmar = `¿Eliminar a ${agente.nombre}? No se puede deshacer.`;
    return (
        <div className="flex items-center justify-end gap-0.5">
            <Button type="button" aria-label={`Ver a ${agente.nombre}`} title="Ver" onClick={() => onVer(agente.id)} className={BOTON_TEXTO}>
                <HugeiconsIcon icon={ViewIcon} size={16} className="size-4" aria-hidden />
                <span className="hidden xl:inline">Ver</span>
            </Button>
            <Link
                href={`/agentes/${agente.id}`}
                prefetch
                aria-label={`Editar a ${agente.nombre}`}
                title="Editar"
                className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-semibold transition-colors"
            >
                <HugeiconsIcon icon={PencilEdit02Icon} size={16} className="size-4" aria-hidden />
                <span className="hidden xl:inline">Editar</span>
            </Link>
            <Menu
                onAction={(v) => {
                    if (v === 'duplicar') router.post(`/agentes/${agente.id}/duplicar`);
                    else if (v === 'eliminar' && window.confirm(confirmar)) router.delete(`/agentes/${agente.id}`, { preserveScroll: true });
                }}
            >
                <MenuTrigger
                    aria-label={`Más de ${agente.nombre}`}
                    className="text-muted-foreground hover:text-foreground hover:bg-muted size-9! border-0! bg-transparent p-0! shadow-none!"
                >
                    <HugeiconsIcon icon={MoreHorizontalIcon} size={18} className="size-[18px]" aria-hidden />
                </MenuTrigger>
                <MenuContent align="end" className="w-[200px]! rounded-2xl! p-1.5!">
                    <MenuItem
                        value="duplicar"
                        label={`Duplicar a ${agente.nombre}`}
                        className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm"
                    >
                        <HugeiconsIcon icon={Copy01Icon} size={16} className="size-4" aria-hidden />
                        Duplicar
                    </MenuItem>
                    <MenuItem
                        value="eliminar"
                        label={`Eliminar a ${agente.nombre}`}
                        data-agent-confirm={confirmar}
                        className="text-danger flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm"
                    >
                        <HugeiconsIcon icon={Delete02Icon} size={16} className="size-4" aria-hidden />
                        Eliminar
                    </MenuItem>
                </MenuContent>
            </Menu>
        </div>
    );
}

function Encabezado({
    col,
    orden,
    onOrden,
    children,
    derecha,
}: {
    col: Orden['col'];
    orden: Orden;
    onOrden: (o: Orden) => void;
    children: string;
    derecha?: boolean;
}) {
    const activo = orden.col === col;
    return (
        <th aria-sort={activo ? (orden.sube ? 'ascending' : 'descending') : 'none'} className="px-4 py-0 font-medium">
            <div className={cn('flex', derecha && 'justify-end')}>
                <button
                    type="button"
                    onClick={() => onOrden({ col, sube: activo ? !orden.sube : col === 'nombre' })}
                    className={cn(
                        'hover:text-foreground inline-flex h-11 items-center gap-1 border-0 bg-transparent p-0 text-xs font-medium shadow-none transition-colors',
                        derecha && 'ml-auto flex-row-reverse',
                        activo ? 'text-foreground' : 'text-muted-foreground',
                    )}
                >
                    {children}
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        size={14}
                        aria-hidden
                        className={cn(
                            'size-3.5 transition-[opacity,rotate] duration-150',
                            activo ? 'opacity-100' : 'opacity-0',
                            activo && orden.sube && 'rotate-180',
                        )}
                    />
                </button>
            </div>
        </th>
    );
}

function Tabla({
    agentes,
    orden,
    onOrden,
    onVer,
}: {
    agentes: FilaAgente[];
    orden: Orden;
    onOrden: (o: Orden) => void;
    onVer: (id: number) => void;
}) {
    return (
        <ZonaScroll horizontal etiqueta="Tabla de agentes" className="border-border bg-card mt-4 flex-none rounded-3xl! border!">
            <table className="w-full min-w-[820px] text-sm">
                <thead className="text-muted-foreground border-border border-b text-left text-xs">
                    <tr>
                        <Encabezado col="nombre" orden={orden} onOrden={onOrden}>
                            Agente
                        </Encabezado>
                        <Encabezado col="publicado" orden={orden} onOrden={onOrden}>
                            Estado
                        </Encabezado>
                        <th className="px-4 font-medium">Canales</th>
                        <Encabezado col="conversaciones" orden={orden} onOrden={onOrden} derecha>
                            Conversaciones
                        </Encabezado>
                        <Encabezado col="editado" orden={orden} onOrden={onOrden}>
                            Última edición
                        </Encabezado>
                        <th className="w-[220px] px-4">
                            <span className="sr-only">Acciones</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {agentes.map((a) => (
                        <tr key={a.id} className="border-border hover:bg-muted/40 h-16 border-b transition-colors last:border-0">
                            <td className="px-4">
                                <span className="flex min-w-0 items-center gap-3">
                                    <IconoAgente plantilla={a.plantilla} />
                                    <span className="grid min-w-0">
                                        <span className="truncate font-semibold">{a.nombre}</span>
                                        <span className="text-muted-foreground truncate text-xs">{a.rol || 'Sin rol todavía'}</span>
                                    </span>
                                </span>
                            </td>
                            <td className="px-4 whitespace-nowrap">
                                <Estado publicado={a.publicado} />
                            </td>
                            <td className="px-4">{a.canales.length ? canales(a) : <span className="text-muted-foreground">Ningún canal</span>}</td>
                            <td className={cn('px-4 text-right tabular-nums', a.conversaciones ? 'font-semibold' : 'text-muted-foreground/60')}>
                                {a.conversaciones.toLocaleString('es-CL')}
                            </td>
                            <td className="text-muted-foreground px-4 whitespace-nowrap">{cuando(a.editado)}</td>
                            <td className="px-3">
                                <Acciones agente={a} onVer={onVer} />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </ZonaScroll>
    );
}

function Fichas({ agentes, onVer }: { agentes: FilaAgente[]; onVer: (id: number) => void }) {
    return (
        <ul aria-label="Agentes" className="mt-4 grid gap-4 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
            <AnimatePresence initial={false}>
                {agentes.map((a) => (
                    <motion.li
                        key={a.id}
                        layout="position"
                        {...FILA}
                        className="border-border bg-card flex flex-col items-center gap-2 rounded-3xl border px-5 pt-6 pb-3 text-center"
                    >
                        <IconoAgente plantilla={a.plantilla} grande />
                        <p className="mt-1 text-base font-semibold">{a.nombre}</p>
                        <Estado publicado={a.publicado} />
                        <p className="text-muted-foreground text-[13px]">{a.canales.length ? canales(a) : 'Ningún canal'}</p>
                        <p className="text-muted-foreground text-[13px] tabular-nums">
                            {a.conversaciones.toLocaleString('es-CL')} {a.conversaciones === 1 ? 'conversación' : 'conversaciones'}
                        </p>
                        <div className="mt-1 w-full">
                            <Acciones agente={a} onVer={onVer} />
                        </div>
                    </motion.li>
                ))}
            </AnimatePresence>
        </ul>
    );
}

/** Lo que la fila no dice: por dónde habla, cómo habla y lo último que contestó. */
function Detalle({ agente, onCerrar }: { agente: FilaAgente; onCerrar: () => void }) {
    const dato = 'text-muted-foreground text-[13px]';
    return (
        <>
            <header className="flex items-start gap-3 px-6 pt-6 pb-4">
                <IconoAgente plantilla={agente.plantilla} grande />
                <div className="grid min-w-0 flex-1 gap-0.5">
                    <DrawerTitle className="truncate text-base font-semibold">{agente.nombre}</DrawerTitle>
                    <p className="text-muted-foreground text-[13px]">
                        {agente.publicado ? 'Publicado' : 'Borrador: no contesta conversaciones reales'}
                    </p>
                </div>
                <Button
                    type="button"
                    aria-label={`Cerrar a ${agente.nombre}`}
                    onClick={onCerrar}
                    className="text-muted-foreground hover:bg-muted grid size-8! shrink-0 place-items-center rounded-lg! border-0 bg-transparent p-0! shadow-none!"
                >
                    <HugeiconsIcon icon={Cancel01Icon} size={16} className="size-4" aria-hidden />
                </Button>
            </header>
            <ZonaScroll etiqueta={`Detalle de ${agente.nombre}`}>
                <div className="px-6 pb-6">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 pt-2 text-sm">
                        <div className="col-span-2">
                            <dt className={dato}>Rol</dt>
                            <dd className="mt-1">{agente.rol || 'Sin rol todavía'}</dd>
                        </div>
                        <div>
                            <dt className={dato}>Canales</dt>
                            <dd className="mt-1">{canales(agente) || 'Ningún canal'}</dd>
                        </div>
                        <div>
                            <dt className={dato}>Agenda</dt>
                            <dd className="mt-1">{agente.puede_agendar ? 'Puede agendar' : 'No agenda'}</dd>
                        </div>
                        <div className="col-span-2">
                            <dt className={dato}>Tono</dt>
                            <dd className="mt-1">{TONO[agente.tono] ?? agente.tono}</dd>
                        </div>
                        <div>
                            <dt className={dato}>Conversaciones</dt>
                            <dd className="mt-1 font-semibold tabular-nums">{agente.conversaciones.toLocaleString('es-CL')}</dd>
                        </div>
                        <div>
                            <dt className={dato}>Última edición</dt>
                            <dd className="mt-1">{cuando(agente.editado)}</dd>
                        </div>
                    </dl>
                    {agente.ultimo && (
                        <section className="mt-6">
                            <h3 className="text-sm font-semibold">Lo último que contestó</h3>
                            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">«{agente.ultimo}»</p>
                        </section>
                    )}
                </div>
            </ZonaScroll>
            <footer className="border-border flex items-center gap-2 border-t px-6 py-4">
                <Link
                    href={`/agentes/${agente.id}`}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition-colors"
                >
                    <HugeiconsIcon icon={PencilEdit02Icon} size={16} className="size-4" aria-hidden />
                    Editar
                </Link>
                {agente.conversaciones > 0 && (
                    <Link
                        href="/conversaciones"
                        className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex h-9 items-center rounded-xl px-3 text-[13px] font-semibold"
                    >
                        Ver conversaciones
                    </Link>
                )}
            </footer>
        </>
    );
}

export default function Agentes({ agentes, plantillas }: { agentes: FilaAgente[]; plantillas: Plantilla[] }) {
    const [creando, setCreando] = useState(false);
    const [pestana, setPestana] = useState<Pestana>('todos');
    const [buscar, setBuscar] = useState('');
    const [orden, setOrden] = useState<Orden>({ col: 'nombre', sube: true });
    const [vista, setVista] = useState<'tabla' | 'fichas'>(() =>
        typeof window !== 'undefined' && localStorage.getItem('agentes.vista') === 'fichas' ? 'fichas' : 'tabla',
    );
    const [viendo, setViendo] = useState<number | null>(null);

    const cambiarVista = (v: 'tabla' | 'fichas') => {
        setVista(v);
        localStorage.setItem('agentes.vista', v);
    };

    const q = sinTildes(buscar.trim());
    const valor = (a: FilaAgente) =>
        orden.col === 'nombre'
            ? sinTildes(a.nombre)
            : orden.col === 'publicado'
              ? Number(a.publicado)
              : orden.col === 'conversaciones'
                ? a.conversaciones
                : (a.editado ?? '');
    const visibles = agentes
        .filter((a) => pestana === 'todos' || a.publicado === (pestana === 'publicados'))
        .filter((a) => !q || sinTildes(`${a.nombre} ${a.rol ?? ''} ${canales(a)}`).includes(q))
        .sort((x, y) => (valor(x) < valor(y) ? -1 : valor(x) > valor(y) ? 1 : 0) * (orden.sube ? 1 : -1));
    const cuentas: Record<Pestana, number> = {
        todos: agentes.length,
        publicados: agentes.filter((a) => a.publicado).length,
        borradores: agentes.filter((a) => !a.publicado).length,
    };
    const abierto = agentes.find((a) => a.id === viendo) ?? null;

    return (
        <AppLayout>
            <Head title="Agentes" />
            <HanamiZona className="flex h-full min-h-0 flex-col">
                <ZonaScroll etiqueta="Agentes de la empresa">
                    <div className="mx-auto w-full max-w-[1180px] px-5 py-8 md:px-8">
                        <header className="flex flex-wrap items-center gap-4">
                            <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
                                <span className="text-primary">
                                    <IconoKubai icono="bot" size={24} />
                                </span>
                                Agentes
                            </h1>
                            <Button
                                type="button"
                                data-variant="solid"
                                onClick={() => setCreando(true)}
                                className="ml-auto h-9! gap-1.5! px-4! text-[13px]"
                            >
                                <HugeiconsIcon icon={Add01Icon} size={15} className="size-[15px]" aria-hidden />
                                <span>Crear agente</span>
                            </Button>
                        </header>

                        {agentes.length === 0 ? (
                            <section aria-label="Crear el primer agente" className="border-border bg-card mt-6 grid gap-4 rounded-3xl border p-6">
                                <div className="grid gap-1">
                                    <h2 className="text-base font-semibold">Todavía no tienes agentes</h2>
                                    <p className="text-muted-foreground text-sm text-pretty">
                                        Elige desde dónde partir. Después le ajustas el nombre, cómo habla y lo que no debe hacer nunca.
                                    </p>
                                </div>
                                <Plantillas plantillas={plantillas} />
                            </section>
                        ) : (
                            <>
                                <div className="mt-6 flex flex-wrap items-center gap-2">
                                    <nav aria-label="Estado" className="flex items-center gap-1">
                                        {PESTANAS.map(([p, nombre]) => (
                                            <button
                                                key={p}
                                                type="button"
                                                onClick={() => setPestana(p)}
                                                aria-pressed={pestana === p}
                                                className={cn(
                                                    'inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] transition-colors',
                                                    pestana === p
                                                        ? 'bg-muted text-foreground font-semibold'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {nombre}
                                                <span className="text-muted-foreground font-normal tabular-nums">{cuentas[p]}</span>
                                            </button>
                                        ))}
                                    </nav>
                                    <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-[260px]">
                                        <HugeiconsIcon
                                            icon={Search01Icon}
                                            size={16}
                                            aria-hidden
                                            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                                        />
                                        <Input
                                            type="search"
                                            aria-label="Buscar agente"
                                            placeholder="Buscar agente"
                                            value={buscar}
                                            onChange={(e) => setBuscar(e.target.value)}
                                            className="h-9! w-full pl-9!"
                                        />
                                    </label>
                                    <div role="group" aria-label="Vista" className="bg-muted flex rounded-xl p-0.5">
                                        {(
                                            [
                                                ['tabla', LeftToRightListBulletIcon, 'Ver como tabla'],
                                                ['fichas', GridViewIcon, 'Ver como fichas'],
                                            ] as const
                                        ).map(([v, icono, nombre]) => (
                                            <button
                                                key={v}
                                                type="button"
                                                onClick={() => cambiarVista(v)}
                                                aria-pressed={vista === v}
                                                aria-label={nombre}
                                                title={nombre}
                                                className={cn(
                                                    'grid size-8 place-items-center rounded-[10px] transition-colors',
                                                    vista === v ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <HugeiconsIcon icon={icono} size={16} className="size-4" aria-hidden />
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {visibles.length === 0 ? (
                                    <div className="mt-10 flex flex-col items-center gap-3 py-10 text-center">
                                        <p className="text-sm font-semibold">{q ? `Ningún agente con «${buscar.trim()}»` : 'Ningún agente acá'}</p>
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                setBuscar('');
                                                setPestana('todos');
                                            }}
                                            className={BOTON_TEXTO}
                                        >
                                            Limpiar filtros
                                        </Button>
                                    </div>
                                ) : vista === 'tabla' ? (
                                    <Tabla agentes={visibles} orden={orden} onOrden={setOrden} onVer={setViendo} />
                                ) : (
                                    <Fichas agentes={visibles} onVer={setViendo} />
                                )}
                            </>
                        )}
                    </div>
                </ZonaScroll>
            </HanamiZona>

            <Drawer side="end" open={abierto !== null} onOpenChange={(o) => !o && setViendo(null)}>
                <DrawerBackdrop className="bg-foreground/20 fixed inset-0" />
                <DrawerContent className="bg-background border-border fixed! inset-y-0! top-0! right-0! left-auto! flex h-dvh! w-[440px]! max-w-[92vw] flex-col gap-0! rounded-none! border-l p-0!">
                    {abierto && <Detalle agente={abierto} onCerrar={() => setViendo(null)} />}
                </DrawerContent>
            </Drawer>

            <Dialog open={creando} onOpenChange={setCreando}>
                <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
                <DialogContent className="grid w-[min(640px,calc(100vw-32px))] gap-4! p-5!">
                    <div className="grid gap-1">
                        <DialogTitle className="text-base font-semibold">Crear agente</DialogTitle>
                        <DialogDescription className="text-muted-foreground text-sm">
                            Elige desde dónde partir. Queda en borrador hasta que lo publiques.
                        </DialogDescription>
                    </div>
                    <Plantillas plantillas={plantillas} />
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
