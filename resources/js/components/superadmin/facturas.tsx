import { Insignia } from '@/components/insignia';
import { ENLACE_BOTON, fecha, pesos } from '@/components/superadmin/piezas';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { Field, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent } from 'react';

export type EstadoFactura = 'pendiente' | 'vencida' | 'pagada' | 'anulada';

export const ESTADOS_FACTURA: Record<EstadoFactura, { texto: string; tono: 'warning' | 'danger' | 'success' | 'neutral' }> = {
    pendiente: { texto: 'Por pagar', tono: 'warning' },
    vencida: { texto: 'Vencida', tono: 'danger' },
    pagada: { texto: 'Pagada', tono: 'success' },
    anulada: { texto: 'Anulada', tono: 'neutral' },
};

/** «vence el 25 dic», «pagada el 3 dic · Transferencia», «anulada: Monto equivocado». */
export function cuandoFactura(f: Pick<FilaFactura, 'estado' | 'vence' | 'pagada' | 'motivo'> & { forma?: string | null }) {
    if (f.estado === 'pagada') return `pagada el ${f.pagada ? fecha(f.pagada) : '—'}${f.forma ? ` · ${f.forma}` : ''}`;
    if (f.estado === 'anulada') return `anulada${f.motivo ? `: ${f.motivo}` : ''}`;
    return f.vence ? `${f.estado === 'vencida' ? 'venció' : 'vence'} el ${fecha(f.vence)}` : 'sin vencimiento';
}

export type FilaFactura = {
    id: number;
    titulo: string;
    concepto: string;
    receptor: string;
    rut: string | null;
    correo: string | null;
    total: number;
    estado: EstadoFactura;
    motivo: string | null;
    fecha: string;
    vence: string | null;
    pagada: string | null;
    forma: string | null;
    enviada: string | null;
    recordatorios: number;
    empresa?: { id: number; nombre: string } | null;
};

/** Las facturas con sus acciones: ver el PDF, marcarla pagada, reenviarla y anularla. */
export function ListaFacturas({ facturas, conEmpresa = false }: { facturas: FilaFactura[]; conEmpresa?: boolean }) {
    const anular = (f: FilaFactura) => {
        const motivo = window.prompt(`¿Por qué anulas la ${f.titulo}? Queda escrito en la factura.`);
        if (motivo?.trim()) router.post(`/superadmin/facturas/${f.id}/anular`, { motivo: motivo.trim() }, { preserveScroll: true });
    };
    const pagada = (f: FilaFactura) => {
        const forma = window.prompt(`¿Cómo pagó ${f.receptor} la ${f.titulo}?`, 'Transferencia');
        if (forma?.trim()) router.post(`/superadmin/facturas/${f.id}/pagada`, { forma: forma.trim() }, { preserveScroll: true });
    };

    return (
        <ul className="divide-border divide-y">
            {facturas.map((f) => {
                const anulada = f.estado === 'anulada';
                const porPagar = f.estado === 'pendiente' || f.estado === 'vencida';
                const estado = ESTADOS_FACTURA[f.estado];
                return (
                    <li key={f.id} className="flex flex-wrap items-center gap-3 px-6 py-4">
                        <span className="grid min-w-0 flex-1 basis-72 gap-0.5">
                            <span className="flex flex-wrap items-center gap-2 font-medium">
                                {f.titulo}
                                <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                            </span>
                            <span className="text-muted-foreground text-xs text-pretty">
                                {conEmpresa && f.empresa && (
                                    <>
                                        <Link href={`/superadmin/empresas/${f.empresa.id}`} className="text-foreground font-medium hover:underline">
                                            {f.empresa.nombre}
                                        </Link>
                                        {' · '}
                                    </>
                                )}
                                {f.concepto}
                            </span>
                            <span className="text-muted-foreground text-xs">
                                {f.receptor}
                                {f.rut ? ` · RUT ${f.rut}` : ' · sin RUT'}
                                {` · emitida el ${fecha(f.fecha)}, ${cuandoFactura(f)}`}
                                {!anulada && (f.enviada ? ` · enviada a ${f.correo}` : ' · no se envió')}
                                {porPagar &&
                                    f.recordatorios > 0 &&
                                    ` · ${f.recordatorios === 1 ? '1 recordatorio' : `${f.recordatorios} recordatorios`}`}
                            </span>
                        </span>
                        <span className={cn('w-24 text-right font-medium tabular-nums', anulada && 'text-muted-foreground line-through')}>
                            {pesos(f.total)}
                        </span>
                        <span className="flex gap-2">
                            <a
                                href={`/superadmin/facturas/${f.id}/pdf`}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Ver el PDF de la ${f.titulo}`}
                                className={ENLACE_BOTON}
                            >
                                PDF
                            </a>
                            {porPagar && (
                                <Button data-variant="solid" onClick={() => pagada(f)}>
                                    Marcar pagada <span className="sr-only">{f.titulo}</span>
                                </Button>
                            )}
                            {!anulada && (
                                <>
                                    <Button
                                        disabled={!f.correo}
                                        onClick={() => router.post(`/superadmin/facturas/${f.id}/reenviar`, {}, { preserveScroll: true })}
                                    >
                                        Reenviar <span className="sr-only">{f.titulo}</span>
                                    </Button>
                                    <Button
                                        data-agent-confirm={`¿Anular la ${f.titulo}? No se puede deshacer.`}
                                        onClick={() => anular(f)}
                                        className="text-danger hover:bg-danger/10"
                                    >
                                        Anular <span className="sr-only">{f.titulo}</span>
                                    </Button>
                                </>
                            )}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

/** Una factura suelta (un servicio aparte, un ajuste). Las del plan salen solas cada período. Monto con IVA incluido. */
export function EmitirFactura({ empresa, planActual }: { empresa: { id: number; nombre: string }; planActual: string }) {
    const { data, setData, post, processing, errors, reset } = useForm({ concepto: `Plan ${planActual}`, total: '', dias: '10' });
    const total = Number(data.total) || 0;
    const aviso = `¿Emitir a ${empresa.nombre} una factura por ${pesos(total)}? Se le manda por correo y no se puede borrar (sólo anular).`;

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        if (!window.confirm(aviso)) return;
        post(`/superadmin/empresas/${empresa.id}/facturas`, { preserveScroll: true, onSuccess: () => reset('total') });
    };

    return (
        <form onSubmit={enviar} className="border-border grid gap-3 border-t px-6 py-5">
            <p className="text-muted-foreground text-xs text-pretty">
                Una factura suelta, por algo fuera del plan. Las del plan salen solas cada período. El monto va con IVA incluido.
            </p>
            <div className="flex flex-wrap items-end gap-3">
                <Field name="concepto" className="flex min-w-0 flex-1 basis-64 flex-col gap-1.5 [&_input]:w-full">
                    <FieldLabel className="text-muted-foreground text-xs">Concepto</FieldLabel>
                    <Input required maxLength={200} value={data.concepto} onChange={(e) => setData('concepto', e.target.value)} />
                    {errors.concepto && <p className="text-danger text-xs">{errors.concepto}</p>}
                </Field>
                <Field name="total" className="flex w-40 flex-col gap-1.5 [&_input]:w-full">
                    <FieldLabel className="text-muted-foreground text-xs">Total con IVA</FieldLabel>
                    <Input
                        required
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={data.total}
                        onChange={(e) => setData('total', e.target.value)}
                        placeholder="150000"
                    />
                    {errors.total && <p className="text-danger text-xs">{errors.total}</p>}
                </Field>
                <Field name="dias" className="flex w-32 flex-col gap-1.5 [&_input]:w-full">
                    <FieldLabel className="text-muted-foreground text-xs">Días para pagar</FieldLabel>
                    <Input
                        required
                        type="number"
                        min={0}
                        max={120}
                        inputMode="numeric"
                        value={data.dias}
                        onChange={(e) => setData('dias', e.target.value)}
                    />
                    {errors.dias && <p className="text-danger text-xs">{errors.dias}</p>}
                </Field>
                <Button type="submit" data-variant="solid" data-agent-confirm={aviso} disabled={processing || total <= 0}>
                    {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Emitir factura
                </Button>
            </div>
        </form>
    );
}
