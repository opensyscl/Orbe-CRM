import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { type ReactNode } from 'react';

import { XIcon } from './iconos';

/**
 * El modal de Conocimiento sobre el Dialog de Hanami: título, la X para cerrar y el contenido con las piezas de
 * `conocimiento.css` (`.m-cuerpo`, `.m-pie`). Se cierra con Escape o al hacer clic afuera.
 */
export function Modal({
    abierto,
    cambiar,
    titulo,
    descripcion,
    ancho = 560,
    children,
}: {
    abierto: boolean;
    cambiar: (abierto: boolean) => void;
    titulo: string;
    descripcion?: ReactNode;
    ancho?: number;
    children: ReactNode;
}) {
    return (
        <Dialog open={abierto} onOpenChange={cambiar}>
            <DialogBackdrop className="kb-velo" />
            <DialogContent
                className="kb-modal block! max-h-[calc(100dvh-48px)]! gap-0! rounded-3xl! p-0!"
                style={{ width: `min(${ancho}px, calc(100vw - 32px))` }}
            >
                <div className="m-cab">
                    <div className="flex-1">
                        <DialogTitle>{titulo}</DialogTitle>
                        {descripcion ? <DialogDescription>{descripcion}</DialogDescription> : null}
                    </div>
                    {!descripcion && (
                        <DialogClose className="ib" aria-label="Cerrar">
                            <XIcon size={16} />
                        </DialogClose>
                    )}
                </div>
                {children}
            </DialogContent>
        </Dialog>
    );
}

export function Cancelar() {
    return (
        <DialogClose className="btn quieto" type="button">
            Cancelar
        </DialogClose>
    );
}
