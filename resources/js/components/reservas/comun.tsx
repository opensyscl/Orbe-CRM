import { Badge } from '@/components/ui-hanami/badge';
import { Button } from '@/components/ui-hanami/button';
import { DatePicker } from '@/components/ui-hanami/date-picker';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui-hanami/dialog';
import { Input } from '@/components/ui-hanami/input';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui-hanami/popover';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Switch } from '@/components/ui-hanami/switch';
import { TimeInput } from '@/components/ui-hanami/time-input';
import { Clock01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent, type ReactNode } from 'react';

/** Lo que comparten Profesionales y Locales: la semana, las jornadas especiales y los campos de los editores. */

export type Dia = { dia: number; activo: boolean; desde: string; hasta: string };
export type Jornada = { id: number; fecha: string; atiende: boolean; desde: string | null; hasta: string | null; nota: string | null };

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** «2026-12-25» → «jueves 25 de diciembre», sin pasar por la zona horaria del navegador. */
export const fechaLarga = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
/** Lunes es 1 y domingo 7, como en `horario`. */
export const diaDeSemana = (iso: string) => ((new Date(`${iso}T12:00:00`).getDay() + 6) % 7) + 1;
export const hoyIso = () => new Date().toLocaleDateString('sv-SE');
export const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Un profesional atiende o no; un local abre o está cerrado; un servicio se reserva o no ese día. */
export type Sujeto = 'profesional' | 'local' | 'servicio';
const CERRADO: Record<Sujeto, string> = { profesional: 'No atiende', local: 'Cerrado', servicio: 'No se reserva' };

export function Icono({ icono, className }: { icono: IconSvgElement; className?: string }) {
    return <HugeiconsIcon icon={icono} size={16} strokeWidth={1.8} className={cn('size-4', className)} aria-hidden />;
}

/** «Lun a vie · 09:00 a 18:00», o «4 días a la semana» si cada día tiene su hora. */
export function resumen(horario: Dia[]): string {
    const dias = horario.filter((d) => d.activo);
    if (dias.length === 0) return 'Sin horario';
    const mismaHora = dias.every((d) => d.desde === dias[0].desde && d.hasta === dias[0].hasta);
    const seguidos = dias.every((d, i) => i === 0 || d.dia === dias[i - 1].dia + 1);
    const cuales =
        dias.length === 1
            ? CORTOS[dias[0].dia - 1]
            : seguidos
              ? `${CORTOS[dias[0].dia - 1]} a ${CORTOS[dias[dias.length - 1].dia - 1].toLowerCase()}`
              : `${dias.length} días`;
    return mismaHora ? `${cuales} · ${dias[0].desde} a ${dias[0].hasta}` : `${dias.length} días a la semana`;
}

export function Campo({ titulo, error, children, className }: { titulo: string; error?: string; children: ReactNode; className?: string }) {
    return (
        <label className={cn('flex min-w-0 flex-col gap-1.5 text-[13px] font-medium', className)}>
            {titulo}
            {children}
            {error && <span className="text-danger text-xs font-normal">{error}</span>}
        </label>
    );
}

/** Una opción con interruptor: el texto a la izquierda y, debajo, lo que se abre al prenderla. */
export function Opcion({
    titulo,
    detalle,
    checked,
    onChange,
    children,
}: {
    titulo: string;
    detalle: string;
    checked: boolean;
    onChange: (v: boolean) => void;
    children?: ReactNode;
}) {
    return (
        <div className="border-border rounded-2xl border">
            <Item size="sm" className="rounded-none">
                <ItemContent>
                    <ItemTitle>{titulo}</ItemTitle>
                    <ItemDescription>{detalle}</ItemDescription>
                </ItemContent>
                <ItemActions>
                    <Switch aria-label={titulo} checked={checked} onCheckedChange={(v: boolean) => onChange(v)} />
                </ItemActions>
            </Item>
            {checked && children && <div className="border-border grid gap-3 border-t px-4 py-3">{children}</div>}
        </div>
    );
}

/** La semana y las próximas jornadas especiales, sin salir de la lista. */
export function VerHorario({
    nombre,
    titulo,
    horario,
    jornadas,
    sujeto = 'profesional',
}: {
    nombre: string;
    titulo: string;
    horario: Dia[];
    jornadas: Jornada[];
    sujeto?: Sujeto;
}) {
    return (
        <Popover>
            <PopoverTrigger render={<Button variant="ghost" size="sm" aria-label={`Ver el horario de ${nombre}`} />}>
                <Icono icono={Clock01Icon} />
                <span className="hidden lg:inline">Ver horario</span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
                <PopoverTitle>{titulo}</PopoverTitle>
                <dl className="mt-3 grid gap-1.5 text-[13px]">
                    {horario.map((d) => (
                        <div key={d.dia} className="flex items-center justify-between gap-3">
                            <dt className={d.activo ? 'text-foreground' : 'text-muted-foreground'}>{DIAS[d.dia - 1]}</dt>
                            <dd className={cn('tabular-nums', d.activo ? 'text-foreground font-medium' : 'text-muted-foreground')}>
                                {d.activo ? `${d.desde} a ${d.hasta}` : CERRADO[sujeto]}
                            </dd>
                        </div>
                    ))}
                </dl>
                {jornadas.length > 0 && (
                    <div className="border-border mt-3 grid gap-1.5 border-t pt-3 text-[13px]">
                        <p className="text-muted-foreground text-xs">Jornadas especiales</p>
                        {jornadas.slice(0, 4).map((j) => (
                            <div key={j.id} className="flex items-center justify-between gap-3">
                                <span className="first-letter:uppercase">{fechaLarga(j.fecha)}</span>
                                <span className={cn('tabular-nums', j.atiende ? 'text-foreground font-medium' : 'text-muted-foreground')}>
                                    {j.atiende ? `${j.desde} a ${j.hasta}` : CERRADO[sujeto]}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}

/** Los 7 días con su interruptor y sus horas. */
export function Semana({
    horario,
    onChange,
    error,
    aviso,
    sujeto = 'profesional',
    limite,
}: {
    horario: Dia[];
    onChange: (horario: Dia[]) => void;
    error?: string;
    aviso: string;
    sujeto?: Sujeto;
    /** El horario del local: el del profesional no puede salirse de él (igual que Semana::dentroDe). */
    limite?: Dia[] | null;
}) {
    const delLocal = (d: Dia) => limite?.find((x) => x.dia === d.dia);
    const cerrado = (d: Dia) => !!limite && !delLocal(d)?.activo;
    const fuera = (d: Dia) => {
        const l = delLocal(d);
        return !!l?.activo && d.activo && (d.desde < l.desde || d.hasta > l.hasta);
    };
    const dia = (i: number, cambio: Partial<Dia>) => onChange(horario.map((d, j) => (j === i ? { ...d, ...cambio } : d)));
    const copiarATodos = () => {
        const base = horario.find((d) => d.activo && !cerrado(d)) ?? horario[0];
        onChange(horario.map((d) => (d.activo ? { ...d, desde: base.desde, hasta: base.hasta } : d)));
    };
    const verbo = sujeto === 'local' ? 'Abre' : sujeto === 'servicio' ? 'Se reserva' : 'Atiende';

    return (
        <div className="grid gap-3">
            <div className="flex items-end justify-between gap-3">
                <p className="text-muted-foreground text-[13px]">{aviso}</p>
                <Button type="button" variant="ghost" size="sm" onClick={copiarATodos}>
                    Usar la primera hora en todos
                </Button>
            </div>
            <ItemGroup className="border-border rounded-2xl border">
                {horario.map((d, i) => {
                    const local = delLocal(d);
                    const activo = d.activo && !cerrado(d);
                    return (
                        <div key={d.dia}>
                            {i > 0 && <ItemSeparator />}
                            <Item size="sm" className="min-h-12 rounded-none">
                                <ItemMedia>
                                    <Switch
                                        aria-label={`${verbo} el ${DIAS[d.dia - 1].toLowerCase()}`}
                                        checked={activo}
                                        disabled={cerrado(d)}
                                        onCheckedChange={(v: boolean) => dia(i, { activo: v })}
                                    />
                                </ItemMedia>
                                <ItemContent>
                                    <ItemTitle className={cn(!activo && 'text-muted-foreground font-normal')}>{DIAS[d.dia - 1]}</ItemTitle>
                                    {local?.activo && (
                                        <ItemDescription className={cn('tabular-nums', fuera(d) && 'text-warning')}>
                                            {fuera(d) ? 'Fuera del horario del local' : 'Local'}: {local.desde} a {local.hasta}
                                        </ItemDescription>
                                    )}
                                </ItemContent>
                                <ItemActions>
                                    {cerrado(d) ? (
                                        <span className="text-muted-foreground text-[13px]">Local cerrado</span>
                                    ) : activo ? (
                                        <>
                                            <TimeInput
                                                aria-label={`${DIAS[d.dia - 1]}, desde`}
                                                hourCycle={24}
                                                value={d.desde}
                                                onValueChange={(v) => v && dia(i, { desde: v.slice(0, 5) })}
                                            />
                                            <span className="text-muted-foreground text-[13px]">a</span>
                                            <TimeInput
                                                aria-label={`${DIAS[d.dia - 1]}, hasta`}
                                                hourCycle={24}
                                                value={d.hasta}
                                                onValueChange={(v) => v && dia(i, { hasta: v.slice(0, 5) })}
                                            />
                                        </>
                                    ) : (
                                        <span className="text-muted-foreground text-[13px]">{CERRADO[sujeto]}</span>
                                    )}
                                </ItemActions>
                            </Item>
                        </div>
                    );
                })}
            </ItemGroup>
            {error && <p className="text-danger text-xs">{error}</p>}
        </div>
    );
}

/** Un día puntual que no sigue la semana de siempre: con otras horas o cerrado. `url` es la de sus jornadas. */
export function Jornadas({
    nombre,
    descripcion,
    horario,
    jornadas,
    url,
    sujeto = 'profesional',
    onListo,
}: {
    nombre: string;
    descripcion: string;
    horario: Dia[];
    jornadas: Jornada[];
    url: string;
    sujeto?: Sujeto;
    onListo: () => void;
}) {
    const form = useForm({ fecha: '', atiende: true, desde: '09:00', hasta: '18:00', nota: '' });
    const errores = form.errors as Record<string, string | undefined>;
    const ya = jornadas.find((j) => j.fecha === form.data.fecha);
    const habitual = form.data.fecha ? horario.find((d) => d.dia === diaDeSemana(form.data.fecha)) : null;
    const local = sujeto === 'local';

    // Al elegir el día propone lo que ya tenía guardado o, si no, su horario de ese día de la semana.
    const elegir = (fecha: string) => {
        const guardada = jornadas.find((j) => j.fecha === fecha);
        const dia = horario.find((d) => d.dia === diaDeSemana(fecha));
        form.setData({
            fecha,
            atiende: guardada ? guardada.atiende : true,
            desde: guardada?.desde ?? (dia?.activo ? dia.desde : '09:00'),
            hasta: guardada?.hasta ?? (dia?.activo ? dia.hasta : '14:00'),
            nota: guardada?.nota ?? '',
        });
    };

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.post(url, { preserveScroll: true, onSuccess: () => form.reset() });
    };

    return (
        <form onSubmit={guardar} noValidate aria-label={`Jornada especial de ${nombre}`} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle>Jornada especial</DialogTitle>
                <DialogDescription>{descripcion}</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <ScrollArea className="-mx-5 mt-4 min-h-0 flex-1">
                <ScrollAreaViewport aria-label="Jornada especial" className="max-h-[min(560px,calc(100dvh-220px))]">
                    <ScrollAreaContent className="grid gap-4 px-5 pb-4">
                        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                            <span id="fecha-jornada">Día</span>
                            <DatePicker
                                aria-labelledby="fecha-jornada"
                                locale="es-CL"
                                min={hoyIso()}
                                value={form.data.fecha || null}
                                onValueChange={(v) => typeof v === 'string' && elegir(v)}
                            />
                            {errores.fecha ? (
                                <span className="text-danger text-xs font-normal">{errores.fecha}</span>
                            ) : (
                                habitual && (
                                    <span className="text-muted-foreground text-xs font-normal first-letter:uppercase">
                                        {fechaLarga(form.data.fecha)}: normalmente{' '}
                                        {habitual.activo
                                            ? `${local ? 'abre' : 'atiende'} de ${habitual.desde} a ${habitual.hasta}`
                                            : local
                                              ? 'está cerrado'
                                              : 'no atiende'}
                                        .{ya && ' Ya tiene una jornada especial: al guardar la reemplazas.'}
                                    </span>
                                )
                            )}
                        </div>

                        <Opcion
                            titulo={local ? 'Abre ese día' : 'Atiende ese día'}
                            detalle={
                                form.data.atiende
                                    ? 'Con estas horas en vez de las de siempre.'
                                    : local
                                      ? 'Ese día no se puede reservar en este local.'
                                      : 'Ese día no se le puede reservar.'
                            }
                            checked={form.data.atiende}
                            onChange={(v) => form.setData('atiende', v)}
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <TimeInput
                                    aria-label="Desde"
                                    hourCycle={24}
                                    value={form.data.desde}
                                    onValueChange={(v) => v && form.setData('desde', v.slice(0, 5))}
                                />
                                <span className="text-muted-foreground text-[13px]">a</span>
                                <TimeInput
                                    aria-label="Hasta"
                                    hourCycle={24}
                                    value={form.data.hasta}
                                    onValueChange={(v) => v && form.setData('hasta', v.slice(0, 5))}
                                />
                            </div>
                            {(errores.desde || errores.hasta) && <span className="text-danger text-xs">{errores.desde ?? errores.hasta}</span>}
                        </Opcion>

                        <Campo titulo="Motivo (opcional)" error={errores.nota}>
                            <Input
                                value={form.data.nota}
                                onChange={(e) => form.setData('nota', e.target.value)}
                                placeholder={form.data.atiende ? 'Apertura especial de Navidad' : local ? 'Inventario' : 'Vacaciones'}
                                maxLength={120}
                            />
                        </Campo>

                        {jornadas.length > 0 && (
                            <section aria-label="Próximas jornadas especiales" className="grid gap-2">
                                <h3 className="text-[13px] font-medium">Próximas jornadas especiales</h3>
                                <ItemGroup className="border-border rounded-2xl border">
                                    {jornadas.map((j, i) => (
                                        <div key={j.id}>
                                            {i > 0 && <ItemSeparator />}
                                            <Item size="sm" className="rounded-none">
                                                <ItemContent className="min-w-0">
                                                    <ItemTitle className="first-letter:uppercase">{fechaLarga(j.fecha)}</ItemTitle>
                                                    <ItemDescription className="truncate">
                                                        {[j.atiende ? `${j.desde} a ${j.hasta}` : CERRADO[sujeto], j.nota]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </ItemDescription>
                                                </ItemContent>
                                                <ItemActions>
                                                    <Badge variant={j.atiende ? 'info' : 'secondary'}>
                                                        {j.atiende ? (local ? 'Abre' : 'Atiende') : local ? 'Cerrado' : 'Libre'}
                                                    </Badge>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        aria-label={`Quitar la jornada del ${fechaLarga(j.fecha)}`}
                                                        onClick={() => router.delete(`${url}/${j.id}`, { preserveScroll: true })}
                                                    >
                                                        Quitar
                                                    </Button>
                                                </ItemActions>
                                            </Item>
                                        </div>
                                    ))}
                                </ItemGroup>
                            </section>
                        )}
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <DialogFooter className="border-border -mx-5 mt-0 border-t px-5 pt-4">
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cerrar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.fecha}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    {ya ? 'Reemplazar el día' : 'Guardar el día'}
                </Button>
            </DialogFooter>
        </form>
    );
}
