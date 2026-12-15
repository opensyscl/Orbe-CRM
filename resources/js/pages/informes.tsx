import { CANALES } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import AppLayout from '@/layouts/app-layout';
import { type InformesProps, type RangoInforme } from '@/types/informes';
import { type Metrica } from '@/types/inicio';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, router } from '@inertiajs/react';
import { type ReactNode } from 'react';

const RANGOS: { valor: RangoInforme; texto: string }[] = [
    { valor: 7, texto: '7 días' },
    { valor: 30, texto: '30 días' },
    { valor: 90, texto: '90 días' },
];

// Igual que Metricas::duracion().
function duracion(segundos: number | null) {
    if (segundos === null) return '—';
    const numero = (n: number) => (n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10).replace('.', ','));
    if (segundos < 60) return `${numero(segundos)} s`;
    if (segundos < 3600) return `${numero(segundos / 60)} min`;
    if (segundos < 86400) return `${numero(segundos / 3600)} h`;
    return `${numero(segundos / 86400)} d`;
}

const diaCorto = (fecha: string) => new Date(`${fecha}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });

export default function Informes({ rango, tarjetas, dias, canales, personas, etiquetas }: InformesProps) {
    const cambiar = (valor: string | null) =>
        valor && router.get('/informes', { dias: valor }, { preserveScroll: true, preserveState: true, replace: true });

    return (
        <AppLayout>
            <Head title="Informes" />
            <HanamiZona className="mx-auto w-full max-w-[1168px] px-4 pt-8 pb-20 md:px-6 md:pt-10">
                <header className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Informes</h1>
                        <p className="text-muted-foreground mt-1 text-sm">Lo que entró a la bandeja, lo que se resolvió y cuánto se tardó.</p>
                    </div>
                    <SegmentedControl aria-label="Rango del informe" value={String(rango)} onValueChange={cambiar}>
                        <SegmentedControlIndicator />
                        {RANGOS.map((r) => (
                            <SegmentedControlItem key={r.valor} value={String(r.valor)}>
                                {r.texto}
                            </SegmentedControlItem>
                        ))}
                    </SegmentedControl>
                </header>

                <ul aria-label="Resumen" className="mt-8 grid grid-cols-2 gap-2.5 lg:grid-cols-5">
                    {tarjetas.map((t) => (
                        <Tarjeta key={t.id} metrica={t} />
                    ))}
                </ul>

                <section aria-label="Por día" className="border-border bg-card mt-6 rounded-3xl border p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-base font-semibold">Por día</h2>
                        <div className="text-muted-foreground flex gap-4 text-xs">
                            <span className="flex items-center gap-1.5">
                                <span className="bg-primary/25 size-2.5 rounded-sm" aria-hidden />
                                Entraron
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="bg-primary size-2.5 rounded-sm" aria-hidden />
                                Resueltas
                            </span>
                        </div>
                    </div>
                    <Grafico dias={dias} />
                </section>

                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    <Tabla titulo="Por canal" columnas={['Canal', 'Entraron', 'Resueltas', 'Respuesta']} vacio={canales.length === 0}>
                        {canales.map((c) => (
                            <tr key={c.canal}>
                                <td>
                                    <span className="flex items-center gap-2">
                                        <HugeiconsIcon icon={CANALES[c.canal].icono} size={16} className="text-muted-foreground size-4" aria-hidden />
                                        {CANALES[c.canal].nombre}
                                    </span>
                                </td>
                                <td>{c.conversaciones}</td>
                                <td>{c.resueltas}</td>
                                <td>{duracion(c.respuesta)}</td>
                            </tr>
                        ))}
                    </Tabla>
                    <Tabla titulo="Por persona" columnas={['Persona', 'Entraron', 'Resueltas', 'Respuesta']} vacio={personas.length === 0}>
                        {personas.map((p) => (
                            <tr key={p.id ?? 'nadie'}>
                                <td className={p.id === null ? 'text-muted-foreground' : undefined}>{p.nombre}</td>
                                <td>{p.conversaciones}</td>
                                <td>{p.resueltas}</td>
                                <td>{duracion(p.respuesta)}</td>
                            </tr>
                        ))}
                    </Tabla>
                </div>

                <section aria-label="Etiquetas más usadas" className="border-border bg-card mt-6 rounded-3xl border p-5">
                    <h2 className="text-base font-semibold">Etiquetas más usadas</h2>
                    {etiquetas.length === 0 ? (
                        <p className="text-muted-foreground mt-3 text-sm">Ninguna conversación del rango tiene etiquetas.</p>
                    ) : (
                        <ul className="mt-4 grid gap-2.5">
                            {etiquetas.map((e) => (
                                <li key={e.etiqueta} className="grid grid-cols-[minmax(0,160px)_1fr_auto] items-center gap-3 text-sm">
                                    <span className="truncate">{e.etiqueta}</span>
                                    <span className="bg-muted h-2 overflow-hidden rounded-full">
                                        <span
                                            className="bg-primary/60 block h-full rounded-full"
                                            style={{ width: `${(e.conversaciones / etiquetas[0].conversaciones) * 100}%` }}
                                        />
                                    </span>
                                    <span className="text-muted-foreground w-6 text-right tabular-nums">{e.conversaciones}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </HanamiZona>
        </AppLayout>
    );
}

function Tarjeta({ metrica }: { metrica: Metrica }) {
    return (
        <li className="border-border bg-card flex flex-col rounded-3xl border p-4">
            <span className="text-muted-foreground text-xs font-semibold">{metrica.titulo}</span>
            <span className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{metrica.valor}</span>
            {metrica.sub && <span className="text-muted-foreground mt-0.5 text-[13px]">{metrica.sub}</span>}
            {metrica.previo && <span className="text-muted-foreground mt-auto pt-2 text-xs">Antes: {metrica.previo}</span>}
        </li>
    );
}

function Grafico({ dias }: { dias: InformesProps['dias'] }) {
    const tope = Math.max(1, ...dias.map((d) => d.entraron), ...dias.map((d) => d.resueltas));
    const cada = Math.ceil(dias.length / 7);

    return (
        <div className="mt-5">
            <ol
                aria-label="Conversaciones por día"
                className="border-border grid h-40 items-end gap-[2px] border-b"
                style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}
            >
                {dias.map((d) => (
                    <li
                        key={d.fecha}
                        className="relative flex h-full items-end justify-center"
                        title={`${diaCorto(d.fecha)}: ${d.entraron} entraron, ${d.resueltas} resueltas`}
                    >
                        <span className="sr-only">{`${diaCorto(d.fecha)}: ${d.entraron} entraron, ${d.resueltas} resueltas`}</span>
                        <span className="bg-primary/25 w-full max-w-6 rounded-t-[3px]" style={{ height: `${(d.entraron / tope) * 100}%` }} />
                        <span
                            className="bg-primary absolute bottom-0 w-1/2 max-w-3 rounded-t-[2px]"
                            style={{ height: `${(d.resueltas / tope) * 100}%` }}
                        />
                    </li>
                ))}
            </ol>
            <div
                aria-hidden
                className="text-muted-foreground mt-2 grid text-[11px]"
                style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}
            >
                {dias.map((d, i) => (
                    <span key={d.fecha} className="overflow-visible text-center whitespace-nowrap">
                        {i % cada === 0 ? diaCorto(d.fecha) : ''}
                    </span>
                ))}
            </div>
        </div>
    );
}

function Tabla({ titulo, columnas, vacio, children }: { titulo: string; columnas: string[]; vacio: boolean; children: ReactNode }) {
    return (
        <section aria-label={titulo} className="border-border bg-card rounded-3xl border p-5">
            <h2 className="text-base font-semibold">{titulo}</h2>
            {vacio ? (
                <p className="text-muted-foreground mt-3 text-sm">No entró nada en este rango.</p>
            ) : (
                <table className="[&_tbody_tr]:border-border mt-3 w-full text-sm [&_tbody_tr]:border-t [&_td]:py-2 [&_td:not(:first-child)]:text-right [&_td:not(:first-child)]:tabular-nums">
                    <thead>
                        <tr className="text-muted-foreground text-xs">
                            {columnas.map((c, i) => (
                                <th key={c} scope="col" className={i === 0 ? 'pb-2 text-left font-medium' : 'pb-2 text-right font-medium'}>
                                    {c}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>{children}</tbody>
                </table>
            )}
        </section>
    );
}
