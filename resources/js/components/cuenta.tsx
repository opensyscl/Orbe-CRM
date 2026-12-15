import { type Appearance } from '@/hooks/use-appearance';
import { ComputerIcon, Moon02Icon, Sun03Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type IconSvgElement } from '@hugeicons/react';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

/** El borde fino con sombra de las tarjetas internas (doble capa, como el menú de Fynup). */
export const RELIEVE =
    'shadow-[0_1px_2px_0_color-mix(in_oklab,var(--foreground)_5%,transparent),0_0_0_1px_color-mix(in_oklab,var(--foreground)_6%,transparent)]';
/** Lo mismo, para ganarle a los botones de Hanami. */
export const RELIEVE_FIRME =
    'shadow-[0_1px_2px_0_color-mix(in_oklab,var(--foreground)_5%,transparent),0_0_0_1px_color-mix(in_oklab,var(--foreground)_6%,transparent)]!';

const ROLES: Record<string, string> = { admin: 'Administrador', agente: 'Agente' };
export const nombreRol = (rol: unknown) => ROLES[String(rol)] ?? 'Miembro';

export const TEMAS: { valor: Appearance; texto: string; icono: IconSvgElement }[] = [
    { valor: 'light', texto: 'Claro', icono: Sun03Icon },
    { valor: 'dark', texto: 'Oscuro', icono: Moon02Icon },
    { valor: 'system', texto: 'Sistema', icono: ComputerIcon },
];

export function FotoConEstado({
    src,
    ausente,
    tamano,
    punto = 10,
    arriba = false,
}: {
    src?: string | null;
    ausente: boolean;
    tamano: number;
    punto?: number;
    /** El punto de estado arriba a la derecha (cuando abajo va otra cosa, como el botón «Cambiar»). */
    arriba?: boolean;
}) {
    return (
        <span className="relative block shrink-0" style={{ width: tamano, height: tamano }}>
            <img src={src || '/image/avatars/user-default.png'} alt="" className="size-full rounded-full object-cover" />
            <span
                aria-hidden
                style={{ width: punto, height: punto }}
                className={cn(
                    'ring-background absolute right-0 rounded-full ring-2 transition-colors',
                    arriba ? 'top-0' : 'bottom-0',
                    ausente ? 'bg-muted-foreground' : 'bg-success',
                )}
            />
        </span>
    );
}

/** Modo ausente optimista: cambia al tiro y el servidor lo confirma (o se revierte). */
export function useAusente() {
    const { auth } = usePage<SharedData>().props;
    const [ausente, setAusente] = useState(auth.user.ausente);
    const [antes, setAntes] = useState(auth.user.ausente);
    if (auth.user.ausente !== antes) {
        setAntes(auth.user.ausente);
        setAusente(auth.user.ausente);
    }
    const cambiar = (valor: boolean) => {
        setAusente(valor);
        router.patch('/cuenta/ausente', { ausente: valor }, { preserveScroll: true, preserveState: true, onError: () => setAusente(!valor) });
    };
    return [ausente, cambiar] as const;
}
