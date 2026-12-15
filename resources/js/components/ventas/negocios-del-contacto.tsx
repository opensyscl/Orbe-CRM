import { Add01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type NegocioDelContacto } from '@/types/ventas';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@inertiajs/react';
import { dinero } from './util';

const tonoEtapa: Record<NegocioDelContacto['desenlace'], string> = {
    normal: 'text-muted-foreground',
    ganado: 'text-success',
    perdido: 'text-danger',
};

/** Los negocios de un contacto y el enlace para crear uno (ligado a la conversación, si la hay). */
export function NegociosDelContacto({ negocios, nuevo }: { negocios: NegocioDelContacto[]; nuevo: string }) {
    return (
        <div className="grid gap-2">
            {negocios.length === 0 ? (
                <p className="text-muted-foreground text-[13px]">Todavía no hay negocios con este contacto.</p>
            ) : (
                <ul aria-label="Negocios del contacto" className="-mx-2 grid gap-0.5">
                    {negocios.map((n) => (
                        <li key={n.id}>
                            <Link href={`/ventas/${n.id}`} className="hover:bg-accent grid gap-0.5 rounded-lg px-2 py-1.5">
                                <span className="truncate text-[13px] font-medium">{n.titulo}</span>
                                <span className="flex justify-between gap-2 text-xs">
                                    <span className={cn(tonoEtapa[n.desenlace])}>{n.etapa}</span>
                                    <span className="text-muted-foreground tabular-nums">{dinero(n.monto)}</span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <Link href={nuevo} className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-[13px]">
                <HugeiconsIcon icon={Add01Icon} size={14} className="size-3.5" aria-hidden />
                Crear negocio
            </Link>
        </div>
    );
}
