/**
 * Lo que está haciendo el agente IA, con el look del Agent Activity de ui.hanami (`think`): la estrella de cuatro
 * puntas que respira, la palabra con una luz que la recorre y el tiempo que lleva, que va subiendo.
 */
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';

const KEYFRAMES =
    '@keyframes actividad-respira{50%{scale:.82;opacity:.65}}' +
    '@keyframes actividad-brillo{from{background-position:100% 0}to{background-position:0% 0}}';

/** «1.5s» bajo los diez segundos, «12s», «1:04». */
function transcurrido(ms: number) {
    const s = Math.max(0, ms / 1000);
    if (s < 10) return `${s.toFixed(1)}s`;
    if (s < 60) return `${Math.floor(s)}s`;
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

export function ActividadDelAgente({
    texto = 'Razonando',
    desde,
    className,
}: {
    texto?: string;
    /** Desde cuándo (ISO o ms) está en esto, para el tiempo. */
    desde?: string | number | null;
    className?: string;
}) {
    const inicio = desde == null ? null : typeof desde === 'number' ? desde : new Date(desde).getTime();
    const [ahora, setAhora] = useState(() => Date.now());
    useEffect(() => {
        if (inicio === null) return;
        // Décimas mientras es poco; después, de a segundo.
        let t: number;
        const tic = () => {
            setAhora(Date.now());
            t = window.setTimeout(tic, Date.now() - inicio < 10000 ? 100 : 1000);
        };
        tic();
        return () => window.clearTimeout(t);
    }, [inicio]);

    return (
        <span role="status" className={cn('inline-flex min-w-0 items-center gap-1.5 text-[12px] leading-none', className)}>
            <style>{KEYFRAMES}</style>
            <svg viewBox="0 0 16 16" fill="none" aria-hidden className="text-foreground size-[13px] shrink-0 overflow-visible">
                <path
                    d="M8 2.5c.4 2.6 1.9 4.1 4.5 4.5-2.6.4-4.1 1.9-4.5 4.5-.4-2.6-1.9-4.1-4.5-4.5 2.6-.4 4.1-1.9 4.5-4.5Z"
                    fill="currentColor"
                    className="origin-center motion-safe:animate-[actividad-respira_1400ms_ease-in-out_infinite]"
                />
            </svg>
            <span className="text-foreground bg-size-[300%_100%] truncate bg-[linear-gradient(90deg,currentColor_30%,color-mix(in_oklab,currentColor_35%,transparent)_50%,currentColor_70%)] bg-clip-text font-medium [-webkit-text-fill-color:transparent] motion-safe:animate-[actividad-brillo_2200ms_linear_infinite] motion-reduce:[-webkit-text-fill-color:currentColor]">
                {texto}
            </span>
            {inicio !== null && (
                <span aria-hidden className="text-muted-foreground shrink-0 tabular-nums">
                    {transcurrido(ahora - inicio)}
                </span>
            )}
        </span>
    );
}
