import { Icono } from '@/components/reservas/comun';
import { Button } from '@/components/ui-hanami/button';
import { Menu, MenuContent, MenuTrigger } from '@/components/ui-hanami/menu';
import { Pagination, PaginationList } from '@/components/ui-hanami/pagination';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui-hanami/table';
import { MoreHorizontalIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { useMemo, useState, type ReactNode } from 'react';

type Orden = 'ascending' | 'descending';

export type Columna<T> = {
    id: string;
    titulo: string;
    celda: (fila: T) => ReactNode;
    /** Con esto, el encabezado ordena. */
    ordenar?: (fila: T) => string | number;
    derecha?: boolean;
    /** Se esconde cuando la tabla es más angosta que eso. */
    ocultarBajo?: 'sm' | 'md' | 'lg';
    /** Lo que va en el pie (totales). */
    pie?: ReactNode;
};

/* Como las tablas de HeroUI: el encabezado va sobre la bandeja gris y el cuerpo es un bloque blanco
   redondeado con divisores finos. */
const FILA = cn(
    '[&>td]:bg-card [&>td]:border-border/80 border-0 [&>td]:h-auto [&>td]:border-b [&>td]:py-3 last:[&>td]:border-b-0',
    'first:[&>td:first-child]:rounded-tl-2xl last:[&>td:first-child]:rounded-bl-2xl first:[&>td:last-child]:rounded-tr-2xl last:[&>td:last-child]:rounded-br-2xl',
);
const HOVER = 'hover:bg-transparent hover:[&>td]:bg-[color-mix(in_oklab,var(--muted)_55%,var(--card))] [&>td]:transition-colors';

// Literales para que Tailwind los vea.
const OCULTAR = { sm: '@max-[36rem]:hidden', md: '@max-[48rem]:hidden', lg: '@max-[64rem]:hidden' } as const;

/**
 * La Table de ui.hanami con la forma de las de HeroUI: bandeja gris, cuerpo blanco, encabezados que ordenan,
 * paginación abajo a la derecha y scroll lateral en el teléfono.
 */
export function Tabla<T>({
    nombre,
    filas,
    columnas,
    clave,
    ordenInicial,
    porPagina = 12,
    acciones,
    describir,
    vacio,
    atenuada,
    servidor,
    className,
}: {
    nombre: string;
    filas: T[];
    columnas: Columna<T>[];
    clave: (fila: T) => string;
    ordenInicial?: { id: string; dir: Orden };
    porPagina?: number;
    /** Ítems del menú «…» de cada fila; null si esa fila no tiene. */
    acciones?: (fila: T) => ReactNode;
    /** Cómo se nombra la fila en el botón «…» («Más acciones de …»). */
    describir?: (fila: T) => string;
    vacio?: ReactNode;
    atenuada?: (fila: T) => boolean;
    /** Cuando pagina el servidor: las filas ya vienen cortadas. */
    servidor?: { total: number; pagina: number; porPagina: number; irA: (pagina: number) => void };
    className?: string;
}) {
    const [orden, setOrden] = useState(ordenInicial);
    const [pagina, setPagina] = useState(1);

    const ordenadas = useMemo(() => {
        const col = columnas.find((c) => c.id === orden?.id);
        if (!orden || !col?.ordenar) return filas;
        const valor = col.ordenar;
        const signo = orden.dir === 'ascending' ? 1 : -1;
        return [...filas].sort((a, b) => {
            const x = valor(a);
            const y = valor(b);
            return signo * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es'));
        });
    }, [filas, columnas, orden]);

    const cuantas = servidor?.total ?? ordenadas.length;
    const tamano = servidor?.porPagina ?? porPagina;
    const paginas = Math.max(1, Math.ceil(cuantas / tamano));
    const actual = servidor?.pagina ?? Math.min(pagina, paginas);
    const visibles = servidor ? ordenadas : ordenadas.slice((actual - 1) * tamano, actual * tamano);
    const conPie = columnas.some((c) => c.pie !== undefined);

    const ordenarPor = (id: string) => {
        setOrden((o) => ({ id, dir: o?.id === id && o.dir === 'descending' ? 'ascending' : 'descending' }));
        setPagina(1);
    };
    const total = columnas.length + (acciones ? 1 : 0);

    return (
        <div className={cn('@container flex w-full flex-col gap-3', className)}>
            <div className="bg-muted rounded-[20px] px-1 pb-1">
                <Table aria-label={nombre} className="border-separate border-spacing-0 text-[color:var(--tinta)] [--table-padding:1rem]">
                    <TableHeader className="[&_tr]:border-0">
                        <TableRow>
                            {columnas.map((c) => (
                                <TableHead
                                    key={c.id}
                                    className={cn(c.derecha && 'text-right [&_button]:ml-auto', c.ocultarBajo && OCULTAR[c.ocultarBajo])}
                                    sort={c.ordenar ? (orden?.id === c.id ? orden.dir : 'none') : undefined}
                                    onSort={c.ordenar ? () => ordenarPor(c.id) : undefined}
                                >
                                    {c.titulo}
                                </TableHead>
                            ))}
                            {acciones && (
                                <TableHead className="w-px">
                                    <span className="sr-only">Acciones</span>
                                </TableHead>
                            )}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibles.length === 0 && vacio ? (
                            <TableRow className={FILA}>
                                <TableCell colSpan={total} className="text-muted-foreground h-32 text-center whitespace-normal">
                                    {vacio}
                                </TableCell>
                            </TableRow>
                        ) : (
                            visibles.map((f) => {
                                const menu = acciones?.(f);
                                return (
                                    <TableRow key={clave(f)} className={cn(FILA, HOVER, atenuada?.(f) && '[&>td]:text-muted-foreground')}>
                                        {columnas.map((c) => (
                                            <TableCell key={c.id} className={cn(c.derecha && 'text-right', c.ocultarBajo && OCULTAR[c.ocultarBajo])}>
                                                {c.celda(f)}
                                            </TableCell>
                                        ))}
                                        {acciones && (
                                            <TableCell className="w-px pl-1 text-right">
                                                {menu && (
                                                    <Menu>
                                                        <MenuTrigger
                                                            render={
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon-sm"
                                                                    aria-label={`Más acciones de ${describir?.(f) ?? clave(f)}`}
                                                                />
                                                            }
                                                        >
                                                            <Icono icono={MoreHorizontalIcon} />
                                                        </MenuTrigger>
                                                        <MenuContent align="end" className="min-w-[180px]">
                                                            {menu}
                                                        </MenuContent>
                                                    </Menu>
                                                )}
                                            </TableCell>
                                        )}
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                    {conPie && (
                        <TableFooter className="border-0 bg-transparent">
                            <TableRow className="border-0">
                                {columnas.map((c) => (
                                    <TableCell key={c.id} className={cn(c.derecha && 'text-right', c.ocultarBajo && OCULTAR[c.ocultarBajo])}>
                                        {c.pie}
                                    </TableCell>
                                ))}
                                {acciones && <TableCell />}
                            </TableRow>
                        </TableFooter>
                    )}
                </Table>
            </div>
            {paginas > 1 && (
                <Pagination
                    aria-label={`Páginas de ${nombre.toLowerCase()}`}
                    total={cuantas}
                    pageSize={tamano}
                    page={actual}
                    onPageChange={servidor?.irA ?? setPagina}
                    className="self-end"
                >
                    <PaginationList />
                </Pagination>
            )}
        </div>
    );
}
