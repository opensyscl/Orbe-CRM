import { CANALES_AJUSTES, TODOS_LOS_CANALES } from '@/components/canales';
import Heading from '@/components/heading';
import { IconoCanal } from '@/components/icono-canal';
import { Separator } from '@/components/ui/separator';
import { ArrowDown01Icon } from '@/lib/iconos';
import { ENTRA, REACOMODA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Perfil',
        url: '/settings/profile',
        icon: null,
    },
    {
        title: 'Contraseña',
        url: '/settings/password',
        icon: null,
    },
    {
        title: 'Apariencia',
        url: '/settings/appearance',
        icon: null,
    },
    {
        title: 'Equipo',
        url: '/settings/equipo',
        icon: null,
    },
    {
        title: 'Plan y facturación',
        url: '/settings/plan',
        icon: null,
    },
    {
        title: 'Respuestas rápidas',
        url: '/settings/respuestas',
        icon: null,
    },
];

const CANALES = [TODOS_LOS_CANALES, ...CANALES_AJUSTES].map((c) => ({
    title: c.nombre,
    url: c.slug ? `/settings/canales/${c.slug}` : '/settings/canales',
    canal: c,
}));

/** Un enlace del menú de Ajustes. El fondo del activo es uno solo y se desliza de una opción a otra. */
function Opcion({ url, actual, children }: { url: string; actual: string; children: ReactNode }) {
    const activa = actual === url;
    return (
        <Link
            href={url}
            prefetch
            aria-current={activa ? 'page' : undefined}
            className={cn(
                'relative flex h-8 items-center gap-2.5 rounded-md px-3 text-sm transition-colors duration-150',
                activa ? 'text-foreground font-medium' : 'text-foreground/80 hover:bg-muted/60 hover:text-foreground',
            )}
        >
            {activa && (
                <motion.span
                    layoutId="ajustes-activo"
                    transition={REACOMODA}
                    aria-hidden
                    className="bg-card border-border absolute inset-0 rounded-md border shadow-xs"
                />
            )}
            <span className="relative flex min-w-0 items-center gap-2.5">{children}</span>
        </Link>
    );
}

/** La última ruta de Ajustes que se mostró: si vienes de otra de Ajustes, sólo entra el contenido. */
let rutaAnterior: string | null = null;

/** El grupo «Canales» del menú: se pliega, y viene abierto si estás en uno. */
function GrupoCanales({ actual }: { actual: string }) {
    const [abierto, setAbierto] = useState(true);
    return (
        <div className="mt-4">
            <button
                type="button"
                aria-expanded={abierto}
                aria-controls="menu-canales"
                onClick={() => setAbierto((a) => !a)}
                className="text-foreground hover:bg-muted flex h-8 w-full items-center justify-between rounded-md px-3 text-sm font-semibold"
            >
                Canales
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={16}
                    aria-hidden
                    className={cn('size-4 transition-transform duration-200 ease-(--ease-salida)', !abierto && '-rotate-90')}
                />
            </button>
            <AnimatePresence initial={false}>
                {abierto && (
                    // Plegar es un acordeón: el alto es lo único que no tiene equivalente en transform.
                    <motion.ul
                        id="menu-canales"
                        aria-label="Canales"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1, transition: ENTRA }}
                        exit={{ height: 0, opacity: 0, transition: SE_VA }}
                        className="flex flex-col gap-0.5 overflow-hidden pt-1"
                    >
                        {CANALES.map((c) => (
                            <li key={c.url}>
                                <Opcion url={c.url} actual={actual}>
                                    <IconoCanal canal={c.canal} tamano="menu" />
                                    <span className="truncate">{c.title}</span>
                                </Opcion>
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

/** `completo`: el contenido usa todo el ancho (Perfil); si no, una columna angosta. */
export default function SettingsLayout({ children, completo = false }: { children: React.ReactNode; completo?: boolean }) {
    const currentPath = window.location.pathname;
    const vieneDeAjustes = rutaAnterior !== null && rutaAnterior !== currentPath;
    useEffect(() => {
        rutaAnterior = currentPath;
    }, [currentPath]);

    return (
        <div className="px-4 py-6">
            <Heading title="Ajustes" description="Tu perfil, tu equipo y los canales por donde te escriben" />

            <div className="flex flex-col space-y-8 lg:flex-row lg:space-y-0 lg:space-x-12">
                <aside className="w-full max-w-xl lg:w-56 lg:shrink-0">
                    <nav aria-label="Ajustes" className="flex flex-col gap-0.5">
                        {sidebarNavItems.map((item) => (
                            <Opcion key={item.url} url={item.url} actual={currentPath}>
                                {item.title}
                            </Opcion>
                        ))}
                    </nav>
                    <GrupoCanales actual={currentPath} />
                </aside>

                <Separator className="my-6 md:hidden" />

                <div className={cn('min-w-0 flex-1', !completo && 'md:max-w-2xl')}>
                    <motion.section
                        initial={vieneDeAjustes ? { opacity: 0, y: 6 } : false}
                        animate={{ opacity: 1, y: 0, transition: ENTRA }}
                        className={cn('space-y-12', !completo && 'max-w-xl')}
                    >
                        {children}
                    </motion.section>
                </div>
            </div>
        </div>
    );
}
