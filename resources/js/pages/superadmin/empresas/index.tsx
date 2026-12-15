import { Insignia } from '@/components/insignia';
import { NuevaEmpresa } from '@/components/superadmin/nueva-empresa';
import { Buscador, fecha, hace, Paginacion, Tarjeta, Vacio, type Paginado } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { ArrowRight01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';

type Empresa = {
    id: number;
    nombre: string;
    estado: 'activa' | 'suspendida';
    plan: string;
    usuarios: number;
    conversaciones: number;
    alta: string;
    ultimoAcceso: string | null;
};

type Props = { empresas: Paginado<Empresa>; filtros: { q: string; estado: string }; planes: { id: string; nombre: string }[] };

export default function Empresas({ empresas, filtros, planes }: Props) {
    const filtrar = (estado: string) =>
        router.get('/superadmin/empresas', { q: filtros.q || undefined, estado: estado || undefined }, { preserveState: true, replace: true });

    return (
        <SuperAdminLayout
            titulo="Empresas"
            descripcion="Tus clientes. Entra a una para ver su plan, su equipo y lo que hizo."
            acciones={<NuevaEmpresa planes={planes} />}
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Buscador etiqueta="Buscar empresa por nombre" valor={filtros.q} filtros={{ estado: filtros.estado || undefined }} />
                <SegmentedControl aria-label="Filtrar por estado" value={filtros.estado} onValueChange={(v) => filtrar(String(v ?? ''))}>
                    <SegmentedControlIndicator />
                    <SegmentedControlItem value="">Todas</SegmentedControlItem>
                    <SegmentedControlItem value="activa">Activas</SegmentedControlItem>
                    <SegmentedControlItem value="suspendida">Suspendidas</SegmentedControlItem>
                </SegmentedControl>
            </div>

            <Tarjeta>
                {empresas.data.length === 0 ? (
                    <Vacio>{filtros.q ? `Ninguna empresa se llama «${filtros.q}».` : 'No hay empresas con ese filtro.'}</Vacio>
                ) : (
                    <table className="w-full text-left">
                        <thead className="text-muted-foreground text-xs">
                            <tr className="border-border border-b">
                                <th className="px-6 py-4 font-medium">Empresa</th>
                                <th className="px-3 py-4 font-medium">Plan</th>
                                <th className="hidden px-3 py-4 text-right font-medium sm:table-cell">Equipo</th>
                                <th className="hidden px-3 py-4 text-right font-medium md:table-cell">Conversaciones</th>
                                <th className="hidden px-3 py-4 font-medium md:table-cell">Última actividad</th>
                                <th className="hidden px-3 py-4 font-medium lg:table-cell">Alta</th>
                                <th className="w-10" />
                            </tr>
                        </thead>
                        <tbody className="divide-border divide-y">
                            {empresas.data.map((e) => (
                                <tr key={e.id} className="hover:bg-muted/40 relative">
                                    <td className="px-6 py-4">
                                        <Link href={`/superadmin/empresas/${e.id}`} className="font-medium after:absolute after:inset-0">
                                            {e.nombre}
                                        </Link>
                                        {e.estado === 'suspendida' && (
                                            <Insignia tono="danger" className="ml-2">
                                                Suspendida
                                            </Insignia>
                                        )}
                                    </td>
                                    <td className="px-3 py-4">{e.plan}</td>
                                    <td className="hidden px-3 py-4 text-right tabular-nums sm:table-cell">{e.usuarios}</td>
                                    <td className="hidden px-3 py-4 text-right tabular-nums md:table-cell">{e.conversaciones}</td>
                                    <td className="hidden px-3 py-4 tabular-nums md:table-cell">
                                        <span
                                            className={cn(
                                                !e.ultimoAcceso || Date.now() - new Date(e.ultimoAcceso).getTime() > 14 * 864e5
                                                    ? 'text-warning'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {hace(e.ultimoAcceso)}
                                        </span>
                                    </td>
                                    <td className="text-muted-foreground hidden px-3 py-4 tabular-nums lg:table-cell">{fecha(e.alta)}</td>
                                    <td className="pr-4">
                                        <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden className="text-muted-foreground size-3.5" />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                <Paginacion pagina={empresas} />
            </Tarjeta>
        </SuperAdminLayout>
    );
}
