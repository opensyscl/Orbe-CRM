import { IconoKubai } from '@/components/icono-kubai';
import { Campo, Icono, Jornadas, Opcion, resumen, Semana, sinTildes, VerHorario, type Dia, type Jornada } from '@/components/reservas/comun';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui-hanami/alert';
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteList } from '@/components/ui-hanami/autocomplete';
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
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from '@/components/ui-hanami/empty';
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
    Globe02Icon,
    InformationCircleIcon,
    MoreHorizontalIcon,
    PencilEdit02Icon,
    Search01Icon,
    Store01Icon,
    Tick02Icon,
    UnavailableIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';

// Igual que LocalController::index().
type Local = {
    id: number;
    nombre: string;
    direccion: string | null;
    direccion_extra: string | null;
    zona_horaria: string;
    telefono: string | null;
    whatsapp: boolean;
    correo: string | null;
    activo: boolean;
    en_linea: boolean;
    a_domicilio: boolean;
    telefono_secundario: string | null;
    descripcion: string | null;
    profesionales_count: number;
    horario: Dia[];
    portada: string | null;
    jornadas: Jornada[];
};
type Filtro = 'todos' | 'activos' | 'inactivos';

const FILTROS: [Filtro, string][] = [
    ['todos', 'Todos'],
    ['activos', 'Activos'],
    ['inactivos', 'Inactivos'],
];
const SEMANA_BASE: Dia[] = Array.from({ length: 7 }, (_, i) => ({ dia: i + 1, activo: i < 6, desde: '09:00', hasta: '20:00' }));

/** «(GMT-3) Santiago», como lo muestra AgendaPro. */
function nombreZona(zona: string): string {
    const desfase =
        new Intl.DateTimeFormat('es-CL', { timeZone: zona, timeZoneName: 'shortOffset' })
            .formatToParts(new Date())
            .find((x) => x.type === 'timeZoneName')?.value ?? '';
    return `(${desfase}) ${zona.split('/').pop()!.replaceAll('_', ' ')}`;
}
const horaEn = (zona: string) => new Date().toLocaleTimeString('es-CL', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function Portada({ l }: { l: Local }) {
    return l.portada ? (
        <img src={l.portada} alt="" className={cn('h-10 w-16 shrink-0 rounded-lg object-cover', !l.activo && 'opacity-50 grayscale')} />
    ) : (
        <span className="bg-muted text-muted-foreground grid h-10 w-16 shrink-0 place-items-center rounded-lg">
            <Icono icono={Store01Icon} className="size-[18px]" />
        </span>
    );
}

function Opciones({ l, borrable, desactivable, onJornada }: { l: Local; borrable: boolean; desactivable: boolean; onJornada: (l: Local) => void }) {
    const confirmar = `¿Eliminar el local ${l.nombre}? Sus grupos y profesionales quedan sin local. No se puede deshacer.`;
    return (
        <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" aria-label={`Opciones de ${l.nombre}`} />}>
                <Icono icono={MoreHorizontalIcon} />
                <span className="hidden lg:inline">Opciones</span>
            </MenuTrigger>
            <MenuContent align="end">
                <MenuItem value="jornada" label={`Habilitar jornada especial en ${l.nombre}`} onClick={() => onJornada(l)}>
                    <Icono icono={CalendarAdd01Icon} />
                    Habilitar jornada especial
                </MenuItem>
                {(desactivable || !l.activo || borrable) && <MenuSeparator />}
                {(desactivable || !l.activo) && (
                    <MenuItem
                        value="estado"
                        label={l.activo ? `Desactivar ${l.nombre}` : `Activar ${l.nombre}`}
                        onClick={() => router.patch(`/reservas/locales/${l.id}/estado`, { activo: !l.activo }, { preserveScroll: true })}
                    >
                        <Icono icono={l.activo ? UnavailableIcon : CheckmarkCircle02Icon} />
                        {l.activo ? 'Desactivar local' : 'Activar local'}
                    </MenuItem>
                )}
                {borrable && (
                    <MenuItem
                        value="eliminar"
                        label={`Eliminar ${l.nombre}`}
                        data-agent-confirm={confirmar}
                        className="text-danger"
                        onClick={() => window.confirm(confirmar) && router.delete(`/reservas/locales/${l.id}`, { preserveScroll: true })}
                    >
                        <Icono icono={Delete02Icon} />
                        Eliminar
                    </MenuItem>
                )}
            </MenuContent>
        </Menu>
    );
}

function Fila({
    l,
    gestiona,
    borrable,
    desactivable,
    onEditar,
    onJornada,
}: {
    l: Local;
    gestiona: boolean;
    borrable: boolean;
    desactivable: boolean;
    onEditar: (l: Local) => void;
    onJornada: (l: Local) => void;
}) {
    const gente = l.profesionales_count === 1 ? '1 profesional' : `${l.profesionales_count} profesionales`;
    return (
        <Item className="rounded-none">
            <ItemMedia>
                <Portada l={l} />
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="truncate">{l.nombre}</ItemTitle>
                <ItemDescription className="truncate">
                    {l.direccion ? (
                        [l.direccion, resumen(l.horario), gente].join(' · ')
                    ) : (
                        <span className="text-warning">Falta la dirección: edítalo para que tus clientes sepan dónde ir.</span>
                    )}
                </ItemDescription>
            </ItemContent>
            <ItemActions className="gap-1">
                {l.en_linea && l.activo && (
                    <span title="Acepta reservas en línea" className="text-success mr-1 hidden sm:inline-flex">
                        <Icono icono={Globe02Icon} />
                        <span className="sr-only">Acepta reservas en línea</span>
                    </span>
                )}
                <Badge variant={l.activo ? 'success' : 'secondary'} className="mr-2 hidden sm:inline-flex">
                    {l.activo ? 'Activo' : 'Inactivo'}
                </Badge>
                <VerHorario nombre={l.nombre} titulo={`Horario de ${l.nombre}`} horario={l.horario} jornadas={l.jornadas} sujeto="local" />
                {gestiona && <Opciones l={l} borrable={borrable} desactivable={desactivable} onJornada={onJornada} />}
                {gestiona && (
                    <Button variant="ghost" size="sm" aria-label={`Editar ${l.nombre}`} onClick={() => onEditar(l)}>
                        <Icono icono={PencilEdit02Icon} />
                        <span className="hidden lg:inline">Editar</span>
                    </Button>
                )}
            </ItemActions>
        </Item>
    );
}

/** La portada del sitio de reservas: arrastrarla o elegirla, con su vista previa. */
function SubirPortada({
    actual,
    archivo,
    error,
    onArchivo,
    onQuitar,
}: {
    actual: string | null;
    archivo: File | null;
    error?: string;
    onArchivo: (f: File | null) => void;
    onQuitar: () => void;
}) {
    const [rechazo, setRechazo] = useState<string | null>(null);
    const nueva = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);
    useEffect(() => () => void (nueva && URL.revokeObjectURL(nueva)), [nueva]);
    const src = nueva ?? actual;

    return (
        <div className="grid gap-1.5">
            <span className="text-[13px] font-medium">Portada del sitio de reservas</span>
            <FileInput
                accept="image/png,image/jpeg,image/webp"
                maxSize={3 * 1024 * 1024}
                value={archivo ? [archivo] : []}
                onValueChange={(files: File[]) => {
                    setRechazo(null);
                    onArchivo(files[0] ?? null);
                }}
                onReject={() => setRechazo('Sube un JPG, PNG o WebP de hasta 3 MB.')}
            >
                <FileInputDropzone className="gap-3 p-3">
                    {src ? (
                        <img src={src} alt="" className="aspect-[820/350] w-full rounded-xl object-cover" />
                    ) : (
                        <span className="bg-muted text-muted-foreground grid aspect-[820/350] w-full place-items-center rounded-xl">
                            <Icono icono={Store01Icon} className="size-7" />
                        </span>
                    )}
                    <div className="flex w-full items-center gap-3">
                        <span className="text-muted-foreground min-w-0 flex-1 text-left text-xs">
                            {archivo ? archivo.name : 'Arrástrala aquí o elígela. Ideal de 820 × 350 px, hasta 3 MB.'}
                        </span>
                        {src && (
                            <Button type="button" variant="ghost" size="sm" onClick={onQuitar}>
                                Quitar
                            </Button>
                        )}
                        <FileInputTrigger aria-label="Elegir portada">{src ? 'Cambiar' : 'Elegir imagen'}</FileInputTrigger>
                    </div>
                </FileInputDropzone>
            </FileInput>
            {(rechazo || error) && <span className="text-danger text-xs">{rechazo ?? error}</span>}
        </div>
    );
}

type PestanaEditor = 'datos' | 'horario' | 'sitio';
/** En qué pestaña cae cada error del servidor, para llevar ahí al que guarda. */
const PESTANA_DE: Record<string, PestanaEditor> = {
    horario: 'horario',
    en_linea: 'sitio',
    a_domicilio: 'sitio',
    telefono_secundario: 'sitio',
    descripcion: 'sitio',
    portada: 'sitio',
};
const pestanaDe = (campo: string): PestanaEditor => PESTANA_DE[campo.split('.')[0]] ?? 'datos';

/** Crear o editar, en tres pestañas como AgendaPro: lo básico, la semana y lo que ve el cliente en el sitio. */
/**
 * La dirección con sugerencias mientras se escribe (como el buscador de Google en AgendaPro). Si no hay
 * sugerencias, lo escrito vale igual.
 */
function CampoDireccion({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
    const [sugerencias, setSugerencias] = useState<string[]>([]);
    const [buscando, setBuscando] = useState(false);

    useEffect(() => {
        const q = value.trim();
        if (q.length < 4) {
            setSugerencias([]);
            return;
        }
        const control = new AbortController();
        const espera = setTimeout(() => {
            setBuscando(true);
            fetch(`/reservas/locales/direcciones?q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' }, signal: control.signal })
                .then((r) => (r.ok ? r.json() : []))
                .then((lista: string[]) => setSugerencias(lista.filter((x) => x !== q)))
                .catch(() => {})
                .finally(() => setBuscando(false));
        }, 300);
        return () => {
            clearTimeout(espera);
            control.abort();
        };
    }, [value]);

    return (
        <Campo titulo="Dirección" error={error}>
            <Autocomplete
                value={value}
                onValueChange={onChange}
                items={sugerencias}
                filter={false}
                presentation="popover"
                status={buscando ? 'loading' : 'idle'}
            >
                <AutocompleteInput placeholder="Busca la calle y el número" maxLength={200} autoComplete="off" aria-invalid={!!error || undefined} />
                <AutocompleteContent>
                    <AutocompleteEmpty>{buscando ? 'Buscando…' : 'Sin sugerencias: deja la dirección como la escribiste.'}</AutocompleteEmpty>
                    <AutocompleteList />
                </AutocompleteContent>
            </Autocomplete>
        </Campo>
    );
}

function Editor({ l, zonas, onListo }: { l: Local | null; zonas: string[]; onListo: () => void }) {
    const [pestana, setPestana] = useState<PestanaEditor>('datos');
    const form = useForm({
        nombre: l?.nombre ?? '',
        direccion: l?.direccion ?? '',
        direccion_extra: l?.direccion_extra ?? '',
        zona_horaria: l?.zona_horaria ?? 'America/Santiago',
        telefono: l?.telefono ?? '',
        whatsapp: l?.whatsapp ?? false,
        correo: l?.correo ?? '',
        horario: l?.horario ?? SEMANA_BASE,
        en_linea: l?.en_linea ?? true,
        a_domicilio: l?.a_domicilio ?? false,
        telefono_secundario: l?.telefono_secundario ?? '',
        descripcion: l?.descripcion ?? '',
        portada: null as File | null,
        quitar_portada: false,
    });
    const errores = form.errors as Record<string, string | undefined>;
    const errorHorario = Object.entries(errores).find(([k]) => k.startsWith('horario'))?.[1];
    const conError = new Set(Object.keys(errores).map(pestanaDe));
    const diasQueAbre = form.data.horario.filter((d) => d.activo).length;

    // Con un archivo el envío va como multipart, y PHP no lee multipart en PUT: se manda POST con `_method`.
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, ...(l ? { _method: 'put' } : {}) }));
        form.post(l ? `/reservas/locales/${l.id}` : '/reservas/locales', {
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
        <form onSubmit={guardar} noValidate aria-label={l ? `Editar ${l.nombre}` : 'Nuevo local'} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle>{l ? `Editando ${l.nombre}` : 'Nuevo local'}</DialogTitle>
                <DialogDescription>Dónde atiendes, cuándo abre y cómo lo ven tus clientes al reservar.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <Tabs value={pestana} onValueChange={(v) => v && setPestana(v as PestanaEditor)} className="mt-4 flex min-h-0 flex-1 flex-col">
                <TabsList aria-label="Secciones del local" className="self-start">
                    <TabsTab value="datos">Datos básicos {punto('datos')}</TabsTab>
                    <TabsTab value="horario">
                        Horario <span className="text-muted-foreground tabular-nums">{diasQueAbre}</span> {punto('horario')}
                    </TabsTab>
                    <TabsTab value="sitio">Sitio web {punto('sitio')}</TabsTab>
                </TabsList>

                <ScrollArea className="-mx-5 mt-3 min-h-0 flex-1">
                    <ScrollAreaViewport aria-label="Datos del local" className="h-[min(520px,calc(100dvh-250px))]">
                        <ScrollAreaContent className="px-5 pt-1 pb-4">
                            <TabsPanels>
                                <TabsPanel value="datos" className="grid gap-4">
                                    <Campo titulo="Nombre del local" error={errores.nombre}>
                                        <Input
                                            value={form.data.nombre}
                                            onChange={(e) => form.setData('nombre', e.target.value)}
                                            placeholder="Sucursal Providencia"
                                            maxLength={80}
                                        />
                                    </Campo>
                                    <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
                                        <CampoDireccion
                                            value={form.data.direccion}
                                            onChange={(v) => form.setData('direccion', v)}
                                            error={errores.direccion}
                                        />
                                        <Campo titulo="Información adicional" error={errores.direccion_extra}>
                                            <Input
                                                value={form.data.direccion_extra}
                                                onChange={(e) => form.setData('direccion_extra', e.target.value)}
                                                placeholder="Oficina 101"
                                                maxLength={120}
                                            />
                                        </Campo>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                                        <span id="zona-local">Zona horaria</span>
                                        <Select value={form.data.zona_horaria} onValueChange={(v) => v && form.setData('zona_horaria', String(v))}>
                                            <SelectTrigger aria-labelledby="zona-local" className="w-full">
                                                <SelectValue>{nombreZona(form.data.zona_horaria)}</SelectValue>
                                            </SelectTrigger>
                                            <SelectContent>
                                                {zonas.map((z) => (
                                                    <SelectItem key={z} value={z}>
                                                        {nombreZona(z)}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <span className="text-muted-foreground text-xs font-normal">
                                            Ahí son las {horaEn(form.data.zona_horaria)}. Las reservas se agendan en esta hora.
                                        </span>
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <Campo titulo="Teléfono" error={errores.telefono}>
                                            <Input
                                                type="tel"
                                                value={form.data.telefono}
                                                onChange={(e) => form.setData('telefono', e.target.value)}
                                                placeholder="+56 2 2345 6789"
                                                maxLength={40}
                                            />
                                        </Campo>
                                        <Campo titulo="Correo del local" error={errores.correo}>
                                            <Input
                                                type="email"
                                                value={form.data.correo}
                                                onChange={(e) => form.setData('correo', e.target.value)}
                                                placeholder="providencia@tuempresa.cl"
                                            />
                                        </Campo>
                                    </div>
                                    <Opcion
                                        titulo="Te escriben por WhatsApp"
                                        detalle="Tus clientes ven un botón para escribirte a ese teléfono."
                                        checked={form.data.whatsapp}
                                        onChange={(v) => form.setData('whatsapp', v)}
                                    />
                                </TabsPanel>

                                <TabsPanel value="horario">
                                    <Semana
                                        horario={form.data.horario}
                                        onChange={(h) => form.setData('horario', h)}
                                        error={errorHorario}
                                        aviso="Fuera de este horario no se puede reservar en el local."
                                        sujeto="local"
                                    />
                                </TabsPanel>

                                <TabsPanel value="sitio" className="grid gap-4">
                                    <Opcion
                                        titulo="Acepta reservas en línea"
                                        detalle="Tus clientes reservan solos en el sitio. Apagado, solo tu equipo agenda."
                                        checked={form.data.en_linea}
                                        onChange={(v) => form.setData('en_linea', v)}
                                    />
                                    <Opcion
                                        titulo="Solo atiende a domicilio"
                                        detalle="No recibe clientes en la dirección: va a su casa."
                                        checked={form.data.a_domicilio}
                                        onChange={(v) => form.setData('a_domicilio', v)}
                                    />
                                    <Campo titulo="Teléfono secundario (opcional)" error={errores.telefono_secundario}>
                                        <Input
                                            type="tel"
                                            value={form.data.telefono_secundario}
                                            onChange={(e) => form.setData('telefono_secundario', e.target.value)}
                                            placeholder="+56 9 1234 5678"
                                            maxLength={40}
                                        />
                                    </Campo>
                                    <Campo titulo="Descripción del local" error={errores.descripcion}>
                                        <Textarea
                                            value={form.data.descripcion}
                                            onChange={(e) => form.setData('descripcion', e.target.value)}
                                            placeholder="Describe los servicios y la experiencia que ofreces en el local."
                                            maxLength={500}
                                            rows={4}
                                        />
                                        <span className="text-muted-foreground flex justify-between text-xs font-normal">
                                            La ven tus clientes al elegir dónde reservar.
                                            <span className="tabular-nums">{form.data.descripcion.length}/500</span>
                                        </span>
                                    </Campo>
                                    <SubirPortada
                                        actual={form.data.quitar_portada ? null : (l?.portada ?? null)}
                                        archivo={form.data.portada}
                                        error={errores.portada}
                                        onArchivo={(f) => form.setData((d) => ({ ...d, portada: f, quitar_portada: false }))}
                                        onQuitar={() => form.setData((d) => ({ ...d, portada: null, quitar_portada: !!l?.portada }))}
                                    />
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
                    {l ? 'Guardar' : 'Crear local'}
                </Button>
            </DialogFooter>
        </form>
    );
}

type Tope = { limite: number; plan: string };

export default function Locales({ locales, zonas, tope }: { locales: Local[]; zonas: string[]; tope: Tope | null }) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [buscar, setBuscar] = useState('');
    const [filtro, setFiltro] = useState<Filtro>('todos');
    // `undefined`: cerrado; `null`: uno nuevo.
    const [editando, setEditando] = useState<Local | null | undefined>(undefined);
    // Por id, para que el diálogo vea las jornadas recién guardadas al recargar los datos.
    const [jornadaDe, setJornadaDe] = useState<number | null>(null);
    const [avisoTope, setAvisoTope] = useState(false);
    const conJornada = locales.find((l) => l.id === jornadaDe) ?? null;

    const q = sinTildes(buscar.trim());
    const visibles = locales
        .filter((l) => filtro === 'todos' || l.activo === (filtro === 'activos'))
        .filter((l) => !q || sinTildes(`${l.nombre} ${l.direccion ?? ''}`).includes(q));
    const activos = locales.filter((l) => l.activo).length;
    const incompletos = locales.filter((l) => !l.direccion).length;
    const filtrando = !!q || filtro !== 'todos';
    const limpiar = () => {
        setBuscar('');
        setFiltro('todos');
    };

    return (
        <AppLayout>
            <Head title="Locales" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Locales" className="h-full">
                    <ScrollAreaContent>
                        <div className="mx-auto w-full max-w-[1080px] px-5 py-8 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="home" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Reservas</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Locales</h1>
                                    </div>
                                </div>
                                {gestiona && (
                                    <Button
                                        variant="primary"
                                        size="lg"
                                        className="ml-auto"
                                        onClick={() => (tope ? setAvisoTope(true) : setEditando(null))}
                                    >
                                        <Icono icono={Add01Icon} />
                                        Nuevo local
                                    </Button>
                                )}
                            </header>

                            {incompletos > 0 && gestiona && (
                                <Alert className="mt-6">
                                    <Icono icono={InformationCircleIcon} />
                                    <AlertTitle>Configura el horario y la dirección del local</AlertTitle>
                                    <AlertDescription>
                                        Con esto tu equipo agenda a mano y tus clientes reservan solos en tu sitio, sabiendo dónde ir.
                                    </AlertDescription>
                                </Alert>
                            )}

                            <div className="mt-5 flex flex-wrap items-center gap-2">
                                <Menu>
                                    <MenuTrigger render={<Button aria-label="Filtrar por" />}>
                                        <Icono icono={FilterHorizontalIcon} />
                                        Filtrar por
                                        {filtro !== 'todos' && (
                                            <Badge variant="info" className="ml-0.5">
                                                1
                                            </Badge>
                                        )}
                                    </MenuTrigger>
                                    <MenuContent align="start">
                                        <MenuGroup>
                                            <MenuGroupLabel>Estado</MenuGroupLabel>
                                            {FILTROS.map(([v, texto]) => (
                                                <MenuItem key={v} value={v} label={`Estado: ${texto}`} onClick={() => setFiltro(v)}>
                                                    {texto}
                                                    <Icono icono={Tick02Icon} className={cn('ml-auto size-3.5', filtro !== v && 'invisible')} />
                                                </MenuItem>
                                            ))}
                                        </MenuGroup>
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
                                        aria-label="Buscar local"
                                        placeholder="Buscar por nombre o dirección"
                                        value={buscar}
                                        onChange={(e) => setBuscar(e.target.value)}
                                        className="w-full pl-9"
                                    />
                                </label>
                            </div>

                            {visibles.length === 0 ? (
                                <Empty className="mt-5">
                                    <EmptyHeader>
                                        <EmptyTitle>
                                            {q ? `Ningún local coincide con «${buscar.trim()}»` : 'Ningún local con estos filtros'}
                                        </EmptyTitle>
                                    </EmptyHeader>
                                    <EmptyContent>
                                        <Button onClick={limpiar}>Limpiar filtros</Button>
                                    </EmptyContent>
                                </Empty>
                            ) : (
                                <section aria-label="Tus locales" className="border-border bg-card mt-5 overflow-hidden rounded-3xl border">
                                    <ItemGroup>
                                        {visibles.map((l, i) => (
                                            <div key={l.id}>
                                                {i > 0 && <ItemSeparator />}
                                                <Fila
                                                    l={l}
                                                    gestiona={gestiona}
                                                    borrable={locales.length > 1}
                                                    desactivable={activos > 1}
                                                    onEditar={setEditando}
                                                    onJornada={(x) => setJornadaDe(x.id)}
                                                />
                                            </div>
                                        ))}
                                    </ItemGroup>
                                </section>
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
                <DialogContent className="flex max-h-[min(780px,calc(100dvh-48px))] w-[min(640px,calc(100vw-32px))] flex-col overflow-hidden">
                    {editando !== undefined && (
                        <Editor key={editando?.id ?? 'nuevo'} l={editando} zonas={zonas} onListo={() => setEditando(undefined)} />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={avisoTope} onOpenChange={(o: boolean) => setAvisoTope(o)}>
                <DialogBackdrop />
                <DialogContent className="w-[min(440px,calc(100vw-32px))]">
                    {tope && (
                        <>
                            <DialogHeader>
                                <DialogTitle>Llegaste al límite de tu plan</DialogTitle>
                                <DialogDescription>
                                    El plan {tope.plan} incluye {tope.limite === 1 ? '1 local' : `${tope.limite} locales`}. Para abrir otro, cámbiate
                                    a un plan con más locales.
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter>
                                <Button onClick={() => setAvisoTope(false)}>Ahora no</Button>
                                <Button variant="primary" render={<Link href="/settings/plan" />}>
                                    Ver planes
                                </Button>
                            </DialogFooter>
                        </>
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
                            descripcion={`Un día en que ${conJornada.nombre} no sigue su horario de siempre: abre con otras horas o cierra (un feriado, un inventario).`}
                            horario={conJornada.horario}
                            jornadas={conJornada.jornadas}
                            url={`/reservas/locales/${conJornada.id}/jornadas`}
                            sujeto="local"
                            onListo={() => setJornadaDe(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
