import { IconoKubai } from '@/components/icono-kubai';
import { Tabla, type Columna } from '@/components/productos/tabla';
import { Icono } from '@/components/reservas/comun';
import { Button } from '@/components/ui-hanami/button';
import { DatePicker } from '@/components/ui-hanami/date-picker';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui-hanami/empty';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import AppLayout from '@/layouts/app-layout';
import { ArrowLeft01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { Head, Link, router } from '@inertiajs/react';

// Igual que ProductoController::movimientos().
type Movimiento = {
    id: number;
    fecha: string;
    producto: string | null;
    local: string | null;
    quien: string | null;
    cantidad: number;
    saldo: number;
    motivo: string;
    nota: string | null;
};
type Filtros = { desde: string; hasta: string; local: number | null; producto: number | null };
type Pagina = {
    data: Movimiento[];
    current_page: number;
    per_page: number;
    total: number;
};
type Opcion = { id: number; nombre: string };

const fecha = (iso: string) =>
    new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·');

function Elegir({
    titulo,
    valor,
    opciones,
    todos,
    onChange,
}: {
    titulo: string;
    valor: number | null;
    opciones: Opcion[];
    todos: string;
    onChange: (v: number | null) => void;
}) {
    const id = `filtro-${titulo.toLowerCase()}`;
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <span id={id} className="text-muted-foreground text-xs">
                {titulo}
            </span>
            <Select value={valor ? String(valor) : 'todos'} onValueChange={(v) => v && onChange(v === 'todos' ? null : Number(v))}>
                <SelectTrigger aria-labelledby={id} className="w-full min-w-[170px]">
                    <SelectValue>{valor ? (opciones.find((o) => o.id === valor)?.nombre ?? todos) : todos}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="todos">{todos}</SelectItem>
                    {opciones.map((o) => (
                        <SelectItem key={o.id} value={String(o.id)}>
                            {o.nombre}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export default function Movimientos({
    movimientos,
    filtros,
    locales,
    productos,
}: {
    movimientos: Pagina;
    filtros: Filtros;
    locales: Opcion[];
    productos: Opcion[];
}) {
    const columnas: Columna<Movimiento>[] = [
        {
            id: 'fecha',
            titulo: 'Fecha',
            celda: (m) => <span className="text-muted-foreground">{fecha(m.fecha)}</span>,
        },
        {
            id: 'producto',
            titulo: 'Producto',
            celda: (m) => (
                <>
                    <span className="block max-w-[320px] truncate font-medium">{m.producto ?? 'Producto eliminado'}</span>
                    {m.nota && <span className="text-muted-foreground block max-w-[320px] truncate text-[12px]">{m.nota}</span>}
                </>
            ),
        },
        ...(locales.length > 1
            ? [
                  {
                      id: 'local',
                      titulo: 'Local',
                      ocultarBajo: 'md',
                      celda: (m) => <span className="text-muted-foreground">{m.local}</span>,
                  } as Columna<Movimiento>,
              ]
            : []),
        { id: 'motivo', titulo: 'Motivo', ocultarBajo: 'sm', celda: (m) => m.motivo },
        {
            id: 'cantidad',
            titulo: 'Cantidad',
            derecha: true,
            celda: (m) => (
                <span className={cn('font-medium', m.cantidad > 0 ? 'text-success' : m.cantidad < 0 && 'text-danger')}>
                    {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                </span>
            ),
        },
        { id: 'saldo', titulo: 'Quedó', derecha: true, celda: (m) => m.saldo },
        { id: 'quien', titulo: 'Quién', ocultarBajo: 'lg', celda: (m) => <span className="text-muted-foreground">{m.quien ?? '—'}</span> },
    ];
    const filtrar = (cambio: Partial<Filtros>, page?: number) => {
        const f = { ...filtros, ...cambio };
        router.get(
            '/productos/movimientos',
            {
                desde: f.desde,
                hasta: f.hasta,
                ...(f.local ? { local: f.local } : {}),
                ...(f.producto ? { producto: f.producto } : {}),
                ...(page && page > 1 ? { page } : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    return (
        <AppLayout>
            <Head title="Movimiento de stock" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Movimiento de stock" className="h-full">
                    <ScrollAreaContent>
                        <div className="w-full px-5 pt-8 pb-24 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="inbox" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Productos</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Movimiento de stock</h1>
                                    </div>
                                </div>
                                <Button render={<Link href="/productos" />} variant="ghost" className="ml-auto">
                                    <Icono icono={ArrowLeft01Icon} />
                                    Volver al inventario
                                </Button>
                            </header>

                            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span id="filtro-desde" className="text-muted-foreground text-xs">
                                        Desde
                                    </span>
                                    <DatePicker
                                        aria-labelledby="filtro-desde"
                                        locale="es-CL"
                                        max={filtros.hasta}
                                        value={filtros.desde}
                                        onValueChange={(v) => typeof v === 'string' && filtrar({ desde: v })}
                                    />
                                </div>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span id="filtro-hasta" className="text-muted-foreground text-xs">
                                        Hasta
                                    </span>
                                    <DatePicker
                                        aria-labelledby="filtro-hasta"
                                        locale="es-CL"
                                        min={filtros.desde}
                                        value={filtros.hasta}
                                        onValueChange={(v) => typeof v === 'string' && filtrar({ hasta: v })}
                                    />
                                </div>
                                {locales.length > 1 && (
                                    <Elegir
                                        titulo="Local"
                                        valor={filtros.local}
                                        opciones={locales}
                                        todos="Todos los locales"
                                        onChange={(v) => filtrar({ local: v })}
                                    />
                                )}
                                <Elegir
                                    titulo="Producto"
                                    valor={filtros.producto}
                                    opciones={productos}
                                    todos="Todos"
                                    onChange={(v) => filtrar({ producto: v })}
                                />
                            </div>

                            {movimientos.data.length === 0 ? (
                                <Empty className="border-border mt-6 rounded-3xl border">
                                    <EmptyHeader>
                                        <EmptyTitle>Sin movimientos en estas fechas</EmptyTitle>
                                        <EmptyDescription>
                                            Cuando entre o salga stock, o lo cuentes, aparece aquí con quién lo hizo y por qué.
                                        </EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            ) : (
                                <>
                                    <p className="text-muted-foreground mt-6 text-[12px] tabular-nums">
                                        {movimientos.total === 1 ? '1 movimiento' : `${movimientos.total} movimientos`}
                                    </p>
                                    <Tabla<Movimiento>
                                        nombre="Movimientos de stock"
                                        className="mt-3"
                                        filas={movimientos.data}
                                        columnas={columnas}
                                        clave={(m) => String(m.id)}
                                        servidor={{
                                            total: movimientos.total,
                                            pagina: movimientos.current_page,
                                            porPagina: movimientos.per_page,
                                            irA: (p) => filtrar({}, p),
                                        }}
                                    />
                                </>
                            )}
                        </div>
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>
        </AppLayout>
    );
}
