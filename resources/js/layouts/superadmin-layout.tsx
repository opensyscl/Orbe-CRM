import { HanamiZona } from '@/components/hanami-zona';
import {
    ArrowLeft01Icon,
    Building03Icon,
    CreditCardIcon,
    CrownIcon,
    DashboardSquare01Icon,
    Invoice01Icon,
    Logout03Icon,
    Megaphone01Icon,
    MoneyReceive01Icon,
    Notebook01Icon,
    ServerStack01Icon,
    UserGroupIcon,
} from '@/lib/iconos';
import { EASE_SALIDA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Head, Link, usePage } from '@inertiajs/react';
import { motion } from 'motion/react';
import { type ReactNode } from 'react';

const SECCIONES: { nombre: string; url: string; icono: IconSvgElement }[] = [
    { nombre: 'Resumen', url: '/superadmin', icono: DashboardSquare01Icon },
    { nombre: 'Planes', url: '/superadmin/planes', icono: MoneyReceive01Icon },
    { nombre: 'Empresas', url: '/superadmin/empresas', icono: Building03Icon },
    { nombre: 'Cobros', url: '/superadmin/cobros', icono: CreditCardIcon },
    { nombre: 'Facturas', url: '/superadmin/facturas', icono: Invoice01Icon },
    { nombre: 'Usuarios', url: '/superadmin/usuarios', icono: UserGroupIcon },
    { nombre: 'Sistema', url: '/superadmin/sistema', icono: ServerStack01Icon },
    { nombre: 'Anuncios', url: '/superadmin/anuncios', icono: Megaphone01Icon },
    { nombre: 'Bitácora', url: '/superadmin/bitacora', icono: Notebook01Icon },
];

const activa = (url: string, actual: string) => (url === '/superadmin' ? actual === url : actual.startsWith(url));

/** El panel del super admin: su propia barra (no la del CRM) y el contenido con título. */
export default function SuperAdminLayout({
    titulo,
    descripcion,
    acciones,
    children,
}: {
    titulo: string;
    descripcion?: ReactNode;
    acciones?: ReactNode;
    children: ReactNode;
}) {
    const { props, url } = usePage<SharedData>();
    const name = props.name;
    const actual = url.split('?')[0];

    return (
        <div className="tema-panel bg-background text-foreground flex h-[calc(100dvh-var(--reserva-dev,0px))] flex-col overflow-hidden text-sm md:flex-row">
            <Head title={`${titulo} · Panel`} />
            <HanamiZona className="bg-sidebar border-sidebar-border flex shrink-0 flex-col border-b md:w-[232px] md:border-r md:border-b-0">
                <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
                    <span className="bg-primary text-primary-foreground grid size-7 place-items-center rounded-lg">
                        <HugeiconsIcon icon={CrownIcon} size={16} aria-hidden className="size-4" />
                    </span>
                    <span className="grid leading-tight">
                        <span className="text-[14px] font-semibold">Panel</span>
                        <span className="text-muted-foreground truncate text-xs">{String(name)} · super admin</span>
                    </span>
                </div>
                <nav aria-label="Panel" className="flex gap-0.5 overflow-x-auto px-2 pb-3 md:flex-1 md:flex-col md:overflow-visible">
                    {SECCIONES.map((s) => {
                        const esta = activa(s.url, actual);
                        return (
                            <Link
                                key={s.url}
                                href={s.url}
                                prefetch
                                aria-current={esta ? 'page' : undefined}
                                className={cn(
                                    'flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[14px] transition-colors duration-150',
                                    esta ? 'bg-muted text-foreground font-medium' : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                                )}
                            >
                                <HugeiconsIcon icon={s.icono} size={16} aria-hidden className={cn('size-4', esta && 'text-primary')} />
                                {s.nombre}
                            </Link>
                        );
                    })}
                </nav>
                <div className="hidden p-2 md:grid">
                    {props.auth.user.empresa_id != null && (
                        <Link
                            href="/conversaciones"
                            className="text-muted-foreground hover:bg-muted/60 hover:text-foreground flex h-8 items-center gap-2.5 rounded-lg px-3"
                        >
                            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} aria-hidden className="size-4" />
                            Volver al CRM
                        </Link>
                    )}
                    <Link
                        href={route('logout')}
                        method="post"
                        as="button"
                        className="text-muted-foreground hover:bg-danger/10! hover:text-danger flex h-8! items-center justify-start! gap-2.5 rounded-lg! border-0! bg-transparent! px-3! text-sm! font-normal! shadow-none!"
                    >
                        <HugeiconsIcon icon={Logout03Icon} size={16} aria-hidden className="size-4" />
                        Cerrar sesión
                    </Link>
                </div>
            </HanamiZona>

            <motion.main
                key={actual}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16, ease: EASE_SALIDA } }}
                className="min-h-0 flex-1 overflow-y-auto"
            >
                <HanamiZona className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:px-10 md:py-12">
                    <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
                        <div className="grid gap-1">
                            <h1 className="text-xl font-semibold tracking-tight text-balance">{titulo}</h1>
                            {descripcion && <p className="text-muted-foreground text-sm text-pretty">{descripcion}</p>}
                        </div>
                        {acciones}
                    </header>
                    {children}
                </HanamiZona>
            </motion.main>
        </div>
    );
}
