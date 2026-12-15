import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';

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
        title: 'Respuestas rápidas',
        url: '/settings/respuestas',
        icon: null,
    },
    {
        title: 'Chat para tu web',
        url: '/settings/widget',
        icon: null,
    },
];

/** `completo`: el contenido usa todo el ancho (Perfil); si no, una columna angosta. */
export default function SettingsLayout({ children, completo = false }: { children: React.ReactNode; completo?: boolean }) {
    const currentPath = window.location.pathname;

    return (
        <div className="px-4 py-6">
            <Heading title="Ajustes" description="Tu perfil, tu cuenta y el chat de tu web" />

            <div className="flex flex-col space-y-8 lg:flex-row lg:space-y-0 lg:space-x-12">
                <aside className="w-full max-w-xl lg:w-48">
                    <nav className="flex flex-col space-y-1 space-x-0">
                        {sidebarNavItems.map((item) => (
                            <Button
                                key={item.url}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn('w-full justify-start', {
                                    'bg-muted': currentPath === item.url,
                                })}
                            >
                                <Link href={item.url} prefetch>
                                    {item.title}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="my-6 md:hidden" />

                <div className={cn('min-w-0 flex-1', !completo && 'md:max-w-2xl')}>
                    <section className={cn('space-y-12', !completo && 'max-w-xl')}>{children}</section>
                </div>
            </div>
        </div>
    );
}
