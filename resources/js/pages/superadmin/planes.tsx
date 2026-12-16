import { Insignia, type Tono } from '@/components/insignia';
import { fecha, pesos, Tarjeta, Vacio } from '@/components/superadmin/piezas';
import { ZonaScroll } from '@/components/zona-scroll';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { ArrowRight01Icon, Tick02Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@inertiajs/react';

type Plan = {
    id: string;
    nombre: string;
    mensual: number | null;
    anual: number | null;
    limites: { nombre: string; valor: number | null }[];
    funciones: string[];
    clientes: number;
    ingreso: number;
};

type Cliente = {
    id: number;
    nombre: string;
    plan: string;
    usuarios: number;
    cobro: 'sin' | 'manual' | 'activa' | 'pausada' | 'cancelada' | 'pendiente';
    periodo: 'mensual' | 'anual' | null;
    mensual: number;
    proximoCobro: string | null;
    termina: string | null;
    alta: string;
};

type Props = { planes: Plan[]; clientes: Cliente[]; filtro: string; total: number };

/** El color de cada plan, el mismo de la landing y del resumen. */
const TONO: Record<string, { punto: string; borde: string; fondo: string }> = {
    gratis: { punto: 'bg-info', borde: 'border-info', fondo: 'bg-info/5' },
    pyme: { punto: 'bg-success', borde: 'border-success', fondo: 'bg-success/5' },
    negocio: { punto: 'bg-primary', borde: 'border-primary', fondo: 'bg-primary/5' },
    empresa: { punto: 'bg-purple', borde: 'border-purple', fondo: 'bg-purple/5' },
};

const COBRO: Record<Cliente['cobro'], { texto: string; tono: Tono }> = {
    sin: { texto: 'Sin suscripción', tono: 'info' },
    manual: { texto: 'Sin pago (a mano)', tono: 'primary' },
    activa: { texto: 'Al día', tono: 'success' },
    pausada: { texto: 'Cobro con problemas', tono: 'warning' },
    cancelada: { texto: 'No se renueva', tono: 'danger' },
    pendiente: { texto: 'Esperando pago', tono: 'warning' },
};

const precio = (p: Plan) => (p.mensual === null ? 'Se cotiza' : p.mensual === 0 ? 'Gratis' : `${pesos(p.mensual)}`);

function TarjetaPlan({ plan, elegido }: { plan: Plan; elegido: boolean }) {
    const tono = TONO[plan.id] ?? TONO.gratis;
    return (
        <Link
            href={elegido ? '/superadmin/planes' : `/superadmin/planes?plan=${plan.id}`}
            preserveState
            preserveScroll
            replace
            aria-current={elegido ? 'true' : undefined}
            aria-label={elegido ? `Dejar de filtrar por ${plan.nombre}` : `Ver los clientes del plan ${plan.nombre}`}
            className={cn(
                'bg-card grid content-start gap-5 rounded-3xl border p-6 text-left transition-colors duration-150',
                elegido ? cn(tono.borde, tono.fondo) : 'border-border hover:bg-muted/40',
            )}
        >
            <div className="grid gap-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                    <span aria-hidden className={cn('size-2.5 rounded-full', tono.punto)} />
                    {plan.nombre}
                </p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {precio(plan)}
                    {!!plan.mensual && <span className="text-muted-foreground text-xs font-normal"> por usuario al mes</span>}
                </p>
                {!!plan.anual && <p className="text-muted-foreground text-xs tabular-nums">{pesos(plan.anual)} pagando el año</p>}
            </div>

            <dl className="grid grid-cols-2 gap-3">
                <div className="grid gap-0.5">
                    <dt className="text-muted-foreground text-xs">Clientes activos</dt>
                    <dd className="text-xl font-semibold tabular-nums">{plan.clientes}</dd>
                </div>
                <div className="grid gap-0.5">
                    <dt className="text-muted-foreground text-xs">Deja al mes</dt>
                    <dd className="text-xl font-semibold tabular-nums">{pesos(plan.ingreso)}</dd>
                </div>
            </dl>

            <ul className="border-border grid gap-1.5 border-t pt-4 text-xs">
                {plan.limites.map((l) => (
                    <li key={l.nombre} className="flex justify-between gap-3">
                        <span className="text-muted-foreground">{l.nombre}</span>
                        <span className="tabular-nums">
                            {l.valor === null ? 'Sin tope' : l.valor === 0 ? 'No incluye' : l.valor.toLocaleString('es-CL')}
                        </span>
                    </li>
                ))}
            </ul>

            <ul className="grid gap-1.5 text-xs">
                {plan.funciones.length === 0 ? (
                    <li className="text-muted-foreground">Sólo la bandeja, contactos y el chat de la web.</li>
                ) : (
                    plan.funciones.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                            <HugeiconsIcon icon={Tick02Icon} size={14} aria-hidden className="text-success size-3.5 shrink-0" />
                            <span className="first-letter:uppercase">{f}</span>
                        </li>
                    ))
                )}
            </ul>
        </Link>
    );
}

export default function Planes({ planes, clientes, filtro, total }: Props) {
    const elegido = planes.find((p) => p.id === filtro);

    return (
        <SuperAdminLayout
            titulo="Planes"
            descripcion={`Lo que vendes y quién lo usa: ${total} ${total === 1 ? 'cliente activo' : 'clientes activos'}. Toca un plan para ver sólo sus clientes.`}
        >
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {planes.map((p) => (
                    <TarjetaPlan key={p.id} plan={p} elegido={p.id === filtro} />
                ))}
            </div>

            <Tarjeta
                titulo={elegido ? `Clientes activos en ${elegido.nombre} (${clientes.length})` : `Clientes activos (${clientes.length})`}
                accion={
                    elegido && (
                        <Link
                            href="/superadmin/planes"
                            preserveState
                            preserveScroll
                            replace
                            className="text-muted-foreground hover:text-foreground text-xs font-medium"
                        >
                            Ver todos los planes
                        </Link>
                    )
                }
            >
                {clientes.length === 0 ? (
                    <Vacio>{elegido ? `Ningún cliente activo está en ${elegido.nombre} todavía.` : 'Todavía no hay clientes activos.'}</Vacio>
                ) : (
                    <ZonaScroll horizontal etiqueta="Tabla de planes" className="flex-none">
                        <table className="w-full text-left">
                            <thead className="text-muted-foreground text-xs">
                                <tr className="border-border border-b">
                                    <th className="px-6 py-3 font-medium">Cliente</th>
                                    <th className="px-3 py-3 font-medium">Plan</th>
                                    <th className="px-3 py-3 font-medium">Cobro</th>
                                    <th className="px-3 py-3 text-right font-medium">Deja al mes</th>
                                    <th className="hidden px-3 py-3 text-right font-medium md:table-cell">Equipo</th>
                                    <th className="hidden px-3 py-3 font-medium lg:table-cell">Próximo cobro</th>
                                    <th className="w-10" />
                                </tr>
                            </thead>
                            <tbody className="divide-border divide-y">
                                {clientes.map((c) => {
                                    const plan = planes.find((p) => p.id === c.plan);
                                    return (
                                        <tr key={c.id} className="hover:bg-muted/40 relative">
                                            <td className="px-6 py-4">
                                                <Link href={`/superadmin/empresas/${c.id}`} className="font-medium after:absolute after:inset-0">
                                                    {c.nombre}
                                                </Link>
                                                <span className="text-muted-foreground block text-xs tabular-nums">Desde el {fecha(c.alta)}</span>
                                            </td>
                                            <td className="px-3 py-4">
                                                <span className="flex items-center gap-2">
                                                    <span aria-hidden className={cn('size-2 rounded-full', TONO[c.plan]?.punto)} />
                                                    {plan?.nombre ?? c.plan}
                                                </span>
                                            </td>
                                            <td className="px-3 py-4">
                                                <Insignia tono={COBRO[c.cobro].tono}>{COBRO[c.cobro].texto}</Insignia>
                                                {c.periodo && <span className="text-muted-foreground ml-2 text-xs">{c.periodo}</span>}
                                            </td>
                                            <td className="px-3 py-4 text-right font-medium tabular-nums">{c.mensual ? pesos(c.mensual) : '—'}</td>
                                            <td className="hidden px-3 py-4 text-right tabular-nums md:table-cell">{c.usuarios}</td>
                                            <td className="text-muted-foreground hidden px-3 py-4 text-xs tabular-nums lg:table-cell">
                                                {c.proximoCobro ? fecha(c.proximoCobro) : c.termina ? `Termina el ${fecha(c.termina)}` : '—'}
                                            </td>
                                            <td className="pr-5">
                                                <HugeiconsIcon
                                                    icon={ArrowRight01Icon}
                                                    size={14}
                                                    aria-hidden
                                                    className="text-muted-foreground size-3.5"
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </ZonaScroll>
                )}
            </Tarjeta>
        </SuperAdminLayout>
    );
}
