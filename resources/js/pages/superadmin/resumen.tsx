import { Cifra, fecha, pesos, Tarjeta, Vacio } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { ArrowRight01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@inertiajs/react';

type Props = {
    empresas: { total: number; activas: number; suspendidas: number; nuevas: number };
    cobros: { mrr: number; suscripciones: number; transferencias: number; mes: number; pagosDelMes: number; pausadas: number; rechazados: number };
    facturas: {
        porCobrar: number;
        vencido: number;
        morosas: { id: number; nombre: string; debe: number; desde: string | null }[];
        suspenderTras: number;
    };
    planes: { id: string; nombre: string; empresas: number }[];
    altas: { id: number; nombre: string; plan: string; fecha: string }[];
    sistema: { errores: number; fallidos: number; enCola: number };
};

/** El color de cada plan, el mismo de la sección de precios de la landing. */
const TONO_PLAN: Record<string, string> = { gratis: 'bg-muted-foreground', pyme: 'bg-success', negocio: 'bg-primary', empresa: 'bg-purple' };

const veces = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default function Resumen({ empresas, cobros, facturas, planes, altas, sistema }: Props) {
    const conPlan = Math.max(
        1,
        planes.reduce((t, p) => t + p.empresas, 0),
    );
    const problemas = sistema.errores + sistema.fallidos;

    return (
        <SuperAdminLayout titulo="Resumen" descripcion="Cómo va el negocio: clientes, lo que entra cada mes y lo que está fallando.">
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
                <Cifra nombre="Empresas" valor={empresas.total} detalle={`${empresas.activas} activas`} tono="bg-primary" />
                <Cifra nombre="Nuevas en 30 días" valor={empresas.nuevas} detalle="Se registraron solas o con Google" tono="bg-success" />
                <Cifra
                    nombre="Ingreso mensual"
                    valor={pesos(cobros.mrr)}
                    detalle={`${cobros.suscripciones} con Mercado Pago · ${cobros.transferencias} por transferencia`}
                    tono="bg-warning"
                />
                <Cifra
                    nombre="Cobrado este mes"
                    valor={pesos(cobros.mes)}
                    detalle={veces(cobros.pagosDelMes, 'pago aprobado', 'pagos aprobados')}
                    tono="bg-purple"
                />
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
                <Tarjeta
                    titulo="Facturas vencidas"
                    accion={
                        <Link href="/superadmin/facturas?estado=vencida" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                            Ver las vencidas
                        </Link>
                    }
                >
                    {facturas.morosas.length === 0 ? (
                        <Vacio>Nadie está atrasado. Las facturas por pagar salen en Facturas.</Vacio>
                    ) : (
                        <ul className="divide-border divide-y px-2 pb-3">
                            {facturas.morosas.map((m) => (
                                <li key={m.id}>
                                    <Link
                                        href={`/superadmin/empresas/${m.id}`}
                                        className="hover:bg-muted/60 flex items-center gap-3 rounded-xl px-3 py-3.5"
                                    >
                                        <span className="min-w-0 flex-1 truncate font-medium">{m.nombre}</span>
                                        {m.desde && <span className="text-muted-foreground text-xs">desde el {fecha(m.desde)}</span>}
                                        <span className="text-danger w-24 text-right font-medium tabular-nums">{pesos(m.debe)}</span>
                                        <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden className="text-muted-foreground size-3.5" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </Tarjeta>

                <Tarjeta titulo="Por cobrar">
                    <dl className="grid grid-cols-2 gap-4 px-6 pt-1 pb-4">
                        <div className="grid gap-0.5">
                            <dt className="text-muted-foreground text-xs">Facturas sin pagar</dt>
                            <dd className="text-2xl font-semibold tabular-nums">{pesos(facturas.porCobrar)}</dd>
                        </div>
                        <div className="grid gap-0.5">
                            <dt className="text-muted-foreground text-xs">De eso, vencido</dt>
                            <dd className={cn('text-2xl font-semibold tabular-nums', facturas.vencido > 0 && 'text-danger')}>
                                {pesos(facturas.vencido)}
                            </dd>
                        </div>
                    </dl>
                    <p className="text-muted-foreground border-border border-t px-6 py-4 text-xs text-pretty">
                        Se recuerda por correo antes de vencer y cada semana después.{' '}
                        {facturas.suspenderTras > 0
                            ? `Con ${facturas.suspenderTras} días de atraso la empresa se suspende sola, y se reactiva al pagar.`
                            : 'La suspensión por atraso está apagada (FACTURA_SUSPENDER_TRAS_DIAS en el .env).'}
                    </p>
                </Tarjeta>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
                <Tarjeta titulo="Empresas por plan">
                    <div className="grid gap-4 px-6 pt-2 pb-6">
                        <div className="bg-muted flex h-3 overflow-hidden rounded-full" aria-hidden>
                            {planes.map((p) => (
                                <span
                                    key={p.id}
                                    className={cn('h-full', TONO_PLAN[p.id] ?? 'bg-muted-foreground')}
                                    style={{ width: `${(p.empresas / conPlan) * 100}%` }}
                                />
                            ))}
                        </div>
                        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {planes.map((p) => (
                                <div key={p.id} className="grid gap-0.5">
                                    <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
                                        <span aria-hidden className={cn('size-2 rounded-full', TONO_PLAN[p.id])} />
                                        {p.nombre}
                                    </dt>
                                    <dd className="text-lg font-semibold tabular-nums">{p.empresas}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </Tarjeta>

                <Tarjeta titulo="Cobros con problemas">
                    <ul className="divide-border grid divide-y px-6 pb-3">
                        <li className="flex items-center justify-between gap-3 py-4">
                            <span className="grid">
                                <span>Suscripciones pausadas</span>
                                <span className="text-muted-foreground text-xs">Mercado Pago no pudo cobrar y está reintentando</span>
                            </span>
                            <span className={cn('text-lg font-semibold tabular-nums', cobros.pausadas > 0 && 'text-warning')}>{cobros.pausadas}</span>
                        </li>
                        <li className="flex items-center justify-between gap-3 py-4">
                            <span className="grid">
                                <span>Pagos rechazados</span>
                                <span className="text-muted-foreground text-xs">En los últimos 30 días</span>
                            </span>
                            <span className={cn('text-lg font-semibold tabular-nums', cobros.rechazados > 0 && 'text-danger')}>
                                {cobros.rechazados}
                            </span>
                        </li>
                    </ul>
                </Tarjeta>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
                <Tarjeta
                    titulo="Últimas altas"
                    accion={
                        <Link href="/superadmin/empresas" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                            Ver todas las empresas
                        </Link>
                    }
                >
                    {altas.length === 0 ? (
                        <Vacio>Todavía no se registra ninguna empresa.</Vacio>
                    ) : (
                        <ul className="divide-border divide-y px-2 pb-3">
                            {altas.map((a) => (
                                <li key={a.id}>
                                    <Link
                                        href={`/superadmin/empresas/${a.id}`}
                                        className="hover:bg-muted/60 flex items-center gap-3 rounded-xl px-3 py-3.5"
                                    >
                                        <span className="min-w-0 flex-1 truncate font-medium">{a.nombre}</span>
                                        <span className="text-muted-foreground text-xs">{a.plan}</span>
                                        <span className="text-muted-foreground w-24 text-right text-xs tabular-nums">{fecha(a.fecha)}</span>
                                        <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden className="text-muted-foreground size-3.5" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </Tarjeta>

                <Tarjeta
                    titulo="Sistema"
                    accion={
                        <Link href="/superadmin/sistema" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                            Ver el sistema
                        </Link>
                    }
                >
                    <div className="grid gap-3 px-6 pt-1 pb-6">
                        <p className={cn('rounded-2xl px-3 py-2 text-xs', problemas ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success')}>
                            {problemas ? 'Hay cosas que revisar.' : 'Todo en orden: sin errores abiertos ni trabajos fallidos.'}
                        </p>
                        <dl className="grid grid-cols-3 gap-3">
                            {[
                                { nombre: 'Errores abiertos', valor: sistema.errores, mal: sistema.errores > 0 },
                                { nombre: 'Trabajos fallidos', valor: sistema.fallidos, mal: sistema.fallidos > 0 },
                                { nombre: 'En cola', valor: sistema.enCola, mal: false },
                            ].map((c) => (
                                <div key={c.nombre} className="grid gap-0.5">
                                    <dt className="text-muted-foreground text-xs">{c.nombre}</dt>
                                    <dd className={cn('text-lg font-semibold tabular-nums', c.mal && 'text-danger')}>{c.valor}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </Tarjeta>
            </div>
        </SuperAdminLayout>
    );
}
