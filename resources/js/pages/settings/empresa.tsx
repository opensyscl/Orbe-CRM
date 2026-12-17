import { HanamiZona } from '@/components/hanami-zona';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { Copy01Icon, Delete02Icon, Tick02Icon, Upload04Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';

type Empresa = {
    nombre: string;
    logo: string | null;
    slug: string;
    sitio: string;
    descripcion: string;
    rubro: string | null;
    tamano: string | null;
};

type Modulos = { reservas: { activo: boolean; permitido: boolean; desde: string | null } };

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Empresa', href: '/settings/empresa' }];

// Las mismas respuestas de la bienvenida (BienvenidaController::PERFIL).
const RUBROS = [
    { value: 'inmobiliaria', label: 'Inmobiliaria' },
    { value: 'turismo', label: 'Turismo y arriendos' },
    { value: 'salud', label: 'Salud y estética' },
    { value: 'educacion', label: 'Educación' },
    { value: 'retail', label: 'Retail y e-commerce' },
    { value: 'gastronomia', label: 'Restaurantes y eventos' },
    { value: 'servicios', label: 'Servicios profesionales' },
    { value: 'otro', label: 'Otro' },
];
const TAMANOS = [
    { value: '1', label: 'Solo yo' },
    { value: '2-5', label: '2 a 5' },
    { value: '6-20', label: '6 a 20' },
    { value: '21-50', label: '21 a 50' },
    { value: '50+', label: 'Más de 50' },
];

/** Lo que se prende aparte. Por ahora, Reservas: profesionales con su horario (después, servicios y locales). */
function SeccionModulos({ modulos, gestiona }: { modulos: Modulos; gestiona: boolean }) {
    const { reservas } = modulos;
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const cambiar = (activo: boolean) => {
        setGuardando(true);
        setError(null);
        router.patch(
            '/settings/empresa/modulos',
            { reservas: activo },
            { preserveScroll: true, onError: (e) => setError(e.reservas ?? null), onFinish: () => setGuardando(false) },
        );
    };

    return (
        <section aria-label="Módulos" className="border-border bg-card grid gap-5 rounded-3xl border p-6">
            <header className="border-border grid gap-0.5 border-b pb-5">
                <h2 className="text-base font-semibold">Módulos</h2>
                <p className="text-muted-foreground text-[13px]">Herramientas que se prenden aparte, según lo que hace tu negocio.</p>
            </header>
            <div className="flex items-start gap-4">
                <div className="grid min-w-0 flex-1 gap-1">
                    <p className="text-tinta text-sm font-semibold">Reservas</p>
                    <p className="text-muted-foreground text-[13px] text-pretty">
                        Para negocios que atienden con hora: tus profesionales, sus horarios y, pronto, los servicios que reservan tus clientes.
                    </p>
                    {!reservas.permitido && <p className="text-warning text-[13px]">Viene en el plan {reservas.desde} o superior.</p>}
                    {error && <p className="text-danger text-[13px]">{error}</p>}
                    {reservas.activo && (
                        <Link href="/reservas/profesionales" className="text-primary w-fit text-[13px] font-semibold hover:underline">
                            Ir a Profesionales
                        </Link>
                    )}
                </div>
                <Switch
                    aria-label="Módulo Reservas"
                    checked={reservas.activo}
                    onCheckedChange={cambiar}
                    disabled={!gestiona || guardando || (!reservas.permitido && !reservas.activo)}
                    {...(reservas.activo ? { 'data-agent-confirm': '¿Apagar Reservas? Profesionales se guarda, pero sale del menú.' } : {})}
                >
                    <SwitchThumb />
                </Switch>
            </div>
        </section>
    );
}

/** Un campo con su título y una línea que explica para qué sirve, como en AgendaPro. */
function Campo({ id, titulo, ayuda, error, children }: { id?: string; titulo: string; ayuda?: string; error?: string; children: ReactNode }) {
    return (
        <div className="grid gap-2">
            <div className="grid gap-0.5">
                <label htmlFor={id} className="text-sm font-semibold">
                    {titulo}
                </label>
                {ayuda && <p className="text-muted-foreground text-[13px] text-pretty">{ayuda}</p>}
            </div>
            {children}
            {error && <p className="text-danger text-xs">{error}</p>}
        </div>
    );
}

/** El logo: se arrastra o se elige, y sube al soltarlo. Al lado, cómo se ve en el chat que abren tus clientes. */
function Logo({ logo, nombre, gestiona }: { logo: string | null; nombre: string; gestiona: boolean }) {
    const archivo = useRef<HTMLInputElement>(null);
    const [subiendo, setSubiendo] = useState(false);
    const [encima, setEncima] = useState(false);
    const [error, setError] = useState<string>();

    const subir = (f: File) => {
        setError(undefined);
        router.post(
            '/settings/empresa/logo',
            { logo: f },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setSubiendo(true),
                onFinish: () => setSubiendo(false),
                onError: (e) => setError(e.logo),
            },
        );
    };

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
                <p className="text-sm font-semibold">Tu logo</p>
                <div
                    onDragOver={(e) => {
                        if (!gestiona) return;
                        e.preventDefault();
                        setEncima(true);
                    }}
                    onDragLeave={() => setEncima(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setEncima(false);
                        const f = e.dataTransfer.files[0];
                        if (f && gestiona) subir(f);
                    }}
                    className={cn(
                        'grid h-48 place-items-center content-center gap-3 rounded-2xl border border-dashed p-4 text-center transition-colors duration-150',
                        encima ? 'border-success bg-success/5' : 'border-foreground/20',
                    )}
                >
                    <HugeiconsIcon icon={Upload04Icon} size={36} strokeWidth={1.5} className="text-muted-foreground size-9" aria-hidden />
                    <p className="text-muted-foreground text-[13px]">Arrastra o selecciona el archivo</p>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            onClick={() => archivo.current?.click()}
                            disabled={!gestiona || subiendo}
                            className="h-8! gap-1.5! px-3! text-[13px]"
                        >
                            {subiendo ? (
                                <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
                            ) : (
                                <HugeiconsIcon icon={Upload04Icon} size={14} className="size-3.5" aria-hidden />
                            )}
                            {logo ? 'Cambiar logo' : 'Subir archivo'}
                        </Button>
                        {logo && gestiona && (
                            <Button
                                type="button"
                                aria-label="Quitar el logo"
                                data-agent-confirm="¿Quitar el logo?"
                                onClick={() => router.delete('/settings/empresa/logo', { preserveScroll: true })}
                                className="text-muted-foreground hover:text-danger size-8! border-0 bg-transparent p-0!"
                            >
                                <HugeiconsIcon icon={Delete02Icon} size={15} className="size-[15px]" aria-hidden />
                            </Button>
                        )}
                    </div>
                    <input
                        ref={archivo}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        tabIndex={-1}
                        aria-hidden
                        onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) subir(f);
                            e.target.value = '';
                        }}
                    />
                </div>
                <p className="text-muted-foreground text-xs">PNG, JPG, WebP o SVG de hasta 2 MB. Mejor cuadrado.</p>
                {error && (
                    <p role="alert" className="text-danger text-xs">
                        {error}
                    </p>
                )}
            </div>

            <div className="grid gap-2">
                <p className="text-sm font-semibold">Previsualización</p>
                <div aria-label="Cómo se ve en el chat" className="border-border bg-muted/30 grid h-48 place-items-center rounded-2xl border p-4">
                    <div className="border-border bg-card w-full max-w-60 overflow-hidden rounded-2xl border shadow-sm">
                        <div className="bg-primary text-primary-foreground flex items-center gap-2.5 px-3 py-2.5">
                            <img src={logo ?? '/logo.svg'} alt="" className={cn('size-8 shrink-0', logo && 'bg-card rounded-full object-cover')} />
                            <div className="min-w-0">
                                <p className="truncate text-[13px] font-semibold">{nombre || 'Tu empresa'}</p>
                                <p className="truncate text-[11px] opacity-75">Respondemos en minutos</p>
                            </div>
                        </div>
                        <div className="grid gap-1.5 p-3">
                            <span className="bg-muted h-2 w-3/4 rounded-full" />
                            <span className="bg-muted h-2 w-1/2 rounded-full" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function AjustesEmpresa({ datos: empresa, baseChat, modulos }: { datos: Empresa; baseChat: string; modulos: Modulos }) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [copiado, setCopiado] = useState(false);
    const { data, setData, setDefaults, patch, processing, errors, isDirty, reset, recentlySuccessful } = useForm({
        nombre: empresa.nombre,
        slug: empresa.slug,
        sitio: empresa.sitio,
        descripcion: empresa.descripcion,
        rubro: empresa.rubro ?? '',
        tamano: empresa.tamano ?? '',
    });

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        patch('/settings/empresa', { preserveScroll: true, onSuccess: () => setDefaults() });
    };

    // Se copia la dirección guardada: la que está escrita y sin guardar todavía no existe.
    const copiar = async () => {
        await navigator.clipboard.writeText(baseChat + empresa.slug);
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2000);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Empresa" />

            <SettingsLayout completo>
                <HanamiZona>
                    <form onSubmit={guardar} className="grid gap-4">
                        <section aria-label="Empresa" className="border-border bg-card grid gap-6 rounded-3xl border p-6">
                            <header className="border-border grid gap-0.5 border-b pb-5">
                                <h2 className="text-base font-semibold">Empresa</h2>
                                <p className="text-muted-foreground text-[13px]">
                                    Configura el nombre de tu empresa, su descripción y la dirección de tu chat.
                                </p>
                            </header>

                            <Campo
                                id="nombre"
                                titulo="Nombre de tu empresa"
                                ayuda="El nombre que aparece en todo Orbe, incluido el chat que abren tus clientes."
                                error={errors.nombre}
                            >
                                <Input
                                    id="nombre"
                                    value={data.nombre}
                                    onChange={(e) => setData('nombre', e.target.value)}
                                    required
                                    maxLength={120}
                                    disabled={!gestiona}
                                    placeholder="Ferretería Sur"
                                />
                            </Campo>

                            <Campo
                                id="descripcion"
                                titulo="Descripción"
                                ayuda="Cuéntale a tus clientes sobre tu empresa, los servicios que ofreces o tu propuesta de valor. Tu agente IA también parte de aquí."
                                error={errors.descripcion}
                            >
                                <Textarea
                                    id="descripcion"
                                    rows={4}
                                    maxLength={1000}
                                    value={data.descripcion}
                                    onChange={(e) => setData('descripcion', e.target.value)}
                                    disabled={!gestiona}
                                    placeholder="Vendemos herramientas y materiales de construcción en Concepción, con despacho a domicilio."
                                />
                            </Campo>

                            <Logo logo={empresa.logo} nombre={data.nombre} gestiona={gestiona} />

                            <Campo
                                id="slug"
                                titulo="Dirección de tu chat"
                                ayuda="El link para compartir en redes, correos o tu firma: abre el chat con tu empresa a pantalla completa."
                                error={errors.slug}
                            >
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-lg">
                                        <span className="text-muted-foreground shrink-0 text-[13px]">{baseChat.replace(/^https?:\/\//, '')}</span>
                                        <Input
                                            id="slug"
                                            aria-label="Dirección de tu chat"
                                            value={data.slug}
                                            onChange={(e) => setData('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                                            maxLength={40}
                                            disabled={!gestiona}
                                            className="min-w-0 flex-1"
                                        />
                                    </div>
                                    <Button type="button" onClick={() => void copiar()} className="h-10! gap-1.5! px-3.5! text-[13px]">
                                        <HugeiconsIcon icon={copiado ? Tick02Icon : Copy01Icon} size={15} className="size-[15px]" aria-hidden />
                                        {copiado ? 'Copiado' : 'Copia tu link'}
                                    </Button>
                                </div>
                            </Campo>

                            <div className="border-border grid gap-6 border-t pt-6">
                                <Campo
                                    id="sitio"
                                    titulo="Sitio web"
                                    ayuda="Si tienes uno. Tu agente IA lo lee para conocer tu negocio."
                                    error={errors.sitio}
                                >
                                    <Input
                                        id="sitio"
                                        value={data.sitio}
                                        onChange={(e) => setData('sitio', e.target.value)}
                                        disabled={!gestiona}
                                        inputMode="url"
                                        placeholder="tuempresa.cl"
                                    />
                                </Campo>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Select
                                        label="Rubro"
                                        value={data.rubro || null}
                                        onValueChange={(v) => setData('rubro', v ?? '')}
                                        items={RUBROS}
                                        placeholder="Elige el rubro"
                                        disabled={!gestiona}
                                    />
                                    <Select
                                        label="Personas que atienden clientes"
                                        value={data.tamano || null}
                                        onValueChange={(v) => setData('tamano', v ?? '')}
                                        items={TAMANOS}
                                        placeholder="Elige cuántas"
                                        disabled={!gestiona}
                                    />
                                </div>
                            </div>
                        </section>

                        {gestiona ? (
                            <div className="flex items-center justify-end gap-3 px-2">
                                {recentlySuccessful && (
                                    <span role="status" className="text-success mr-auto flex items-center gap-1.5 text-xs font-medium">
                                        <HugeiconsIcon icon={Tick02Icon} size={14} className="size-3.5" aria-hidden />
                                        Guardado
                                    </span>
                                )}
                                <Button
                                    type="button"
                                    disabled={!isDirty || processing}
                                    onClick={() => reset()}
                                    className="h-9! border-0 bg-transparent px-3! text-[13px]"
                                >
                                    Descartar
                                </Button>
                                <Button
                                    type="submit"
                                    data-variant="solid"
                                    disabled={!isDirty || processing}
                                    className="h-9! gap-1.5! px-4! text-[13px]"
                                >
                                    {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                                    Guardar cambios
                                </Button>
                            </div>
                        ) : (
                            <p className="text-muted-foreground px-2 text-xs">Sólo un administrador puede cambiarla.</p>
                        )}
                    </form>
                    <div className="mt-8">
                        <SeccionModulos modulos={modulos} gestiona={gestiona} />
                    </div>
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
