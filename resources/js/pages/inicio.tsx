import { FilaActividad } from '@/components/agenda/actividades';
import { Avatar } from '@/components/bandeja/avatar';
import { CANALES, haceCuanto } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { PuestaEnMarcha } from '@/components/inicio/puesta-en-marcha';
import AppLayout from '@/layouts/app-layout';
import { ArrowRight01Icon, RoboticIcon, Tick02Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type EtapaVenta, type InicioProps, type Metrica, type MetricaId, type Rango, type UltimaAccionAgente } from '@/types/inicio';
import { Radio, RadioGroup } from '@hanami/ui/radio';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, Link, usePage } from '@inertiajs/react';
import { AnimatePresence } from 'motion/react';
import { useState } from 'react';

function saludo(fecha: Date) {
    const hora = fecha.getHours();
    return hora < 12 ? 'Buenos días' : hora < 20 ? 'Buenas tardes' : 'Buenas noches';
}

function fechaLarga(fecha: Date) {
    const texto = fecha.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export default function Inicio({ metricas, pendientes, agente, ventas, agenda, puestaEnMarcha }: InicioProps) {
    const { auth } = usePage<SharedData>().props;
    const [rango, setRango] = useState<Rango>('7');
    const [activa, setActiva] = useState<MetricaId>('conversaciones');
    const hoy = new Date();

    return (
        <AppLayout>
            <Head title="Inicio" />
            <HanamiZona className="mx-auto w-full max-w-[1168px] px-6 pt-10 pb-20">
                <header className="flex items-baseline justify-between gap-4">
                    <h1 className="text-2xl font-bold tracking-tight">
                        {saludo(hoy)}, {auth.user.name.split(' ')[0]}
                    </h1>
                    <time dateTime={hoy.toISOString().slice(0, 10)} className="text-muted-foreground text-sm">
                        {fechaLarga(hoy)}
                    </time>
                </header>

                {puestaEnMarcha && <PuestaEnMarcha pasos={puestaEnMarcha} />}

                <div className="mt-10 mb-3.5 flex items-center justify-between gap-4">
                    <h2 className="text-lg font-semibold">Cómo anduvo la bandeja</h2>
                    <SegmentedControl aria-label="Rango" value={rango} onValueChange={(valor) => valor && setRango(valor as Rango)}>
                        <SegmentedControlIndicator />
                        <SegmentedControlItem value="7">7 días</SegmentedControlItem>
                        <SegmentedControlItem value="30">30 días</SegmentedControlItem>
                    </SegmentedControl>
                </div>

                <RadioGroup
                    aria-label="Métrica"
                    value={activa}
                    onValueChange={(valor) => valor && setActiva(valor as MetricaId)}
                    className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
                >
                    {metricas[rango].map((metrica) => (
                        <TarjetaMetrica key={`${rango}-${metrica.id}`} metrica={metrica} />
                    ))}
                </RadioGroup>

                <section className="mt-14 grid gap-12 lg:grid-cols-[1fr_350px]">
                    <div>
                        <h2 className="text-lg font-semibold">Para ti ahora</h2>
                        {pendientes.length === 0 ? (
                            <p className="text-muted-foreground mt-5">Nada te espera: respondiste todo lo tuyo.</p>
                        ) : (
                            <ul aria-label="Conversaciones que te esperan" className="-mx-3 mt-4 grid gap-0.5">
                                {pendientes.map((pendiente) => (
                                    <li key={pendiente.id}>
                                        <Link
                                            href={`/conversaciones/${pendiente.id}`}
                                            className="hover:bg-accent flex min-w-0 items-center gap-3 rounded-2xl px-3 py-2.5"
                                        >
                                            <HugeiconsIcon
                                                icon={CANALES[pendiente.canal].icono}
                                                size={16}
                                                className="text-muted-foreground size-4 shrink-0"
                                                aria-hidden
                                            />
                                            <span className="grid min-w-0 flex-1">
                                                <span className="truncate text-sm font-medium">{pendiente.titulo}</span>
                                                <span className="text-muted-foreground truncate text-[13px]">{pendiente.detalle}</span>
                                            </span>
                                            <span className="text-muted-foreground shrink-0 text-xs">{haceCuanto(pendiente.desde)}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <TuAgente agente={agente} />
                </section>

                <section className="mt-14 grid gap-9 lg:grid-cols-[1fr_350px]">
                    <div>
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Ventas</h2>
                            <Link href="/ventas" className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 py-1 text-sm">
                                Abrir tablero
                                <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden="true" />
                            </Link>
                        </div>
                        {ventas.every((etapa) => etapa.cantidad === 0) ? (
                            <p className="text-muted-foreground mt-6">
                                Todavía no hay negocios.{' '}
                                <Link href="/ventas" className="text-foreground underline underline-offset-2">
                                    Crea el primero en el tablero
                                </Link>
                                .
                            </p>
                        ) : (
                            <Embudo ventas={ventas} />
                        )}
                    </div>
                    <div>
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Agenda</h2>
                            <Link href="/agenda" className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 py-1 text-sm">
                                Ver agenda
                                <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden="true" />
                            </Link>
                        </div>
                        {agenda.length === 0 ? (
                            <p className="text-muted-foreground mt-6">Nada agendado para hoy ni mañana.</p>
                        ) : (
                            <ul className="divide-border mt-4 divide-y">
                                <AnimatePresence initial={false}>
                                    {agenda.map((a) => (
                                        <FilaActividad key={a.id} actividad={a} />
                                    ))}
                                </AnimatePresence>
                            </ul>
                        )}
                    </div>
                </section>
            </HanamiZona>
        </AppLayout>
    );
}

function TarjetaMetrica({ metrica }: { metrica: Metrica }) {
    return (
        <label className="group bg-muted border-border has-data-checked:bg-primary has-data-checked:border-primary flex cursor-pointer flex-col rounded-3xl border p-1 transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none">
            <span className="bg-card border-border group-has-data-checked:border-primary flex h-[156px] flex-col rounded-[20px] border px-3 pt-4 pb-3">
                <span className="text-2xl font-semibold tracking-tight tabular-nums">{metrica.valor}</span>
                {metrica.sub && <span className="text-muted-foreground mt-0.5 text-sm">{metrica.sub}</span>}
                {metrica.previo && (
                    <span className="text-muted-foreground mt-0.5 text-xs">
                        <span aria-hidden="true" className="opacity-50">
                            ---
                        </span>{' '}
                        {metrica.previo}
                    </span>
                )}
                <Barras metrica={metrica} />
            </span>
            <span className="text-muted-foreground group-has-data-checked:text-primary-foreground flex items-center justify-between px-2.5 pt-2 pb-1 text-xs font-semibold">
                {metrica.titulo}
                <Radio
                    value={metrica.id}
                    aria-label={metrica.titulo}
                    className="bg-card border-border text-muted-foreground data-checked:bg-primary-foreground/15 data-checked:text-primary-foreground grid size-5 place-items-center rounded-md border after:hidden data-checked:border-transparent"
                >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2.5} aria-hidden="true" />
                </Radio>
            </span>
        </label>
    );
}

function Barras({ metrica }: { metrica: Metrica }) {
    const ultima = metrica.barras.reduce<number>((indice, barra, i) => (barra ? i : indice), -1);
    const porcentaje = metrica.modo === 'porcentaje';
    const dinero = metrica.modo === 'dinero';

    return (
        <span
            aria-hidden="true"
            style={{ gridTemplateColumns: `repeat(${metrica.barras.length}, minmax(0, 1fr))` }}
            className={cn(
                'mt-auto grid h-12 items-end gap-1 border-b-[1.5px] border-dashed',
                porcentaje ? 'border-primary/25 border-b-2 border-solid' : dinero ? 'border-success' : 'border-primary/40',
            )}
        >
            {metrica.barras.map((barra, dia) => {
                if (barra === null || (barra === 0 && porcentaje)) return <span key={dia} className="bg-muted h-full" />;
                if (barra === 0) return <span key={dia} className={cn('h-0.5', dinero ? 'bg-transparent' : 'bg-primary/40')} />;
                return (
                    <span
                        key={dia}
                        className={cn('motion-safe:animate-crecer origin-bottom rounded-t-[2px]', dia === ultima ? 'bg-primary' : 'bg-primary/25')}
                        style={{ height: `${barra * 100}%`, animationDelay: `${Math.min(dia * 12, 240)}ms` }}
                    />
                );
            })}
        </span>
    );
}

function TuAgente({ agente }: { agente: UltimaAccionAgente | null }) {
    return (
        <aside aria-label="Tu agente" className="bg-foreground/85 text-background rounded-3xl px-5 pt-5.5 pb-6">
            <h3 className="mb-3.5 text-sm font-semibold">Tu agente</h3>
            {agente === null ? (
                <p className="text-background/75 text-sm">Cuando el agente responda una conversación, verás aquí lo último que hizo.</p>
            ) : (
                <Link href={`/conversaciones/${agente.conversacion}?pestana=todas`} className="block">
                    {agente.mensaje && (
                        <>
                            <div className="bg-background text-foreground flex items-start gap-2.5 rounded-2xl p-3 text-sm">
                                <span className="relative flex-none">
                                    <Avatar nombre={agente.contacto} semilla={agente.semilla} className="size-7" />
                                    <span
                                        className="bg-background absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full"
                                        title={CANALES[agente.canal].nombre}
                                    >
                                        <HugeiconsIcon icon={CANALES[agente.canal].icono} size={10} className="size-2.5" aria-hidden />
                                    </span>
                                </span>
                                <span className="min-w-0">
                                    <small className="text-muted-foreground block text-xs">{agente.contacto}</small>
                                    <span className="line-clamp-2">{agente.mensaje}</span>
                                </span>
                            </div>
                            <div aria-hidden="true" className="border-background/45 ml-7 h-8 border-l-2 border-dotted" />
                        </>
                    )}
                    <div className="border-background/35 bg-background/5 flex items-start gap-2.5 rounded-xl border py-3 pr-3 pl-3.5 text-sm">
                        <HugeiconsIcon icon={RoboticIcon} size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span className="line-clamp-3 min-w-0 flex-1">{agente.respuesta}</span>
                        <span className="bg-primary-foreground text-primary grid size-5 shrink-0 place-items-center rounded-full">
                            <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                        </span>
                    </div>
                    {agente.hora && <p className="text-background/55 mt-4 text-xs">Última respuesta · {haceCuanto(agente.hora)}</p>}
                </Link>
            )}
        </aside>
    );
}

const cerrada = (etapa: EtapaVenta) => etapa.desenlace !== 'normal';

/** Las etapas abiertas van de claro a oscuro; ganado en verde y perdido en rojo. */
function colorEtapa(etapa: EtapaVenta, i: number, abiertas: number) {
    if (etapa.desenlace === 'ganado') return 'bg-success';
    if (etapa.desenlace === 'perdido') return 'bg-danger';
    const tonos = ['bg-primary/40', 'bg-primary/70', 'bg-primary'];
    return tonos[Math.round((i / Math.max(abiertas - 1, 1)) * (tonos.length - 1))];
}

function Embudo({ ventas }: { ventas: EtapaVenta[] }) {
    const abiertas = ventas.filter((etapa) => !cerrada(etapa));
    const total = abiertas.reduce((suma, etapa) => suma + etapa.cantidad, 0) || 1;

    return (
        <ol aria-label="Embudo de ventas" className="mt-6 flex gap-1">
            {ventas.map((etapa, i) => {
                const primeraCerrada = cerrada(etapa) && i > 0 && !cerrada(ventas[i - 1]);
                return (
                    <li
                        key={etapa.id}
                        className={cn('min-w-0', primeraCerrada && 'ml-8')}
                        style={{ flex: cerrada(etapa) ? '0 0 64px' : `${Math.max(etapa.cantidad / total, 0.12)} 1 0` }}
                    >
                        <Link href="/ventas" className="group block" title={`${etapa.nombre}: ${etapa.cantidad}`}>
                            <span className="text-muted-foreground group-hover:text-foreground block truncate pl-0.5 text-sm">{etapa.nombre}</span>
                            <span
                                className={cn(
                                    'mt-1 mb-3 block pl-0.5 text-[17px] font-semibold tabular-nums',
                                    cerrada(etapa) && etapa.cantidad === 0 && (etapa.desenlace === 'ganado' ? 'text-success' : 'text-danger'),
                                )}
                            >
                                {etapa.cantidad}
                            </span>
                            <span aria-hidden="true" className={cn('block h-[9px] rounded-[3px]', colorEtapa(etapa, i, abiertas.length))} />
                        </Link>
                    </li>
                );
            })}
        </ol>
    );
}
