import { ZonaScroll } from '@/components/zona-scroll';
import { cn } from '@/lib/utils';
import { type Actividad } from '@/types/agenda';
import { router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { claveDia, claveHora, diasDelMes, estadoChip, tonoChip } from './calendario';
import { type Edicion } from './editor-actividad';
import { HoraChip } from './hora-chip';

const SEMANA = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const VISIBLES = 3;

/** El mes entero. Clic en un día vacío agenda a las 10:00; arrastrar una actividad la cambia de día con la misma hora. */
export function VistaMes({
    fecha,
    actividades,
    onEditar,
    onDia,
}: {
    fecha: string;
    actividades: Actividad[];
    onEditar: (e: Edicion) => void;
    onDia: (dia: string) => void;
}) {
    const dias = useMemo(() => diasDelMes(fecha), [fecha]);
    const mes = fecha.slice(0, 7);
    const hoy = claveDia(new Date());
    const ahora = new Date();
    const [sobre, setSobre] = useState<string | null>(null);

    const porDia = useMemo(() => {
        const mapa = new Map<string, Actividad[]>();
        for (const a of actividades) {
            const d = claveDia(new Date(a.vence));
            mapa.set(d, [...(mapa.get(d) ?? []), a]);
        }
        return mapa;
    }, [actividades]);

    const soltar = (id: number, dia: string) => {
        const a = actividades.find((x) => x.id === id);
        if (!a || claveDia(new Date(a.vence)) === dia) return;
        const largo = new Date(a.termina).getTime() - new Date(a.vence).getTime();
        const nuevo = new Date(`${dia}T${claveHora(new Date(a.vence))}`);
        router.patch(
            `/agenda/${id}`,
            {
                vence: `${dia}T${claveHora(nuevo)}`,
                termina: `${claveDia(new Date(nuevo.getTime() + largo))}T${claveHora(new Date(nuevo.getTime() + largo))}`,
            },
            { preserveScroll: true, preserveState: true },
        );
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-border text-muted-foreground grid grid-cols-7 border-b text-xs uppercase">
                {SEMANA.map((d) => (
                    <div key={d} className="py-3 text-center">
                        {d}
                    </div>
                ))}
            </div>
            <ZonaScroll etiqueta="Días del mes" contenido="flex min-h-full flex-col">
                <div className="grid flex-1 auto-rows-fr grid-cols-7">
                    {dias.map((d, i) => {
                        const deEste = porDia.get(d) ?? [];
                        const sobra = deEste.length - VISIBLES;
                        return (
                            <div
                                key={d}
                                onClick={(e) => {
                                    if ((e.target as Element).closest('[data-actividad], button')) return;
                                    onEditar({ dia: d, inicio: 600, fin: 630, ancla: e.currentTarget.getBoundingClientRect() });
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setSobre(d);
                                }}
                                onDragLeave={() => setSobre((s) => (s === d ? null : s))}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setSobre(null);
                                    soltar(Number(e.dataTransfer.getData('text/actividad')), d);
                                }}
                                className={cn(
                                    'border-border flex min-h-24 cursor-pointer flex-col gap-1 border-b p-1.5',
                                    i % 7 !== 6 && 'border-r',
                                    !d.startsWith(mes) && 'bg-muted/40',
                                    sobre === d && 'bg-info/10',
                                )}
                            >
                                <button
                                    type="button"
                                    aria-label={`Ver el día ${d}`}
                                    onClick={() => onDia(d)}
                                    className={cn(
                                        'hover:bg-foreground/10 grid size-7 place-items-center self-start rounded-full border-0! bg-transparent p-0! text-[13px] tabular-nums shadow-none!',
                                        !d.startsWith(mes) && 'text-muted-foreground',
                                        d === hoy && 'bg-foreground! text-background font-semibold',
                                    )}
                                >
                                    {Number(d.slice(8))}
                                </button>
                                {deEste.slice(0, VISIBLES).map((a) => (
                                    <div
                                        key={a.id}
                                        data-actividad={a.id}
                                        role="button"
                                        tabIndex={0}
                                        draggable={a.google === undefined}
                                        onDragStart={(e) => e.dataTransfer.setData('text/actividad', String(a.id))}
                                        onClick={(e) => onEditar({ actividad: a, ancla: e.currentTarget.getBoundingClientRect() })}
                                        onKeyDown={(e) =>
                                            e.key === 'Enter' && onEditar({ actividad: a, ancla: e.currentTarget.getBoundingClientRect() })
                                        }
                                        data-estado={estadoChip(a, ahora)}
                                        style={tonoChip(a)}
                                        className="chip-evento flex min-w-0 cursor-pointer items-center gap-1.5 py-[3px] pr-[3px] pl-2"
                                    >
                                        <span className="chip-evento-titulo min-w-0 flex-1 truncate">{a.titulo}</span>
                                        <HoraChip estado={estadoChip(a, ahora)} sinIcono>
                                            {claveHora(new Date(a.vence))}
                                        </HoraChip>
                                    </div>
                                ))}
                                {sobra > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => onDia(d)}
                                        className="text-muted-foreground hover:text-foreground self-start border-0! bg-transparent px-1.5 text-xs shadow-none!"
                                    >
                                        {sobra === 1 ? '1 más' : `${sobra} más`}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </ZonaScroll>
        </div>
    );
}
