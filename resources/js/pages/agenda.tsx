import { FilaActividad, grupoDe, NuevaActividad } from '@/components/agenda/actividades';
import { claveDia, COLOR_TIPO, lunesDe, sumarDias, titulo } from '@/components/agenda/calendario';
import { HorarioAgente, PanelGoogle } from '@/components/agenda/conexiones';
import { EditorActividad, type Edicion } from '@/components/agenda/editor-actividad';
import { NuevaCita, VerCita } from '@/components/agenda/editor-cita';
import { MiniCalendario } from '@/components/agenda/mini-calendario';
import { VistaHoras } from '@/components/agenda/vista-horas';
import { VistaMes } from '@/components/agenda/vista-mes';
import { HanamiZona } from '@/components/hanami-zona';
import { Dialog, DialogBackdrop, DialogContent } from '@/components/ui-hanami/dialog';
import { ZonaScroll } from '@/components/zona-scroll';
import { useAgendaEnVivo } from '@/hooks/use-agenda-en-vivo';
import AppLayout from '@/layouts/app-layout';
import { ArrowLeft01Icon, ArrowRight01Icon, Tick02Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type Actividad, type AgendaProps, type TipoActividad, type VistaAgenda } from '@/types/agenda';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, router, usePage } from '@inertiajs/react';
import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

const GRUPOS = [
    { id: 'atrasadas', titulo: 'Atrasadas' },
    { id: 'hoy', titulo: 'Hoy' },
    { id: 'manana', titulo: 'Mañana' },
    { id: 'despues', titulo: 'Más adelante' },
] as const;

const CLAVE_TIPOS = 'agenda:tipos-ocultos';

export default function Agenda({ todos, vista, fecha, calendario, pendientes, hechas, tipos, google, horario, reservas }: AgendaProps) {
    const { auth } = usePage<SharedData>().props;
    useAgendaEnVivo(auth.user.id);
    const [edicion, setEdicionReal] = useState<Edicion | null>(null);
    // Un evento de Google no se edita aquí: se abre en Google.
    const setEdicion = useCallback((e: Edicion | null) => {
        if (e && 'actividad' in e && e.actividad.google !== undefined) {
            if (e.actividad.google) window.open(e.actividad.google, '_blank', 'noopener');
            return;
        }
        setEdicionReal(e);
    }, []);
    const cerrar = useCallback(() => setEdicionReal(null), []);
    // Las citas se abren en su propio editor; las agenda el Agendador, no el editor de actividades.
    const [nuevaCita, setNuevaCita] = useState(false);
    const abierta = edicion && 'actividad' in edicion && edicion.actividad.cita ? edicion.actividad : null;
    // La versión fresca del servidor: tras confirmar o mover, el diálogo muestra lo nuevo.
    const cita = abierta ? (calendario.find((a) => a.id === abierta.id) ?? abierta) : null;
    const tiposEditables = useMemo(() => tipos.filter((t) => t.value !== 'cita'), [tipos]);

    // Tipos que el usuario escondió en el filtro; se recuerdan en este navegador.
    const [ocultos, setOcultos] = useState<TipoActividad[]>([]);
    useEffect(() => {
        setOcultos(JSON.parse(localStorage.getItem(CLAVE_TIPOS) ?? '[]') as TipoActividad[]);
    }, []);
    const alternar = (t: TipoActividad) => {
        const nuevos = ocultos.includes(t) ? ocultos.filter((x) => x !== t) : [...ocultos, t];
        setOcultos(nuevos);
        localStorage.setItem(CLAVE_TIPOS, JSON.stringify(nuevos));
    };
    const visibles = useMemo(() => {
        // Los eventos de Google entran como bloques de sólo lectura; los de todo el día, sólo en el mes.
        const deGoogle: Actividad[] = google.eventos
            .filter((e) => vista === 'mes' || !e.todoElDia)
            .map((e, i) => ({
                id: -(i + 1),
                titulo: e.titulo,
                tipo: 'reunion',
                notas: null,
                vence: e.vence,
                termina: e.termina,
                hecha: null,
                negocio: null,
                contacto: null,
                responsable: null,
                google: e.enlace,
            }));
        return [...calendario.filter((a) => !ocultos.includes(a.tipo)), ...deGoogle];
    }, [calendario, ocultos, google.eventos, vista]);

    const ir = (cambios: { fecha?: string; vista?: VistaAgenda; todos?: boolean }) => {
        setEdicion(null);
        const datos: Record<string, string | number> = { vista: cambios.vista ?? vista, fecha: cambios.fecha ?? fecha };
        if (cambios.todos ?? todos) datos.todos = 1;
        router.get('/agenda', datos, { preserveScroll: true, preserveState: true });
    };

    const saltar = (n: number) => {
        if (vista === 'dia') return ir({ fecha: sumarDias(fecha, n) });
        if (vista === 'mes') {
            const d = new Date(`${fecha}T12:00`);
            return ir({ fecha: claveDia(new Date(d.getFullYear(), d.getMonth() + n, 1)) });
        }
        ir({ fecha: sumarDias(fecha, 7 * n) });
    };

    const dias = useMemo(() => {
        if (vista === 'dia') return [fecha];
        const lunes = lunesDe(fecha);
        return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
    }, [vista, fecha]);

    const encabezado =
        vista === 'dia' ? titulo(fecha, { weekday: 'long', day: 'numeric', month: 'long' }) : titulo(fecha, { month: 'long', year: 'numeric' });
    const borrador = edicion && 'dia' in edicion && vista !== 'mes' ? edicion : null;

    return (
        <AppLayout>
            <Head title="Agenda" />
            <HanamiZona className="flex h-full min-h-0">
                <aside aria-label="Calendarios" className="border-border hidden w-[272px] shrink-0 flex-col border-r lg:flex">
                    <ZonaScroll etiqueta="Panel de la agenda">
                        <div className="flex flex-col gap-6 p-5">
                            <MiniCalendario
                                fecha={fecha}
                                semana={vista === 'semana'}
                                onElegir={(d) => ir({ fecha: d, vista: vista === 'lista' ? 'semana' : vista })}
                            />

                            <section aria-label="Tipos" className="border-border border-t pt-5">
                                <h2 className="text-sm font-semibold">Tipos</h2>
                                <ul className="mt-3 grid gap-1">
                                    {tipos.map((t) => (
                                        <li key={t.value}>
                                            <label className="hover:bg-muted -mx-2 flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm">
                                                <Checkbox
                                                    aria-label={`Mostrar ${t.label}`}
                                                    checked={!ocultos.includes(t.value)}
                                                    onCheckedChange={() => alternar(t.value)}
                                                    className={cn(
                                                        'border-input text-background grid size-[18px]! min-w-0! place-items-center rounded-[5px]! border p-0!',
                                                        COLOR_TIPO[t.value].marcado,
                                                    )}
                                                >
                                                    <CheckboxIndicator>
                                                        <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                                                    </CheckboxIndicator>
                                                </Checkbox>
                                                <span className="flex-1">{t.label}</span>
                                                <span aria-hidden className={cn('size-2 rounded-full', COLOR_TIPO[t.value].punto)} />
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            </section>

                            <section aria-label="De quién" className="border-border border-t pt-5">
                                <h2 className="text-sm font-semibold">De quién</h2>
                                <SegmentedControl
                                    aria-label="De quién"
                                    value={todos ? 'todos' : 'mios'}
                                    onValueChange={(v) => v && ir({ todos: v === 'todos' })}
                                    className="mt-3 w-full"
                                >
                                    <SegmentedControlIndicator />
                                    <SegmentedControlItem value="mios" className="flex-1">
                                        Mías
                                    </SegmentedControlItem>
                                    <SegmentedControlItem value="todos" className="flex-1">
                                        De todos
                                    </SegmentedControlItem>
                                </SegmentedControl>
                            </section>

                            <PanelGoogle google={google} />
                            <HorarioAgente key={JSON.stringify(horario)} horario={horario} />
                        </div>
                    </ZonaScroll>
                </aside>

                <main className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <header className="border-border flex flex-wrap items-center gap-3 border-b px-5 py-4 md:px-6">
                        <h1 className="text-2xl font-bold tracking-tight first-letter:uppercase md:text-[28px]">{encabezado}</h1>
                        {vista !== 'lista' && (
                            <div className="flex items-center gap-1">
                                <Button onClick={() => ir({ fecha: claveDia(new Date()) })} className="ml-1 h-9! px-4! text-[13px]">
                                    Hoy
                                </Button>
                                <Button
                                    aria-label="Anterior"
                                    onClick={() => saltar(-1)}
                                    className="text-muted-foreground hover:bg-muted grid size-9! place-items-center border-0! bg-transparent p-0! shadow-none!"
                                >
                                    <HugeiconsIcon icon={ArrowLeft01Icon} size={18} className="size-[18px]" aria-hidden />
                                </Button>
                                <Button
                                    aria-label="Siguiente"
                                    onClick={() => saltar(1)}
                                    className="text-muted-foreground hover:bg-muted grid size-9! place-items-center border-0! bg-transparent p-0! shadow-none!"
                                >
                                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="size-[18px]" aria-hidden />
                                </Button>
                            </div>
                        )}
                        {reservas && (
                            <Button onClick={() => setNuevaCita(true)} className="ml-auto h-9! px-4! text-[13px]">
                                Nueva cita
                            </Button>
                        )}
                        <SegmentedControl
                            aria-label="Vista"
                            value={vista}
                            onValueChange={(v) => v && ir({ vista: v as VistaAgenda })}
                            className={reservas ? undefined : 'ml-auto'}
                        >
                            <SegmentedControlIndicator />
                            <SegmentedControlItem value="dia">Día</SegmentedControlItem>
                            <SegmentedControlItem value="semana">Semana</SegmentedControlItem>
                            <SegmentedControlItem value="mes">Mes</SegmentedControlItem>
                            <SegmentedControlItem value="lista">Lista</SegmentedControlItem>
                        </SegmentedControl>
                    </header>

                    {vista === 'mes' && (
                        <VistaMes fecha={fecha} actividades={visibles} onEditar={setEdicion} onDia={(d) => ir({ fecha: d, vista: 'dia' })} />
                    )}
                    {(vista === 'semana' || vista === 'dia') && (
                        <VistaHoras
                            dias={dias}
                            actividades={visibles}
                            borrador={borrador}
                            onEditar={setEdicion}
                            onDia={(d) => ir({ fecha: d, vista: 'dia' })}
                        />
                    )}
                    {vista === 'lista' && <Lista pendientes={pendientes} hechas={hechas} todos={todos} />}
                </main>

                {edicion && !cita && (
                    <EditorActividad
                        key={'actividad' in edicion ? `a${edicion.actividad.id}` : `n${edicion.dia}${edicion.inicio}`}
                        edicion={edicion}
                        tipos={tiposEditables}
                        onCerrar={cerrar}
                    />
                )}
                <Dialog open={nuevaCita || cita !== null} onOpenChange={(o: boolean) => !o && (setNuevaCita(false), cerrar())}>
                    <DialogBackdrop />
                    <DialogContent className="flex max-h-[min(800px,calc(100dvh-48px))] w-[min(560px,calc(100vw-32px))] flex-col overflow-hidden">
                        {cita ? (
                            <VerCita key={cita.id} cita={cita} reservas={reservas} onListo={cerrar} />
                        ) : (
                            nuevaCita && reservas && <NuevaCita reservas={reservas} dia={fecha} onListo={() => setNuevaCita(false)} />
                        )}
                    </DialogContent>
                </Dialog>
            </HanamiZona>
        </AppLayout>
    );
}

function Lista({ pendientes, hechas, todos }: { pendientes: Actividad[]; hechas: Actividad[]; todos: boolean }) {
    const ahora = new Date();

    return (
        <ZonaScroll etiqueta="Lista de actividades">
            <div className="px-5 pb-16 md:px-6">
                <div className="mx-auto max-w-[760px]">
                    <section aria-label="Agendar" className="border-border bg-card mt-6 rounded-3xl border p-4">
                        <NuevaActividad />
                    </section>

                    {pendientes.length === 0 && (
                        <p className="text-muted-foreground mt-10 text-center text-sm">
                            No tienes nada pendiente. Agenda algo arriba o desde un negocio.
                        </p>
                    )}

                    {GRUPOS.map((g) => {
                        const deEste = pendientes.filter((a) => grupoDe(a.vence, ahora) === g.id);
                        if (deEste.length === 0) return null;
                        return (
                            <section key={g.id} aria-label={g.titulo} className="mt-8">
                                <h2 className={g.id === 'atrasadas' ? 'text-danger text-sm font-semibold' : 'text-sm font-semibold'}>
                                    {g.titulo} <span className="text-muted-foreground font-normal">{deEste.length}</span>
                                </h2>
                                <ul className="divide-border mt-2 divide-y">
                                    <AnimatePresence initial={false}>
                                        {deEste.map((a) => (
                                            <FilaActividad key={a.id} actividad={a} mostrarResponsable={todos} />
                                        ))}
                                    </AnimatePresence>
                                </ul>
                            </section>
                        );
                    })}

                    {hechas.length > 0 && (
                        <section aria-label="Hechas" className="mt-10">
                            <h2 className="text-muted-foreground text-sm font-semibold">Hechas en los últimos 7 días</h2>
                            <ul className="divide-border mt-2 divide-y">
                                <AnimatePresence initial={false}>
                                    {hechas.map((a) => (
                                        <FilaActividad key={a.id} actividad={a} mostrarResponsable={todos} />
                                    ))}
                                </AnimatePresence>
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </ZonaScroll>
    );
}
