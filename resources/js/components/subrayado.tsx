import { cn } from '@/lib/utils';
import { TabsIndicator } from '@hanami/ui/tabs';

/**
 * La línea bajo la pestaña activa. ui-sdk mide la pestaña en `--active-tab-*`: la línea se desliza a la nueva en vez
 * de saltar. Va dentro de un TabsList con `relative`; las pestañas, sin su propio borde.
 */
export function Subrayado({ className }: { className?: string }) {
    return (
        <TabsIndicator
            aria-hidden
            className={cn(
                'bg-primary pointer-events-none absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) [translate:var(--active-tab-left)_0] rounded-full',
                'transition-[translate,width,background-color] duration-240 ease-(--ease-salida) motion-reduce:transition-none',
                className,
            )}
        />
    );
}
