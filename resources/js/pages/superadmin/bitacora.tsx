import { Buscador, fechaHora, Paginacion, Tarjeta, Vacio, type Paginado } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { Select } from '@hanami/ui';
import { Link, router } from '@inertiajs/react';

type Fila = {
    id: number;
    accion: string;
    descripcion: string;
    detalle: Record<string, unknown> | null;
    quien: string;
    empresa: { id: number; nombre: string } | null;
    ip: string | null;
    fecha: string;
};

type Props = {
    filas: Paginado<Fila>;
    filtros: { grupo: string; empresa: number | null; q: string };
    grupos: { id: string; nombre: string }[];
    empresas: { id: number; nombre: string }[];
};

const TODAS = 'todas';

/** El detalle sin lo que ya dice la descripción, como «clave: valor». */
const detalle = (d: Fila['detalle']) =>
    d
        ? Object.entries(d)
              .filter(([, v]) => v !== null && v !== '')
              .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
              .join(' · ')
        : '';

export default function Bitacora({ filas, filtros, grupos, empresas }: Props) {
    const filtrar = (cambio: Partial<{ grupo: string; empresa: string }>) =>
        router.get(
            '/superadmin/bitacora',
            {
                q: filtros.q || undefined,
                grupo: filtros.grupo || undefined,
                empresa: filtros.empresa ?? undefined,
                ...Object.fromEntries(Object.entries(cambio).map(([k, v]) => [k, v === TODAS ? undefined : v])),
            },
            { preserveState: true, replace: true },
        );

    return (
        <SuperAdminLayout titulo="Bitácora" descripcion="Quién hizo qué y cuándo, en todas las empresas. No se edita ni se borra.">
            <div className="flex flex-wrap items-end gap-3">
                <Buscador
                    etiqueta="Buscar en la bitácora"
                    valor={filtros.q}
                    filtros={{ grupo: filtros.grupo || undefined, empresa: filtros.empresa ?? undefined }}
                />
                <Select
                    label="Tipo de acción"
                    value={filtros.grupo || TODAS}
                    onValueChange={(v) => v && filtrar({ grupo: v })}
                    items={[{ value: TODAS, label: 'Todas' }, ...grupos.map((g) => ({ value: g.id, label: g.nombre }))]}
                />
                <Select
                    label="Empresa"
                    value={filtros.empresa ? String(filtros.empresa) : TODAS}
                    onValueChange={(v) => v && filtrar({ empresa: v })}
                    items={[{ value: TODAS, label: 'Todas' }, ...empresas.map((e) => ({ value: String(e.id), label: e.nombre }))]}
                />
            </div>

            <Tarjeta>
                {filas.data.length === 0 ? (
                    <Vacio>No hay acciones con esos filtros.</Vacio>
                ) : (
                    <ul className="divide-border divide-y">
                        {filas.data.map((f) => (
                            <li key={f.id} className="grid gap-0.5 px-6 py-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
                                <span className="text-muted-foreground text-xs tabular-nums sm:pt-0.5">{fechaHora(f.fecha)}</span>
                                <span className="grid min-w-0 gap-0.5">
                                    <span className="text-pretty">
                                        <span className="font-medium">{f.quien}</span> · {f.descripcion}
                                    </span>
                                    <span className="text-muted-foreground text-xs break-words">
                                        {f.empresa ? (
                                            <Link href={`/superadmin/empresas/${f.empresa.id}`} className="hover:text-foreground font-medium">
                                                {f.empresa.nombre}
                                            </Link>
                                        ) : (
                                            'Sin empresa'
                                        )}
                                        {' · '}
                                        <code className="font-mono">{f.accion}</code>
                                        {detalle(f.detalle) && ` · ${detalle(f.detalle)}`}
                                        {f.ip && ` · ${f.ip}`}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
                <Paginacion pagina={filas} />
            </Tarjeta>
        </SuperAdminLayout>
    );
}
