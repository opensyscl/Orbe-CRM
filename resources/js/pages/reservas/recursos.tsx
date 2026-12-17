import { IconoKubai } from '@/components/icono-kubai';
import { Campo, Icono, sinTildes } from '@/components/reservas/comun';
import { soloDigitos } from '@/components/reservas/servicio';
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
import { Input } from '@/components/ui-hanami/input';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui-hanami/menu';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import AppLayout from '@/layouts/app-layout';
import {
    Add01Icon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    GridViewIcon,
    MoreHorizontalIcon,
    PencilEdit02Icon,
    Search01Icon,
    UnavailableIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';

// Igual que RecursoController::index().
type Recurso = { id: number; nombre: string; local_id: number | null; cantidad: number; activo: boolean; servicios: string[] };
type Local = { id: number; nombre: string };

function Opciones({ r }: { r: Recurso }) {
    const confirmar = r.servicios.length
        ? `¿Eliminar ${r.nombre}? ${r.servicios.length === 1 ? 'El servicio que lo pide deja' : `Los ${r.servicios.length} servicios que lo piden dejan`} de pedirlo. No se puede deshacer.`
        : `¿Eliminar ${r.nombre}? No se puede deshacer.`;
    return (
        <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" aria-label={`Opciones de ${r.nombre}`} />}>
                <Icono icono={MoreHorizontalIcon} />
                <span className="hidden lg:inline">Opciones</span>
            </MenuTrigger>
            <MenuContent align="end">
                <MenuItem
                    value="estado"
                    label={r.activo ? `Desactivar ${r.nombre}` : `Activar ${r.nombre}`}
                    onClick={() => router.patch(`/reservas/recursos/${r.id}/estado`, { activo: !r.activo }, { preserveScroll: true })}
                >
                    <Icono icono={r.activo ? UnavailableIcon : CheckmarkCircle02Icon} />
                    {r.activo ? 'Desactivar' : 'Activar'}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                    value="eliminar"
                    label={`Eliminar ${r.nombre}`}
                    data-agent-confirm={confirmar}
                    className="text-danger"
                    onClick={() => window.confirm(confirmar) && router.delete(`/reservas/recursos/${r.id}`, { preserveScroll: true })}
                >
                    <Icono icono={Delete02Icon} />
                    Eliminar
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}

function Editor({ r, locales, onListo }: { r: Recurso | null; locales: Local[]; onListo: () => void }) {
    const form = useForm({
        nombre: r?.nombre ?? '',
        // `todos`: sirve en cualquier local.
        local_id: r?.local_id ? String(r.local_id) : locales.length === 1 ? String(locales[0].id) : 'todos',
        cantidad: String(r?.cantidad ?? 1),
    });
    const nombreLocal = (v: string) => (v === 'todos' ? 'Todos los locales' : (locales.find((l) => String(l.id) === v)?.nombre ?? ''));
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, local_id: d.local_id === 'todos' ? null : Number(d.local_id), cantidad: Number(d.cantidad || 0) }));
        const op = { preserveScroll: true, onSuccess: onListo };
        if (r) form.put(`/reservas/recursos/${r.id}`, op);
        else form.post('/reservas/recursos', op);
    };
    return (
        <form onSubmit={guardar} noValidate aria-label={r ? `Editar ${r.nombre}` : 'Nuevo recurso'} className="grid gap-4">
            <DialogHeader>
                <DialogTitle>{r ? `Editando ${r.nombre}` : 'Nuevo recurso'}</DialogTitle>
                <DialogDescription>
                    Algo que hace falta para atender y que no alcanza para todos a la vez: un box, una camilla, un sillón.
                </DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            <Campo titulo="Nombre" error={form.errors.nombre}>
                <Input
                    autoFocus
                    value={form.data.nombre}
                    onChange={(e) => form.setData('nombre', e.target.value)}
                    placeholder="Camilla, Box 1, Sillón de lavado…"
                    maxLength={60}
                />
            </Campo>
            <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                    <span id="local-recurso">Dónde está</span>
                    <Select value={form.data.local_id} onValueChange={(v) => v && form.setData('local_id', String(v))}>
                        <SelectTrigger aria-labelledby="local-recurso" className="w-full">
                            <SelectValue>{nombreLocal(form.data.local_id)}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="todos">Todos los locales</SelectItem>
                            {locales.map((l) => (
                                <SelectItem key={l.id} value={String(l.id)}>
                                    {l.nombre}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {form.errors.local_id && <span className="text-danger text-xs font-normal">{form.errors.local_id}</span>}
                </div>
                <Campo titulo="Cuántos hay" error={form.errors.cantidad}>
                    <Input
                        inputMode="numeric"
                        value={form.data.cantidad}
                        onChange={(e) => form.setData('cantidad', soloDigitos(e.target.value))}
                        className="tabular-nums"
                    />
                </Campo>
            </div>
            <span className="text-muted-foreground -mt-2 text-xs">
                Con 2 camillas, a la misma hora se pueden reservar hasta 2 servicios que la pidan. Qué servicio pide cada recurso se elige en el
                servicio, en Opciones avanzadas.
            </span>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.nombre.trim()}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    {r ? 'Guardar' : 'Crear recurso'}
                </Button>
            </DialogFooter>
        </form>
    );
}

export default function Recursos({ recursos, locales }: { recursos: Recurso[]; locales: Local[] }) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [buscar, setBuscar] = useState('');
    // `undefined`: cerrado; `null`: uno nuevo.
    const [editando, setEditando] = useState<Recurso | null | undefined>(undefined);
    const q = sinTildes(buscar.trim());
    const visibles = recursos.filter((r) => !q || sinTildes(r.nombre).includes(q));
    const local = (id: number | null) => (id ? (locales.find((l) => l.id === id)?.nombre ?? 'Local eliminado') : 'Todos los locales');

    return (
        <AppLayout>
            <Head title="Recursos" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Recursos" className="h-full">
                    <ScrollAreaContent>
                        <div className="mx-auto w-full max-w-[1080px] px-5 py-8 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="briefcase" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Reservas</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Recursos</h1>
                                    </div>
                                </div>
                                {gestiona && recursos.length > 0 && (
                                    <Button variant="primary" size="lg" className="ml-auto" onClick={() => setEditando(null)}>
                                        <Icono icono={Add01Icon} />
                                        Nuevo recurso
                                    </Button>
                                )}
                            </header>

                            {recursos.length === 0 ? (
                                <Empty className="border-border mt-6 rounded-3xl border">
                                    <EmptyHeader>
                                        <EmptyTitle>Agrega lo que hace falta para atender</EmptyTitle>
                                        <EmptyDescription>
                                            Boxes, camillas, sillones o salas. Si un servicio necesita uno y están todos ocupados, no se puede
                                            reservar a esa hora.
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    {gestiona && (
                                        <EmptyContent>
                                            <Button variant="primary" onClick={() => setEditando(null)}>
                                                <Icono icono={Add01Icon} />
                                                Crear el primero
                                            </Button>
                                        </EmptyContent>
                                    )}
                                </Empty>
                            ) : (
                                <>
                                    <div className="mt-6 flex flex-wrap items-center gap-2">
                                        <span className="text-muted-foreground text-[13px] tabular-nums">
                                            {recursos.length === 1 ? '1 recurso' : `${recursos.length} recursos`}
                                        </span>
                                        <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-[280px]">
                                            <Icono
                                                icono={Search01Icon}
                                                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2"
                                            />
                                            <Input
                                                type="search"
                                                aria-label="Buscar recurso"
                                                placeholder="Buscar recurso"
                                                value={buscar}
                                                onChange={(e) => setBuscar(e.target.value)}
                                                className="w-full pl-9"
                                            />
                                        </label>
                                    </div>
                                    {visibles.length === 0 ? (
                                        <Empty className="mt-5">
                                            <EmptyHeader>
                                                <EmptyTitle>Nada coincide con «{buscar.trim()}»</EmptyTitle>
                                            </EmptyHeader>
                                            <EmptyContent>
                                                <Button onClick={() => setBuscar('')}>Limpiar búsqueda</Button>
                                            </EmptyContent>
                                        </Empty>
                                    ) : (
                                        <ItemGroup className="border-border bg-card mt-5 overflow-hidden rounded-3xl border">
                                            {visibles.map((r, i) => (
                                                <div key={r.id}>
                                                    {i > 0 && <ItemSeparator />}
                                                    <Item className="rounded-none">
                                                        <ItemMedia>
                                                            <span
                                                                className={cn(
                                                                    'bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-xl',
                                                                    !r.activo && 'opacity-50',
                                                                )}
                                                            >
                                                                <Icono icono={GridViewIcon} className="size-[18px]" />
                                                            </span>
                                                        </ItemMedia>
                                                        <ItemContent className="min-w-0">
                                                            <ItemTitle className="truncate">
                                                                {r.nombre}
                                                                {r.cantidad > 1 && (
                                                                    <span className="text-muted-foreground font-normal tabular-nums">
                                                                        × {r.cantidad}
                                                                    </span>
                                                                )}
                                                            </ItemTitle>
                                                            <ItemDescription className="truncate">
                                                                {local(r.local_id)} ·{' '}
                                                                {r.servicios.length === 0 ? (
                                                                    <span className="text-warning">Ningún servicio lo pide</span>
                                                                ) : (
                                                                    <span title={r.servicios.join(', ')}>Lo piden: {r.servicios.join(', ')}</span>
                                                                )}
                                                            </ItemDescription>
                                                        </ItemContent>
                                                        <ItemActions className="gap-1">
                                                            <Badge
                                                                variant={r.activo ? 'success' : 'secondary'}
                                                                className="mr-2 hidden sm:inline-flex"
                                                            >
                                                                {r.activo ? 'Activo' : 'Inactivo'}
                                                            </Badge>
                                                            {gestiona && <Opciones r={r} />}
                                                            {gestiona && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    aria-label={`Editar ${r.nombre}`}
                                                                    onClick={() => setEditando(r)}
                                                                >
                                                                    <Icono icono={PencilEdit02Icon} />
                                                                    <span className="hidden lg:inline">Editar</span>
                                                                </Button>
                                                            )}
                                                        </ItemActions>
                                                    </Item>
                                                </div>
                                            ))}
                                        </ItemGroup>
                                    )}
                                    <p className="text-muted-foreground mt-4 text-xs">
                                        Para que un servicio pida un recurso, ábrelo en{' '}
                                        <Link href="/reservas/servicios" className="text-foreground underline">
                                            Servicios
                                        </Link>{' '}
                                        › Opciones avanzadas.
                                    </p>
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
                <DialogContent className="w-[min(520px,calc(100vw-32px))]">
                    {editando !== undefined && (
                        <Editor key={editando?.id ?? 'nuevo'} r={editando} locales={locales} onListo={() => setEditando(undefined)} />
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
