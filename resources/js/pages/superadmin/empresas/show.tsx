import { Insignia, type Tono } from '@/components/insignia';
import { EmitirFactura, ListaFacturas, type FilaFactura } from '@/components/superadmin/facturas';
import { EntrarComo, fecha, fechaHora, hace, pesos, Tarjeta, Vacio } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { ArrowLeft01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Field, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type Props = {
    empresa: {
        id: number;
        nombre: string;
        estado: 'activa' | 'suspendida';
        motivoSuspension: 'manual' | 'mora' | null;
        alta: string;
        widgetClave: string;
        notas: string | null;
        facturacion: {
            razon_social: string | null;
            rut: string | null;
            giro: string | null;
            direccion: string | null;
            comuna: string | null;
            correo_facturacion: string | null;
        };
    };
    facturas: FilaFactura[];
    plan: string;
    suscripcion: {
        estado: string;
        periodo: string | null;
        monto: number | null;
        usuarios: number;
        proximoCobro: string | null;
        termina: string | null;
    } | null;
    uso: { clave: string; nombre: string; usado: number; limite: number | null }[];
    planes: { id: string; nombre: string; mensual: number | null; anual: number | null }[];
    usuarios: { id: number; nombre: string; correo: string; rol: string | null; superAdmin: boolean; ultimoAcceso: string | null }[];
    pagos: { id: number; monto: number; estado: string; fecha: string }[];
    bitacora: { id: number; quien: string; descripcion: string; fecha: string }[];
};

const SUSCRIPCION: Record<string, { texto: string; tono: Tono }> = {
    activa: { texto: 'Paga con Mercado Pago', tono: 'success' },
    manual: { texto: 'Activado sin pago', tono: 'neutral' },
    transferencia: { texto: 'Paga por transferencia', tono: 'purple' },
    pausada: { texto: 'Cobro con problemas', tono: 'warning' },
    cancelada: { texto: 'No se renueva', tono: 'danger' },
};

const PAGOS: Record<string, { texto: string; tono: Tono }> = {
    approved: { texto: 'Pagado', tono: 'success' },
    rejected: { texto: 'Rechazado', tono: 'danger' },
    pending: { texto: 'Pendiente', tono: 'warning' },
    in_process: { texto: 'En proceso', tono: 'warning' },
};

const ROLES: Record<string, string> = { admin: 'Administrador', agente: 'Agente' };

/** Lo que costaría el plan por la gente que tiene el equipo, con IVA. Vacío si el plan es a cotizar. */
function sugerido(p: Props['planes'][number] | undefined, periodo: string, personas: number): string {
    const precio = periodo === 'anual' ? p?.anual : p?.mensual;
    if (!precio) return '';
    return String(precio * Math.max(1, personas) * (periodo === 'anual' ? 12 : 1));
}

function CambiarPlan({ empresa, plan: actual, planes, usuarios, suscripcion }: Props) {
    const personas = usuarios.filter((u) => !u.superAdmin).length;
    const [plan, setPlan] = useState(actual);
    // Parte con lo que ya se le cobra por transferencia (o nada): cambiar el plan no debe empezar a cobrar sin querer.
    const porTransferencia = suscripcion?.estado === 'manual' && suscripcion.monto ? suscripcion : null;
    const [periodo, setPeriodo] = useState(porTransferencia?.periodo ?? 'mensual');
    const [monto, setMonto] = useState(porTransferencia ? String(porTransferencia.monto) : '');
    const [hasta, setHasta] = useState('');
    const [enviando, setEnviando] = useState(false);
    const nombre = planes.find((p) => p.id === plan)?.nombre ?? plan;
    const cobro = Number(monto) || 0;
    const aviso =
        cobro > 0
            ? `¿Dejar a ${empresa.nombre} en el plan ${nombre} cobrándole ${pesos(cobro)} ${periodo === 'anual' ? 'al año' : 'al mes'}? Hoy le llega la primera factura y después una cada período. Si paga con Mercado Pago, esa suscripción se cancela.`
            : `¿Dejar a ${empresa.nombre} en el plan ${nombre} sin cobro? Si paga con Mercado Pago, esa suscripción se cancela.`;

    const elegir = (nuevoPlan: string, nuevoPeriodo: string) => {
        setPlan(nuevoPlan);
        setPeriodo(nuevoPeriodo);
        setMonto(
            sugerido(
                planes.find((p) => p.id === nuevoPlan),
                nuevoPeriodo,
                personas,
            ),
        );
    };

    return (
        <div className="border-border grid gap-3 border-t px-6 py-4">
            <p className="text-muted-foreground text-xs text-pretty">
                Para cobrar por transferencia (plan Empresa), cortesías o pruebas. Con cobro, le sale una factura por pagar cada período; deja el
                cobro en 0 para no cobrarle. Queda en la bitácora.
            </p>
            <div className="flex flex-wrap items-end gap-3">
                <Select
                    label="Plan a dejar"
                    value={plan}
                    onValueChange={(v) => v && elegir(v, periodo)}
                    items={planes.map((p) => ({ value: p.id, label: p.nombre }))}
                />
                <Select
                    label="Se cobra"
                    value={periodo}
                    onValueChange={(v) => v && elegir(plan, v)}
                    items={[
                        { value: 'mensual', label: 'Cada mes' },
                        { value: 'anual', label: 'Cada año' },
                    ]}
                />
                <Field name="monto" className="flex w-40 flex-col gap-1.5 [&_input]:w-full">
                    <FieldLabel className="text-muted-foreground text-xs">Cobro con IVA</FieldLabel>
                    <Input type="number" min={0} inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0" />
                </Field>
                <Field name="hasta" className="flex min-w-0 flex-col gap-1.5">
                    <FieldLabel className="text-muted-foreground text-xs">Hasta (opcional)</FieldLabel>
                    <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-44" />
                </Field>
                <Button
                    data-variant="solid"
                    disabled={enviando}
                    data-agent-confirm={aviso}
                    onClick={() =>
                        window.confirm(aviso) &&
                        router.post(
                            `/superadmin/empresas/${empresa.id}/plan`,
                            { plan, periodo, monto: cobro, hasta: hasta || null },
                            { preserveScroll: true, onStart: () => setEnviando(true), onFinish: () => setEnviando(false) },
                        )
                    }
                >
                    {enviando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Cambiar el plan
                </Button>
            </div>
        </div>
    );
}

function Suspender({ empresa }: Pick<Props, 'empresa'>) {
    const suspendida = empresa.estado === 'suspendida';
    const aviso = suspendida
        ? `¿Reactivar a ${empresa.nombre}? Su equipo vuelve a poder entrar.`
        : `¿Suspender a ${empresa.nombre}? Su equipo deja de poder entrar hasta que la reactives. No se borra nada.`;
    return (
        <Button
            data-agent-confirm={aviso}
            onClick={() =>
                window.confirm(aviso) &&
                router.patch(`/superadmin/empresas/${empresa.id}/estado`, { estado: suspendida ? 'activa' : 'suspendida' }, { preserveScroll: true })
            }
            className={cn(!suspendida && 'text-danger hover:bg-danger/10')}
        >
            {suspendida ? 'Reactivar empresa' : 'Suspender empresa'}
        </Button>
    );
}

/** Nombre, notas internas (sólo las ves tú) y la clave del widget. */
function Datos({ empresa }: Pick<Props, 'empresa'>) {
    const { data, setData, patch, processing, errors, isDirty } = useForm({ nombre: empresa.nombre, notas: empresa.notas ?? '' });

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        patch(`/superadmin/empresas/${empresa.id}`, { preserveScroll: true });
    };

    return (
        <Tarjeta titulo="Datos y notas">
            <form onSubmit={guardar} className="grid gap-4 px-6 pt-1 pb-6">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field name="nombre" className="flex flex-col gap-1.5">
                        <FieldLabel className="text-muted-foreground text-xs">Nombre de la empresa</FieldLabel>
                        <Input required maxLength={120} value={data.nombre} onChange={(e) => setData('nombre', e.target.value)} />
                        {errors.nombre && <p className="text-danger text-xs">{errors.nombre}</p>}
                    </Field>
                    <div className="flex flex-col gap-1.5">
                        <span className="text-muted-foreground text-xs">Clave del chat de la web</span>
                        <code className="bg-muted flex h-9 items-center truncate rounded-xl px-3 font-mono text-xs">{empresa.widgetClave}</code>
                    </div>
                </div>
                <Field name="notas" className="flex flex-col gap-1.5">
                    <FieldLabel className="text-muted-foreground text-xs">Notas internas (sólo las ves tú)</FieldLabel>
                    <Textarea
                        rows={4}
                        maxLength={5000}
                        value={data.notas}
                        onChange={(e) => setData('notas', e.target.value)}
                        placeholder="Quién es el contacto, qué se le prometió, cuándo hacer seguimiento…"
                    />
                </Field>
                <div>
                    <Button type="submit" data-variant="solid" disabled={processing || !isDirty}>
                        {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                        Guardar datos
                    </Button>
                </div>
            </form>
        </Tarjeta>
    );
}

export default function EmpresaDetalle(props: Props) {
    const { empresa, plan, planes, suscripcion, uso, usuarios, pagos, bitacora } = props;
    const estado = suscripcion ? SUSCRIPCION[suscripcion.estado === 'manual' && suscripcion.monto ? 'transferencia' : suscripcion.estado] : null;
    const nombrePlan = planes.find((p) => p.id === plan)?.nombre ?? plan;

    return (
        <SuperAdminLayout
            titulo={empresa.nombre}
            descripcion={
                <>
                    <Link href="/superadmin/empresas" className="hover:text-foreground inline-flex items-center gap-1">
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={14} aria-hidden className="size-3.5" />
                        Empresas
                    </Link>
                    {' · '}Cliente desde el {fecha(empresa.alta)}
                    {empresa.estado === 'suspendida' && (
                        <Insignia tono="danger" className="ml-2">
                            {empresa.motivoSuspension === 'mora' ? 'Suspendida por facturas vencidas' : 'Suspendida'}
                        </Insignia>
                    )}
                </>
            }
            acciones={<Suspender empresa={empresa} />}
        >
            <div className="grid gap-5 lg:grid-cols-2">
                <Tarjeta titulo="Plan">
                    <div className="grid gap-1 px-6 pb-6">
                        <p className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                            {nombrePlan}
                            {estado && <Insignia tono={estado.tono}>{estado.texto}</Insignia>}
                        </p>
                        <p className="text-muted-foreground text-sm tabular-nums">
                            {!suscripcion
                                ? 'Sin suscripción: usa el plan inicial.'
                                : suscripcion.estado === 'manual' && suscripcion.monto
                                  ? `${pesos(suscripcion.monto)} ${suscripcion.periodo === 'anual' ? 'al año' : 'al mes'} por transferencia.${suscripcion.proximoCobro ? ` Próxima factura el ${fecha(suscripcion.proximoCobro)}.` : ''}${suscripcion.termina ? ` Termina el ${fecha(suscripcion.termina)}.` : ''}`
                                  : suscripcion.estado === 'manual'
                                    ? suscripcion.termina
                                        ? `Vale hasta el ${fecha(suscripcion.termina)}.`
                                        : 'Sin vencimiento.'
                                    : `${pesos(suscripcion.monto ?? 0)} ${suscripcion.periodo === 'anual' ? 'al año' : 'al mes'} por ${suscripcion.usuarios} ${suscripcion.usuarios === 1 ? 'persona' : 'personas'}.${suscripcion.proximoCobro ? ` Próximo cobro el ${fecha(suscripcion.proximoCobro)}.` : ''}${suscripcion.termina ? ` Termina el ${fecha(suscripcion.termina)}.` : ''}`}
                        </p>
                    </div>
                    <CambiarPlan {...props} />
                </Tarjeta>

                <Tarjeta titulo="Uso">
                    <ul className="divide-border divide-y px-6 pb-3">
                        {uso.map((u) => {
                            const parte = u.limite ? Math.min(1, u.usado / u.limite) : 0;
                            return (
                                <li key={u.clave} className="grid gap-1.5 py-3.5">
                                    <div className="flex justify-between gap-3">
                                        <span>{u.nombre}</span>
                                        <span className="text-muted-foreground tabular-nums">
                                            {u.usado} {u.limite === null ? '· sin tope' : `de ${u.limite}`}
                                        </span>
                                    </div>
                                    {u.limite !== null && (
                                        <div className="bg-muted h-1.5 overflow-hidden rounded-full" aria-hidden>
                                            <div
                                                className={cn(
                                                    'h-full rounded-full',
                                                    parte >= 1 ? 'bg-danger' : parte >= 0.8 ? 'bg-warning' : 'bg-primary',
                                                )}
                                                style={{ width: `${parte * 100}%` }}
                                            />
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </Tarjeta>
            </div>

            <Tarjeta titulo={`Equipo (${usuarios.length})`}>
                {usuarios.length === 0 ? (
                    <Vacio>Esta empresa no tiene a nadie en su equipo.</Vacio>
                ) : (
                    <ul className="divide-border divide-y px-6 pb-3">
                        {usuarios.map((u) => (
                            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3.5">
                                <span className="grid min-w-0 flex-1">
                                    <span className="truncate font-medium">{u.nombre}</span>
                                    <span className="text-muted-foreground truncate text-xs">
                                        {u.correo} · {u.ultimoAcceso ? `entró ${hace(u.ultimoAcceso).toLowerCase()}` : 'nunca ha entrado'}
                                    </span>
                                </span>
                                {u.superAdmin ? (
                                    <Insignia tono="purple">Super admin</Insignia>
                                ) : (
                                    <span className="text-muted-foreground text-xs">{ROLES[u.rol ?? ''] ?? 'Sin rol'}</span>
                                )}
                                {!u.superAdmin && <EntrarComo id={u.id} nombre={u.nombre} />}
                            </li>
                        ))}
                    </ul>
                )}
            </Tarjeta>

            <div className="grid gap-5 lg:grid-cols-2">
                <Tarjeta titulo="Pagos">
                    {pagos.length === 0 ? (
                        <Vacio>Todavía no paga nada por Mercado Pago.</Vacio>
                    ) : (
                        <ul className="divide-border divide-y px-6 pb-3">
                            {pagos.map((p) => {
                                const e = PAGOS[p.estado] ?? { texto: p.estado, tono: 'primary' as Tono };
                                return (
                                    <li key={p.id} className="flex items-center gap-3 py-3.5 tabular-nums">
                                        <span className="flex-1">{fecha(p.fecha)}</span>
                                        <Insignia tono={e.tono}>{e.texto}</Insignia>
                                        <span className="w-24 text-right font-medium">{pesos(p.monto)}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Tarjeta>

                <Tarjeta
                    titulo="Actividad reciente"
                    accion={
                        <Link
                            href={`/superadmin/bitacora?empresa=${empresa.id}`}
                            className="text-muted-foreground hover:text-foreground text-xs font-medium"
                        >
                            Ver toda su bitácora
                        </Link>
                    }
                >
                    {bitacora.length === 0 ? (
                        <Vacio>Sin acciones registradas todavía.</Vacio>
                    ) : (
                        <ul className="divide-border divide-y px-6 pb-3">
                            {bitacora.map((b) => (
                                <li key={b.id} className="grid gap-0.5 py-3.5">
                                    <span className="text-pretty">{b.descripcion}</span>
                                    <span className="text-muted-foreground text-xs tabular-nums">
                                        {b.quien} · {fechaHora(b.fecha)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Tarjeta>
            </div>

            <Tarjeta
                titulo="Facturas"
                accion={
                    <Link
                        href={`/superadmin/facturas?empresa=${empresa.id}`}
                        className="text-muted-foreground hover:text-foreground text-xs font-medium"
                    >
                        Ver todas
                    </Link>
                }
            >
                <p className="text-muted-foreground px-6 pb-3 text-xs text-pretty">
                    {empresa.facturacion.rut
                        ? [
                              empresa.facturacion.razon_social,
                              `RUT ${empresa.facturacion.rut}`,
                              empresa.facturacion.giro,
                              [empresa.facturacion.direccion, empresa.facturacion.comuna].filter(Boolean).join(', '),
                              empresa.facturacion.correo_facturacion,
                          ]
                              .filter(Boolean)
                              .join(' · ')
                        : 'No ha dejado sus datos de facturación (los pone un administrador en Ajustes › Plan y facturación). Mientras tanto salen a nombre de la empresa.'}
                </p>
                {props.facturas.length === 0 ? <Vacio>Todavía no tiene facturas.</Vacio> : <ListaFacturas facturas={props.facturas} />}
                <EmitirFactura empresa={empresa} planActual={nombrePlan} />
            </Tarjeta>

            <Datos empresa={empresa} />
        </SuperAdminLayout>
    );
}
