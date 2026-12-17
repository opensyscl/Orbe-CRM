import { IconoKubai } from '@/components/icono-kubai';
import { Icono, sinTildes } from '@/components/reservas/comun';
import { EditorServicio } from '@/components/reservas/editor-servicio';
import { minutos, pesos, TIPOS, type Categoria, type Profesional, type Recurso, type Servicio, type Tipo } from '@/components/reservas/servicio';
import { Badge } from '@/components/ui-hanami/badge';
import { Button } from '@/components/ui-hanami/button';
import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui-hanami/dialog';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui-hanami/empty';
import { FileInput, FileInputDropzone, FileInputTrigger } from '@/components/ui-hanami/file-input';
import { Input } from '@/components/ui-hanami/input';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui-hanami/menu';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui-hanami/popover';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Tabs, TabsList, TabsTab } from '@/components/ui-hanami/tabs';
import AppLayout from '@/layouts/app-layout';
import {
    Add01Icon,
    ArrowDown01Icon,
    ArrowUp01Icon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    Download04Icon,
    DragDropVerticalIcon,
    FilterHorizontalIcon,
    Globe02Icon,
    Image01Icon,
    MoreHorizontalIcon,
    PencilEdit02Icon,
    Search01Icon,
    Tick02Icon,
    UnavailableIcon,
    Upload04Icon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import { useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';

type Filtro = 'todos' | 'activos' | 'inactivos';
/** Las pestañas de arriba, como AgendaPro: los con sesiones van junto a los servicios. */
type Pestana = 'servicios' | 'clases' | 'paquetes';

const FILTROS: [Filtro, string][] = [
    ['todos', 'Todos'],
    ['activos', 'Activos'],
    ['inactivos', 'Inactivos'],
];
const PESTANAS: [Pestana, string, Tipo[]][] = [
    ['servicios', 'Servicios', ['servicio', 'sesiones']],
    ['clases', 'Clases', ['clase']],
    ['paquetes', 'Paquetes', ['paquete']],
];
const SINGULAR: Record<Pestana, string> = { servicios: 'servicio', clases: 'clase', paquetes: 'paquete' };
const TIPO_DE: Record<Pestana, Tipo> = { servicios: 'servicio', clases: 'clase', paquetes: 'paquete' };

/** Lo que dice cada fila debajo del nombre, según el tipo. */
function detalle(s: Servicio, todos: Servicio[]): string {
    const precio = s.precio ? pesos(s.precio) : 'Gratis';
    if (s.tipo === 'sesiones') return `${s.sesiones} sesiones de ${minutos(s.duracion)} · ${precio}`;
    if (s.tipo === 'clase') {
        const n = s.horario_clase.length;
        return `${minutos(s.duracion)} · ${precio} · ${s.capacidad} cupos · ${n === 0 ? 'sin horario' : n === 1 ? '1 horario' : `${n} horarios`}`;
    }
    if (s.tipo === 'paquete') {
        const nombres = s.incluidos.map((i) => todos.find((x) => x.id === i.servicio_id)?.nombre).filter(Boolean);
        return `${minutos(s.duracion)} · ${precio} · ${nombres.join(' + ')}`;
    }
    return `${minutos(s.duracion)} · ${precio}`;
}

function Miniatura({ s }: { s: Servicio }) {
    const url = s.imagenes[0]?.[1];
    return url ? (
        <img src={url} alt="" className={cn('size-10 shrink-0 rounded-xl object-cover', !s.activo && 'opacity-50 grayscale')} />
    ) : (
        <span className="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-xl">
            <Icono icono={Image01Icon} className="size-[18px]" />
        </span>
    );
}

function Opciones({ s }: { s: Servicio }) {
    const confirmar = `¿Eliminar ${s.nombre}? No se puede deshacer.`;
    return (
        <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" aria-label={`Opciones de ${s.nombre}`} />}>
                <Icono icono={MoreHorizontalIcon} />
                <span className="hidden lg:inline">Opciones</span>
            </MenuTrigger>
            <MenuContent align="end">
                <MenuItem
                    value="estado"
                    label={s.activo ? `Desactivar ${s.nombre}` : `Activar ${s.nombre}`}
                    onClick={() => router.patch(`/reservas/servicios/${s.id}/estado`, { activo: !s.activo }, { preserveScroll: true })}
                >
                    <Icono icono={s.activo ? UnavailableIcon : CheckmarkCircle02Icon} />
                    {s.activo ? 'Desactivar' : 'Activar'}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                    value="eliminar"
                    label={`Eliminar ${s.nombre}`}
                    data-agent-confirm={confirmar}
                    className="text-danger"
                    onClick={() => window.confirm(confirmar) && router.delete(`/reservas/servicios/${s.id}`, { preserveScroll: true })}
                >
                    <Icono icono={Delete02Icon} />
                    Eliminar
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}

function Fila({ s, todos, gestiona, onEditar }: { s: Servicio; todos: Servicio[]; gestiona: boolean; onEditar: (s: Servicio) => void }) {
    const gente =
        s.profesionales.length === 0 ? 'Nadie lo hace' : s.profesionales.length === 1 ? '1 profesional' : `${s.profesionales.length} profesionales`;
    return (
        <Item className="rounded-none">
            <ItemMedia>
                <Miniatura s={s} />
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="truncate">
                    {s.nombre}
                    {s.tipo === 'sesiones' && (
                        <Badge variant="secondary" className="ml-1.5">
                            Sesiones
                        </Badge>
                    )}
                </ItemTitle>
                <ItemDescription className="truncate tabular-nums">
                    {detalle(s, todos)}
                    {s.tipo !== 'paquete' && (
                        <>
                            {' · '}
                            <span className={cn(s.profesionales.length === 0 && 'text-warning')}>{gente}</span>
                        </>
                    )}
                </ItemDescription>
            </ItemContent>
            <ItemActions className="gap-1">
                {s.en_linea && s.activo && (
                    <span title="Se reserva en línea" className="text-success mr-1 hidden sm:inline-flex">
                        <Icono icono={Globe02Icon} />
                        <span className="sr-only">Se reserva en línea</span>
                    </span>
                )}
                <Badge variant={s.activo ? 'success' : 'secondary'} className="mr-2 hidden sm:inline-flex">
                    {s.activo ? 'Activo' : 'Inactivo'}
                </Badge>
                {gestiona && <Opciones s={s} />}
                {gestiona && (
                    <Button variant="ghost" size="sm" aria-label={`Editar ${s.nombre}`} onClick={() => onEditar(s)}>
                        <Icono icono={PencilEdit02Icon} />
                        <span className="hidden lg:inline">Editar</span>
                    </Button>
                )}
            </ItemActions>
        </Item>
    );
}

/** Crear o renombrar una categoría en un popover, como el «Editar nombre» de AgendaPro. */
function NombreCategoria({ c, onListo }: { c: Categoria | null; onListo: () => void }) {
    const form = useForm({ nombre: c?.nombre ?? '' });
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        const op = { preserveScroll: true, onSuccess: onListo };
        if (c) form.put(`/reservas/categorias-servicios/${c.id}`, op);
        else form.post('/reservas/categorias-servicios', op);
    };
    return (
        <form onSubmit={guardar} className="grid gap-2" aria-label={c ? `Renombrar ${c.nombre}` : 'Nueva categoría'}>
            <PopoverTitle>{c ? 'Editar nombre' : 'Nueva categoría'}</PopoverTitle>
            <div className="flex gap-2">
                <Input
                    autoFocus
                    aria-label="Nombre de la categoría"
                    value={form.data.nombre}
                    onChange={(e) => form.setData('nombre', e.target.value)}
                    placeholder="Corte, Color, Manicure…"
                    maxLength={60}
                />
                <Button type="submit" variant="primary" aria-label="Guardar categoría" disabled={form.processing || !form.data.nombre.trim()}>
                    <Icono icono={Tick02Icon} />
                </Button>
            </div>
            {form.errors.nombre && <span className="text-danger text-xs">{form.errors.nombre}</span>}
        </form>
    );
}

function MenuCategoria({ c, vacia, primera, ultima }: { c: Categoria; vacia: boolean; primera: boolean; ultima: boolean }) {
    const [abierto, setAbierto] = useState(false);
    const confirmar = `¿Eliminar la categoría ${c.nombre}?`;
    const mover = (direccion: 'arriba' | 'abajo') =>
        router.patch(`/reservas/categorias-servicios/${c.id}/mover`, { direccion }, { preserveScroll: true });
    return (
        <Popover open={abierto} onOpenChange={(o: boolean) => setAbierto(o)}>
            <PopoverTrigger render={<Button variant="ghost" size="sm" aria-label={`Opciones de la categoría ${c.nombre}`} />}>
                <Icono icono={MoreHorizontalIcon} />
            </PopoverTrigger>
            <PopoverContent align="start" className="grid w-72 gap-3">
                {abierto && <NombreCategoria c={c} onListo={() => setAbierto(false)} />}
                {!(primera && ultima) && (
                    <div className="border-border flex gap-1 border-t pt-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Subir la categoría ${c.nombre}`}
                            disabled={primera}
                            onClick={() => mover('arriba')}
                        >
                            <Icono icono={ArrowUp01Icon} />
                            Subir
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Bajar la categoría ${c.nombre}`}
                            disabled={ultima}
                            onClick={() => mover('abajo')}
                        >
                            <Icono icono={ArrowDown01Icon} />
                            Bajar
                        </Button>
                        <span className="text-muted-foreground ml-auto self-center text-xs">Así se ordena en tu sitio</span>
                    </div>
                )}
                <div className="border-border border-t pt-2">
                    {vacia ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-danger"
                            data-agent-confirm={confirmar}
                            onClick={() =>
                                window.confirm(confirmar) && router.delete(`/reservas/categorias-servicios/${c.id}`, { preserveScroll: true })
                            }
                        >
                            <Icono icono={Delete02Icon} />
                            Eliminar categoría
                        </Button>
                    ) : (
                        <p className="text-muted-foreground text-xs">Para eliminarla, primero mueve o elimina sus servicios.</p>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}

/** Una categoría con sus servicios; se arrastra desde la manija para cambiar el orden, como en AgendaPro. */
function Seccion({
    c,
    arrastrable,
    cabecera,
    children,
    onSoltar,
}: {
    c: Categoria;
    arrastrable: boolean;
    cabecera: ReactNode;
    children: ReactNode;
    onSoltar: () => void;
}) {
    const controles = useDragControls();
    return (
        <Reorder.Item
            as="section"
            value={c.id}
            dragListener={false}
            dragControls={controles}
            onDragEnd={onSoltar}
            aria-label={`Categoría ${c.nombre}`}
            className="border-border bg-card relative overflow-hidden rounded-3xl border"
            whileDrag={{ scale: 1.01, boxShadow: '0 12px 32px -12px rgb(0 0 0 / 0.18)' }}
        >
            <header className="border-border bg-muted/40 flex items-center gap-1 border-b py-1.5 pr-2 pl-4">
                {arrastrable && (
                    <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Arrastrar la categoría ${c.nombre}`}
                        title="Arrastra para ordenar"
                        className="text-muted-foreground -ml-2 cursor-grab touch-none active:cursor-grabbing"
                        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => controles.start(e)}
                    >
                        <Icono icono={DragDropVerticalIcon} />
                    </Button>
                )}
                {cabecera}
            </header>
            {children}
        </Reorder.Item>
    );
}

/** Carga masiva, como AgendaPro: bajas la planilla con los precios de hoy, llenas «Precio nuevo» y la subes. */
function CargaDePrecios({ onListo }: { onListo: () => void }) {
    const form = useForm<{ archivo: File | null }>({ archivo: null });
    const subir = (e: FormEvent) => {
        e.preventDefault();
        form.post('/reservas/servicios/precios', { forceFormData: true, preserveScroll: true, onSuccess: onListo });
    };
    return (
        <form onSubmit={subir} aria-label="Carga masiva de precios" className="grid gap-4">
            <DialogHeader>
                <DialogTitle>Carga masiva de precios</DialogTitle>
                <DialogDescription>Cambia los precios de muchos servicios de una vez. Los paquetes suman los de sus servicios.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            <ol className="grid gap-3">
                <li className="border-border grid gap-2 rounded-2xl border px-4 py-3">
                    <span className="text-[13px] font-medium">1. Descarga la planilla</span>
                    <span className="text-muted-foreground text-xs">
                        Trae tus servicios con su precio actual. Escribe el nuevo en la columna «Precio nuevo»; los que dejes vacíos no cambian.
                    </span>
                    <Button className="justify-self-start" render={<a href="/reservas/servicios/precios" download />}>
                        <Icono icono={Download04Icon} />
                        Descargar planilla
                    </Button>
                </li>
                <li className="border-border grid gap-2 rounded-2xl border px-4 py-3">
                    <span className="text-[13px] font-medium">2. Súbela con los precios nuevos</span>
                    <FileInput
                        accept=".csv,text/csv"
                        maxFiles={1}
                        maxSize={2 * 1024 * 1024}
                        value={form.data.archivo ? [form.data.archivo] : []}
                        onValueChange={(files: File[]) => form.setData('archivo', files[0] ?? null)}
                    >
                        <FileInputDropzone className="gap-2 py-5 text-center">
                            <Icono icono={Upload04Icon} className="text-muted-foreground size-6" />
                            <span className="text-muted-foreground text-xs">
                                {form.data.archivo ? form.data.archivo.name : 'Arrastra aquí la planilla en CSV'}
                            </span>
                            <FileInputTrigger aria-label="Elegir planilla">{form.data.archivo ? 'Cambiar' : 'Elegir'}</FileInputTrigger>
                        </FileInputDropzone>
                    </FileInput>
                    {form.errors.archivo && <span className="text-danger text-xs">{form.errors.archivo}</span>}
                </li>
            </ol>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.archivo}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    Cargar precios
                </Button>
            </DialogFooter>
        </form>
    );
}

export default function Servicios({
    servicios,
    categorias,
    profesionales,
    recursos,
}: {
    servicios: Servicio[];
    categorias: Categoria[];
    profesionales: Profesional[];
    recursos: Recurso[];
}) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [buscar, setBuscar] = useState('');
    const [filtro, setFiltro] = useState<Filtro>('todos');
    const [categoria, setCategoria] = useState<number | null>(null);
    // `undefined`: cerrado; `null`: uno nuevo.
    const [editando, setEditando] = useState<Servicio | null | undefined>(undefined);
    const [nuevoEn, setNuevoEn] = useState<number | null>(null);
    const [nuevaCategoria, setNuevaCategoria] = useState(false);
    const [tipo, setTipo] = useState<Tipo>('servicio');
    const [pestana, setPestana] = useState<Pestana>('servicios');
    const [cargando, setCargando] = useState(false);

    const tipos = PESTANAS.find(([p]) => p === pestana)![2];
    const deLaPestana = servicios.filter((s) => tipos.includes(s.tipo));
    const cuantos = (p: Pestana) => servicios.filter((s) => PESTANAS.find(([x]) => x === p)![2].includes(s.tipo)).length;
    const singular = SINGULAR[pestana];

    const q = sinTildes(buscar.trim());
    const visibles = deLaPestana
        .filter((s) => filtro === 'todos' || s.activo === (filtro === 'activos'))
        .filter((s) => !categoria || s.categoria_id === categoria)
        .filter((s) => !q || sinTildes(s.nombre).includes(q));
    const filtrando = !!q || filtro !== 'todos' || !!categoria;
    // Sin filtros se ven también las categorías vacías, para sumarles el primer servicio.
    // Mientras se arrastra, el orden nuevo; al soltar se guarda y vuelve a mandar el del servidor.
    const [arrastre, setArrastre] = useState<number[] | null>(null);
    const ordenadas = arrastre ? arrastre.map((id) => categorias.find((c) => c.id === id)!).filter(Boolean) : categorias;
    const soltar = () => {
        if (!arrastre || arrastre.every((id, i) => categorias[i]?.id === id)) return setArrastre(null);
        router.put('/reservas/categorias-servicios/orden', { ids: arrastre }, { preserveScroll: true, onFinish: () => setArrastre(null) });
    };
    const secciones = ordenadas
        .map((c) => ({
            c,
            lista: visibles.filter((s) => s.categoria_id === c.id),
            total: deLaPestana.filter((s) => s.categoria_id === c.id).length,
            vacia: !servicios.some((s) => s.categoria_id === c.id),
        }))
        .filter((x) => x.lista.length > 0 || (!filtrando && x.total === 0));
    const limpiar = () => {
        setBuscar('');
        setFiltro('todos');
        setCategoria(null);
    };
    const nuevo = (en: number | null, t: Tipo = TIPO_DE[pestana]) => {
        setTipo(t);
        setNuevoEn(en);
        setEditando(null);
    };
    const editar = (s: Servicio) => {
        setTipo(s.tipo);
        setEditando(s);
    };
    const cambiarPestana = (p: Pestana) => {
        setPestana(p);
        setCategoria(null);
    };

    return (
        <AppLayout>
            <Head title="Servicios" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Servicios" className="h-full">
                    <ScrollAreaContent>
                        <div className="mx-auto w-full max-w-[1080px] px-5 py-8 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="briefcase" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Reservas</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Servicios</h1>
                                    </div>
                                </div>
                                <div className="ml-auto flex flex-wrap items-center gap-2">
                                    {gestiona && servicios.some((s) => s.tipo !== 'paquete') && (
                                        <Button variant="ghost" onClick={() => setCargando(true)}>
                                            <Icono icono={Upload04Icon} />
                                            Carga masiva de precios
                                        </Button>
                                    )}
                                    {servicios.length > 0 && (
                                        <Button variant="ghost" render={<a href="/reservas/servicios/descargar" download />}>
                                            <Icono icono={Download04Icon} />
                                            Descargar
                                        </Button>
                                    )}
                                    {gestiona && (
                                        <Popover open={nuevaCategoria} onOpenChange={(o: boolean) => setNuevaCategoria(o)}>
                                            <PopoverTrigger render={<Button size="lg" />}>
                                                <Icono icono={Add01Icon} />
                                                Nueva categoría
                                            </PopoverTrigger>
                                            <PopoverContent align="end" className="w-72">
                                                {nuevaCategoria && <NombreCategoria c={null} onListo={() => setNuevaCategoria(false)} />}
                                            </PopoverContent>
                                        </Popover>
                                    )}
                                    {gestiona && (
                                        <Menu>
                                            <MenuTrigger render={<Button variant="primary" size="lg" aria-label="Nuevo" />}>
                                                <Icono icono={Add01Icon} />
                                                Nuevo
                                                <Icono icono={ArrowDown01Icon} className="size-3.5" />
                                            </MenuTrigger>
                                            <MenuContent align="end" className="w-80">
                                                {TIPOS.map((t) => (
                                                    <MenuItem
                                                        key={t.tipo}
                                                        value={t.tipo}
                                                        label={t.nuevo}
                                                        className="items-start"
                                                        onClick={() => nuevo(categoria, t.tipo)}
                                                    >
                                                        <span className="grid gap-0.5">
                                                            <span className="font-medium">{t.titulo}</span>
                                                            <span className="text-muted-foreground text-xs">{t.detalle}</span>
                                                        </span>
                                                    </MenuItem>
                                                ))}
                                            </MenuContent>
                                        </Menu>
                                    )}
                                </div>
                            </header>

                            {servicios.length === 0 ? (
                                <Empty className="border-border mt-6 rounded-3xl border">
                                    <EmptyHeader>
                                        <EmptyTitle>Configura tu primer servicio</EmptyTitle>
                                        <EmptyDescription>
                                            Ponle precio, duración, quién lo hace, imágenes y descripción. Ordénalos en categorías como Corte, Color o
                                            Manicure.
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    {gestiona && (
                                        <EmptyContent>
                                            <Button variant="primary" onClick={() => nuevo(null)}>
                                                <Icono icono={Add01Icon} />
                                                Crear el primero
                                            </Button>
                                        </EmptyContent>
                                    )}
                                </Empty>
                            ) : (
                                <>
                                    <Tabs value={pestana} onValueChange={(v) => v && cambiarPestana(v as Pestana)} className="mt-6">
                                        <TabsList aria-label="Tipos" className="self-start">
                                            {PESTANAS.map(([p, texto]) => (
                                                <TabsTab key={p} value={p}>
                                                    {texto} <span className="text-muted-foreground tabular-nums">{cuantos(p)}</span>
                                                </TabsTab>
                                            ))}
                                        </TabsList>
                                    </Tabs>
                                    <div className="mt-4 flex flex-wrap items-center gap-2">
                                        <Menu>
                                            <MenuTrigger render={<Button aria-label="Filtrar por" />}>
                                                <Icono icono={FilterHorizontalIcon} />
                                                Filtrar por
                                                {(filtro !== 'todos' || categoria) && (
                                                    <Badge variant="info" className="ml-0.5">
                                                        {Number(filtro !== 'todos') + Number(!!categoria)}
                                                    </Badge>
                                                )}
                                            </MenuTrigger>
                                            <MenuContent align="start">
                                                <MenuGroup>
                                                    <MenuGroupLabel>Estado</MenuGroupLabel>
                                                    {FILTROS.map(([v, texto]) => (
                                                        <MenuItem key={v} value={v} label={`Estado: ${texto}`} onClick={() => setFiltro(v)}>
                                                            {texto}
                                                            <Icono
                                                                icono={Tick02Icon}
                                                                className={cn('ml-auto size-3.5', filtro !== v && 'invisible')}
                                                            />
                                                        </MenuItem>
                                                    ))}
                                                </MenuGroup>
                                                {categorias.length > 1 && (
                                                    <>
                                                        <MenuSeparator />
                                                        <MenuGroup>
                                                            <MenuGroupLabel>Categoría</MenuGroupLabel>
                                                            <MenuItem value="cat-todas" label="Categoría: Todas" onClick={() => setCategoria(null)}>
                                                                Todas
                                                                <Icono
                                                                    icono={Tick02Icon}
                                                                    className={cn('ml-auto size-3.5', categoria && 'invisible')}
                                                                />
                                                            </MenuItem>
                                                            {categorias.map((c) => (
                                                                <MenuItem
                                                                    key={c.id}
                                                                    value={`cat-${c.id}`}
                                                                    label={`Categoría: ${c.nombre}`}
                                                                    onClick={() => setCategoria(c.id)}
                                                                >
                                                                    {c.nombre}
                                                                    <Icono
                                                                        icono={Tick02Icon}
                                                                        className={cn('ml-auto size-3.5', categoria !== c.id && 'invisible')}
                                                                    />
                                                                </MenuItem>
                                                            ))}
                                                        </MenuGroup>
                                                    </>
                                                )}
                                            </MenuContent>
                                        </Menu>
                                        {filtrando && (
                                            <Button variant="ghost" onClick={limpiar}>
                                                Limpiar filtros
                                            </Button>
                                        )}
                                        <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-[280px]">
                                            <Icono
                                                icono={Search01Icon}
                                                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2"
                                            />
                                            <Input
                                                type="search"
                                                aria-label={`Buscar ${singular}`}
                                                placeholder={`Buscar ${singular}`}
                                                value={buscar}
                                                onChange={(e) => setBuscar(e.target.value)}
                                                className="w-full pl-9"
                                            />
                                        </label>
                                    </div>

                                    {secciones.length === 0 ? (
                                        <Empty className="mt-5">
                                            <EmptyHeader>
                                                <EmptyTitle>
                                                    {q
                                                        ? `Nada coincide con «${buscar.trim()}»`
                                                        : filtrando
                                                          ? 'Nada con estos filtros'
                                                          : `Todavía no tienes ${pestana}`}
                                                </EmptyTitle>
                                            </EmptyHeader>
                                            {!filtrando && (
                                                <EmptyDescription>{TIPOS.find((t) => t.tipo === TIPO_DE[pestana])!.detalle}</EmptyDescription>
                                            )}
                                            <EmptyContent>
                                                {filtrando ? (
                                                    <Button onClick={limpiar}>Limpiar filtros</Button>
                                                ) : (
                                                    gestiona && (
                                                        <Button variant="primary" onClick={() => nuevo(null)}>
                                                            <Icono icono={Add01Icon} />
                                                            {TIPOS.find((t) => t.tipo === TIPO_DE[pestana])!.nuevo}
                                                        </Button>
                                                    )
                                                )}
                                            </EmptyContent>
                                        </Empty>
                                    ) : (
                                        <div className="mt-5">
                                            <Reorder.Group
                                                as="div"
                                                axis="y"
                                                values={secciones.map((x) => x.c.id)}
                                                onReorder={setArrastre}
                                                className="grid gap-5"
                                            >
                                                {secciones.map(({ c, lista, total, vacia }) => (
                                                    <Seccion
                                                        key={c.id}
                                                        c={c}
                                                        arrastrable={gestiona && !filtrando && categorias.length > 1}
                                                        onSoltar={soltar}
                                                        cabecera={
                                                            <>
                                                                <h2 className="text-[13px] font-semibold">{c.nombre}</h2>
                                                                <span className="text-muted-foreground ml-1 text-[13px] tabular-nums">{total}</span>
                                                                {gestiona && (
                                                                    <MenuCategoria
                                                                        c={c}
                                                                        vacia={vacia}
                                                                        primera={c.id === categorias[0].id}
                                                                        ultima={c.id === categorias[categorias.length - 1].id}
                                                                    />
                                                                )}
                                                                {gestiona && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="ml-auto"
                                                                        aria-label={`Agregar ${singular} en ${c.nombre}`}
                                                                        onClick={() => nuevo(c.id)}
                                                                    >
                                                                        <Icono icono={Add01Icon} />
                                                                        <span className="hidden sm:inline">Agregar</span>
                                                                    </Button>
                                                                )}
                                                            </>
                                                        }
                                                    >
                                                        {lista.length === 0 ? (
                                                            <p className="text-muted-foreground px-4 py-4 text-[13px]">Sin {pestana} todavía.</p>
                                                        ) : (
                                                            <ItemGroup>
                                                                {lista.map((s, i) => (
                                                                    <div key={s.id}>
                                                                        {i > 0 && <ItemSeparator />}
                                                                        <Fila s={s} todos={servicios} gestiona={gestiona} onEditar={editar} />
                                                                    </div>
                                                                ))}
                                                            </ItemGroup>
                                                        )}
                                                    </Seccion>
                                                ))}
                                            </Reorder.Group>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <Dialog open={editando !== undefined} onOpenChange={(o: boolean) => !o && setEditando(undefined)}>
                <DialogBackdrop />
                <DialogContent className="flex max-h-[min(800px,calc(100dvh-48px))] w-[min(640px,calc(100vw-32px))] flex-col overflow-hidden">
                    {editando !== undefined && (
                        <EditorServicio
                            key={editando?.id ?? `nuevo-${tipo}`}
                            s={editando}
                            tipo={tipo}
                            categorias={categorias}
                            profesionales={profesionales}
                            recursos={recursos}
                            servicios={servicios.filter((x) => x.tipo === 'servicio')}
                            categoriaInicial={nuevoEn}
                            onListo={() => setEditando(undefined)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={cargando} onOpenChange={(o: boolean) => setCargando(o)}>
                <DialogBackdrop />
                <DialogContent className="w-[min(520px,calc(100vw-32px))]">
                    {cargando && <CargaDePrecios onListo={() => setCargando(false)} />}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
