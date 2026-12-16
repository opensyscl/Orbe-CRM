import { FotoConEstado, nombreRol, RELIEVE, TEMAS, useAusente } from '@/components/cuenta';
import { HanamiZona } from '@/components/hanami-zona';
import HeadingSmall from '@/components/heading-small';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import {
    Camera01Icon,
    Coffee02Icon,
    Delete02Icon,
    Mail01Icon,
    PaintBoardIcon,
    SquareLock02Icon,
    Tick02Icon,
    UserEdit01Icon,
    UserShield01Icon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Input } from '@hanami/ui/input';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Perfil', href: '/settings/profile' }];

/** Marco gris de la doble capa: título opcional arriba y la tarjeta blanca adentro. */
function Marco({ titulo, children, className }: { titulo?: string; children: ReactNode; className?: string }) {
    return (
        <section aria-label={titulo} className={cn('bg-muted border-border rounded-[22px] border p-1.5', className)}>
            {titulo && <h2 className="text-muted-foreground px-3 pt-1.5 pb-2.5 text-[13px] font-semibold">{titulo}</h2>}
            {children}
        </section>
    );
}

function Capa({ children, className }: { children: ReactNode; className?: string }) {
    return <div className={cn('bg-background overflow-hidden rounded-2xl', RELIEVE, className)}>{children}</div>;
}

/** Renglón de la tarjeta: ícono en caja, título con detalle y el control a la derecha. */
function Renglon({
    icono,
    titulo,
    detalle,
    children,
    peligro,
    htmlFor,
    abajo,
}: {
    icono: IconSvgElement;
    titulo: string;
    detalle?: ReactNode;
    children?: ReactNode;
    peligro?: boolean;
    htmlFor?: string;
    /** El control va en su propia línea, bajo el texto (campos de texto). */
    abajo?: boolean;
}) {
    return (
        <div className="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3">
            <span
                className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-xl',
                    peligro ? 'bg-danger/10 text-danger' : 'bg-muted text-muted-foreground',
                )}
            >
                <HugeiconsIcon icon={icono} size={18} className="size-[18px]" aria-hidden />
            </span>
            <span className="grid min-w-0 flex-1 leading-tight">
                {htmlFor ? (
                    <label htmlFor={htmlFor} className="text-sm font-semibold">
                        {titulo}
                    </label>
                ) : (
                    <span className={cn('text-sm font-semibold', peligro && 'text-danger')}>{titulo}</span>
                )}
                {detalle && <span className="text-muted-foreground mt-0.5 text-xs text-pretty">{detalle}</span>}
            </span>
            {abajo ? <div className="basis-full pl-[50px]">{children}</div> : children}
        </div>
    );
}

function ErrorCampo({ mensaje }: { mensaje?: string }) {
    return mensaje ? (
        <p role="alert" className="text-danger px-4 pb-3 pl-[66px] text-xs">
            {mensaje}
        </p>
    ) : null;
}

/** Foto con el botón «Cambiar» encima; sube al elegir el archivo. */
function CambiarFoto({ src, ausente }: { src?: string | null; ausente: boolean }) {
    const archivo = useRef<HTMLInputElement>(null);
    const [subiendo, setSubiendo] = useState(false);
    const [error, setError] = useState<string>();

    const subir = (foto: File) => {
        setError(undefined);
        router.post(
            '/settings/profile/foto',
            { foto },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setSubiendo(true),
                onFinish: () => setSubiendo(false),
                onError: (e) => setError(e.foto),
            },
        );
    };

    return (
        <div className="grid justify-items-center gap-1">
            <div className="relative">
                <FotoConEstado src={src} ausente={ausente} tamano={68} punto={16} arriba />
                <button
                    type="button"
                    onClick={() => archivo.current?.click()}
                    disabled={subiendo}
                    aria-label={src ? 'Cambiar foto' : 'Subir foto'}
                    className={cn(
                        'bg-background absolute -bottom-2 left-1/2 flex h-6! -translate-x-1/2 items-center gap-1 rounded-full! border-0! px-2! text-[11px] font-semibold whitespace-nowrap',
                        RELIEVE,
                    )}
                >
                    {subiendo ? (
                        <LoaderCircle className="size-3 animate-spin" aria-hidden />
                    ) : (
                        <HugeiconsIcon icon={Camera01Icon} size={12} className="size-3" aria-hidden />
                    )}
                    {src ? 'Cambiar' : 'Subir'}
                </button>
                <input
                    ref={archivo}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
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
            {error && (
                <p role="alert" className="text-danger mt-2 max-w-40 text-center text-[11px]">
                    {error}
                </p>
            )}
        </div>
    );
}

function Datos({ mustVerifyEmail, status }: { mustVerifyEmail: boolean; status?: string }) {
    const { auth } = usePage<SharedData>().props;
    const [ausente, cambiarAusente] = useAusente();
    const rol = nombreRol(auth.rol);
    const form = useForm({ name: auth.user.name, email: auth.user.email });
    const cambio = form.data.name !== auth.user.name || form.data.email !== auth.user.email;

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.patch(route('profile.update'), { preserveScroll: true });
    };

    return (
        <Marco>
            <div className="flex flex-wrap items-center gap-4 px-3 pt-3 pb-5">
                <CambiarFoto src={auth.user.avatar} ausente={ausente} />
                <span className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate text-lg font-bold text-balance">{auth.user.name}</span>
                    <span className="text-muted-foreground truncate text-sm" data-agent-hidden>
                        {auth.user.email}
                    </span>
                </span>
                {auth.user.avatar && (
                    <Button
                        type="button"
                        onClick={() => router.delete('/settings/profile/foto', { preserveScroll: true })}
                        className="text-muted-foreground hover:text-foreground h-8! border-0 bg-transparent px-3! text-[13px]"
                    >
                        Quitar foto
                    </Button>
                )}
            </div>

            <form onSubmit={guardar} noValidate>
                <Capa className="divide-border grid divide-y lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                    <div className="divide-border divide-y">
                        <div>
                            <Renglon icono={UserEdit01Icon} titulo="Nombre" detalle="Así te ven el equipo y los clientes" htmlFor="name" abajo>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    autoComplete="name"
                                    placeholder="Nombre y apellido"
                                    className="w-full"
                                />
                            </Renglon>
                            <ErrorCampo mensaje={form.errors.name} />
                        </div>
                        <div>
                            <Renglon
                                icono={Mail01Icon}
                                titulo="Correo"
                                htmlFor="email"
                                abajo
                                detalle={
                                    mustVerifyEmail && auth.user.email_verified_at === null ? (
                                        <>
                                            Sin verificar ·{' '}
                                            <Link
                                                href={route('verification.send')}
                                                method="post"
                                                as="button"
                                                className="text-foreground underline underline-offset-2"
                                            >
                                                Reenviar enlace
                                            </Link>
                                        </>
                                    ) : (
                                        'Si lo cambias, te pedimos verificarlo'
                                    )
                                }
                            >
                                <Input
                                    id="email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    autoComplete="username"
                                    placeholder="nombre@empresa.cl"
                                    data-agent-hidden
                                    className="w-full"
                                />
                            </Renglon>
                            <ErrorCampo mensaje={form.errors.email} />
                            {status === 'verification-link-sent' && (
                                <p role="status" className="text-success px-4 pb-3 text-xs">
                                    Te mandamos un enlace nuevo a tu correo.
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="divide-border divide-y">
                        <Renglon
                            icono={Coffee02Icon}
                            titulo="Modo ausente"
                            detalle={ausente ? 'El equipo ve que no estás' : 'Estás en línea y te llegan conversaciones'}
                        >
                            <Switch aria-label="Modo ausente" checked={ausente} onCheckedChange={cambiarAusente}>
                                <SwitchThumb />
                            </Switch>
                        </Renglon>
                        <Renglon icono={UserShield01Icon} titulo="Rol" detalle="Lo cambia un administrador desde Equipo">
                            <span className="bg-muted rounded-lg px-2 py-1 text-xs font-semibold">{rol}</span>
                        </Renglon>
                    </div>
                </Capa>

                <div className="flex items-center justify-end gap-3 px-2 pt-2.5 pb-1">
                    {form.recentlySuccessful && (
                        <span role="status" className="text-success mr-auto flex items-center gap-1.5 text-xs font-medium">
                            <HugeiconsIcon icon={Tick02Icon} size={14} className="size-3.5" aria-hidden />
                            Guardado
                        </span>
                    )}
                    <Button
                        type="button"
                        disabled={!cambio || form.processing}
                        onClick={() => form.setData({ name: auth.user.name, email: auth.user.email })}
                        className="h-9! border-0 bg-transparent px-3! text-[13px]"
                    >
                        Descartar
                    </Button>
                    <Button type="submit" data-variant="solid" disabled={!cambio || form.processing} className="h-9! gap-1.5! px-4! text-[13px]">
                        {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                        Guardar cambios
                    </Button>
                </div>
            </form>
        </Marco>
    );
}

function Contrasena() {
    const form = useForm({ current_password: '', password: '', password_confirmation: '' });
    const actual = useRef<HTMLInputElement>(null);

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
            onError: (err) => {
                if (err.current_password) {
                    form.reset('current_password');
                    actual.current?.focus();
                }
            },
        });
    };

    const campo = 'w-full min-w-0';
    return (
        <Marco titulo="Contraseña">
            <form onSubmit={guardar} noValidate>
                <Capa className="grid gap-3 p-4">
                    <div className="flex items-center gap-3.5 pb-1">
                        <span className="bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-xl">
                            <HugeiconsIcon icon={SquareLock02Icon} size={18} className="size-[18px]" aria-hidden />
                        </span>
                        <span className="text-muted-foreground text-xs text-pretty">
                            Usa al menos 8 caracteres. Al cambiarla, sigues con la sesión abierta.
                        </span>
                    </div>
                    <label className="grid gap-1.5 text-[13px] font-semibold">
                        Contraseña actual
                        <Input
                            ref={actual}
                            type="password"
                            autoComplete="current-password"
                            value={form.data.current_password}
                            onChange={(e) => form.setData('current_password', e.target.value)}
                            data-agent-hidden
                            className={campo}
                        />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="grid min-w-0 gap-1.5 text-[13px] font-semibold">
                            Contraseña nueva
                            <Input
                                type="password"
                                autoComplete="new-password"
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                data-agent-hidden
                                className={campo}
                            />
                        </label>
                        <label className="grid min-w-0 gap-1.5 text-[13px] font-semibold">
                            Repite la contraseña
                            <Input
                                type="password"
                                autoComplete="new-password"
                                value={form.data.password_confirmation}
                                onChange={(e) => form.setData('password_confirmation', e.target.value)}
                                data-agent-hidden
                                className={campo}
                            />
                        </label>
                    </div>
                    {(form.errors.current_password || form.errors.password) && (
                        <p role="alert" className="text-danger text-xs">
                            {form.errors.current_password ?? form.errors.password}
                        </p>
                    )}
                </Capa>
                <div className="flex items-center justify-end gap-3 px-2 pt-2.5 pb-1">
                    {form.recentlySuccessful && (
                        <span role="status" className="text-success mr-auto flex items-center gap-1.5 text-xs font-medium">
                            <HugeiconsIcon icon={Tick02Icon} size={14} className="size-3.5" aria-hidden />
                            Contraseña cambiada
                        </span>
                    )}
                    <Button
                        type="submit"
                        data-variant="solid"
                        disabled={form.processing || !form.data.current_password || !form.data.password}
                        className="h-9! gap-1.5! px-4! text-[13px]"
                    >
                        {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                        Cambiar contraseña
                    </Button>
                </div>
            </form>
        </Marco>
    );
}

/** Mini pantalla de cada tema: siempre se ve igual, esté la app en claro u oscuro. */
const MUESTRA: Record<string, { fondo: string; barra: string; linea: string }[]> = {
    light: [{ fondo: '#ffffff', barra: '#f3f3f3', linea: '#e5e5e5' }],
    dark: [{ fondo: '#161616', barra: '#1f1f1f', linea: '#2e2e2e' }],
    system: [
        { fondo: '#ffffff', barra: '#f3f3f3', linea: '#e5e5e5' },
        { fondo: '#161616', barra: '#1f1f1f', linea: '#2e2e2e' },
    ],
};

function Apariencia() {
    const { appearance, updateAppearance } = useAppearance();
    return (
        <Marco titulo="Apariencia">
            <Capa className="grid gap-4 p-4">
                <div className="flex items-center gap-3.5">
                    <span className="bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-xl">
                        <HugeiconsIcon icon={PaintBoardIcon} size={18} className="size-[18px]" aria-hidden />
                    </span>
                    <span className="text-muted-foreground text-xs text-pretty">El tema se guarda en este navegador.</span>
                </div>
                <div role="group" aria-label="Tema" className="grid grid-cols-3 gap-3">
                    {TEMAS.map((t) => {
                        const activo = appearance === t.valor;
                        return (
                            <button
                                key={t.valor}
                                type="button"
                                aria-pressed={activo}
                                aria-label={t.texto}
                                onClick={() => updateAppearance(t.valor)}
                                className={cn(
                                    'grid! h-auto! grid-cols-1! justify-normal! gap-2 rounded-2xl! border! bg-transparent! p-2! text-left shadow-none! transition-colors',
                                    activo ? 'border-primary! ring-primary ring-1' : 'border-border! hover:bg-muted!',
                                )}
                            >
                                <span aria-hidden className="border-border flex h-16 w-full overflow-hidden rounded-xl border">
                                    {MUESTRA[t.valor].map((m, i) => (
                                        <span key={i} className="flex flex-1" style={{ background: m.fondo }}>
                                            <span className="w-1/4" style={{ background: m.barra }} />
                                            <span className="grid flex-1 content-start gap-1.5 p-2">
                                                <span className="h-1.5 w-3/4 rounded-full" style={{ background: m.linea }} />
                                                <span className="h-1.5 w-1/2 rounded-full" style={{ background: m.linea }} />
                                            </span>
                                        </span>
                                    ))}
                                </span>
                                <span className="flex items-center gap-1.5 px-1 pb-0.5 text-[13px] font-semibold">
                                    <HugeiconsIcon icon={t.icono} size={14} className="size-3.5" aria-hidden />
                                    {t.texto}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </Capa>
        </Marco>
    );
}

function EliminarCuenta() {
    const [abierto, setAbierto] = useState(false);
    const form = useForm({ password: '' });
    const cerrar = () => {
        setAbierto(false);
        form.reset();
        form.clearErrors();
    };
    const eliminar = (e: FormEvent) => {
        e.preventDefault();
        form.delete(route('profile.destroy'), { preserveScroll: true, onSuccess: cerrar, onFinish: () => form.reset() });
    };

    return (
        <Marco>
            <Capa>
                <Renglon
                    icono={Delete02Icon}
                    titulo="Eliminar cuenta"
                    detalle="Borra tu perfil y tu acceso. Tus conversaciones quedan sin asignar. No se puede deshacer."
                    peligro
                >
                    <Button
                        type="button"
                        onClick={() => setAbierto(true)}
                        data-agent-confirm="¿Eliminar tu cuenta? No se puede deshacer."
                        className="text-danger hover:bg-danger/10 border-danger/30! h-9! bg-transparent px-4! text-[13px]"
                    >
                        Eliminar cuenta
                    </Button>
                </Renglon>
            </Capa>

            <Dialog open={abierto} onOpenChange={(o) => !o && cerrar()}>
                <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
                <DialogContent className="w-[min(440px,calc(100vw-32px))]">
                    <form onSubmit={eliminar} noValidate className="grid gap-4">
                        <div className="grid gap-1.5">
                            <DialogTitle className="text-base font-semibold">¿Eliminar tu cuenta?</DialogTitle>
                            <DialogDescription className="text-muted-foreground text-sm text-pretty">
                                Se borran tu perfil y tu acceso, y no se puede deshacer. Escribe tu contraseña para confirmar.
                            </DialogDescription>
                        </div>
                        <Input
                            type="password"
                            aria-label="Contraseña"
                            placeholder="Contraseña"
                            autoComplete="current-password"
                            value={form.data.password}
                            onChange={(e) => form.setData('password', e.target.value)}
                            data-agent-hidden
                            autoFocus
                            className="w-full"
                        />
                        {form.errors.password && (
                            <p role="alert" className="text-danger -mt-2 text-xs">
                                {form.errors.password}
                            </p>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button type="button" onClick={cerrar} className="h-9! border-0 bg-transparent px-3! text-[13px]">
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing || !form.data.password}
                                data-agent-confirm="¿Eliminar tu cuenta? No se puede deshacer."
                                className="bg-danger! border-danger! h-9! gap-1.5! px-4! text-[13px] text-white!"
                            >
                                {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                                Eliminar cuenta
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </Marco>
    );
}

export default function Profile({ mustVerifyEmail, status }: { mustVerifyEmail: boolean; status?: string }) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Perfil" />

            <SettingsLayout completo>
                <HanamiZona className="grid gap-4">
                    <HeadingSmall title="Tu perfil" description="Cómo te ven tus compañeros y los clientes que escriben al chat" />
                    <Datos mustVerifyEmail={mustVerifyEmail} status={status} />
                    <div className="grid items-start gap-4 lg:grid-cols-2">
                        <Contrasena />
                        <Apariencia />
                    </div>
                    <EliminarCuenta />
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
