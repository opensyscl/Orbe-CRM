import { dibujoDeContacto } from '@/components/bandeja/avatar';
import { iniciales } from '@/components/bandeja/util';
import { Campo, hoyIso, Icono } from '@/components/reservas/comun';
import { minutos, pesos } from '@/components/reservas/servicio';
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteList } from '@/components/ui-hanami/autocomplete';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui-hanami/avatar';
import { Badge } from '@/components/ui-hanami/badge';
import { Button } from '@/components/ui-hanami/button';
import { DatePicker } from '@/components/ui-hanami/date-picker';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui-hanami/dialog';
import { Input } from '@/components/ui-hanami/input';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import { Textarea } from '@/components/ui-hanami/textarea';
import { CheckmarkCircle02Icon, Delete02Icon, UnavailableIcon, UserIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type Actividad, type EstadoCita, type ReservasAgenda } from '@/types/agenda';
import { Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { claveDia, claveHora } from './calendario';

type Hora = { hora: string; profesional_id: number | null; cupos: number | null };
export type Cliente = { id: number; nombre: string; detalle: string | null };

export const ESTADOS: Record<EstadoCita, { texto: string; variante: 'secondary' | 'success' | 'destructive' | 'warning' }> = {
    reservada: { texto: 'Reservada', variante: 'secondary' },
    confirmada: { texto: 'Confirmada', variante: 'success' },
    cancelada: { texto: 'Cancelada', variante: 'destructive' },
    no_vino: { texto: 'No vino', variante: 'warning' },
};

/** Las horas libres que calcula el Agendador para ese servicio, profesional y día. */
function useHoras(servicio: string, profesional: string, fecha: string, ignorar?: number) {
    const [horas, setHoras] = useState<Hora[] | null>(null);
    useEffect(() => {
        if (!servicio || !fecha) {
            setHoras(null);
            return;
        }
        const control = new AbortController();
        const q = new URLSearchParams({ servicio_id: servicio, fecha });
        if (profesional !== 'cualquiera') q.set('profesional_id', profesional);
        if (ignorar) q.set('ignorar', String(ignorar));
        setHoras(null);
        fetch(`/agenda/citas/horas?${q}`, { headers: { Accept: 'application/json' }, signal: control.signal })
            .then((r) => (r.ok ? r.json() : { horas: [] }))
            .then((d: { horas: Hora[] }) => setHoras(d.horas))
            .catch(() => {});
        return () => control.abort();
    }, [servicio, profesional, fecha, ignorar]);
    return horas;
}

/** Los clientes que calzan con lo escrito, con una espera corta para no preguntar en cada tecla. */
export function useClientes(texto: string) {
    const [lista, setLista] = useState<Cliente[]>([]);
    const [buscando, setBuscando] = useState(false);
    useEffect(() => {
        const q = texto.trim();
        if (q.length < 2) {
            setLista([]);
            return;
        }
        const control = new AbortController();
        const espera = setTimeout(() => {
            setBuscando(true);
            fetch(`/agenda/citas/clientes?q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' }, signal: control.signal })
                .then((r) => (r.ok ? r.json() : []))
                .then((l: Cliente[]) => setLista(l))
                .catch(() => {})
                .finally(() => setBuscando(false));
        }, 250);
        return () => {
            clearTimeout(espera);
            control.abort();
        };
    }, [texto]);
    return { lista, buscando };
}

/** Día, profesional y hora: lo que se elige al agendar y al reprogramar. */
function Cuando({
    reservas,
    servicio,
    profesional,
    fecha,
    hora,
    ignorar,
    error,
    onProfesional,
    onFecha,
    onHora,
}: {
    reservas: ReservasAgenda;
    servicio: string;
    profesional: string;
    fecha: string;
    hora: string;
    ignorar?: number;
    error?: string;
    onProfesional: (v: string) => void;
    onFecha: (v: string) => void;
    onHora: (v: string) => void;
}) {
    const s = reservas.servicios.find((x) => String(x.id) === servicio);
    const quienes = reservas.profesionales.filter((p) => s?.profesionales.includes(p.id));
    const horas = useHoras(servicio, s?.tipo === 'paquete' ? 'cualquiera' : profesional, fecha, ignorar);
    const nombre = (v: string) =>
        v === 'cualquiera' ? 'Cualquiera que esté libre' : (reservas.profesionales.find((p) => String(p.id) === v)?.nombre ?? '');
    const manana = horas?.filter((h) => h.hora < '13:00') ?? [];
    const tarde = horas?.filter((h) => h.hora >= '13:00') ?? [];

    return (
        <>
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                    <span id="fecha-cita">Día</span>
                    <DatePicker
                        aria-labelledby="fecha-cita"
                        locale="es-CL"
                        min={hoyIso()}
                        value={fecha || null}
                        onValueChange={(v) => typeof v === 'string' && onFecha(v)}
                    />
                </div>
                {s?.tipo !== 'paquete' && (
                    <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                        <span id="profesional-cita">Con quién</span>
                        <Select value={profesional} onValueChange={(v) => v && onProfesional(String(v))} disabled={!s}>
                            <SelectTrigger aria-labelledby="profesional-cita" className="w-full">
                                <SelectValue>{nombre(profesional)}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="cualquiera">Cualquiera que esté libre</SelectItem>
                                {quienes.map((p) => (
                                    <SelectItem key={p.id} value={String(p.id)}>
                                        {p.nombre}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>
            <section aria-label="Horas libres" className="grid gap-2">
                <span className="text-[13px] font-medium">Hora</span>
                {!s ? (
                    <p className="text-muted-foreground text-[13px]">Elige primero el servicio.</p>
                ) : horas === null ? (
                    <p className="text-muted-foreground flex items-center gap-2 text-[13px]">
                        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
                        Buscando horas libres…
                    </p>
                ) : horas.length === 0 ? (
                    <p className="border-border text-muted-foreground rounded-2xl border border-dashed px-4 py-4 text-center text-[13px]">
                        No quedan horas libres este día. Prueba otro día{s.tipo !== 'paquete' && profesional !== 'cualquiera' && ' u otra persona'}.
                    </p>
                ) : (
                    [
                        ['Mañana', manana],
                        ['Tarde', tarde],
                    ].map(
                        ([titulo, lista]) =>
                            (lista as Hora[]).length > 0 && (
                                <div key={titulo as string} className="grid gap-1.5">
                                    <span className="text-muted-foreground text-xs">{titulo as string}</span>
                                    <div
                                        role="group"
                                        aria-label={`Horas de la ${(titulo as string).toLowerCase()}`}
                                        className="flex flex-wrap gap-1.5"
                                    >
                                        {(lista as Hora[]).map((h) => (
                                            <Button
                                                key={h.hora}
                                                type="button"
                                                size="sm"
                                                variant={hora === h.hora ? 'primary' : 'default'}
                                                aria-pressed={hora === h.hora}
                                                aria-label={`A las ${h.hora}`}
                                                className="tabular-nums"
                                                onClick={() => onHora(h.hora)}
                                            >
                                                {h.hora}
                                                {h.cupos !== null && <span className="opacity-70">· {h.cupos} cupos</span>}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            ),
                    )
                )}
                {error && <span className="text-danger text-xs">{error}</span>}
            </section>
        </>
    );
}

/** Agendar una cita nueva: servicio, cliente, día y una de las horas libres. */
export function NuevaCita({ reservas, dia, onListo }: { reservas: ReservasAgenda; dia: string; onListo: () => void }) {
    const form = useForm({
        servicio_id: '',
        profesional_id: 'cualquiera',
        fecha: dia < hoyIso() ? hoyIso() : dia,
        hora: '',
        cliente: '',
        telefono: '',
        notas: '',
    });
    const { lista, buscando } = useClientes(form.data.cliente);
    // Lo escrito calza justo con uno de la lista: es ese; si no, se crea al agendar.
    const elegido = lista.find((c) => c.nombre === form.data.cliente.trim()) ?? null;
    const s = reservas.servicios.find((x) => String(x.id) === form.data.servicio_id);
    const errores = form.errors as Record<string, string | undefined>;
    const nombres = useMemo(() => lista.map((c) => c.nombre), [lista]);

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            servicio_id: Number(d.servicio_id),
            profesional_id: d.profesional_id === 'cualquiera' || s?.tipo === 'paquete' ? null : Number(d.profesional_id),
            fecha: d.fecha,
            hora: d.hora,
            contacto_id: elegido?.id ?? null,
            contacto_nuevo: elegido ? null : d.cliente.trim(),
            telefono: elegido ? null : d.telefono.trim() || null,
            notas: d.notas.trim() || null,
        }));
        form.post('/agenda/citas', { preserveScroll: true, preserveState: true, onSuccess: onListo });
    };

    return (
        <form onSubmit={guardar} noValidate aria-label="Nueva cita" className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle>Nueva cita</DialogTitle>
                <DialogDescription>Solo se ofrecen las horas en que se puede: horario, citas, descansos, cupos y recursos.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <ScrollArea className="-mx-5 mt-4 min-h-0 flex-1">
                <ScrollAreaViewport aria-label="Datos de la cita" className="max-h-[min(600px,calc(100dvh-220px))]">
                    <ScrollAreaContent className="grid gap-4 px-5 pb-4">
                        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                            <span id="servicio-cita">Servicio</span>
                            <Select
                                value={form.data.servicio_id || null}
                                onValueChange={(v) =>
                                    v && form.setData((d) => ({ ...d, servicio_id: String(v), profesional_id: 'cualquiera', hora: '' }))
                                }
                            >
                                <SelectTrigger aria-labelledby="servicio-cita" className="w-full">
                                    <SelectValue placeholder="Elige el servicio">{s?.nombre}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {reservas.servicios.map((x) => (
                                        <SelectItem key={x.id} value={String(x.id)}>
                                            {x.nombre}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {s ? (
                                <span className="text-muted-foreground text-xs font-normal tabular-nums">
                                    {minutos(s.duracion)} · {s.precio ? pesos(s.precio) : 'Gratis'}
                                    {s.tipo === 'sesiones' && ` · pack de ${s.sesiones} sesiones`}
                                    {s.tipo === 'clase' && ` · clase de ${s.capacidad} cupos`}
                                    {s.tipo === 'paquete' && ' · paquete: cada servicio con quien esté libre'}
                                </span>
                            ) : (
                                reservas.servicios.length === 0 && (
                                    <span className="text-muted-foreground text-xs font-normal">
                                        No tienes servicios activos.{' '}
                                        <Link href="/reservas/servicios" className="text-foreground underline">
                                            Créalos en Servicios
                                        </Link>
                                        .
                                    </span>
                                )
                            )}
                            {errores.servicio_id && <span className="text-danger text-xs font-normal">{errores.servicio_id}</span>}
                        </div>

                        <Cuando
                            reservas={reservas}
                            servicio={form.data.servicio_id}
                            profesional={form.data.profesional_id}
                            fecha={form.data.fecha}
                            hora={form.data.hora}
                            error={errores.hora}
                            onProfesional={(v) => form.setData((d) => ({ ...d, profesional_id: v, hora: '' }))}
                            onFecha={(v) => form.setData((d) => ({ ...d, fecha: v, hora: '' }))}
                            onHora={(v) => form.setData('hora', v)}
                        />

                        <Campo titulo="Cliente" error={errores.contacto_nuevo ?? errores.contacto_id}>
                            <Autocomplete
                                value={form.data.cliente}
                                onValueChange={(v: string) => form.setData('cliente', v)}
                                items={nombres}
                                filter={false}
                                presentation="popover"
                                status={buscando ? 'loading' : 'idle'}
                            >
                                <AutocompleteInput placeholder="Busca por nombre, teléfono o correo" maxLength={120} autoComplete="off" />
                                <AutocompleteContent>
                                    <AutocompleteEmpty>{buscando ? 'Buscando…' : 'Nadie con ese nombre: se crea al agendar.'}</AutocompleteEmpty>
                                    <AutocompleteList />
                                </AutocompleteContent>
                            </Autocomplete>
                            {form.data.cliente.trim() && (
                                <span className="text-muted-foreground flex items-center gap-1.5 text-xs font-normal">
                                    <Icono icono={UserIcon} className="size-3.5" />
                                    {elegido
                                        ? `Cliente: ${elegido.nombre}${elegido.detalle ? ` · ${elegido.detalle}` : ''}`
                                        : 'Cliente nuevo: queda en Contactos.'}
                                </span>
                            )}
                        </Campo>
                        {form.data.cliente.trim() && !elegido && (
                            <Campo titulo="Teléfono del cliente nuevo" error={errores.telefono}>
                                <Input
                                    type="tel"
                                    value={form.data.telefono}
                                    onChange={(e) => form.setData('telefono', e.target.value)}
                                    placeholder="+56 9 1234 5678"
                                    maxLength={40}
                                />
                            </Campo>
                        )}
                        <Campo titulo="Notas" error={errores.notas}>
                            <Textarea
                                value={form.data.notas}
                                onChange={(e) => form.setData('notas', e.target.value)}
                                placeholder="Algo que deba saber quien atiende"
                                rows={2}
                                maxLength={2000}
                            />
                        </Campo>
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <DialogFooter className="border-border -mx-5 mt-0 border-t px-5 pt-4">
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button
                    type="submit"
                    variant="primary"
                    disabled={form.processing || !form.data.servicio_id || !form.data.hora || !form.data.cliente.trim()}
                >
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    Agendar
                </Button>
            </DialogFooter>
        </form>
    );
}

/** Una cita que ya existe: en qué va, reprogramarla o borrarla. */
export function VerCita({ cita, reservas, onListo }: { cita: Actividad; reservas: ReservasAgenda | null; onListo: () => void }) {
    const datos = cita.cita!;
    const inicio = new Date(cita.vence);
    const [moviendo, setMoviendo] = useState(false);
    const form = useForm({
        fecha: claveDia(inicio),
        hora: '',
        profesional_id: datos.profesional ? String(datos.profesional.id) : 'cualquiera',
    });
    const errores = form.errors as Record<string, string | undefined>;
    const opciones = { preserveScroll: true, preserveState: true };
    const estado = (e: EstadoCita) => router.patch(`/agenda/citas/${cita.id}`, { estado: e }, opciones);
    const confirmar = `¿Borrar la cita de ${cita.contacto?.nombre ?? 'este cliente'}?${datos.paquete ? ' Sale el paquete entero.' : ''} No se puede deshacer.`;
    const borrar = () => window.confirm(confirmar) && router.delete(`/agenda/${cita.id}`, { ...opciones, onSuccess: onListo });
    const mover = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, profesional_id: d.profesional_id === 'cualquiera' ? null : Number(d.profesional_id) }));
        form.patch(`/agenda/citas/${cita.id}`, { ...opciones, onSuccess: onListo });
    };
    const servicioId = datos.servicio ? String(reservas?.servicios.find((s) => s.nombre === datos.paquete)?.id ?? datos.servicio.id) : '';
    const fecha = inicio.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });

    return (
        <form onSubmit={mover} noValidate aria-label={`Cita de ${cita.contacto?.nombre ?? 'cliente'}`} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                    {datos.servicio?.nombre ?? 'Servicio eliminado'}
                    <Badge variant={ESTADOS[datos.estado].variante}>{ESTADOS[datos.estado].texto}</Badge>
                </DialogTitle>
                <DialogDescription className="first-letter:uppercase">
                    {fecha}, {claveHora(inicio)} a {claveHora(new Date(cita.termina))}
                    {datos.paquete && ` · parte de ${datos.paquete}`}
                </DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <ScrollArea className="-mx-5 mt-4 min-h-0 flex-1">
                <ScrollAreaViewport aria-label="Detalle de la cita" className="max-h-[min(600px,calc(100dvh-220px))]">
                    <ScrollAreaContent className="grid gap-4 px-5 pb-4">
                        <dl className="border-border grid gap-3 rounded-2xl border px-4 py-3 text-[13px]">
                            <div className="flex items-center justify-between gap-3">
                                <dt className="text-muted-foreground">Cliente</dt>
                                <dd className="font-medium">
                                    {cita.contacto ? (
                                        <Link href={`/contactos/${cita.contacto.id}`} className="underline-offset-2 hover:underline">
                                            {cita.contacto.nombre}
                                        </Link>
                                    ) : (
                                        'Sin cliente'
                                    )}
                                </dd>
                            </div>
                            {datos.profesional && (
                                <div className="flex items-center justify-between gap-3">
                                    <dt className="text-muted-foreground">Con</dt>
                                    <dd className="flex items-center gap-2 font-medium">
                                        <Avatar size="sm">
                                            <AvatarImage src={datos.profesional.foto ?? dibujoDeContacto(datos.profesional.id)} alt="" />
                                            <AvatarFallback>{iniciales(datos.profesional.nombre)}</AvatarFallback>
                                        </Avatar>
                                        {datos.profesional.nombre}
                                    </dd>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-3">
                                <dt className="text-muted-foreground">Precio</dt>
                                <dd className="font-medium tabular-nums">
                                    {datos.precio ? pesos(datos.precio) : datos.sesion && datos.sesion > 1 ? 'Incluida en el pack' : 'Gratis'}
                                </dd>
                            </div>
                            {datos.sesion && datos.servicio?.sesiones && (
                                <div className="flex items-center justify-between gap-3">
                                    <dt className="text-muted-foreground">Sesión</dt>
                                    <dd className="font-medium tabular-nums">
                                        {datos.sesion} de {datos.servicio.sesiones}
                                    </dd>
                                </div>
                            )}
                            {cita.notas && <p className="text-muted-foreground border-border border-t pt-3 whitespace-pre-line">{cita.notas}</p>}
                        </dl>

                        <div role="group" aria-label="En qué va" className="flex flex-wrap gap-1.5">
                            {datos.estado !== 'confirmada' && (
                                <Button type="button" size="sm" onClick={() => estado('confirmada')}>
                                    <Icono icono={CheckmarkCircle02Icon} />
                                    Confirmar
                                </Button>
                            )}
                            {datos.estado !== 'no_vino' && inicio < new Date() && (
                                <Button type="button" size="sm" onClick={() => estado('no_vino')}>
                                    No vino
                                </Button>
                            )}
                            {datos.estado === 'cancelada' ? (
                                <Button type="button" size="sm" onClick={() => estado('reservada')}>
                                    Volver a reservar
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    size="sm"
                                    className="text-danger"
                                    data-agent-confirm={`¿Cancelar la cita de ${cita.contacto?.nombre ?? 'este cliente'}?`}
                                    onClick={() =>
                                        window.confirm(`¿Cancelar la cita de ${cita.contacto?.nombre ?? 'este cliente'}?`) && estado('cancelada')
                                    }
                                >
                                    <Icono icono={UnavailableIcon} />
                                    Cancelar cita
                                </Button>
                            )}
                            {reservas && datos.servicio && !moviendo && (
                                <Button type="button" size="sm" onClick={() => setMoviendo(true)}>
                                    Reprogramar
                                </Button>
                            )}
                        </div>

                        {moviendo && reservas && (
                            <section aria-label="Reprogramar" className={cn('border-border grid gap-4 rounded-2xl border px-4 py-4')}>
                                <span className="text-[13px] font-medium">Reprogramar</span>
                                <Cuando
                                    reservas={reservas}
                                    servicio={servicioId}
                                    profesional={form.data.profesional_id}
                                    fecha={form.data.fecha}
                                    hora={form.data.hora}
                                    ignorar={cita.id}
                                    error={errores.hora}
                                    onProfesional={(v) => form.setData((d) => ({ ...d, profesional_id: v, hora: '' }))}
                                    onFecha={(v) => form.setData((d) => ({ ...d, fecha: v, hora: '' }))}
                                    onHora={(v) => form.setData('hora', v)}
                                />
                            </section>
                        )}
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <DialogFooter className="border-border -mx-5 mt-0 border-t px-5 pt-4">
                <Button
                    type="button"
                    variant="ghost"
                    className="text-danger mr-auto"
                    aria-label={`Borrar la cita de ${cita.contacto?.nombre ?? 'este cliente'}`}
                    data-agent-confirm={confirmar}
                    onClick={borrar}
                >
                    <Icono icono={Delete02Icon} />
                    Borrar
                </Button>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cerrar
                </Button>
                {moviendo && (
                    <Button type="submit" variant="primary" disabled={form.processing || !form.data.hora}>
                        {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                        Mover cita
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
}
