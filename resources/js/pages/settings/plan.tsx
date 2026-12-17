import { HanamiZona } from '@/components/hanami-zona';
import HeadingSmall from '@/components/heading-small';
import { Insignia, type Tono } from '@/components/insignia';
import { cuandoFactura, ESTADOS_FACTURA, type EstadoFactura } from '@/components/superadmin/facturas';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { CheckmarkCircle02Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Field, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';

type Periodo = 'mensual' | 'anual';

type PlanInfo = {
    id: string;
    nombre: string;
    mensual: number | null;
    anual: number | null;
    limites: Record<string, number | null>;
    funciones: string[];
    contratable: boolean;
};

type Props = {
    actual: string;
    suscripcion: {
        estado: 'activa' | 'pausada' | 'cancelada' | 'manual';
        periodo: Periodo;
        monto: number;
        usuarios: number;
        proveedor: Pasarela;
        proximoCobro: string | null;
        termina: string | null;
        manual: boolean;
    } | null;
    pendiente: boolean;
    planes: PlanInfo[];
    uso: { clave: string; nombre: string; usado: number; limite: number | null }[];
    usuarios: number;
    pagos: { id: number; monto: number; moneda: 'clp' | 'usd'; estado: string; fecha: string }[];
    mercadoPago: boolean;
    polar: { clpPorUsd: number } | null;
    superAdmin: boolean;
    facturas: {
        id: number;
        titulo: string;
        concepto: string;
        total: number;
        estado: EstadoFactura;
        fecha: string;
        vence: string | null;
        pagada: string | null;
    }[];
    datosPago: string[];
    facturacion: {
        razon_social: string | null;
        rut: string | null;
        giro: string | null;
        direccion: string | null;
        comuna: string | null;
        correo_facturacion: string | null;
        correoPorDefecto: string | null;
    } | null;
};

type Pasarela = 'mercadopago' | 'polar';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Plan y facturación', href: '/settings/plan' }];

const pesos = (n: number) => `$${n.toLocaleString('es-CL')}`;
/** Centavos de dólar → «US$12,50». */
const dolares = (centavos: number) => `US$${(centavos / 100).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });

const ESTADOS: Record<string, { texto: string; tono: Tono }> = {
    activa: { texto: 'Al día', tono: 'success' },
    manual: { texto: 'Activado por el equipo', tono: 'primary' },
    pausada: { texto: 'Cobro con problemas', tono: 'warning' },
    cancelada: { texto: 'No se renueva', tono: 'danger' },
};

const PAGOS: Record<string, { texto: string; tono: Tono }> = {
    approved: { texto: 'Pagado', tono: 'success' },
    rejected: { texto: 'Rechazado', tono: 'danger' },
    pending: { texto: 'Pendiente', tono: 'warning' },
    in_process: { texto: 'En proceso', tono: 'warning' },
};

/** Una cifra del resumen: rótulo chico, el dato en tinta y una línea de contexto. */
function Cifra({ rotulo, children, bajo, className }: { rotulo: string; children: ReactNode; bajo: ReactNode; className?: string }) {
    return (
        <div className={cn('bg-card border-border grid content-start gap-1 rounded-3xl border p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]', className)}>
            <p className="text-muted-foreground text-xs">{rotulo}</p>
            <div className="text-tinta flex min-w-0 items-center gap-2 text-xl font-semibold tracking-tight tabular-nums">{children}</div>
            <p className="text-muted-foreground text-[13px] text-pretty tabular-nums">{bajo}</p>
        </div>
    );
}

/** Arriba: el plan, el próximo cobro y cómo se paga, en tres cifras. */
function TuPlan({ actual, suscripcion, pendiente, planes, usuarios, gestiona }: Props & { gestiona: boolean }) {
    const plan = planes.find((p) => p.id === actual);
    const estado = suscripcion ? ESTADOS[suscripcion.estado] : null;
    const [cancelando, setCancelando] = useState(false);
    const aviso = '¿Dejar de renovar el plan? Lo sigues usando hasta el final de lo que pagaste y después vuelves a Gratis.';
    const s = suscripcion;
    const personas = (n: number) => (n === 1 ? '1 persona' : `${n} personas`);
    const pasarela = s?.proveedor === 'polar' ? 'Polar · USD' : 'Mercado Pago';

    return (
        <section aria-label="Tu plan" className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
                <Cifra
                    rotulo="Tu plan"
                    bajo={
                        s && !s.manual
                            ? `${s.periodo === 'anual' ? 'Anual' : 'Mensual'} · ${personas(s.usuarios)}`
                            : s?.manual
                              ? 'Activado por el equipo de Orbe'
                              : 'Gratis, para siempre'
                    }
                >
                    <span className="shrink-0 text-2xl">{plan?.nombre ?? actual}</span>
                    {estado && !s?.manual && <Insignia tono={estado.tono}>{estado.texto}</Insignia>}
                </Cifra>
                {s && !s.manual && s.estado === 'activa' ? (
                    <Cifra rotulo="Próximo cobro" bajo={s.proximoCobro ? `el ${fecha(s.proximoCobro)}` : 'Fecha por confirmar'}>
                        {pesos(s.monto)}
                    </Cifra>
                ) : (
                    <Cifra
                        rotulo={s?.termina ? 'Vale hasta' : 'Próximo cobro'}
                        bajo={
                            s?.estado === 'cancelada'
                                ? 'No se renueva'
                                : s?.estado === 'pausada'
                                  ? 'El cobro falló y se está reintentando'
                                  : 'No hay cobros programados'
                        }
                    >
                        {s?.termina ? fecha(s.termina) : 'Sin cobros'}
                    </Cifra>
                )}
                <Cifra
                    rotulo="Cómo se paga"
                    bajo={s && !s.manual ? 'Se cobra solo cada mes o cada año' : `Hoy son ${personas(usuarios)} en el equipo`}
                >
                    {s && !s.manual ? pasarela : s?.manual ? 'Sin cobro' : 'Gratis'}
                </Cifra>
            </div>
            {pendiente && (
                <p className="bg-warning/10 text-warning rounded-2xl px-4 py-2.5 text-[13px]">
                    Hay un pago esperando confirmación. Si ya pagaste, el plan cambia apenas llegue el aviso.
                </p>
            )}
            {gestiona && s?.estado === 'activa' && (
                <Button
                    onClick={() =>
                        window.confirm(aviso) &&
                        router.delete('/settings/plan', {
                            preserveScroll: true,
                            onStart: () => setCancelando(true),
                            onFinish: () => setCancelando(false),
                        })
                    }
                    disabled={cancelando}
                    data-agent-confirm={aviso}
                    className="text-danger hover:bg-danger/10 h-8! w-fit gap-1.5! px-3! text-[13px]"
                >
                    {cancelando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Dejar de renovar
                </Button>
            )}
        </section>
    );
}

/** Cuánto se lleva usado: cuatro cifras en una tarjeta, con barra sólo donde hay tope. */
function Uso({ uso }: { uso: Props['uso'] }) {
    return (
        <section
            aria-label="Uso del plan"
            className="border-border bg-card divide-border grid divide-y rounded-3xl border sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
            {uso.map((u) => {
                const parte = u.limite ? Math.min(1, u.usado / u.limite) : 0;
                const tono = parte >= 1 ? 'bg-danger' : parte >= 0.8 ? 'bg-warning' : 'bg-success';
                return (
                    <div key={u.clave} className="grid content-start gap-1.5 px-5 py-4">
                        <p className="text-tinta text-xl font-semibold tracking-tight tabular-nums">
                            {u.usado.toLocaleString('es-CL')}{' '}
                            <span className="text-muted-foreground text-[13px] font-medium tracking-normal">
                                {u.limite === null ? 'sin tope' : `de ${u.limite.toLocaleString('es-CL')}`}
                            </span>
                        </p>
                        <p className="text-muted-foreground text-[13px]">{u.nombre}</p>
                        {!!u.limite && (
                            <div
                                role="meter"
                                aria-label={u.nombre}
                                aria-valuemin={0}
                                aria-valuemax={u.limite}
                                aria-valuenow={u.usado}
                                className="bg-foreground/10 mt-1 h-1.5 overflow-hidden rounded-full"
                            >
                                <div className={cn('h-full min-w-1 rounded-full', tono)} style={{ width: `${parte * 100}%` }} />
                            </div>
                        )}
                    </div>
                );
            })}
        </section>
    );
}

/** Lo que trae cada plan además de los topes (config/planes.php → funciones). */
const EXTRAS = { nombre: 'Reparto, informes y redes sociales', funciones: ['reparto', 'informes', 'canales_sociales'] };

/** Cambiar de plan: los planes que se contratan solos, en una tabla para comparar fila por fila. */
function Cambiar({ planes, actual, suscripcion, usuarios, mercadoPago, polar }: Props) {
    const [periodo, setPeriodo] = useState<Periodo>(suscripcion?.periodo ?? 'mensual');
    const [pasarela, setPasarela] = useState<Pasarela>(mercadoPago || !polar ? 'mercadopago' : 'polar');
    const disponible = pasarela === 'polar' ? polar !== null : mercadoPago;
    const enUsd = (clp: number) => (polar ? dolares(Math.round((clp / polar.clpPorUsd) * 100)) : '');
    const [enviando, setEnviando] = useState<string | null>(null);
    const { errors } = usePage<SharedData & { errors: Record<string, string> }>().props;
    const contratables = planes.filter((p) => p.contratable);
    // Se destaca una sola columna: el plan que tienes o, si no tienes ninguno de estos, Negocio.
    const destacado = contratables.some((p) => p.id === actual) ? actual : 'negocio';

    const contratar = (plan: string) =>
        router.post(
            '/settings/plan',
            { plan, periodo, pasarela },
            { preserveScroll: true, onStart: () => setEnviando(plan), onFinish: () => setEnviando(null) },
        );

    const celda = (id: string, extra?: string) => cn('px-5 py-3 text-left', id === destacado && 'bg-success/[0.05]', extra);
    const filas: { nombre: string; valor: (p: PlanInfo) => ReactNode }[] = [
        { nombre: 'Personas', valor: (p) => `Hasta ${p.limites.usuarios}` },
        { nombre: 'Respuestas del agente al mes', valor: (p) => p.limites.respuestas_agente?.toLocaleString('es-CL') ?? 'Sin tope' },
        { nombre: 'Documentos en Conocimiento', valor: (p) => p.limites.documentos ?? 'Sin tope' },
        { nombre: 'Locales de Reservas', valor: (p) => p.limites.locales ?? 'Sin tope' },
        {
            nombre: EXTRAS.nombre,
            valor: (p) =>
                EXTRAS.funciones.every((f) => p.funciones.includes(f)) ? (
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} className="text-success" aria-label="Incluido" />
                ) : (
                    <span className="text-muted-foreground">No incluye</span>
                ),
        },
    ];

    return (
        <section aria-label="Cambiar de plan" className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-tinta text-[15px] font-semibold">Cambiar de plan</h3>
                <div className="flex flex-wrap items-center gap-2">
                    {polar && (
                        <SegmentedControl aria-label="Medio de pago" value={pasarela} onValueChange={(v) => v && setPasarela(v as Pasarela)}>
                            <SegmentedControlIndicator />
                            <SegmentedControlItem value="mercadopago">Mercado Pago · CLP</SegmentedControlItem>
                            <SegmentedControlItem value="polar">Tarjeta internacional · USD</SegmentedControlItem>
                        </SegmentedControl>
                    )}
                    <SegmentedControl aria-label="Periodo de pago" value={periodo} onValueChange={(v) => v && setPeriodo(v as Periodo)}>
                        <SegmentedControlIndicator />
                        <SegmentedControlItem value="mensual">Mensual</SegmentedControlItem>
                        <SegmentedControlItem value="anual">Anual · −15%</SegmentedControlItem>
                    </SegmentedControl>
                </div>
            </div>

            <div className="border-border bg-card overflow-x-auto rounded-3xl border px-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
                <table className="w-full min-w-[520px] border-separate border-spacing-0 text-sm tabular-nums">
                    <thead>
                        <tr>
                            <th className="w-[34%]" />
                            {contratables.map((p) => {
                                const porMes = (periodo === 'anual' ? p.anual : p.mensual) ?? 0;
                                return (
                                    <th key={p.id} scope="col" className={celda(p.id, 'rounded-t-2xl pt-5 pb-4 align-bottom font-normal')}>
                                        <span className="text-tinta flex items-center gap-2 text-[15px] font-semibold">
                                            {p.nombre}
                                            {actual === p.id && <Insignia tono="success">Tu plan</Insignia>}
                                        </span>
                                        <span className="text-tinta mt-1 block text-[26px] font-semibold tracking-tight">
                                            {pasarela === 'polar' ? enUsd(porMes) : pesos(porMes)}
                                            <span className="text-muted-foreground block text-xs font-medium tracking-normal">
                                                por persona al mes
                                            </span>
                                        </span>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {filas.map((f) => (
                            <tr key={f.nombre}>
                                <th scope="row" className="border-border text-muted-foreground border-t px-5 py-3 text-left font-normal">
                                    {f.nombre}
                                </th>
                                {contratables.map((p) => (
                                    <td key={p.id} className={celda(p.id, 'border-border text-tinta border-t font-medium')}>
                                        {f.valor(p)}
                                    </td>
                                ))}
                            </tr>
                        ))}
                        <tr>
                            <th scope="row" className="border-border text-muted-foreground border-t px-5 py-3 text-left font-normal">
                                Para {usuarios === 1 ? 'tu 1 persona' : `tus ${usuarios} personas`}
                            </th>
                            {contratables.map((p) => {
                                const total =
                                    ((periodo === 'anual' ? p.anual : p.mensual) ?? 0) * Math.max(1, usuarios) * (periodo === 'anual' ? 12 : 1);
                                return (
                                    <td key={p.id} className={celda(p.id, 'border-border text-tinta border-t font-semibold')}>
                                        {pasarela === 'polar' ? enUsd(total) : pesos(total)} {periodo === 'anual' ? 'al año' : 'al mes'}
                                    </td>
                                );
                            })}
                        </tr>
                    </tbody>
                    <tfoot>
                        <tr>
                            <td />
                            {contratables.map((p) => {
                                const tope = p.limites.usuarios;
                                const noCabe = tope !== null && usuarios > tope;
                                const esEste = actual === p.id && suscripcion?.estado === 'activa' && suscripcion.periodo === periodo;
                                const solido = p.id === destacado && !esEste;
                                return (
                                    <td key={p.id} className={celda(p.id, 'rounded-b-2xl pt-2 pb-5')}>
                                        <Button
                                            onClick={() => contratar(p.id)}
                                            disabled={!disponible || noCabe || esEste || enviando !== null}
                                            className={cn(
                                                'h-9! w-full gap-1.5! rounded-full! text-[13px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97]',
                                                solido
                                                    ? 'bg-success hover:bg-success/90 border-0 text-white'
                                                    : 'border-border bg-card text-tinta hover:bg-muted border',
                                            )}
                                        >
                                            {enviando === p.id && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                                            {esEste ? `Ya tienes ${p.nombre}` : `Contratar ${p.nombre}`}
                                        </Button>
                                        {noCabe && <p className="text-danger mt-2 text-xs">Tu equipo tiene más de {tope} personas.</p>}
                                    </td>
                                );
                            })}
                        </tr>
                    </tfoot>
                </table>
            </div>
            {errors.plan && <p className="text-danger text-xs">{errors.plan}</p>}
            <p className="text-muted-foreground text-xs text-pretty">
                {pasarela === 'polar'
                    ? 'Pagas con tarjeta en dólares a través de Polar, que te emite su propio comprobante. Se cobra solo cada mes o cada año. ¿Más de 30 personas? Pide el plan Empresa.'
                    : mercadoPago
                      ? 'Pagas en Mercado Pago con tarjeta o con tu cuenta, y se cobra solo cada mes o cada año. Si sumas o sacas personas, el próximo cobro se ajusta. ¿Más de 30 personas? Pide el plan Empresa.'
                      : 'Los pagos todavía no están configurados: falta conectar Mercado Pago.'}
            </p>
        </section>
    );
}

/** Sólo el super admin: activa cualquier plan sin pagar, con o sin fecha de término. */
function AsignarAMano({ planes, actual }: Props) {
    const [plan, setPlan] = useState(actual);
    const [hasta, setHasta] = useState('');
    const [enviando, setEnviando] = useState(false);
    const nombre = planes.find((p) => p.id === plan)?.nombre ?? plan;
    const aviso = `¿Activar el plan ${nombre} sin pago? Si hay una suscripción en Mercado Pago o Polar, se cancela.`;

    return (
        <section aria-label="Activar un plan sin pago" className="border-warning/40 bg-warning/5 grid gap-4 rounded-3xl border p-5">
            <div className="grid gap-0.5">
                <h3 className="text-tinta flex items-center gap-2 text-[15px] font-semibold">
                    Activar un plan sin pago <Insignia tono="warning">Super admin</Insignia>
                </h3>
                <p className="text-muted-foreground text-xs text-pretty">Para Empresa, cortesías o pruebas. Sólo lo ves tú.</p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
                <Select
                    label="Plan a activar"
                    value={plan}
                    onValueChange={(v) => v && setPlan(v)}
                    items={planes.map((p) => ({ value: p.id, label: p.nombre }))}
                />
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
                            '/settings/plan/asignar',
                            { plan, hasta: hasta || null },
                            { preserveScroll: true, onStart: () => setEnviando(true), onFinish: () => setEnviando(false) },
                        )
                    }
                    className="rounded-control h-9! gap-1.5! px-4! text-[13px]"
                >
                    {enviando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Activar sin pago
                </Button>
            </div>
        </section>
    );
}

function Pagos({ pagos }: { pagos: Props['pagos'] }) {
    if (pagos.length === 0) return null;
    return (
        <section aria-label="Pagos" className="grid gap-3">
            <h3 className="text-tinta text-[15px] font-semibold">Pagos</h3>
            <ul className="border-border bg-card divide-border divide-y rounded-3xl border">
                {pagos.map((p) => {
                    const e = PAGOS[p.estado] ?? { texto: p.estado, tono: 'primary' as Tono };
                    return (
                        <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                            <span>{fecha(p.fecha)}</span>
                            <span className="flex items-center gap-3 tabular-nums">
                                {p.moneda === 'usd' ? dolares(p.monto) : pesos(p.monto)}
                                <Insignia tono={e.tono}>{e.texto}</Insignia>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

/** Razón social, RUT y a qué correo llegan las facturas. */
function DatosFacturacion({ datos, gestiona }: { datos: NonNullable<Props['facturacion']>; gestiona: boolean }) {
    const { data, setData, patch, processing, errors, isDirty } = useForm({
        razon_social: datos.razon_social ?? '',
        rut: datos.rut ?? '',
        giro: datos.giro ?? '',
        direccion: datos.direccion ?? '',
        comuna: datos.comuna ?? '',
        correo_facturacion: datos.correo_facturacion ?? '',
    });
    const faltan = !datos.razon_social || !datos.rut;

    const campo = (clave: keyof typeof data, etiqueta: string, extra: { placeholder?: string; type?: string; required?: boolean } = {}) => (
        <Field name={clave} className="flex min-w-0 flex-col gap-1.5 [&_input]:w-full">
            <FieldLabel className="text-muted-foreground text-xs">{etiqueta}</FieldLabel>
            <Input value={data[clave]} onChange={(e) => setData(clave, e.target.value)} disabled={!gestiona} {...extra} />
            {errors[clave] && <p className="text-danger text-xs">{errors[clave]}</p>}
        </Field>
    );

    return (
        <section aria-label="Datos de facturación" className="grid gap-3">
            <div className="grid gap-0.5">
                <h3 className="text-tinta text-[15px] font-semibold">Datos de facturación</h3>
                <p className="text-muted-foreground text-xs text-pretty">Con estos datos salen las facturas de tu plan.</p>
            </div>
            <form
                onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    patch('/settings/plan/facturacion', { preserveScroll: true });
                }}
                className="border-border bg-card grid gap-4 rounded-3xl border p-5"
            >
                {faltan && gestiona && (
                    <p className="bg-warning/10 text-warning rounded-xl px-3 py-2 text-xs">
                        Te faltan la razón social y el RUT. Mientras tanto, las facturas salen a nombre de tu empresa.
                    </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    {campo('razon_social', 'Razón social', { required: true, placeholder: 'Ferretería Sur SpA' })}
                    {campo('rut', 'RUT', { required: true, placeholder: '76.123.456-7' })}
                </div>
                {campo('giro', 'Giro (opcional)', { placeholder: 'Venta de artículos de ferretería' })}
                <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                    {campo('direccion', 'Dirección (opcional)', { placeholder: 'Av. Los Carrera 123' })}
                    {campo('comuna', 'Comuna (opcional)', { placeholder: 'Concepción' })}
                </div>
                {campo('correo_facturacion', 'Correo para las facturas (opcional)', {
                    type: 'email',
                    placeholder: datos.correoPorDefecto ? `Si lo dejas vacío, llegan a ${datos.correoPorDefecto}` : 'facturas@tuempresa.cl',
                })}
                {gestiona ? (
                    <div>
                        <Button
                            type="submit"
                            data-variant="solid"
                            disabled={processing || !isDirty}
                            className="rounded-control h-9! gap-1.5! px-4! text-[13px]"
                        >
                            {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Guardar datos de facturación
                        </Button>
                    </div>
                ) : (
                    <p className="text-muted-foreground text-xs">Sólo un administrador puede cambiarlos.</p>
                )}
            </form>
        </section>
    );
}

/** Las facturas del plan: lo que hay por pagar, cómo pagarlo y las pagadas, para descargar. */
function Facturas({ facturas, datosPago }: Pick<Props, 'facturas' | 'datosPago'>) {
    const porPagar = facturas.filter((f) => f.estado === 'pendiente' || f.estado === 'vencida');
    const debe = porPagar.reduce((suma, f) => suma + f.total, 0);

    return (
        <section aria-label="Facturas" className="grid gap-3">
            <h3 className="text-tinta text-[15px] font-semibold">Facturas</h3>
            {porPagar.length > 0 && (
                <div className="bg-warning/10 border-warning/25 grid gap-1 rounded-3xl border px-5 py-4 text-sm">
                    <p className="font-medium">
                        Tienes {porPagar.length === 1 ? '1 factura' : `${porPagar.length} facturas`} por pagar: {pesos(debe)}.
                    </p>
                    {datosPago.length > 0 ? (
                        <p className="text-muted-foreground text-pretty">
                            Transfiere a {datosPago.join(' · ')}. Indica el número de la factura en el comentario.
                        </p>
                    ) : (
                        <p className="text-muted-foreground text-pretty">Los datos para transferir vienen en el PDF de la factura.</p>
                    )}
                </div>
            )}
            {facturas.length === 0 ? (
                <p className="border-border text-muted-foreground rounded-3xl border border-dashed px-5 py-6 text-center text-sm text-pretty">
                    Cuando te toque pagar tu plan, aquí aparece la factura para descargar. También te llega por correo.
                </p>
            ) : (
                <ul className="border-border bg-card divide-border divide-y rounded-3xl border">
                    {facturas.map((f) => {
                        const estado = ESTADOS_FACTURA[f.estado];
                        return (
                            <li key={f.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5 text-sm">
                                <span className="grid min-w-0 flex-1 basis-56">
                                    <span className="flex items-center gap-2 font-medium">
                                        {f.titulo}
                                        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                                    </span>
                                    <span className="text-muted-foreground truncate text-xs">
                                        {f.concepto} · {cuandoFactura({ ...f, motivo: null })}
                                    </span>
                                </span>
                                <span className={cn('tabular-nums', f.estado === 'anulada' && 'text-muted-foreground line-through')}>
                                    {pesos(f.total)}
                                </span>
                                <a
                                    href={`/settings/facturas/${f.id}/pdf`}
                                    aria-label={`Descargar ${f.titulo}`}
                                    className="border-border hover:bg-muted rounded-full border px-3 py-1 text-xs font-medium"
                                >
                                    Descargar PDF
                                </a>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

export default function PlanYFacturacion(props: Props) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Plan y facturación" />
            <SettingsLayout completo>
                <HanamiZona className="space-y-8 lg:pr-6">
                    <HeadingSmall title="Plan y facturación" description="Qué incluye tu plan, cuánto llevas usado y cómo se paga." />
                    <TuPlan {...props} gestiona={gestiona} />
                    <Uso uso={props.uso} />
                    {gestiona ? (
                        <Cambiar {...props} />
                    ) : (
                        <p className="text-muted-foreground text-sm">Para cambiar de plan, pídeselo a un administrador.</p>
                    )}
                    {props.superAdmin && <AsignarAMano {...props} />}
                    <Facturas facturas={props.facturas} datosPago={props.datosPago} />
                    <Pagos pagos={props.pagos} />
                    {props.facturacion && <DatosFacturacion datos={props.facturacion} gestiona={gestiona} />}
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
