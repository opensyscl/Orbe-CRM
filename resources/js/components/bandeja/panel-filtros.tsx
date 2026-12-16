import { ZonaScroll } from '@/components/zona-scroll';
import {
    Archive02Icon,
    ArrowDown01Icon,
    CheckmarkCircle02Icon,
    FilterHorizontalIcon,
    InboxIcon,
    LeftToRightListBulletIcon,
    Message01Icon,
    PauseIcon,
    SentIcon,
    UserIcon,
} from '@/lib/iconos';
import { NUMERO } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type BandejaProps, type Canal, type Estado, type Filtros } from '@/types/bandeja';
import { HugeiconsIcon } from '@hugeicons/react';
import { router } from '@inertiajs/react';
import NumberFlow from '@number-flow/react';
import { useState, type ReactNode } from 'react';
import { CANALES, ESTADOS, VISTAS, queryDe } from './util';

const ICONO_ESTADO: Record<Estado, typeof InboxIcon> = {
    abierta: InboxIcon,
    pendiente: SentIcon,
    pospuesta: PauseIcon,
    resuelta: CheckmarkCircle02Icon,
};
const ORDEN_ESTADOS: Estado[] = ['abierta', 'pendiente', 'pospuesta', 'resuelta'];

/** Cuántos filtros recortan la lista además del estado (que siempre hay uno). */
const cuantos = (f: Filtros) => [f.canal, f.vista].filter(Boolean).length;

/**
 * Los filtros de la bandeja en su propia columna, con la forma de los de wasin-lite (`inbox/filtros.tsx`): grupos que
 * se pliegan y una fila por opción. Se marca en verde lo que recorta la lista; «Todas» y «Todos» marcan el lugar en gris.
 */
export function PanelFiltros({
    filtros,
    porEstado,
    cuantasArchivadas,
    abierta,
    className,
}: Pick<BandejaProps, 'filtros' | 'porEstado' | 'cuantasArchivadas'> & { abierta: number | null; className?: string }) {
    const ir = (cambios: Partial<Filtros>) =>
        router.get(abierta ? `/conversaciones/${abierta}` : '/conversaciones', queryDe(filtros, cambios), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    const activos = cuantos(filtros);

    return (
        <aside aria-label="Filtros de la bandeja" className={cn('flex min-h-0 flex-col', className)}>
            <div className="flex h-14 shrink-0 items-center gap-2 pr-2.5 pl-4">
                <HugeiconsIcon icon={FilterHorizontalIcon} size={15} className="text-muted-foreground size-[15px] shrink-0" aria-hidden />
                <span className="flex-1 text-sm font-semibold">Filtros</span>
                {activos > 0 && (
                    <button
                        type="button"
                        data-slot="filtro-item"
                        onClick={() => ir({ canal: null, vista: null })}
                        className="text-success hover:bg-success/10 h-7! min-h-0! cursor-pointer rounded-md border-0! bg-transparent! px-2! text-xs font-semibold shadow-none!"
                    >
                        Limpiar ({activos})
                    </button>
                )}
            </div>
            <ZonaScroll etiqueta="Filtros" contenido="flex flex-col px-2.5 pb-4">
                <Grupo titulo="Conversaciones">
                    {ORDEN_ESTADOS.map((e) => (
                        <Fila
                            key={e}
                            icono={ICONO_ESTADO[e]}
                            texto={ESTADOS[e].plural}
                            cantidad={porEstado[e]}
                            activo={!filtros.archivadas && filtros.estado === e}
                            neutro={e === 'abierta'}
                            onClick={() => ir({ estado: e, archivadas: false })}
                        />
                    ))}
                    <Fila
                        icono={Archive02Icon}
                        texto="Archivadas"
                        cantidad={cuantasArchivadas}
                        activo={filtros.archivadas}
                        onClick={() => ir({ archivadas: true })}
                    />
                </Grupo>

                <Grupo titulo="Vistas">
                    <Fila icono={LeftToRightListBulletIcon} texto="Todas" neutro activo={!filtros.vista} onClick={() => ir({ vista: null })} />
                    <Fila
                        icono={Message01Icon}
                        texto={VISTAS['sin-atender']}
                        activo={filtros.vista === 'sin-atender'}
                        onClick={() => ir({ vista: 'sin-atender' })}
                    />
                    <Fila
                        icono={UserIcon}
                        texto={VISTAS.menciones}
                        activo={filtros.vista === 'menciones'}
                        onClick={() => ir({ vista: 'menciones' })}
                    />
                </Grupo>

                <Grupo titulo="Canales">
                    <Fila icono={LeftToRightListBulletIcon} texto="Todos" neutro activo={!filtros.canal} onClick={() => ir({ canal: null })} />
                    {(Object.keys(CANALES) as Canal[]).map((c) => (
                        <Fila
                            key={c}
                            icono={CANALES[c].icono}
                            texto={CANALES[c].nombre}
                            activo={filtros.canal === c}
                            onClick={() => ir({ canal: c })}
                        />
                    ))}
                </Grupo>
            </ZonaScroll>
        </aside>
    );
}

/** Grupo plegable: el título con su flecha y las filas debajo. */
function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
    const [abierto, setAbierto] = useState(true);
    return (
        <div className="flex flex-col">
            <button
                type="button"
                data-slot="filtro-tab"
                onClick={() => setAbierto((a) => !a)}
                aria-expanded={abierto}
                aria-label={`${abierto ? 'Plegar' : 'Desplegar'} ${titulo}`}
                className="group text-foreground flex h-auto! min-h-0! cursor-pointer items-center gap-1 rounded-md border-0! bg-transparent! py-1.5! pr-1.5! pl-1.5! text-left text-[13px] font-semibold shadow-none!"
            >
                {titulo}
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={13}
                    className={cn(
                        'ml-auto size-[13px] transition-[rotate,opacity] duration-150 ease-out',
                        abierto ? 'opacity-100' : '-rotate-90 opacity-40 group-hover:opacity-100',
                    )}
                    aria-hidden
                />
            </button>
            {abierto && <div className="mb-3 flex flex-col gap-0.5">{children}</div>}
        </div>
    );
}

/** Una opción: ícono, nombre y, si la trae, cuántas conversaciones caen en ella. */
function Fila({
    icono,
    texto,
    activo,
    onClick,
    cantidad,
    neutro = false,
}: {
    icono: typeof InboxIcon;
    texto: string;
    activo: boolean;
    onClick: () => void;
    cantidad?: number;
    /** La opción que no filtra: marca el lugar en gris. */
    neutro?: boolean;
}) {
    const aplicado = activo && !neutro;
    return (
        <button
            type="button"
            data-slot="filtro-item"
            onClick={onClick}
            // aria-current y no aria-pressed: Hanami pinta todo [aria-pressed] con su fondo y pisa el verde.
            aria-current={activo ? 'true' : undefined}
            className={cn(
                'flex h-8! min-h-0! w-full cursor-pointer items-center gap-2 rounded-lg border-0! px-2! text-left text-[13px] shadow-none! transition-colors duration-150',
                aplicado
                    ? 'bg-success/10! text-success font-semibold'
                    : activo
                      ? 'bg-muted! text-foreground font-semibold'
                      : 'text-foreground hover:bg-muted/70! bg-transparent! font-medium',
            )}
        >
            <HugeiconsIcon
                icon={icono}
                size={15}
                className={cn('size-[15px] shrink-0', aplicado ? 'text-success' : 'text-muted-foreground')}
                aria-hidden
            />
            <span className="flex-1 truncate">{texto}</span>
            {cantidad !== undefined && (
                <span className={cn('shrink-0 text-xs tabular-nums', aplicado ? 'text-success' : 'text-muted-foreground')}>
                    <NumberFlow value={cantidad} {...NUMERO} />
                </span>
            )}
        </button>
    );
}
