import { Delete02Icon, Tick02Icon } from '@/lib/iconos';
import { FILA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type Actividad } from '@/types/agenda';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { type FormEvent } from 'react';

const opciones = { preserveScroll: true, preserveState: true };

const inicioDelDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const DIA = 86400000;

/** «Hoy 15:00», «Mañana 10:00», «vie 19 dic 09:30». */
export function cuando(iso: string, ahora = new Date()) {
    const fecha = new Date(iso);
    const dias = Math.round((inicioDelDia(fecha).getTime() - inicioDelDia(ahora).getTime()) / DIA);
    const hora = fecha.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
    if (dias === 0) return `Hoy ${hora}`;
    if (dias === 1) return `Mañana ${hora}`;
    if (dias === -1) return `Ayer ${hora}`;
    const dia = fecha.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
    return `${dia} ${hora}`;
}

/** En qué grupo de la agenda cae: atrasada, hoy, mañana o más adelante. */
export function grupoDe(iso: string, ahora = new Date()): 'atrasadas' | 'hoy' | 'manana' | 'despues' {
    const fecha = new Date(iso);
    if (fecha < ahora) return 'atrasadas';
    const dias = Math.round((inicioDelDia(fecha).getTime() - inicioDelDia(ahora).getTime()) / DIA);
    return dias === 0 ? 'hoy' : dias === 1 ? 'manana' : 'despues';
}

const dos = (n: number) => String(n).padStart(2, '0');

/** «2026-12-15», en la hora del navegador. */
export const claveDia = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** «10:00», en la hora del navegador. */
export const claveHora = (d: Date) => `${dos(d.getHours())}:${dos(d.getMinutes())}`;

/** Para el valor de un <input type="datetime-local">: ese día (o mañana) a las 10:00. */
function diaALas10(dia?: string) {
    return `${dia ?? claveDia(new Date(Date.now() + DIA))}T10:00`;
}

export function FilaActividad({
    actividad,
    mostrarNegocio = true,
    mostrarResponsable = false,
}: {
    actividad: Actividad;
    mostrarNegocio?: boolean;
    mostrarResponsable?: boolean;
}) {
    const hecha = actividad.hecha !== null;
    const atrasada = !hecha && new Date(actividad.vence) < new Date();

    return (
        <motion.li layout="position" {...FILA} className="group flex items-start gap-3 py-2">
            <Checkbox
                aria-label={hecha ? `Marcar «${actividad.titulo}» como pendiente` : `Marcar «${actividad.titulo}» como hecha`}
                checked={hecha}
                onCheckedChange={(marcado) => router.patch(`/agenda/${actividad.id}`, { hecha: marcado === true }, opciones)}
                className="border-input data-checked:border-primary data-checked:bg-primary text-primary-foreground mt-0.5 grid size-[18px]! min-w-0! shrink-0 place-items-center rounded-full! border p-0!"
            >
                <CheckboxIndicator>
                    <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={3} aria-hidden="true" />
                </CheckboxIndicator>
            </Checkbox>
            <div className="grid min-w-0 flex-1 gap-0.5">
                <span className={cn('text-sm', hecha && 'text-muted-foreground line-through')}>{actividad.titulo}</span>
                <span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-x-2 text-xs">
                    <span className={cn(atrasada && 'text-danger')}>{cuando(actividad.vence)}</span>
                    {mostrarNegocio && actividad.negocio && (
                        <Link href={`/ventas/${actividad.negocio.id}`} className="hover:text-foreground truncate underline-offset-2 hover:underline">
                            {actividad.negocio.titulo}
                        </Link>
                    )}
                    {mostrarNegocio && !actividad.negocio && actividad.contacto && (
                        <Link
                            href={`/contactos/${actividad.contacto.id}`}
                            className="hover:text-foreground truncate underline-offset-2 hover:underline"
                        >
                            {actividad.contacto.nombre}
                        </Link>
                    )}
                    {mostrarResponsable && <span>{actividad.responsable?.nombre ?? 'Sin responsable'}</span>}
                </span>
            </div>
            <Button
                aria-label={`Borrar «${actividad.titulo}»`}
                data-agent-confirm={`¿Borrar «${actividad.titulo}»?`}
                onClick={() => router.delete(`/agenda/${actividad.id}`, opciones)}
                className="text-muted-foreground hover:text-danger hover:bg-danger/10 grid size-7! shrink-0 place-items-center rounded-lg! border-0 bg-transparent p-0! opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
            >
                <HugeiconsIcon icon={Delete02Icon} size={14} className="size-3.5" aria-hidden />
            </Button>
        </motion.li>
    );
}

/** Una línea para agendar: qué y cuándo. Con negocio o contacto, queda ligada a ellos. */
export function NuevaActividad({ negocioId, contactoId, dia }: { negocioId?: number; contactoId?: number; dia?: string }) {
    const form = useForm({ titulo: '', vence: diaALas10(dia), negocio_id: negocioId ?? null, contacto_id: contactoId ?? null });

    const agendar = (e: FormEvent) => {
        e.preventDefault();
        form.post('/agenda', { ...opciones, onSuccess: () => form.reset('titulo') });
    };

    return (
        <form onSubmit={agendar} noValidate aria-label="Agendar actividad" className="grid gap-2">
            <div className="flex flex-wrap gap-2">
                <Input
                    aria-label="Qué hay que hacer"
                    placeholder="Llamar para confirmar la fecha"
                    value={form.data.titulo}
                    onChange={(e) => form.setData('titulo', e.target.value)}
                    className="h-9! min-w-0 flex-[1_1_200px]"
                />
                <Input
                    aria-label="Cuándo"
                    type="datetime-local"
                    value={form.data.vence}
                    onChange={(e) => form.setData('vence', e.target.value)}
                    className="h-9! w-[200px] flex-none tabular-nums"
                />
                <Button
                    type="submit"
                    data-variant="solid"
                    disabled={form.processing || !form.data.titulo.trim()}
                    className="h-9! gap-1.5! px-4! text-[13px]"
                >
                    {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Agendar
                </Button>
            </div>
            {(form.errors.titulo || form.errors.vence) && (
                <p role="alert" className="text-danger text-xs">
                    {form.errors.titulo ?? form.errors.vence}
                </p>
            )}
        </form>
    );
}
