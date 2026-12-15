import { Login03Icon, Search01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
export const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });
export const fechaHora = (iso: string) =>
    new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Un enlace con forma de botón del panel (el PDF, la paginación): 32px, esquina de 8px, borde gris. */
export const ENLACE_BOTON =
    'border-border bg-card hover:bg-muted inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium shadow-xs transition-colors duration-150';

/** Una lista paginada de Laravel (`->paginate()`). */
export type Paginado<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};

/** Tarjeta blanca del panel, con título opcional y algo a la derecha. */
export function Tarjeta({ titulo, accion, children, className }: { titulo?: string; accion?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section aria-label={titulo} className={cn('border-border bg-card rounded-3xl border', className)}>
            {titulo && (
                <header className="flex min-h-14 items-center justify-between gap-3 px-6 pt-5 pb-2">
                    <h2 className="text-sm font-semibold">{titulo}</h2>
                    {accion}
                </header>
            )}
            {children}
        </section>
    );
}

/** Un número grande con su nombre y una línea de contexto. */
export function Cifra({ nombre, valor, detalle, tono }: { nombre: string; valor: ReactNode; detalle?: ReactNode; tono?: string }) {
    return (
        <div className="border-border bg-card grid gap-2 rounded-3xl border p-6">
            <p className="text-muted-foreground flex items-center gap-2 text-xs">
                {tono && <span aria-hidden className={cn('size-2 rounded-full', tono)} />}
                {nombre}
            </p>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{valor}</p>
            {detalle && <p className="text-muted-foreground text-xs text-pretty">{detalle}</p>}
        </div>
    );
}

/** Buscador que filtra la lista al escribir (vuelve a pedir la página con `?q=`). */
export function Buscador({ etiqueta, valor, filtros = {} }: { etiqueta: string; valor: string; filtros?: Record<string, unknown> }) {
    const [texto, setTexto] = useState(valor);
    const primera = useRef(true);
    useEffect(() => {
        if (primera.current) {
            primera.current = false;
            return;
        }
        const t = window.setTimeout(
            () =>
                router.get(
                    window.location.pathname,
                    { ...filtros, q: texto || undefined },
                    { preserveState: true, preserveScroll: true, replace: true },
                ),
            250,
        );
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [texto]);

    return (
        <label className="relative block w-full max-w-sm">
            <span className="sr-only">{etiqueta}</span>
            <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
                type="search"
                aria-label={etiqueta}
                placeholder={etiqueta}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                className="w-full pl-9!"
            />
        </label>
    );
}

/** Anterior y siguiente de una lista paginada. */
export function Paginacion({ pagina }: { pagina: Paginado<unknown> }) {
    if (pagina.last_page <= 1) return null;
    const boton = ENLACE_BOTON;
    return (
        <nav aria-label="Páginas" className="text-muted-foreground flex items-center justify-between gap-3 px-6 py-4 text-xs tabular-nums">
            <span>
                Página {pagina.current_page} de {pagina.last_page} · {pagina.total} en total
            </span>
            <span className="flex gap-2">
                {pagina.prev_page_url && (
                    <Link href={pagina.prev_page_url} preserveScroll className={boton}>
                        Página anterior
                    </Link>
                )}
                {pagina.next_page_url && (
                    <Link href={pagina.next_page_url} preserveScroll className={boton}>
                        Página siguiente
                    </Link>
                )}
            </span>
        </nav>
    );
}

/** El estado vacío de una lista: qué pasa y qué hacer. */
export function Vacio({ children }: { children: ReactNode }) {
    return <p className="text-muted-foreground px-6 py-14 text-center text-sm text-pretty">{children}</p>;
}

/** Entra a la app con la sesión de esa persona (la franja de arriba deja volver). */
export function EntrarComo({ id, nombre }: { id: number; nombre: string }) {
    const aviso = `¿Entrar como ${nombre}? Vas a ver la app con su sesión; lo que hagas queda a tu nombre en la bitácora.`;
    return (
        <Button data-agent-confirm={aviso} onClick={() => window.confirm(aviso) && router.post(`/superadmin/usuarios/${id}/entrar`)}>
            <HugeiconsIcon icon={Login03Icon} size={14} aria-hidden className="size-3.5" />
            Entrar como {nombre}
        </Button>
    );
}

/** Hace cuánto: «hace 5 min», «hace 3 días»; sin fecha, «Nunca». */
export function hace(iso: string | null) {
    if (!iso) return 'Nunca';
    const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (min < 1) return 'Recién';
    if (min < 60) return `Hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `Hace ${h} h`;
    const d = Math.round(h / 24);
    if (d < 30) return d === 1 ? 'Ayer' : `Hace ${d} días`;
    return fecha(iso);
}
