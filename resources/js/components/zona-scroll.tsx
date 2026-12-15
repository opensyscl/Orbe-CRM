import { cn } from '@/lib/utils';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@hanami/ui/scroll-area';
import { type ReactNode, type RefObject } from 'react';

/**
 * Zona con scroll vertical y barra fina (la de Hanami), que aparece al pasar por encima.
 * Ocupa el alto que le deje el padre (flex-1). Hanami trae a la zona con tamaño de demo: aquí se pisa.
 */
export function ZonaScroll({
    etiqueta,
    children,
    className,
    refZona,
}: {
    etiqueta: string;
    children: ReactNode;
    className?: string;
    /** El elemento que hace scroll, para una lista virtual. */
    refZona?: RefObject<HTMLDivElement | null>;
}) {
    return (
        <ScrollArea
            className={cn('relative max-h-none! min-h-0 w-full! max-w-none! flex-1 overflow-hidden! rounded-none! border-0! p-0!', className)}
        >
            <ScrollAreaViewport
                // Con callback: Hanami trae su propia copia de los tipos de React y un Ref de aquí no le calza.
                ref={(el: HTMLDivElement | null) => {
                    if (refZona) refZona.current = el;
                }}
                role="region"
                aria-label={etiqueta}
                className="h-full max-h-none! w-full overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                <ScrollAreaContent>{children}</ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar orientation="vertical" className="absolute top-1 right-0.5 bottom-1 flex w-2 touch-none justify-center">
                <ScrollAreaThumb className="bg-foreground/20 hover:bg-foreground/35 w-1! rounded-full transition-colors" />
            </ScrollAreaScrollbar>
        </ScrollArea>
    );
}
