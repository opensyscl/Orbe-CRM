import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import { claveDia, desdeClave, diasDelMes, lunesDe, titulo } from './calendario';

const INICIALES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

/** El mes chico de la izquierda: marca hoy y la semana (o el día) que se está viendo. */
export function MiniCalendario({ fecha, semana, onElegir }: { fecha: string; semana: boolean; onElegir: (dia: string) => void }) {
    const [mes, setMes] = useState(fecha.slice(0, 7));
    const [antes, setAntes] = useState(fecha);
    if (fecha !== antes) {
        setAntes(fecha);
        setMes(fecha.slice(0, 7));
    }
    const hoy = claveDia(new Date());
    const dias = diasDelMes(`${mes}-01`);
    const lunes = lunesDe(fecha);
    const saltar = (n: number) => {
        const d = desdeClave(`${mes}-01`);
        setMes(claveDia(new Date(d.getFullYear(), d.getMonth() + n, 1)).slice(0, 7));
    };
    const flecha = 'text-muted-foreground hover:bg-muted grid size-7 place-items-center rounded-lg border-0! bg-transparent p-0! shadow-none!';

    return (
        <section aria-label="Mes chico">
            <div className="flex items-center justify-between">
                <button type="button" aria-label="Mes chico anterior" onClick={() => saltar(-1)} className={flecha}>
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={16} className="size-4" aria-hidden />
                </button>
                <span className="text-sm font-semibold first-letter:uppercase">{titulo(`${mes}-01`, { month: 'long', year: 'numeric' })}</span>
                <button type="button" aria-label="Mes chico siguiente" onClick={() => saltar(1)} className={flecha}>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} className="size-4" aria-hidden />
                </button>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-[13px]">
                {INICIALES.map((i) => (
                    <span key={i} className="text-muted-foreground pb-1 text-xs">
                        {i}
                    </span>
                ))}
                {dias.map((d, i) => {
                    const enSemana = semana && lunesDe(d) === lunes;
                    const elegido = !semana && d === fecha;
                    return (
                        <div
                            key={d}
                            className={cn(
                                'flex justify-center',
                                enSemana && 'bg-muted',
                                enSemana && i % 7 === 0 && 'rounded-l-full',
                                enSemana && i % 7 === 6 && 'rounded-r-full',
                            )}
                        >
                            <button
                                type="button"
                                aria-label={`Ir al ${titulo(d, { weekday: 'long', day: 'numeric', month: 'long' })}`}
                                onClick={() => onElegir(d)}
                                className={cn(
                                    'hover:bg-foreground/10 grid size-8 place-items-center rounded-full border-0! bg-transparent p-0! tabular-nums shadow-none!',
                                    !d.startsWith(mes) && 'text-muted-foreground/60',
                                    d === hoy && 'bg-foreground! text-background font-semibold',
                                    elegido && d !== hoy && 'ring-foreground ring-1',
                                )}
                            >
                                {Number(d.slice(8))}
                            </button>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
