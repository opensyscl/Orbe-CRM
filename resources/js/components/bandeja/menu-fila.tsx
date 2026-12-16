import { IconoKubai, type NombreKubai } from '@/components/icono-kubai';
import { MoreHorizontalIcon } from '@/lib/iconos';
import { type ConversacionResumen } from '@/types/bandeja';
import { Menu, MenuContent, MenuContextTrigger, MenuItem, MenuSeparator, MenuTrigger } from '@hanami/ui/menu';
import { HugeiconsIcon } from '@hugeicons/react';
import { router } from '@inertiajs/react';
import { useState, type ComponentProps, type ReactNode } from 'react';

/**
 * Las acciones rápidas de una fila de la bandeja, sin abrir la conversación: con clic derecho (o mantener presionado,
 * o Shift+F10) sobre la fila, o con el botón «…» que aparece al pasar por encima.
 */
export function MenuFila({
    c,
    nombre,
    yo,
    abierta,
    lista,
    children,
}: {
    c: ConversacionResumen;
    /** El nombre de la fila («Conversación con …»), único en la lista. */
    nombre: string;
    yo: number;
    /** La conversación abierta al lado, si hay. */
    abierta: number | null;
    /** La lista con sus filtros, sin conversación abierta. */
    lista: string;
    children: ReactNode;
}) {
    const opciones = { preserveScroll: true, preserveState: true };
    // Desde el puntero, el menú abre hacia la derecha como cualquier menú contextual; desde el «…», alineado al botón.
    const [desde, setDesde] = useState<'contexto' | 'boton'>('boton');
    const sinLeer = c.noLeidos > 0;
    const resuelta = c.estado === 'resuelta';

    // Dejarla sin leer estando abierta la cierra (abierta se marcaría leída otra vez); si hay otra abierta, se queda.
    const volver = abierta === c.id ? lista : `${window.location.pathname}${window.location.search}`;
    const acciones: Record<string, () => void> = {
        leida: () => router.patch(`/conversaciones/${c.id}/leida`, { leida: true }, opciones),
        'no-leida': () => router.patch(`/conversaciones/${c.id}/leida`, { leida: false, volver }, opciones),
        asignarme: () => router.patch(`/conversaciones/${c.id}/asignacion`, { user_id: yo }, opciones),
        desasignar: () => router.patch(`/conversaciones/${c.id}/asignacion`, { user_id: null }, opciones),
        resolver: () => router.patch(`/conversaciones/${c.id}/estado`, { estado: 'resuelta' }, opciones),
        reabrir: () => router.patch(`/conversaciones/${c.id}/estado`, { estado: 'abierta' }, opciones),
        archivar: () => router.patch(`/conversaciones/${c.id}/archivar`, { archivada: true }, opciones),
        desarchivar: () => router.patch(`/conversaciones/${c.id}/archivar`, { archivada: false }, opciones),
    };

    return (
        <Menu onAction={(v) => acciones[v]?.()}>
            <MenuContextTrigger
                onContextMenu={() => setDesde('contexto')}
                aria-label={`Acciones de la ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}`}
                className="group/fila relative"
            >
                {children}
                {/* skullet-ignore: invisible hasta el hover, el esqueleto no lo dibuja. */}
                <MenuTrigger
                    skullet-ignore=""
                    onPointerDown={() => setDesde('boton')}
                    onKeyDown={() => setDesde('boton')}
                    aria-label={`Más acciones: ${nombre}`}
                    className="text-muted-foreground hover:text-foreground border-border bg-background aria-expanded:bg-accent absolute top-2 right-2 grid size-7! place-items-center rounded-lg border p-0! opacity-0 shadow-xs transition-opacity duration-150 group-hover/fila:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
                >
                    <HugeiconsIcon icon={MoreHorizontalIcon} size={16} className="size-4" aria-hidden />
                </MenuTrigger>
            </MenuContextTrigger>
            <MenuContent align={desde === 'contexto' ? 'start' : 'end'}>
                {sinLeer ? (
                    <ItemConIcono value="leida" icono="mail">
                        Marcar como leída
                    </ItemConIcono>
                ) : (
                    <ItemConIcono value="no-leida" icono="mail">
                        Marcar como no leída
                    </ItemConIcono>
                )}
                <MenuSeparator />
                {c.agente?.id !== yo && (
                    <ItemConIcono value="asignarme" icono="userCheck">
                        Asignarme la conversación
                    </ItemConIcono>
                )}
                {c.agente && (
                    <ItemConIcono value="desasignar" icono="userCheck">
                        Quitar la asignación
                    </ItemConIcono>
                )}
                <MenuSeparator />
                {resuelta ? (
                    <ItemConIcono value="reabrir" icono="message">
                        Reabrir
                    </ItemConIcono>
                ) : (
                    <ItemConIcono
                        value="resolver"
                        icono="resuelta"
                        data-agent-confirm={`¿Marcar como resuelta la conversación con ${c.contacto.nombre}?`}
                    >
                        Resolver
                    </ItemConIcono>
                )}
                {c.archivada ? (
                    <ItemConIcono value="desarchivar" icono="inbox">
                        Sacar de archivadas
                    </ItemConIcono>
                ) : (
                    <ItemConIcono value="archivar" icono="inbox">
                        Archivar
                    </ItemConIcono>
                )}
            </MenuContent>
        </Menu>
    );
}

/** Una opción con su ícono Kubai en gris, que se anima al pasar el cursor o al recorrer el menú con el teclado. */
export function ItemConIcono({
    icono,
    children,
    ...props
}: Omit<ComponentProps<typeof MenuItem>, 'children'> & { icono: NombreKubai; children: ReactNode }) {
    return (
        <MenuItem {...props} data-kubai-trigger="" className="flex items-center gap-2.5">
            <IconoKubai icono={icono} size={18} />
            {children}
        </MenuItem>
    );
}
