import { FotoConEstado, nombreRol, RELIEVE, RELIEVE_FIRME, TEMAS, useAusente } from '@/components/cuenta';
import { HanamiZona } from '@/components/hanami-zona';
import { useAppearance } from '@/hooks/use-appearance';
import {
    ArrowRight01Icon,
    ArrowUp01Icon,
    Building03Icon,
    CrownIcon,
    KeyboardIcon,
    Logout03Icon,
    Moon02Icon,
    Settings01Icon,
    UserEdit01Icon,
    UserGroupIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const ANCHO = 300;

/** Fila de la tarjeta: ícono, texto, y a la derecha un valor, un control o una flecha. */
function Fila({
    icono,
    children,
    href,
    onClick,
    derecha,
    peligro,
}: {
    icono: IconSvgElement;
    children: ReactNode;
    href?: string;
    onClick?: () => void;
    derecha?: ReactNode;
    peligro?: boolean;
}) {
    const clase = cn(
        'focus-visible:bg-muted border-border! flex h-10! w-full items-center gap-2.5 rounded-none! border-x-0! border-t! border-b-0! bg-transparent px-3! text-left text-[13px] font-medium shadow-none! transition-colors outline-none',
        peligro ? 'text-danger hover:bg-danger/8' : 'hover:bg-muted',
    );
    const dentro = (
        <>
            <HugeiconsIcon icon={icono} size={16} className={cn('size-4 shrink-0', !peligro && 'text-muted-foreground')} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{children}</span>
            {derecha ??
                (!peligro && <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="text-muted-foreground size-3.5 shrink-0" aria-hidden />)}
        </>
    );
    return href ? (
        <Link href={href} onClick={onClick} className={clase}>
            {dentro}
        </Link>
    ) : (
        <button type="button" onClick={onClick} className={clase}>
            {dentro}
        </button>
    );
}

/**
 * El menú de la cuenta, abajo en la barra: dos capas (marco gris y tarjeta blanca adentro), como el de Fynup,
 * con lo del de Intercom que aplica acá: modo ausente, tema y espacio de trabajo. Se abre hacia arriba en un portal.
 */
export function MenuCuenta({ onAtajos, compacto = false }: { onAtajos: () => void; compacto?: boolean }) {
    const { auth, name } = usePage<SharedData>().props;
    const { appearance, updateAppearance } = useAppearance();
    const [abierto, setAbierto] = useState(false);
    const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);
    const ancla = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const disparador = useRef<HTMLButtonElement>(null);

    const [ausente, cambiarAusente] = useAusente();

    useLayoutEffect(() => {
        if (!abierto) return;
        const medir = () => {
            const a = ancla.current?.getBoundingClientRect();
            if (a) setPos({ left: Math.min(a.left, window.innerWidth - ANCHO - 8), bottom: window.innerHeight - a.top + 8 });
        };
        medir();
        window.addEventListener('resize', medir);
        return () => window.removeEventListener('resize', medir);
    }, [abierto]);

    useEffect(() => {
        if (!abierto) return;
        panel.current?.querySelector<HTMLElement>('button, a')?.focus();
        const fuera = (e: PointerEvent) => {
            const t = e.target as Node;
            if (panel.current?.contains(t) || ancla.current?.contains(t)) return;
            setAbierto(false);
        };
        const tecla = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            setAbierto(false);
            disparador.current?.focus();
        };
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', tecla);
        return () => {
            document.removeEventListener('pointerdown', fuera);
            document.removeEventListener('keydown', tecla);
        };
    }, [abierto]);

    const cerrar = () => setAbierto(false);
    const rol = nombreRol(auth.rol);

    return (
        <>
            <div
                ref={ancla}
                className={cn(
                    'border-sidebar-border rounded-[14px] border p-[3px] transition-colors',
                    compacto && 'mx-auto w-fit',
                    abierto ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent',
                )}
            >
                <button
                    ref={disparador}
                    type="button"
                    aria-label={`Cuenta de ${auth.user.name}`}
                    aria-expanded={abierto}
                    aria-haspopup="dialog"
                    onClick={() => setAbierto((v) => !v)}
                    className={cn(
                        'bg-background flex w-full items-center gap-2.5 rounded-[11px] px-2 py-1.5 text-left outline-none focus-visible:ring-2',
                        compacto && 'p-1',
                        RELIEVE,
                    )}
                >
                    <FotoConEstado src={auth.user.avatar} ausente={ausente} tamano={30} />
                    <span className={cn('grid min-w-0 flex-1 leading-tight', compacto && 'hidden')}>
                        <span className="truncate text-[13px] font-semibold">{auth.user.name}</span>
                        <span className="text-muted-foreground truncate text-[11px]">{ausente ? 'Ausente' : rol}</span>
                    </span>
                    <HugeiconsIcon
                        icon={ArrowUp01Icon}
                        size={14}
                        className={cn(
                            'text-muted-foreground size-3.5 shrink-0 transition-transform duration-200',
                            abierto && 'rotate-180',
                            compacto && 'hidden',
                        )}
                        aria-hidden
                    />
                </button>
            </div>

            {abierto &&
                pos &&
                createPortal(
                    <HanamiZona>
                        <div
                            ref={panel}
                            role="dialog"
                            aria-label="Menú de la cuenta"
                            style={{ left: pos.left, bottom: pos.bottom, width: ANCHO }}
                            className={cn(
                                'bg-muted border-border fixed z-60 origin-bottom-left rounded-[18px] border p-1.5 shadow-[0_16px_40px_-16px_color-mix(in_oklab,var(--foreground)_30%,transparent)]',
                                'transition-[opacity,translate,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] starting:translate-y-1.5 starting:scale-[0.97] starting:opacity-0',
                                'motion-reduce:transition-none',
                            )}
                        >
                            {/* Marco: quién eres y cómo estás */}
                            <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-2.5">
                                <FotoConEstado src={auth.user.avatar} ausente={ausente} tamano={34} />
                                <span className="grid min-w-0 flex-1 leading-tight">
                                    <span className="truncate text-sm font-semibold">{auth.user.name}</span>
                                    <span className="text-muted-foreground truncate text-[11px]" data-agent-hidden>
                                        {auth.user.email}
                                    </span>
                                </span>
                                <span className={cn('bg-background shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium', RELIEVE)}>
                                    {rol}
                                </span>
                            </div>

                            {/* Tarjeta */}
                            <div className={cn('bg-background divide-border divide-y overflow-hidden rounded-[13px]', RELIEVE)}>
                                <label className="hover:bg-muted flex h-11 cursor-pointer items-center gap-2.5 px-3 text-[13px] font-medium">
                                    <span
                                        aria-hidden
                                        className={cn('size-2 shrink-0 rounded-full', ausente ? 'bg-muted-foreground' : 'bg-success')}
                                    />
                                    <span className="min-w-0 flex-1">
                                        Modo ausente
                                        <span className="text-muted-foreground block text-[11px] font-normal">
                                            {ausente ? 'El equipo ve que no estás' : 'Estás en línea'}
                                        </span>
                                    </span>
                                    <Switch aria-label="Modo ausente" checked={ausente} onCheckedChange={cambiarAusente}>
                                        <SwitchThumb />
                                    </Switch>
                                </label>

                                <div className="flex h-11 items-center gap-2.5 px-3 text-[13px] font-medium">
                                    <HugeiconsIcon icon={Moon02Icon} size={16} className="text-muted-foreground size-4 shrink-0" aria-hidden />
                                    <span className="min-w-0 flex-1">Tema</span>
                                    <span role="group" aria-label="Tema" className="bg-muted flex gap-0.5 rounded-[9px] p-[2px]">
                                        {TEMAS.map((t) => (
                                            <button
                                                key={t.valor}
                                                type="button"
                                                aria-label={t.texto}
                                                aria-pressed={appearance === t.valor}
                                                title={t.texto}
                                                onClick={() => updateAppearance(t.valor)}
                                                className={cn(
                                                    'grid h-7! w-8 place-items-center rounded-[7px]! border-0! p-0! transition-colors',
                                                    appearance === t.valor
                                                        ? cn('bg-background! text-foreground', RELIEVE_FIRME)
                                                        : 'text-muted-foreground hover:text-foreground bg-transparent! shadow-none!',
                                                )}
                                            >
                                                <HugeiconsIcon icon={t.icono} size={14} className="size-3.5" aria-hidden />
                                            </button>
                                        ))}
                                    </span>
                                </div>

                                <Fila
                                    icono={Building03Icon}
                                    href="/settings/equipo"
                                    onClick={cerrar}
                                    derecha={
                                        <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs font-normal">
                                            <span className="truncate">{name}</span>
                                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="size-3.5 shrink-0" aria-hidden />
                                        </span>
                                    }
                                >
                                    Espacio de trabajo
                                </Fila>
                                <Fila icono={UserEdit01Icon} href="/settings/profile" onClick={cerrar}>
                                    Mi perfil
                                </Fila>
                                <Fila icono={UserGroupIcon} href="/settings/equipo" onClick={cerrar}>
                                    Equipo
                                </Fila>
                                {auth.superAdmin && (
                                    <Fila icono={CrownIcon} href="/superadmin" onClick={cerrar}>
                                        Panel de super admin
                                    </Fila>
                                )}
                                <Fila
                                    icono={KeyboardIcon}
                                    onClick={() => {
                                        cerrar();
                                        onAtajos();
                                    }}
                                    derecha={
                                        <kbd className={cn('bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 font-sans text-[11px]', RELIEVE)}>
                                            Ctrl /
                                        </kbd>
                                    }
                                >
                                    Atajos de teclado
                                </Fila>
                                <Fila icono={Logout03Icon} onClick={() => router.post(route('logout'))} peligro>
                                    Cerrar sesión
                                </Fila>
                            </div>

                            {/* Pie del marco */}
                            <div className="flex items-center gap-2 px-2 pt-2.5 pb-1">
                                <span className="text-muted-foreground min-w-0 flex-1 truncate text-[11px]">{name}</span>
                                <Link
                                    href="/settings/profile"
                                    onClick={cerrar}
                                    className="bg-primary text-primary-foreground hover:bg-primary/90 flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors"
                                >
                                    <HugeiconsIcon icon={Settings01Icon} size={13} className="size-[13px]" aria-hidden />
                                    Ajustes
                                </Link>
                            </div>
                        </div>
                    </HanamiZona>,
                    document.body,
                )}
        </>
    );
}
