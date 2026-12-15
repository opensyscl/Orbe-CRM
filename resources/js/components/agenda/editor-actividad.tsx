import { Cancel01Icon, Delete02Icon, Tick02Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type Actividad, type TipoActividad } from '@/types/agenda';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { Input } from '@hanami/ui/input';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { claveDia, claveHora, COLOR_TIPO, horaLegible } from './calendario';

/** Qué se edita: una actividad que existe o un hueco nuevo (día y minutos de inicio y fin). */
export type Edicion = { ancla: DOMRect } & ({ actividad: Actividad } | { dia: string; inicio: number; fin: number });

const ANCHO = 360;

/** Al lado del hueco o la actividad, sin salirse de la ventana. */
function usePosicion(ancla: DOMRect, panel: React.RefObject<HTMLDivElement | null>) {
    const [pos, setPos] = useState({ left: -9999, top: 0 });
    useLayoutEffect(() => {
        const alto = panel.current?.offsetHeight ?? 420;
        const margen = 12;
        const derecha = ancla.right + margen + ANCHO <= window.innerWidth - margen;
        const left = derecha ? ancla.right + margen : Math.max(margen, ancla.left - margen - ANCHO);
        const top = Math.min(Math.max(margen, ancla.top - 24), window.innerHeight - alto - margen);
        setPos({ left, top });
    }, [ancla, panel]);
    return pos;
}

export function EditorActividad({
    edicion,
    tipos,
    onCerrar,
}: {
    edicion: Edicion;
    tipos: { value: TipoActividad; label: string }[];
    onCerrar: () => void;
}) {
    const existente = 'actividad' in edicion ? edicion.actividad : null;
    const inicio = existente ? new Date(existente.vence) : null;
    const fin = existente ? new Date(existente.termina) : null;

    const form = useForm({
        titulo: existente?.titulo ?? '',
        tipo: (existente?.tipo ?? 'llamada') as TipoActividad,
        notas: existente?.notas ?? '',
        dia: existente ? claveDia(inicio!) : 'dia' in edicion ? edicion.dia : '',
        inicio: existente ? claveHora(inicio!) : 'inicio' in edicion ? horaLegible(edicion.inicio) : '10:00',
        fin: existente ? claveHora(fin!) : 'fin' in edicion ? horaLegible(edicion.fin) : '10:30',
    });

    const panel = useRef<HTMLDivElement>(null);
    const pos = usePosicion(edicion.ancla, panel);

    useEffect(() => {
        const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
        const fuera = (e: PointerEvent) => {
            const t = e.target as Element;
            if (panel.current?.contains(t) || t.closest('[data-actividad], [role=listbox], [role=menu]')) return;
            onCerrar();
        };
        window.addEventListener('keydown', tecla);
        window.addEventListener('pointerdown', fuera, true);
        return () => {
            window.removeEventListener('keydown', tecla);
            window.removeEventListener('pointerdown', fuera, true);
        };
    }, [onCerrar]);

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            titulo: d.titulo.trim(),
            tipo: d.tipo,
            notas: d.notas.trim() || null,
            vence: `${d.dia}T${d.inicio}`,
            termina: `${d.dia}T${d.fin}`,
        }));
        const fin = { preserveScroll: true, preserveState: true, onSuccess: onCerrar };
        if (existente) form.patch(`/agenda/${existente.id}`, fin);
        else form.post('/agenda', fin);
    };

    const marcar = (hecha: boolean) => existente && router.patch(`/agenda/${existente.id}`, { hecha }, { preserveScroll: true, preserveState: true });
    const borrar = () =>
        existente &&
        window.confirm(`¿Borrar «${existente.titulo}»?`) &&
        router.delete(`/agenda/${existente.id}`, { preserveScroll: true, preserveState: true, onSuccess: onCerrar });

    // El backend valida vence y termina, que el formulario arma con día y horas.
    const errores = form.errors as Record<string, string | undefined>;
    const error = errores.titulo ?? errores.vence ?? errores.termina;

    return (
        <div
            ref={panel}
            role="dialog"
            aria-label={existente ? 'Editar actividad' : 'Agendar'}
            style={{ left: pos.left, top: pos.top, width: ANCHO }}
            className="border-border bg-card fixed z-50 max-w-[calc(100vw-24px)] rounded-3xl border p-5 shadow-[0_12px_40px_-12px_color-mix(in_oklab,var(--foreground)_25%,transparent)]"
        >
            <form onSubmit={guardar} noValidate className="grid gap-3">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold">{existente ? 'Actividad' : 'Agendar'}</h2>
                    <Button
                        type="button"
                        aria-label="Cerrar"
                        onClick={onCerrar}
                        className="text-muted-foreground hover:bg-accent grid size-8! place-items-center rounded-lg! border-0 bg-transparent p-0!"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={16} className="size-4" aria-hidden />
                    </Button>
                </div>

                <Input
                    aria-label="Título"
                    placeholder="Título de la actividad"
                    value={form.data.titulo}
                    onChange={(e) => form.setData('titulo', e.target.value)}
                    autoFocus
                    className="w-full"
                />
                <Input
                    aria-label="Día"
                    type="date"
                    value={form.data.dia}
                    onChange={(e) => form.setData('dia', e.target.value)}
                    className="w-full tabular-nums"
                />
                <div className="flex items-center gap-2">
                    <Input
                        aria-label="Empieza"
                        type="time"
                        step={900}
                        value={form.data.inicio}
                        onChange={(e) => form.setData('inicio', e.target.value)}
                        className="min-w-0 flex-1 tabular-nums"
                    />
                    <span aria-hidden className="text-muted-foreground">
                        →
                    </span>
                    <Input
                        aria-label="Termina"
                        type="time"
                        step={900}
                        value={form.data.fin}
                        onChange={(e) => form.setData('fin', e.target.value)}
                        className="min-w-0 flex-1 tabular-nums"
                    />
                </div>
                <Textarea
                    aria-label="Descripción"
                    placeholder="Agrega una descripción"
                    rows={2}
                    value={form.data.notas}
                    onChange={(e) => form.setData('notas', e.target.value)}
                    className="min-h-16 w-full resize-y"
                />

                <div role="group" aria-label="Tipo" className="flex flex-wrap gap-1.5">
                    {tipos.map((t) => {
                        const activo = form.data.tipo === t.value;
                        return (
                            <button
                                key={t.value}
                                type="button"
                                aria-pressed={activo}
                                onClick={() => form.setData('tipo', t.value)}
                                className={cn(
                                    'flex h-7! items-center gap-1.5 rounded-full! border! px-2.5! text-xs shadow-none! transition-colors',
                                    activo
                                        ? cn(COLOR_TIPO[t.value].borde, COLOR_TIPO[t.value].fondo, 'font-semibold')
                                        : 'border-border! hover:bg-muted bg-transparent!',
                                )}
                            >
                                <span aria-hidden className={cn('size-2 rounded-full', COLOR_TIPO[t.value].punto)} />
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                {existente && (existente.negocio || existente.contacto) && (
                    <p className="text-muted-foreground text-xs">
                        {existente.negocio ? (
                            <>
                                Negocio:{' '}
                                <Link href={`/ventas/${existente.negocio.id}`} className="text-foreground underline-offset-2 hover:underline">
                                    {existente.negocio.titulo}
                                </Link>
                            </>
                        ) : (
                            existente.contacto && (
                                <>
                                    Contacto:{' '}
                                    <Link href={`/contactos/${existente.contacto.id}`} className="text-foreground underline-offset-2 hover:underline">
                                        {existente.contacto.nombre}
                                    </Link>
                                </>
                            )
                        )}
                        {existente.responsable && <> · {existente.responsable.nombre}</>}
                    </p>
                )}

                {error && (
                    <p role="alert" className="text-danger text-xs">
                        {error}
                    </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                    {existente && (
                        <>
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                                <Checkbox
                                    checked={existente.hecha !== null}
                                    onCheckedChange={(v) => marcar(v === true)}
                                    className="border-input data-checked:border-primary data-checked:bg-primary text-primary-foreground grid size-[18px]! min-w-0! place-items-center rounded-full! border p-0!"
                                >
                                    <CheckboxIndicator>
                                        <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={3} aria-hidden="true" />
                                    </CheckboxIndicator>
                                </Checkbox>
                                Hecha
                            </label>
                            <Button
                                type="button"
                                aria-label={`Borrar «${existente.titulo}»`}
                                data-agent-confirm={`¿Borrar «${existente.titulo}»?`}
                                onClick={borrar}
                                className="text-muted-foreground hover:text-danger hover:bg-danger/10 grid size-8! place-items-center rounded-lg! border-0 bg-transparent p-0!"
                            >
                                <HugeiconsIcon icon={Delete02Icon} size={15} className="size-[15px]" aria-hidden />
                            </Button>
                        </>
                    )}
                    <div className="ml-auto flex gap-2">
                        <Button type="button" onClick={onCerrar} className="h-9! border-0 bg-transparent px-3! text-[13px]">
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            data-variant="solid"
                            disabled={form.processing || !form.data.titulo.trim()}
                            className="h-9! gap-1.5! px-4! text-[13px]"
                        >
                            {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Guardar
                        </Button>
                    </div>
                </div>
            </form>
        </div>
    );
}
