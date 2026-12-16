import { Insignia, type Tono } from '@/components/insignia';
import { Cifra, fecha, Paginacion, pesos, Tarjeta, Vacio, type Paginado } from '@/components/superadmin/piezas';
import { ZonaScroll } from '@/components/zona-scroll';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { Select } from '@hanami/ui';
import { Link, router } from '@inertiajs/react';

type Pago = {
    id: number;
    empresa: { id: number; nombre: string } | null;
    plan: string | null;
    periodo: 'mensual' | 'anual' | null;
    monto: number;
    estado: string;
    mpId: string;
    fecha: string;
};

type Props = {
    pagos: Paginado<Pago>;
    totales: { aprobado: number; aprobados: number; rechazados: number };
    filtros: { estado: string; mes: string };
    meses: string[];
};

const ESTADOS: Record<string, { texto: string; tono: Tono }> = {
    approved: { texto: 'Pagado', tono: 'success' },
    rejected: { texto: 'Rechazado', tono: 'danger' },
    pending: { texto: 'Pendiente', tono: 'warning' },
    in_process: { texto: 'En proceso', tono: 'warning' },
};

const TODOS = 'todos';

const nombreMes = (m: string) => {
    const [a, n] = m.split('-').map(Number);
    const texto = new Date(a, n - 1, 1).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
};

export default function Cobros({ pagos, totales, filtros, meses }: Props) {
    const filtrar = (cambio: Partial<Props['filtros']>) => {
        const f = { ...filtros, ...cambio };
        router.get(
            '/superadmin/cobros',
            { estado: f.estado && f.estado !== TODOS ? f.estado : undefined, mes: f.mes && f.mes !== TODOS ? f.mes : undefined },
            { preserveState: true, replace: true },
        );
    };
    const periodo = filtros.mes ? nombreMes(filtros.mes).toLowerCase() : 'desde siempre';

    return (
        <SuperAdminLayout titulo="Cobros" descripcion="Cada cobro que hizo Mercado Pago, de todas las empresas.">
            <div className="grid gap-5 sm:grid-cols-3">
                <Cifra nombre="Cobrado" valor={pesos(totales.aprobado)} detalle={`Pagos aprobados, ${periodo}`} tono="bg-success" />
                <Cifra
                    nombre="Pagos aprobados"
                    valor={totales.aprobados}
                    detalle={periodo.charAt(0).toUpperCase() + periodo.slice(1)}
                    tono="bg-primary"
                />
                <Cifra nombre="Rechazados" valor={totales.rechazados} detalle="Mercado Pago los reintenta solo" tono="bg-danger" />
            </div>

            <div className="flex flex-wrap items-end gap-3">
                <Select
                    label="Mes"
                    value={filtros.mes || TODOS}
                    onValueChange={(v) => v && filtrar({ mes: v })}
                    items={[{ value: TODOS, label: 'Todos los meses' }, ...meses.map((m) => ({ value: m, label: nombreMes(m) }))]}
                />
                <Select
                    label="Estado del pago"
                    value={filtros.estado || TODOS}
                    onValueChange={(v) => v && filtrar({ estado: v })}
                    items={[{ value: TODOS, label: 'Todos' }, ...Object.entries(ESTADOS).map(([value, e]) => ({ value, label: e.texto }))]}
                />
            </div>

            <Tarjeta>
                {pagos.data.length === 0 ? (
                    <Vacio>
                        {filtros.estado || filtros.mes
                            ? 'No hay cobros con esos filtros.'
                            : 'Todavía no hay cobros. Aparecen aquí cuando Mercado Pago avisa al webhook.'}
                    </Vacio>
                ) : (
                    <ZonaScroll horizontal etiqueta="Tabla de cobros" className="flex-none">
                        <table className="w-full text-left">
                            <thead className="text-muted-foreground text-xs">
                                <tr className="border-border border-b">
                                    <th className="px-6 py-4 font-medium">Fecha</th>
                                    <th className="px-3 py-4 font-medium">Empresa</th>
                                    <th className="hidden px-3 py-4 font-medium md:table-cell">Plan</th>
                                    <th className="px-3 py-4 font-medium">Estado</th>
                                    <th className="px-6 py-4 text-right font-medium">Monto</th>
                                </tr>
                            </thead>
                            <tbody className="divide-border divide-y">
                                {pagos.data.map((p) => {
                                    const e = ESTADOS[p.estado] ?? { texto: p.estado, tono: 'primary' as Tono };
                                    return (
                                        <tr key={p.id}>
                                            <td className="px-6 py-4 tabular-nums">
                                                {fecha(p.fecha)}
                                                <span className="text-muted-foreground block font-mono text-[11px]">MP {p.mpId}</span>
                                            </td>
                                            <td className="px-3 py-4">
                                                {p.empresa ? (
                                                    <Link href={`/superadmin/empresas/${p.empresa.id}`} className="font-medium hover:underline">
                                                        {p.empresa.nombre}
                                                    </Link>
                                                ) : (
                                                    <span className="text-muted-foreground">Empresa borrada</span>
                                                )}
                                            </td>
                                            <td className="text-muted-foreground hidden px-3 py-4 md:table-cell">
                                                {p.plan ? `${p.plan}${p.periodo ? ` · ${p.periodo}` : ''}` : '—'}
                                            </td>
                                            <td className="px-3 py-4">
                                                <Insignia tono={e.tono}>{e.texto}</Insignia>
                                            </td>
                                            <td className="px-6 py-4 text-right font-medium tabular-nums">{pesos(p.monto)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </ZonaScroll>
                )}
                <Paginacion pagina={pagos} />
            </Tarjeta>
        </SuperAdminLayout>
    );
}
