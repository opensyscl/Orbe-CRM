import { dibujoDeContacto, DIBUJOS } from '@/components/bandeja/avatar';
import { iniciales } from '@/components/bandeja/util';
import { IconoKubai } from '@/components/icono-kubai';
import { Campo, DIAS, Icono, Jornadas, Opcion, resumen, Semana, sinTildes, VerHorario, type Dia, type Jornada } from '@/components/reservas/comun';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui-hanami/alert';
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from '@/components/ui-hanami/avatar';
import { Badge } from '@/components/ui-hanami/badge';
import { Button } from '@/components/ui-hanami/button';
import { Checkbox } from '@/components/ui-hanami/checkbox';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui-hanami/collapsible';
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
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui-hanami/empty';
import { FileInput, FileInputDropzone, FileInputTrigger } from '@/components/ui-hanami/file-input';
import { Input } from '@/components/ui-hanami/input';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui-hanami/menu';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from '@/components/ui-hanami/tabs';
import { Textarea } from '@/components/ui-hanami/textarea';
import AppLayout from '@/layouts/app-layout';
import {
    Add01Icon,
    CalendarAdd01Icon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    FilterHorizontalIcon,
    InformationCircleIcon,
    MoreHorizontalIcon,
    PencilEdit02Icon,
    Search01Icon,
    Tick02Icon,
    UnavailableIcon,
    UserGroupIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';

type Profesional = {
    id: number;
    user_id: number | null;
    nombre: string;
    correo: string | null;
    telefono: string | null;
    cargo: string | null;
    descripcion: string | null;
    en_linea: boolean;
    grupo_id: number | null;
    grupo: string | null;
    local_id: number | null;
    activo: boolean;
    horario: Dia[];
    foto: string | null;
    foto_propia: boolean;
    dibujo: number | null;
    jornadas: Jornada[];
};
type Grupo = { id: number; nombre: string; local_id: number | null };
type Local = { id: number; nombre: string; horario: Dia[] | null };
type Persona = { id: number; nombre: string; correo: string; foto: string | null };
type Filtro = 'todos' | 'activos' | 'inactivos';

const SIN_GRUPO = 'Sin grupo';
const FILTROS: [Filtro, string][] = [
    ['todos', 'Todos'],
    ['activos', 'Activos'],
    ['inactivos', 'Inactivos'],
];
const SEMANA_BASE: Dia[] = DIAS.map((_, i) => ({ dia: i + 1, activo: i < 5, desde: '09:00', hasta: '18:00' }));

/** La foto de perfil de quien está vinculado; si no tiene, siempre el mismo dibujo para esa persona. */
function Foto({ p, size = 'lg' }: { p: Profesional; size?: 'sm' | 'md' | 'lg' }) {
    return (
        <Avatar size={size} className={cn(!p.activo && 'opacity-50 grayscale')}>
            <AvatarImage src={p.foto ?? dibujoDeContacto(p.id)} alt="" />
            <AvatarFallback>{iniciales(p.nombre)}</AvatarFallback>
        </Avatar>
    );
}

function Opciones({ p, onJornada }: { p: Profesional; onJornada: (p: Profesional) => void }) {
    const confirmar = `¿Eliminar a ${p.nombre} de Profesionales? No se puede deshacer.`;
    return (
        <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" aria-label={`Opciones de ${p.nombre}`} />}>
                <Icono icono={MoreHorizontalIcon} />
                <span className="hidden lg:inline">Opciones</span>
            </MenuTrigger>
            <MenuContent align="end">
                <MenuItem value="jornada" label={`Habilitar jornada especial para ${p.nombre}`} onClick={() => onJornada(p)}>
                    <Icono icono={CalendarAdd01Icon} />
                    Habilitar jornada especial
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                    value="estado"
                    label={p.activo ? `Desactivar a ${p.nombre}` : `Activar a ${p.nombre}`}
                    onClick={() => router.patch(`/reservas/profesionales/${p.id}/estado`, { activo: !p.activo }, { preserveScroll: true })}
                >
                    <Icono icono={p.activo ? UnavailableIcon : CheckmarkCircle02Icon} />
                    {p.activo ? 'Desactivar profesional' : 'Activar profesional'}
                </MenuItem>
                <MenuItem
                    value="eliminar"
                    label={`Eliminar a ${p.nombre}`}
                    data-agent-confirm={confirmar}
                    className="text-danger"
                    onClick={() => window.confirm(confirmar) && router.delete(`/reservas/profesionales/${p.id}`, { preserveScroll: true })}
                >
                    <Icono icono={Delete02Icon} />
                    Eliminar
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}

function Fila({
    p,
    gestiona,
    onEditar,
    onJornada,
    conGrupo = false,
}: {
    p: Profesional;
    gestiona: boolean;
    onEditar: (p: Profesional) => void;
    onJornada: (p: Profesional) => void;
    /** Con la lista por local, el grupo va en la descripción. */
    conGrupo?: boolean;
}) {
    return (
        <Item className="rounded-none">
            <ItemMedia>
                <Foto p={p} />
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="truncate">{p.nombre}</ItemTitle>
                <ItemDescription className="truncate">
                    {[conGrupo && p.grupo, p.cargo, resumen(p.horario), !p.en_linea && 'Solo agenda tu equipo'].filter(Boolean).join(' · ')}
                </ItemDescription>
            </ItemContent>
            <ItemActions className="gap-1">
                <Badge variant={p.activo ? 'success' : 'secondary'} className="mr-2 hidden sm:inline-flex">
                    {p.activo ? 'Activo' : 'Inactivo'}
                </Badge>
                <VerHorario nombre={p.nombre} titulo={`Horario de ${p.nombre.split(' ')[0]}`} horario={p.horario} jornadas={p.jornadas} />
                {gestiona && <Opciones p={p} onJornada={onJornada} />}
                {gestiona && (
                    <Button variant="ghost" size="sm" aria-label={`Editar a ${p.nombre}`} onClick={() => onEditar(p)}>
                        <Icono icono={PencilEdit02Icon} />
                        <span className="hidden lg:inline">Editar</span>
                    </Button>
                )}
            </ItemActions>
        </Item>
    );
}

/**
 * La foto del profesional: arrastrarla o elegirla. Sin foto propia se ve la de perfil de quien está vinculado o,
 * si tampoco tiene, su dibujo.
 */
function SubirFoto({
    p,
    persona,
    archivo,
    quitada,
    dibujo,
    error,
    onArchivo,
    onQuitar,
    onDibujo,
}: {
    p: Profesional | null;
    persona: Persona | null;
    archivo: File | null;
    quitada: boolean;
    dibujo: number | null;
    error?: string;
    onArchivo: (f: File | null) => void;
    onQuitar: () => void;
    onDibujo: (n: number) => void;
}) {
    const [rechazo, setRechazo] = useState<string | null>(null);
    const nueva = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);
    useEffect(() => () => void (nueva && URL.revokeObjectURL(nueva)), [nueva]);

    const propia = !!p?.foto_propia && !quitada;
    const src =
        nueva ??
        (propia ? p.foto : null) ??
        (dibujo ? `/image/avatars/persona-${dibujo}.png` : null) ??
        persona?.foto ??
        dibujoDeContacto(p?.id ?? 0);
    // El dibujo marcado: el elegido, o el que le toca por defecto si no hay ninguna foto encima.
    const marcado = nueva || propia ? null : (dibujo ?? (persona?.foto ? null : ((p?.id ?? 0) % DIBUJOS) + 1));
    const nombre = p?.nombre ?? persona?.nombre ?? '';

    return (
        <div className="grid gap-3">
            <FileInput
                accept="image/png,image/jpeg,image/webp"
                maxSize={2 * 1024 * 1024}
                value={archivo ? [archivo] : []}
                onValueChange={(files: File[]) => {
                    setRechazo(null);
                    onArchivo(files[0] ?? null);
                }}
                onReject={() => setRechazo('Sube un JPG, PNG o WebP de hasta 2 MB.')}
            >
                <FileInputDropzone className="flex-row justify-start gap-4 px-4 py-3 text-left">
                    <Avatar size="lg" className="size-16 shrink-0 [--avatar-size:4rem]">
                        <AvatarImage src={src} alt="" />
                        <AvatarFallback>{iniciales(nombre || '?')}</AvatarFallback>
                    </Avatar>
                    <div className="grid min-w-0 flex-1 gap-0.5">
                        <span className="text-foreground text-[13px] font-medium">Foto</span>
                        <span className="text-muted-foreground text-xs">
                            {archivo ? archivo.name : 'Arrástrala aquí o elígela. JPG, PNG o WebP, hasta 2 MB.'}
                        </span>
                        {(rechazo || error) && <span className="text-danger text-xs">{rechazo ?? error}</span>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        {(archivo || propia) && (
                            <Button type="button" variant="ghost" size="sm" onClick={onQuitar}>
                                Quitar
                            </Button>
                        )}
                        <FileInputTrigger aria-label="Elegir foto">{archivo || propia ? 'Cambiar' : 'Elegir foto'}</FileInputTrigger>
                    </div>
                </FileInputDropzone>
            </FileInput>
            <div className="grid gap-2">
                <span id="dibujos" className="text-[13px] font-medium">
                    O elige un dibujo
                </span>
                <div role="group" aria-labelledby="dibujos" className="flex flex-wrap gap-1.5">
                    {Array.from({ length: DIBUJOS }, (_, i) => i + 1).map((n) => (
                        <Button
                            key={n}
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            aria-label={`Dibujo ${n}`}
                            aria-pressed={marcado === n}
                            onClick={() => onDibujo(n)}
                            className={cn('size-11 rounded-full p-0.5', marcado === n && 'ring-primary ring-offset-background ring-2 ring-offset-2')}
                        >
                            <img src={`/image/avatars/persona-${n}.png`} alt="" className="size-full rounded-full object-cover" />
                        </Button>
                    ))}
                </div>
            </div>
        </div>
    );
}

type PestanaEditor = 'datos' | 'horario' | 'perfil';
/** En qué pestaña cae cada error del servidor, para llevar ahí al que guarda. */
const PESTANA_DE: Record<string, PestanaEditor> = { horario: 'horario', foto: 'perfil', cargo: 'perfil', descripcion: 'perfil' };
const pestanaDe = (campo: string): PestanaEditor => PESTANA_DE[campo.split('.')[0]] ?? 'datos';

/** Crear o editar, en tres pestañas: lo básico (y su acceso a Orbe), la semana y lo que ve el cliente. */
function Editor({
    p,
    equipo,
    grupos,
    locales,
    onListo,
}: {
    p: Profesional | null;
    equipo: Persona[];
    grupos: Grupo[];
    locales: Local[];
    onListo: () => void;
}) {
    const [pestana, setPestana] = useState<PestanaEditor>('datos');
    const form = useForm({
        nombre: p?.nombre ?? '',
        cargo: p?.cargo ?? '',
        descripcion: p?.descripcion ?? '',
        correo: p?.correo ?? '',
        telefono: p?.telefono ?? '',
        grupo_id: p?.grupo_id ? String(p.grupo_id) : 'ninguno',
        local_id: p?.local_id ? String(p.local_id) : locales[0] ? String(locales[0].id) : '',
        // `ninguno`, el id de alguien del equipo o `nuevo` (se le crea su usuario al guardar).
        user_id: p?.user_id ? String(p.user_id) : 'ninguno',
        correo_usuario: '',
        activo: p?.activo ?? true,
        en_linea: p?.en_linea ?? true,
        // Uno nuevo parte con el horario de su local.
        horario: p?.horario ?? locales[0]?.horario ?? SEMANA_BASE,
        foto: null as File | null,
        quitar_foto: false,
        dibujo: p?.dibujo ?? null,
    });
    const errores = form.errors as Record<string, string | undefined>;
    const errorHorario = Object.entries(errores).find(([k]) => k.startsWith('horario'))?.[1];
    const conError = new Set(Object.keys(errores).map(pestanaDe));
    const persona = equipo.find((e) => String(e.id) === form.data.user_id) ?? null;
    const limite = locales.find((l) => String(l.id) === form.data.local_id)?.horario ?? null;
    const diasQueAtiende = form.data.horario.filter((d) => d.activo && (!limite || limite.find((l) => l.dia === d.dia)?.activo)).length;

    const vincular = (id: string) => {
        const elegida = equipo.find((e) => String(e.id) === id);
        form.setData((d) => ({ ...d, user_id: id, nombre: d.nombre || elegida?.nombre || '', correo: d.correo || elegida?.correo || '' }));
    };
    // Al prenderlo propone a quien tenga el mismo correo; si nadie, crearle uno con ese correo.
    const conAgenda = (v: boolean) => {
        if (!v) return form.setData('user_id', 'ninguno');
        const mismo = equipo.find((e) => form.data.correo && e.correo.toLowerCase() === form.data.correo.trim().toLowerCase());
        form.setData((d) => ({ ...d, user_id: mismo ? String(mismo.id) : 'nuevo', correo_usuario: d.correo_usuario || d.correo }));
    };

    // Con un archivo el envío va como multipart, y PHP no lee multipart en PUT: se manda POST con `_method`.
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            crear_usuario: d.user_id === 'nuevo',
            grupo_id: d.grupo_id === 'ninguno' ? null : Number(d.grupo_id),
            local_id: d.local_id ? Number(d.local_id) : null,
            // Los días que el local cierra van sin atención, como los muestra la semana.
            horario: d.horario.map((x) => (limite && !limite.find((l) => l.dia === x.dia)?.activo ? { ...x, activo: false } : x)),
            user_id: d.user_id === 'ninguno' || d.user_id === 'nuevo' ? null : Number(d.user_id),
            ...(p ? { _method: 'put' } : {}),
        }));
        form.post(p ? `/reservas/profesionales/${p.id}` : '/reservas/profesionales', {
            preserveScroll: true,
            onSuccess: onListo,
            onError: (e) => {
                const primera = Object.keys(e)[0];
                if (primera) setPestana(pestanaDe(primera));
            },
        });
    };

    const punto = (t: PestanaEditor) => conError.has(t) && <span className="bg-danger size-1.5 rounded-full" aria-label="Tiene errores" />;

    return (
        <form onSubmit={guardar} noValidate aria-label={p ? `Editar a ${p.nombre}` : 'Nuevo profesional'} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle>{p ? `Editar a ${p.nombre}` : 'Nuevo profesional'}</DialogTitle>
                <DialogDescription>Quién es, cuándo atiende y cómo lo ven tus clientes.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <Tabs value={pestana} onValueChange={(v) => v && setPestana(v as PestanaEditor)} className="mt-4 flex min-h-0 flex-1 flex-col">
                <TabsList aria-label="Secciones del profesional" className="self-start">
                    <TabsTab value="datos">Datos básicos {punto('datos')}</TabsTab>
                    <TabsTab value="horario">
                        Horario <span className="text-muted-foreground tabular-nums">{diasQueAtiende}</span> {punto('horario')}
                    </TabsTab>
                    <TabsTab value="perfil">Perfil {punto('perfil')}</TabsTab>
                </TabsList>

                <ScrollArea className="-mx-5 mt-3 min-h-0 flex-1">
                    <ScrollAreaViewport aria-label="Datos del profesional" className="h-[min(520px,calc(100dvh-250px))]">
                        <ScrollAreaContent className="px-5 pt-1 pb-4">
                            <TabsPanels>
                                <TabsPanel value="datos" className="grid gap-4">
                                    <Campo titulo="Nombre público" error={form.errors.nombre}>
                                        <Input
                                            value={form.data.nombre}
                                            onChange={(e) => form.setData('nombre', e.target.value)}
                                            placeholder="Camila Rojas"
                                            maxLength={120}
                                        />
                                        <span className="text-muted-foreground text-xs font-normal">Así lo ven tus clientes al reservar.</span>
                                    </Campo>

                                    <Opcion
                                        titulo="Acepta reservas en línea"
                                        detalle="Tus clientes le reservan solos. Apagado, solo tu equipo le agenda."
                                        checked={form.data.en_linea}
                                        onChange={(v) => form.setData('en_linea', v)}
                                    />

                                    <Opcion
                                        titulo="Ve su propia agenda en Orbe"
                                        detalle="Entra con su usuario y ve sus reservas."
                                        checked={form.data.user_id !== 'ninguno'}
                                        onChange={conAgenda}
                                    >
                                        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                                            <span id="usuario-profesional">Usuario</span>
                                            <Select value={form.data.user_id} onValueChange={(v) => vincular(String(v ?? 'nuevo'))}>
                                                <SelectTrigger aria-labelledby="usuario-profesional" className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="nuevo">Crear un usuario nuevo</SelectItem>
                                                    {equipo.map((e) => (
                                                        <SelectItem key={e.id} value={String(e.id)}>
                                                            {e.nombre} · {e.correo}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {form.errors.user_id && <span className="text-danger text-xs font-normal">{form.errors.user_id}</span>}
                                        </div>
                                        {form.data.user_id === 'nuevo' ? (
                                            <Campo titulo="Correo con que va a entrar" error={errores.correo_usuario}>
                                                <Input
                                                    type="email"
                                                    value={form.data.correo_usuario}
                                                    onChange={(e) => form.setData('correo_usuario', e.target.value)}
                                                    placeholder="camila@tuempresa.cl"
                                                />
                                                <span className="text-muted-foreground text-xs font-normal">
                                                    Le llega un correo para elegir su contraseña. Entra como agente y suma una persona a tu plan.
                                                </span>
                                            </Campo>
                                        ) : (
                                            persona && (
                                                <p className="text-muted-foreground flex items-center gap-2 text-xs">
                                                    <Avatar size="sm">
                                                        <AvatarImage src={persona.foto ?? dibujoDeContacto(persona.id)} alt="" />
                                                        <AvatarFallback>{iniciales(persona.nombre)}</AvatarFallback>
                                                    </Avatar>
                                                    Sus reservas le llegan a la agenda de {persona.nombre.split(' ')[0]}.
                                                </p>
                                            )
                                        )}
                                    </Opcion>

                                    <section aria-label="Contacto" className="grid gap-3 sm:grid-cols-2">
                                        <Campo titulo="Correo de contacto" error={form.errors.correo}>
                                            <Input
                                                type="email"
                                                value={form.data.correo}
                                                onChange={(e) => form.setData('correo', e.target.value)}
                                                placeholder="camila@tuempresa.cl"
                                            />
                                        </Campo>
                                        <Campo titulo="Teléfono" error={form.errors.telefono}>
                                            <Input
                                                type="tel"
                                                value={form.data.telefono}
                                                onChange={(e) => form.setData('telefono', e.target.value)}
                                                placeholder="+56 9 1234 5678"
                                                maxLength={40}
                                            />
                                        </Campo>
                                        {/* Con un solo local no hay nada que elegir: queda en ese. */}
                                        {locales.length > 1 && (
                                            <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium sm:col-span-2">
                                                <span id="local-profesional">Local donde atiende</span>
                                                <Select
                                                    value={form.data.local_id || null}
                                                    onValueChange={(v) => form.setData('local_id', String(v ?? ''))}
                                                >
                                                    <SelectTrigger aria-labelledby="local-profesional" className="w-full">
                                                        <SelectValue placeholder="Selecciona una sucursal" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {locales.map((l) => (
                                                            <SelectItem key={l.id} value={String(l.id)}>
                                                                {l.nombre}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                {errores.local_id && <span className="text-danger text-xs font-normal">{errores.local_id}</span>}
                                            </div>
                                        )}
                                        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium sm:col-span-2">
                                            <span id="grupo-profesional">Grupo</span>
                                            <Select
                                                value={form.data.grupo_id}
                                                onValueChange={(v) => form.setData('grupo_id', String(v ?? 'ninguno'))}
                                            >
                                                <SelectTrigger aria-labelledby="grupo-profesional" className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="ninguno">Sin grupo</SelectItem>
                                                    {grupos.map((g) => (
                                                        <SelectItem key={g.id} value={String(g.id)}>
                                                            {g.nombre}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {errores.grupo_id ? (
                                                <span className="text-danger text-xs font-normal">{errores.grupo_id}</span>
                                            ) : (
                                                grupos.length === 0 && (
                                                    <span className="text-muted-foreground text-xs font-normal">
                                                        Los grupos se crean en la pestaña Grupos personalizados.
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    </section>
                                </TabsPanel>

                                <TabsPanel value="horario">
                                    <Semana
                                        horario={form.data.horario}
                                        onChange={(h) => form.setData('horario', h)}
                                        error={errorHorario}
                                        aviso="Fuera de estas horas no se le puede reservar."
                                        limite={limite}
                                    />
                                </TabsPanel>

                                <TabsPanel value="perfil" className="grid gap-4">
                                    <SubirFoto
                                        p={p}
                                        persona={persona}
                                        archivo={form.data.foto}
                                        quitada={form.data.quitar_foto}
                                        dibujo={form.data.dibujo}
                                        error={form.errors.foto}
                                        onArchivo={(f) => form.setData((d) => ({ ...d, foto: f, quitar_foto: false }))}
                                        onQuitar={() => form.setData((d) => ({ ...d, foto: null, quitar_foto: !!p?.foto_propia }))}
                                        onDibujo={(n) => form.setData((d) => ({ ...d, dibujo: n, foto: null, quitar_foto: !!p?.foto_propia }))}
                                    />
                                    <Campo titulo="Cargo o especialidad" error={form.errors.cargo}>
                                        <Input
                                            value={form.data.cargo}
                                            onChange={(e) => form.setData('cargo', e.target.value)}
                                            placeholder="Estilista"
                                            maxLength={80}
                                        />
                                    </Campo>
                                    <Campo titulo="Descripción" error={errores.descripcion}>
                                        <Textarea
                                            value={form.data.descripcion}
                                            onChange={(e) => form.setData('descripcion', e.target.value)}
                                            placeholder="10 años en colorimetría. Atiende en la sucursal Centro."
                                            maxLength={500}
                                            rows={4}
                                        />
                                        <span className="text-muted-foreground flex justify-between text-xs font-normal">
                                            La ve tu cliente al elegir con quién reservar.
                                            <span className="tabular-nums">{form.data.descripcion.length}/500</span>
                                        </span>
                                    </Campo>
                                </TabsPanel>
                            </TabsPanels>
                        </ScrollAreaContent>
                    </ScrollAreaViewport>
                    <ScrollAreaScrollbar>
                        <ScrollAreaThumb />
                    </ScrollAreaScrollbar>
                </ScrollArea>
            </Tabs>

            <DialogFooter className="border-border -mx-5 mt-0 border-t px-5 pt-4">
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.nombre.trim()}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    {p ? 'Guardar' : 'Crear profesional'}
                </Button>
            </DialogFooter>
        </form>
    );
}

/** Crear o editar un grupo: su nombre y quiénes están. Quien ya está en otro grupo, se cambia a este. */
function EditorGrupo({
    g,
    locales,
    profesionales,
    onListo,
}: {
    g: Grupo | null;
    locales: Local[];
    profesionales: Profesional[];
    onListo: () => void;
}) {
    const form = useForm({
        nombre: g?.nombre ?? '',
        // El id del local, o `nuevo` para crearlo ahí mismo. Con un solo local, viene elegido.
        local_id: g?.local_id ? String(g.local_id) : locales.length === 1 ? String(locales[0].id) : locales.length === 0 ? 'nuevo' : '',
        local_nombre: '',
        profesionales: g ? profesionales.filter((p) => p.grupo_id === g.id).map((p) => p.id) : ([] as number[]),
    });
    const errores = form.errors as Record<string, string | undefined>;
    // Como en AgendaPro: solo los que atienden en el local elegido (o los que todavía no tienen local).
    const delLocal = profesionales.filter((p) => !p.local_id || String(p.local_id) === form.data.local_id);
    const todos = delLocal.length > 0 && delLocal.every((p) => form.data.profesionales.includes(p.id));
    const algunos = !todos && delLocal.some((p) => form.data.profesionales.includes(p.id));
    const marcar = (id: number, si: boolean) =>
        form.setData('profesionales', si ? [...form.data.profesionales, id] : form.data.profesionales.filter((x) => x !== id));

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        const fin = { preserveScroll: true, onSuccess: onListo };
        // Los que quedaron marcados de otro local no se mandan.
        form.transform((d) => ({ ...d, profesionales: d.profesionales.filter((id) => delLocal.some((p) => p.id === id)) }));
        if (g) form.put(`/reservas/grupos/${g.id}`, fin);
        else form.post('/reservas/grupos', fin);
    };

    return (
        <form onSubmit={guardar} noValidate aria-label={g ? `Editar el grupo ${g.nombre}` : 'Nuevo grupo'} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle>{g ? `Editar ${g.nombre}` : 'Crea un nuevo grupo'}</DialogTitle>
                <DialogDescription>Junta profesionales por sucursal, especialidad o turno para verlos juntos.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <ScrollArea className="-mx-5 mt-4 min-h-0 flex-1">
                <ScrollAreaViewport aria-label="Datos del grupo" className="max-h-[min(520px,calc(100dvh-220px))]">
                    <ScrollAreaContent className="grid gap-4 px-5 pb-4">
                        <Campo titulo="Nombre del grupo" error={form.errors.nombre}>
                            <Input
                                value={form.data.nombre}
                                onChange={(e) => form.setData('nombre', e.target.value)}
                                placeholder="Sucursal Centro"
                                maxLength={60}
                                autoFocus
                            />
                        </Campo>

                        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                            <span id="local-grupo">Local</span>
                            <Select value={form.data.local_id || null} onValueChange={(v) => form.setData('local_id', String(v ?? ''))}>
                                <SelectTrigger aria-labelledby="local-grupo" className="w-full">
                                    <SelectValue placeholder="Selecciona una sucursal" />
                                </SelectTrigger>
                                <SelectContent>
                                    {locales.map((l) => (
                                        <SelectItem key={l.id} value={String(l.id)}>
                                            {l.nombre}
                                        </SelectItem>
                                    ))}
                                    <SelectItem value="nuevo">Crear un local nuevo</SelectItem>
                                </SelectContent>
                            </Select>
                            {errores.local_id && <span className="text-danger text-xs font-normal">{errores.local_id}</span>}
                        </div>
                        {form.data.local_id === 'nuevo' && (
                            <Campo titulo="Nombre del local" error={errores.local_nombre}>
                                <Input
                                    value={form.data.local_nombre}
                                    onChange={(e) => form.setData('local_nombre', e.target.value)}
                                    placeholder="Sucursal Providencia"
                                    maxLength={80}
                                />
                            </Campo>
                        )}

                        {/* Como en AgendaPro: elegido el local, aparece a quiénes sumar, con «Seleccionar todo». */}
                        {form.data.local_id && (
                            <section aria-label="Profesionales del grupo" className="border-border grid rounded-2xl border">
                                {delLocal.length === 0 ? (
                                    <p className="text-muted-foreground px-4 py-3 text-[13px]">
                                        Nadie atiende todavía en este local. Puedes crear el grupo y sumarlos después.
                                    </p>
                                ) : (
                                    <Collapsible defaultOpen>
                                        <div className="flex items-center gap-1 py-1.5 pr-1.5 pl-4">
                                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-[13px] font-medium">
                                                <Checkbox
                                                    checked={todos ? true : algunos ? 'indeterminate' : false}
                                                    onCheckedChange={(v) =>
                                                        form.setData('profesionales', v === true ? delLocal.map((p) => p.id) : [])
                                                    }
                                                />
                                                Seleccionar todo
                                            </label>
                                            <CollapsibleTrigger aria-label="Ver u ocultar los profesionales" className="w-auto shrink-0 tabular-nums">
                                                {form.data.profesionales.filter((id) => delLocal.some((p) => p.id === id)).length} de{' '}
                                                {delLocal.length}
                                            </CollapsibleTrigger>
                                        </div>
                                        <CollapsiblePanel>
                                            <ItemGroup className="border-border border-t">
                                                {delLocal.map((p, i) => {
                                                    const si = form.data.profesionales.includes(p.id);
                                                    const otro = p.grupo_id && p.grupo_id !== g?.id ? p.grupo : null;
                                                    return (
                                                        <div key={p.id}>
                                                            {i > 0 && <ItemSeparator />}
                                                            <Item size="sm" className="rounded-none pl-4" render={<label />}>
                                                                <ItemMedia>
                                                                    <Checkbox
                                                                        aria-label={`Sumar a ${p.nombre}`}
                                                                        checked={si}
                                                                        onCheckedChange={(v) => marcar(p.id, v === true)}
                                                                    />
                                                                </ItemMedia>
                                                                <ItemMedia>
                                                                    <Foto p={p} size="md" />
                                                                </ItemMedia>
                                                                <ItemContent className="min-w-0">
                                                                    <ItemTitle className="truncate">{p.nombre}</ItemTitle>
                                                                    {otro && (
                                                                        <ItemDescription className="truncate">
                                                                            {si ? `Sale de ${otro}` : `Hoy en ${otro}`}
                                                                        </ItemDescription>
                                                                    )}
                                                                </ItemContent>
                                                            </Item>
                                                        </div>
                                                    );
                                                })}
                                            </ItemGroup>
                                        </CollapsiblePanel>
                                    </Collapsible>
                                )}
                                {errores.profesionales && <p className="text-danger px-4 pb-3 text-xs">{errores.profesionales}</p>}
                            </section>
                        )}
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <DialogFooter className="border-border -mx-5 mt-0 border-t px-5 pt-4">
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button
                    type="submit"
                    variant="primary"
                    disabled={
                        form.processing ||
                        !form.data.nombre.trim() ||
                        !form.data.local_id ||
                        (form.data.local_id === 'nuevo' && !form.data.local_nombre.trim())
                    }
                >
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    {g ? 'Guardar' : 'Crear grupo'}
                </Button>
            </DialogFooter>
        </form>
    );
}

function Grupos({
    grupos,
    locales,
    profesionales,
    gestiona,
    onVer,
    onEditar,
}: {
    grupos: Grupo[];
    locales: Local[];
    profesionales: Profesional[];
    gestiona: boolean;
    onVer: (g: string) => void;
    onEditar: (g: Grupo | null) => void;
}) {
    return (
        <>
            <Alert className="mt-5">
                <Icono icono={InformationCircleIcon} />
                <AlertTitle>Grupos de profesionales</AlertTitle>
                <AlertDescription>Junta a tu equipo por sucursal, especialidad o turno para verlo junto en la lista y en la agenda.</AlertDescription>
            </Alert>

            {gestiona && grupos.length > 0 && (
                <div className="mt-5 flex justify-end">
                    <Button variant="primary" onClick={() => onEditar(null)}>
                        <Icono icono={Add01Icon} />
                        Nuevo grupo
                    </Button>
                </div>
            )}

            {grupos.length === 0 ? (
                <Empty className="border-border mt-5 rounded-3xl border border-dashed">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <Icono icono={UserGroupIcon} className="size-[22px]" />
                        </EmptyMedia>
                        <EmptyTitle>Todavía no hay grupos</EmptyTitle>
                        <EmptyDescription>Por ejemplo, «Sucursal Centro» o «Colorimetría». Cada profesional va en un grupo.</EmptyDescription>
                    </EmptyHeader>
                    {gestiona && (
                        <EmptyContent>
                            <Button variant="primary" onClick={() => onEditar(null)}>
                                <Icono icono={Add01Icon} />
                                Nuevo grupo
                            </Button>
                        </EmptyContent>
                    )}
                </Empty>
            ) : (
                <ItemGroup className="border-border bg-card mt-3 overflow-hidden rounded-3xl border">
                    {grupos.map((g, i) => {
                        const gente = profesionales.filter((p) => p.grupo_id === g.id);
                        const confirmar = `¿Borrar el grupo ${g.nombre}? Sus profesionales quedan sin grupo.`;
                        return (
                            <div key={g.id}>
                                {i > 0 && <ItemSeparator />}
                                <Item className="rounded-none">
                                    <ItemContent>
                                        <ItemTitle>{g.nombre}</ItemTitle>
                                        <ItemDescription>
                                            {[
                                                locales.length > 1 && locales.find((l) => l.id === g.local_id)?.nombre,
                                                gente.length === 0
                                                    ? 'Sin profesionales'
                                                    : gente.length === 1
                                                      ? '1 profesional'
                                                      : `${gente.length} profesionales`,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </ItemDescription>
                                    </ItemContent>
                                    <ItemActions className="gap-1">
                                        {gente.length > 0 && (
                                            <AvatarGroup className="mr-2">
                                                {gente.slice(0, 4).map((p) => (
                                                    <Foto key={p.id} p={p} size="md" />
                                                ))}
                                            </AvatarGroup>
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            aria-label={`Ver el grupo ${g.nombre}`}
                                            disabled={gente.length === 0}
                                            onClick={() => onVer(g.nombre)}
                                        >
                                            Ver
                                        </Button>
                                        {gestiona && (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    aria-label={`Editar el grupo ${g.nombre}`}
                                                    onClick={() => onEditar(g)}
                                                >
                                                    <Icono icono={PencilEdit02Icon} />
                                                    <span className="hidden lg:inline">Editar</span>
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    aria-label={`Borrar el grupo ${g.nombre}`}
                                                    data-agent-confirm={confirmar}
                                                    className="text-danger"
                                                    onClick={() =>
                                                        window.confirm(confirmar) &&
                                                        router.delete(`/reservas/grupos/${g.id}`, { preserveScroll: true })
                                                    }
                                                >
                                                    <Icono icono={Delete02Icon} />
                                                </Button>
                                            </>
                                        )}
                                    </ItemActions>
                                </Item>
                            </div>
                        );
                    })}
                </ItemGroup>
            )}
        </>
    );
}

export default function Profesionales({
    profesionales,
    grupos: todosLosGrupos,
    locales,
    equipo,
}: {
    profesionales: Profesional[];
    grupos: Grupo[];
    locales: Local[];
    equipo: Persona[];
}) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [pestana, setPestana] = useState('profesionales');
    const [buscar, setBuscar] = useState('');
    const [filtro, setFiltro] = useState<Filtro>('todos');
    const [grupo, setGrupo] = useState<string | null>(null);
    // `undefined`: cerrado; `null`: uno nuevo.
    const [editando, setEditando] = useState<Profesional | null | undefined>(undefined);
    // Por id, para que el diálogo vea las jornadas recién guardadas al recargar los datos.
    const [jornadaDe, setJornadaDe] = useState<number | null>(null);
    const conJornada = profesionales.find((p) => p.id === jornadaDe) ?? null;

    // Los nombres, para filtrar y armar las secciones de la lista; los grupos completos van al editor y a su pestaña.
    const grupos = todosLosGrupos.map((g) => g.nombre);
    // `undefined`: cerrado; `null`: uno nuevo.
    const [editandoGrupo, setEditandoGrupo] = useState<Grupo | null | undefined>(undefined);
    const q = sinTildes(buscar.trim());
    const visibles = profesionales
        .filter((p) => filtro === 'todos' || p.activo === (filtro === 'activos'))
        .filter((p) => !grupo || (p.grupo ?? SIN_GRUPO) === grupo)
        .filter((p) => !q || sinTildes(`${p.nombre} ${p.cargo ?? ''} ${p.correo ?? ''}`).includes(q));
    // Con más de un local, la lista va por local (como AgendaPro) y el grupo pasa a la fila; con uno, por grupo.
    const porLocal = locales.length > 1;
    const porGrupo = (
        porLocal
            ? [
                  ...locales.map((l) => ({ nombre: l.nombre, gente: visibles.filter((p) => p.local_id === l.id) })),
                  { nombre: 'Sin local', gente: visibles.filter((p) => !locales.some((l) => l.id === p.local_id)) },
              ]
            : [...grupos, SIN_GRUPO].map((g) => ({ nombre: g, gente: visibles.filter((p) => (p.grupo ?? SIN_GRUPO) === g) }))
    ).filter((g) => g.gente.length > 0);
    const filtrando = !!q || filtro !== 'todos' || !!grupo;
    const limpiar = () => {
        setBuscar('');
        setFiltro('todos');
        setGrupo(null);
    };

    return (
        <AppLayout>
            <Head title="Profesionales" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Profesionales" className="h-full">
                    <ScrollAreaContent>
                        <div className="mx-auto w-full max-w-[1080px] px-5 py-8 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="userStar" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Reservas</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Profesionales</h1>
                                    </div>
                                </div>
                                {gestiona && (
                                    <Button variant="primary" size="lg" className="ml-auto" onClick={() => setEditando(null)}>
                                        <Icono icono={Add01Icon} />
                                        Nuevo profesional
                                    </Button>
                                )}
                            </header>

                            <Tabs value={pestana} onValueChange={(v) => v && setPestana(String(v))} className="mt-6">
                                <TabsList aria-label="Vistas de profesionales">
                                    <TabsTab value="profesionales">
                                        Profesionales <span className="text-muted-foreground tabular-nums">{profesionales.length}</span>
                                    </TabsTab>
                                    <TabsTab value="grupos">
                                        Grupos personalizados <span className="text-muted-foreground tabular-nums">{grupos.length}</span>
                                    </TabsTab>
                                </TabsList>

                                <TabsPanels>
                                    <TabsPanel value="profesionales">
                                        {profesionales.length <= 1 && gestiona && (
                                            <Alert className="mt-5">
                                                <Icono icono={InformationCircleIcon} />
                                                <AlertTitle>Edita a tu primer profesional</AlertTitle>
                                                <AlertDescription>
                                                    Después suma al resto de tu equipo. A cada uno le puedes cambiar el horario, el grupo y sus datos
                                                    de contacto.
                                                </AlertDescription>
                                            </Alert>
                                        )}

                                        <div className="mt-5 flex flex-wrap items-center gap-2">
                                            <Menu>
                                                <MenuTrigger render={<Button aria-label="Filtrar por" />}>
                                                    <Icono icono={FilterHorizontalIcon} />
                                                    Filtrar por
                                                    {(filtro !== 'todos' || grupo) && (
                                                        <Badge variant="info" className="ml-0.5">
                                                            {(filtro !== 'todos' ? 1 : 0) + (grupo ? 1 : 0)}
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
                                                    {grupos.length > 0 && (
                                                        <>
                                                            <MenuSeparator />
                                                            <MenuGroup>
                                                                <MenuGroupLabel>Grupo</MenuGroupLabel>
                                                                {[null, ...grupos, SIN_GRUPO].map((g) => (
                                                                    <MenuItem
                                                                        key={g ?? 'todos'}
                                                                        value={`grupo:${g ?? ''}`}
                                                                        label={`Grupo: ${g ?? 'Todos'}`}
                                                                        onClick={() => setGrupo(g)}
                                                                    >
                                                                        <span className="truncate">{g ?? 'Todos los grupos'}</span>
                                                                        <Icono
                                                                            icono={Tick02Icon}
                                                                            className={cn('ml-auto size-3.5 shrink-0', grupo !== g && 'invisible')}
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
                                                    aria-label="Buscar profesional"
                                                    placeholder="Buscar por nombre o cargo"
                                                    value={buscar}
                                                    onChange={(e) => setBuscar(e.target.value)}
                                                    className="w-full pl-9"
                                                />
                                            </label>
                                        </div>

                                        {profesionales.length === 0 ? (
                                            <Empty className="border-border mt-5 rounded-3xl border border-dashed">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Icono icono={UserGroupIcon} className="size-[22px]" />
                                                    </EmptyMedia>
                                                    <EmptyTitle>Todavía no hay profesionales</EmptyTitle>
                                                    <EmptyDescription>
                                                        Suma a quienes atienden con hora: estilistas, kinesiólogos, profesores. Cada uno con su
                                                        horario.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                {gestiona && (
                                                    <EmptyContent>
                                                        <Button variant="primary" onClick={() => setEditando(null)}>
                                                            Crear el primero
                                                        </Button>
                                                    </EmptyContent>
                                                )}
                                            </Empty>
                                        ) : porGrupo.length === 0 ? (
                                            <Empty className="mt-5">
                                                <EmptyHeader>
                                                    <EmptyTitle>{q ? `Nadie coincide con «${buscar.trim()}»` : 'Nadie con estos filtros'}</EmptyTitle>
                                                </EmptyHeader>
                                                <EmptyContent>
                                                    <Button onClick={limpiar}>Limpiar filtros</Button>
                                                </EmptyContent>
                                            </Empty>
                                        ) : (
                                            <div className="mt-5 grid gap-5">
                                                {porGrupo.map((g) => (
                                                    <section
                                                        key={g.nombre}
                                                        aria-label={`${porLocal ? 'Local' : 'Grupo'} ${g.nombre}`}
                                                        className="border-border bg-card overflow-hidden rounded-3xl border"
                                                    >
                                                        {(porLocal || grupos.length > 0) && (
                                                            <header className="border-border bg-muted/40 flex items-center gap-2 border-b px-4 py-2.5">
                                                                <h2 className="text-[13px] font-semibold">{g.nombre}</h2>
                                                                <span className="text-muted-foreground text-[13px] tabular-nums">
                                                                    {g.gente.length}
                                                                </span>
                                                            </header>
                                                        )}
                                                        <ItemGroup>
                                                            {g.gente.map((p, i) => (
                                                                <div key={p.id}>
                                                                    {i > 0 && <ItemSeparator />}
                                                                    <Fila
                                                                        p={p}
                                                                        gestiona={gestiona}
                                                                        onEditar={setEditando}
                                                                        onJornada={(x) => setJornadaDe(x.id)}
                                                                        conGrupo={porLocal}
                                                                    />
                                                                </div>
                                                            ))}
                                                        </ItemGroup>
                                                    </section>
                                                ))}
                                            </div>
                                        )}
                                    </TabsPanel>

                                    <TabsPanel value="grupos">
                                        <Grupos
                                            grupos={todosLosGrupos}
                                            locales={locales}
                                            profesionales={profesionales}
                                            gestiona={gestiona}
                                            onEditar={setEditandoGrupo}
                                            onVer={(g) => {
                                                setGrupo(g);
                                                setPestana('profesionales');
                                            }}
                                        />
                                    </TabsPanel>
                                </TabsPanels>
                            </Tabs>
                        </div>
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <Dialog open={editando !== undefined} onOpenChange={(o: boolean) => !o && setEditando(undefined)}>
                <DialogBackdrop />
                <DialogContent className="flex max-h-[min(780px,calc(100dvh-48px))] w-[min(640px,calc(100vw-32px))] flex-col overflow-hidden">
                    {editando !== undefined && (
                        <Editor
                            key={editando?.id ?? 'nuevo'}
                            p={editando}
                            equipo={equipo}
                            grupos={todosLosGrupos}
                            locales={locales}
                            onListo={() => setEditando(undefined)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={editandoGrupo !== undefined} onOpenChange={(o: boolean) => !o && setEditandoGrupo(undefined)}>
                <DialogBackdrop />
                <DialogContent className="flex max-h-[min(720px,calc(100dvh-48px))] w-[min(520px,calc(100vw-32px))] flex-col overflow-hidden">
                    {editandoGrupo !== undefined && (
                        <EditorGrupo
                            key={editandoGrupo?.id ?? 'nuevo'}
                            g={editandoGrupo}
                            locales={locales}
                            profesionales={profesionales}
                            onListo={() => setEditandoGrupo(undefined)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={!!conJornada} onOpenChange={(o: boolean) => !o && setJornadaDe(null)}>
                <DialogBackdrop />
                <DialogContent className="flex max-h-[min(760px,calc(100dvh-48px))] w-[min(520px,calc(100vw-32px))] flex-col overflow-hidden">
                    {conJornada && (
                        <Jornadas
                            key={conJornada.id}
                            nombre={conJornada.nombre}
                            descripcion={`Un día en que ${conJornada.nombre.split(' ')[0]} no sigue su horario de siempre: atiende con otras horas o no atiende.`}
                            horario={conJornada.horario}
                            jornadas={conJornada.jornadas}
                            url={`/reservas/profesionales/${conJornada.id}/jornadas`}
                            onListo={() => setJornadaDe(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
