import AppLayoutTemplate from '@/layouts/app/app-barra-layout';
import { type BreadcrumbItem } from '@/types';
import { useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';

/*
 * El armazón (barra lateral, franjas, probador) es un layout persistente de Inertia: se monta una vez y no se vuelve a
 * cargar al navegar (lo pone `conBarra` en app.tsx). Las páginas siguen envolviendo su contenido en <AppLayout>, que
 * ahora sólo le pasa las migas al armazón.
 */

let migas: BreadcrumbItem[] = [];
const oyentes = new Set<() => void>();
const publicar = (nuevas: BreadcrumbItem[]) => {
    if (JSON.stringify(nuevas) === JSON.stringify(migas)) return;
    migas = nuevas;
    oyentes.forEach((o) => o());
};

/** Las migas de la página de ahora, para el armazón. */
export const useMigas = () =>
    useSyncExternalStore(
        (avisar) => {
            oyentes.add(avisar);
            return () => oyentes.delete(avisar);
        },
        () => migas,
        () => migas,
    );

interface AppLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export default function AppLayout({ children, breadcrumbs }: AppLayoutProps) {
    useLayoutEffect(() => publicar(breadcrumbs ?? []), [breadcrumbs]);
    return <>{children}</>;
}

/** El layout persistente: Inertia lo deja montado entre páginas que lo comparten. */
export const conBarra = (pagina: ReactNode) => <AppLayoutTemplate>{pagina}</AppLayoutTemplate>;
