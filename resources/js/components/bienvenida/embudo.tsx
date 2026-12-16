import { Add01Icon, Cancel01Icon, Target02Icon } from '@/lib/iconos';
import { EASE_SALIDA, ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { Radio, RadioGroup } from '@hanami/ui/radio';
import { HugeiconsIcon } from '@hugeicons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/** Las etapas abiertas que recomendamos según el rubro. Ganado y Perdido van siempre al final. */
const RECOMENDADAS: Record<string, string[]> = {
    inmobiliaria: ['Interesado', 'Visita agendada', 'Oferta enviada', 'Negociación'],
    turismo: ['Consulta', 'Cotización enviada', 'Reserva por pagar'],
    salud: ['Consulta', 'Evaluación agendada', 'Presupuesto enviado'],
    educacion: ['Interesado', 'Clase de prueba', 'Matrícula por pagar'],
    retail: ['Consulta', 'Cotización enviada', 'Pago pendiente'],
    gastronomia: ['Consulta', 'Cotización enviada', 'Reserva por confirmar'],
    servicios: ['Nuevo', 'Reunión agendada', 'Propuesta enviada', 'Negociación'],
};

export const recomendadas = (rubro: string) => RECOMENDADAS[rubro] ?? ['Nuevo', 'Calificado', 'Cotizado'];
export const MAX_ETAPAS = 8;

export type Embudo = { modo: 'recomendadas' | 'propias'; propias: string[] };

/** Las etapas que se van a guardar, según lo elegido. */
export const etapasDe = (e: Embudo, rubro: string) => (e.modo === 'recomendadas' ? recomendadas(rubro) : e.propias.map((x) => x.trim()));

export const embudoListo = (e: Embudo) => e.modo === 'recomendadas' || (e.propias.length > 0 && e.propias.every((x) => x.trim() !== ''));

const radio =
    'border-input data-checked:border-success relative mt-0.5 size-[18px]! min-w-0! shrink-0 rounded-full! border p-0! transition-[border-width,border-color] duration-150 after:hidden data-checked:border-[5px]';
const fila = 'border-border flex h-11 items-center gap-2.5 rounded-xl border px-3.5 text-sm font-medium';

/** Pantalla 5, a la izquierda: usar las etapas recomendadas para el rubro o armar las propias. */
export function ElegirEtapas({
    embudo,
    rubro,
    rubroTexto,
    cambiar,
}: {
    embudo: Embudo;
    rubro: string;
    rubroTexto?: string;
    cambiar: (e: Embudo) => void;
}) {
    const quieto = useReducedMotion();
    const abre = {
        initial: { opacity: 0, height: 0 },
        animate: { opacity: 1, height: 'auto', transition: { duration: quieto ? 0 : 0.24, ease: EASE_SALIDA } },
        exit: { opacity: 0, height: 0, transition: { duration: quieto ? 0 : 0.16, ease: EASE_SALIDA } },
    };
    const editar = (i: number, valor: string) => cambiar({ ...embudo, propias: embudo.propias.map((x, j) => (j === i ? valor : x)) });

    return (
        <RadioGroup
            aria-label="Etapas del embudo"
            value={embudo.modo}
            onValueChange={(v) => cambiar({ ...embudo, modo: v as Embudo['modo'] })}
            className="mt-7 grid! gap-4"
        >
            <div>
                <label className="flex cursor-pointer items-start gap-3 text-[15px] font-medium">
                    <Radio value="recomendadas" className={radio} />
                    <span>
                        Usar las etapas recomendadas
                        <span className="text-muted-foreground mt-0.5 block text-[13px] font-normal">
                            {rubroTexto ? `Pensadas para ${rubroTexto.toLowerCase()}.` : 'Un embudo simple para partir.'} Las cambias cuando quieras
                            en Ventas.
                        </span>
                    </span>
                </label>
                <AnimatePresence initial={false}>
                    {embudo.modo === 'recomendadas' && (
                        <motion.ol {...abre} className="overflow-hidden pl-[30px]">
                            <div className="grid gap-2 pt-3">
                                {recomendadas(rubro).map((nombre, i) => (
                                    <li key={nombre} className={fila}>
                                        <span className="bg-success/10 text-success grid size-5 place-items-center rounded-md text-[11px] font-bold tabular-nums">
                                            {i + 1}
                                        </span>
                                        {nombre}
                                    </li>
                                ))}
                                <li className="text-muted-foreground px-1 text-xs">Y al final, Ganado y Perdido.</li>
                            </div>
                        </motion.ol>
                    )}
                </AnimatePresence>
            </div>

            <div>
                <label className="flex cursor-pointer items-start gap-3 text-[15px] font-medium">
                    <Radio value="propias" className={radio} />
                    Armar mis propias etapas
                </label>
                <AnimatePresence initial={false}>
                    {embudo.modo === 'propias' && (
                        <motion.div {...abre} className="overflow-hidden pl-[30px]">
                            <ol className="grid gap-2 pt-3">
                                {embudo.propias.map((nombre, i) => (
                                    <li key={i} className="flex items-center gap-2">
                                        <span className="bg-success/10 text-success grid size-5 shrink-0 place-items-center rounded-md text-[11px] font-bold tabular-nums">
                                            {i + 1}
                                        </span>
                                        <Input
                                            value={nombre}
                                            onChange={(e) => editar(i, e.target.value)}
                                            maxLength={40}
                                            aria-label={`Etapa ${i + 1}`}
                                            placeholder="Nombre de la etapa"
                                            className="h-10! flex-1"
                                        />
                                        <Button
                                            type="button"
                                            onClick={() => cambiar({ ...embudo, propias: embudo.propias.filter((_, j) => j !== i) })}
                                            disabled={embudo.propias.length === 1}
                                            aria-label={`Quitar la etapa ${i + 1}`}
                                            className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-9 shrink-0 place-items-center rounded-lg border-0 bg-transparent p-0! disabled:opacity-30"
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} size={16} className="size-4" aria-hidden />
                                        </Button>
                                    </li>
                                ))}
                            </ol>
                            {embudo.propias.length < MAX_ETAPAS && (
                                <Button
                                    type="button"
                                    onClick={() => cambiar({ ...embudo, propias: [...embudo.propias, ''] })}
                                    className="text-success hover:bg-success/8 mt-2 ml-6 h-9! gap-1.5 rounded-lg! border-0 bg-transparent px-2.5! text-[13px] font-semibold"
                                >
                                    <HugeiconsIcon icon={Add01Icon} size={15} className="size-[15px]" aria-hidden />
                                    Agregar etapa
                                </Button>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </RadioGroup>
    );
}

const TARJETAS = [3, 2, 1, 2, 1, 1, 1, 1];

/** Pantalla 5, a la derecha: el tablero de Ventas con las etapas elegidas como columnas. */
export function Tablero({ etapas }: { etapas: string[] }) {
    const quieto = useReducedMotion();
    const columnas = etapas.map((e, i) => ({ nombre: e.trim() || `Etapa ${i + 1}`, id: i }));

    return (
        <div className="absolute top-16 left-10 w-[620px] rounded-[22px] bg-white/55 p-1.5 shadow-[0_8px_24px_-12px_color-mix(in_oklab,var(--success)_45%,transparent)] ring-1 ring-white/70">
            <div className="h-[520px] rounded-[17px] bg-white px-5 pt-5">
                <p className="flex items-center gap-2 text-lg font-bold tracking-[-0.01em]">
                    <HugeiconsIcon icon={Target02Icon} size={20} className="text-success size-5" aria-hidden />
                    Ventas
                </p>
                <div className="mt-5 flex gap-3">
                    <AnimatePresence initial={false} mode="popLayout">
                        {columnas.map((c) => (
                            <motion.div
                                key={c.id}
                                layout={!quieto}
                                initial={{ opacity: 0, y: quieto ? 0 : 8 }}
                                animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                exit={{ opacity: 0, transition: SE_VA }}
                                className="bg-muted/50 w-[150px] shrink-0 rounded-2xl p-2"
                            >
                                <p className="flex items-center justify-between gap-2 px-1.5 pt-1 pb-2.5 text-[13px] font-semibold">
                                    <span className="truncate">{c.nombre}</span>
                                    <span className="text-muted-foreground text-xs tabular-nums">{TARJETAS[c.id]}</span>
                                </p>
                                <div className="grid gap-2">
                                    {Array.from({ length: TARJETAS[c.id] }, (_, j) => (
                                        <div key={j} className={cn('border-border rounded-xl border bg-white p-2.5')}>
                                            <span className="bg-muted block h-2 w-16 rounded-full" />
                                            <span className="bg-muted/70 mt-2 block h-1.5 w-20 rounded-full" />
                                        </div>
                                    ))}
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
