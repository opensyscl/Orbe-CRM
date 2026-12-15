import { Insignia } from '@/components/insignia';
import { Buscador, EntrarComo, fecha, Paginacion, Tarjeta, Vacio, type Paginado } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { Mail01Icon } from '@/lib/iconos';
import { Button } from '@hanami/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';

type Usuario = {
    id: number;
    nombre: string;
    correo: string;
    rol: string | null;
    superAdmin: boolean;
    empresa: { id: number; nombre: string } | null;
    alta: string | null;
};

type Props = { usuarios: Paginado<Usuario>; filtros: { q: string } };

const ROLES: Record<string, string> = { admin: 'Administrador', agente: 'Agente' };

function MandarEnlace({ u }: { u: Usuario }) {
    const aviso = `¿Mandarle a ${u.correo} un link para cambiar la contraseña?`;
    return (
        <Button
            data-agent-confirm={aviso}
            onClick={() => window.confirm(aviso) && router.post(`/superadmin/usuarios/${u.id}/enlace`, {}, { preserveScroll: true })}
        >
            <HugeiconsIcon icon={Mail01Icon} size={14} aria-hidden className="size-3.5" />
            <span className="sr-only">Mandar a {u.nombre} el</span> Link de contraseña
        </Button>
    );
}

export default function Usuarios({ usuarios, filtros }: Props) {
    return (
        <SuperAdminLayout titulo="Usuarios" descripcion="Las personas de todas las empresas. Búscalas por nombre o correo para ayudarlas.">
            <Buscador etiqueta="Buscar por nombre o correo" valor={filtros.q} />

            <Tarjeta>
                {usuarios.data.length === 0 ? (
                    <Vacio>{filtros.q ? `Nadie coincide con «${filtros.q}». Prueba con parte del correo.` : 'Todavía no hay usuarios.'}</Vacio>
                ) : (
                    <ul className="divide-border divide-y">
                        {usuarios.data.map((u) => (
                            <li key={u.id} className="flex flex-wrap items-center gap-3 px-6 py-4">
                                <span className="grid min-w-0 flex-1 basis-56">
                                    <span className="flex items-center gap-2 truncate font-medium">
                                        {u.nombre}
                                        {u.superAdmin && <Insignia tono="purple">Super admin</Insignia>}
                                    </span>
                                    <span className="text-muted-foreground truncate text-xs">{u.correo}</span>
                                </span>
                                <span className="grid w-48 min-w-0 text-xs">
                                    {u.empresa ? (
                                        <Link href={`/superadmin/empresas/${u.empresa.id}`} className="truncate font-medium hover:underline">
                                            {u.empresa.nombre}
                                        </Link>
                                    ) : (
                                        <span className="text-muted-foreground">Sin empresa</span>
                                    )}
                                    <span className="text-muted-foreground tabular-nums">
                                        {ROLES[u.rol ?? ''] ?? 'Sin rol'}
                                        {u.alta && ` · desde el ${fecha(u.alta)}`}
                                    </span>
                                </span>
                                <span className="flex gap-2">
                                    <MandarEnlace u={u} />
                                    {!u.superAdmin && u.empresa && <EntrarComo id={u.id} nombre={u.nombre} />}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
                <Paginacion pagina={usuarios} />
            </Tarjeta>
        </SuperAdminLayout>
    );
}
