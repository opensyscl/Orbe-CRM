import { ListaFacturas, type FilaFactura } from '@/components/superadmin/facturas';
import { Cifra, ENLACE_BOTON, Paginacion, pesos, Tarjeta, Vacio, type Paginado } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { cn } from '@/lib/utils';
import { Select } from '@hanami/ui';
import { router } from '@inertiajs/react';

type Props = {
    facturas: Paginado<FilaFactura>;
    totales: { porCobrar: number; pendientes: number; vencido: number; vencidas: number; cobradoMes: number; emitidoMes: number };
    filtros: { estado: string; empresa: number | null };
    empresas: { id: number; nombre: string }[];
};

const TODAS = 'todas';

export default function Facturas({ facturas, totales, filtros, empresas }: Props) {
    const filtrar = (cambio: Partial<{ estado: string; empresa: string }>) => {
        const f = { estado: filtros.estado || TODAS, empresa: filtros.empresa ? String(filtros.empresa) : TODAS, ...cambio };
        router.get(
            '/superadmin/facturas',
            { estado: f.estado === TODAS ? undefined : f.estado, empresa: f.empresa === TODAS ? undefined : f.empresa },
            { preserveState: true, replace: true },
        );
    };

    return (
        <SuperAdminLayout
            titulo="Facturas"
            descripcion="Lo que se le cobra a cada empresa por su plan. Las de transferencia salen solas cada período y le llegan por correo; las de Mercado Pago quedan pagadas al cobrarse."
        >
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
                <Cifra
                    nombre="Por cobrar"
                    valor={pesos(totales.porCobrar)}
                    detalle={totales.pendientes === 1 ? '1 factura sin pagar' : `${totales.pendientes} facturas sin pagar`}
                    tono="bg-warning"
                />
                <Cifra
                    nombre="Vencido"
                    valor={pesos(totales.vencido)}
                    detalle={totales.vencidas === 0 ? 'Nada atrasado' : `${totales.vencidas} con la fecha pasada`}
                    tono="bg-danger"
                />
                <Cifra nombre="Cobrado este mes" valor={pesos(totales.cobradoMes)} detalle="Facturas pagadas desde el día 1" tono="bg-success" />
                <Cifra nombre="Facturado este mes" valor={pesos(totales.emitidoMes)} detalle="Emitido desde el día 1, con IVA" tono="bg-primary" />
            </div>

            <div className="flex flex-wrap items-end gap-3">
                <Select
                    label="Empresa"
                    value={filtros.empresa ? String(filtros.empresa) : TODAS}
                    onValueChange={(v) => v && filtrar({ empresa: v })}
                    items={[{ value: TODAS, label: 'Todas' }, ...empresas.map((e) => ({ value: String(e.id), label: e.nombre }))]}
                />
                <Select
                    label="Estado"
                    value={filtros.estado || TODAS}
                    onValueChange={(v) => v && filtrar({ estado: v })}
                    items={[
                        { value: TODAS, label: 'Todas' },
                        { value: 'pendiente', label: 'Por pagar' },
                        { value: 'vencida', label: 'Vencidas' },
                        { value: 'pagada', label: 'Pagadas' },
                        { value: 'anulada', label: 'Anuladas' },
                    ]}
                />
                <a
                    href={`/superadmin/facturas/exportar?${new URLSearchParams({
                        ...(filtros.estado ? { estado: filtros.estado } : {}),
                        ...(filtros.empresa ? { empresa: String(filtros.empresa) } : {}),
                    })}`}
                    className={cn(ENLACE_BOTON, 'ml-auto')}
                    aria-label="Exportar estas facturas a CSV"
                >
                    Exportar CSV
                </a>
            </div>

            <Tarjeta>
                {facturas.data.length === 0 ? (
                    <Vacio>
                        {filtros.estado || filtros.empresa
                            ? 'No hay facturas con esos filtros.'
                            : 'Todavía no hay facturas. Salen solas cuando a una empresa le toca pagar su plan: ponle un cobro al cambiarle el plan, o que pague con Mercado Pago.'}
                    </Vacio>
                ) : (
                    <ListaFacturas facturas={facturas.data} conEmpresa />
                )}
                <Paginacion pagina={facturas} />
            </Tarjeta>
        </SuperAdminLayout>
    );
}
