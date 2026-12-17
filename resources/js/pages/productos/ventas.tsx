import { IconoKubai } from '@/components/icono-kubai';
import { Miniatura } from '@/components/productos/foto';
import { Tabla, type Columna } from '@/components/productos/tabla';
import { Icono, sinTildes } from '@/components/reservas/comun';
import { pesos } from '@/components/reservas/servicio';
import { Badge } from '@/components/ui-hanami/badge';
import { Button } from '@/components/ui-hanami/button';
import { DatePicker } from '@/components/ui-hanami/date-picker';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui-hanami/empty';
import { Input } from '@/components/ui-hanami/input';
import { MenuItem } from '@/components/ui-hanami/menu';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from '@/components/ui-hanami/tabs';
import AppLayout from '@/layouts/app-layout';
import { ArrowLeft01Icon, Download04Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';

// Igual que VentaProductoController::index().
type Filtros = { desde: string; hasta: string; local: number | null };
type Totales = { ventas: number; unidades: number; total: number; comision: number };
type PorProducto = { nombre: string; foto?: string | null; unidades: number; total: number; comision: number };
type PorVendedor = PorProducto & { ventas: number };
type Venta = {
    id: number;
    fecha: string;
    producto: string;
    foto: string | null;
    local: string | null;
    vendedor: string | null;
    cliente: string | null;
    cantidad: number;
    precio: number;
    total: number;
    comision: number;
    anulada: boolean;
    nota: string | null;
};
type Opcion = { id: number; nombre: string };
type Vista = 'productos' | 'vendedores' | 'detalle';

const fecha = (iso: string) =>
    new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·');

function Dato({ titulo, valor }: { titulo: string; valor: ReactNode }) {
    return (
        <div className="border-border bg-card grid gap-1 rounded-3xl border px-5 py-4">
            <span className="text-muted-foreground text-xs">{titulo}</span>
            <span className="text-xl font-semibold tabular-nums">{valor}</span>
        </div>
    );
}

export default function Ventas({
    filtros,
    totales,
    porProducto,
    porVendedor,
    detalle,
    locales,
}: {
    filtros: Filtros;
    totales: Totales;
    porProducto: PorProducto[];
    porVendedor: PorVendedor[];
    detalle: Venta[];
    locales: Opcion[];
}) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [vista, setVista] = useState<Vista>('productos');
    const [anulando, setAnulando] = useState<number>();
    const [busqueda, setBusqueda] = useState('');
    const [estado, setEstado] = useState<'todas' | 'vendidas' | 'anuladas'>('todas');
    const consulta = (f: Filtros) => ({ desde: f.desde, hasta: f.hasta, ...(f.local ? { local: f.local } : {}) });
    const filtrar = (cambio: Partial<Filtros>) =>
        router.get('/productos/ventas', consulta({ ...filtros, ...cambio }), { preserveState: true, preserveScroll: true, replace: true });
    const reporte = `/productos/ventas/descargar?${new URLSearchParams(Object.entries(consulta(filtros)).map(([k, v]) => [k, String(v)]))}`;
    const anular = (v: Venta) => {
        if (!window.confirm(`¿Anular la venta de ${v.cantidad} × ${v.producto}? El stock vuelve a ${v.local ?? 'su local'}.`)) return;
        router.patch(
            `/productos/ventas/${v.id}/anular`,
            {},
            { preserveScroll: true, onStart: () => setAnulando(v.id), onFinish: () => setAnulando(undefined) },
        );
    };
    const variosLocales = locales.length > 1;
    const texto = sinTildes(busqueda.trim().toLowerCase());
    const filtradas = detalle.filter(
        (v) =>
            (estado === 'todas' || v.anulada === (estado === 'anuladas')) &&
            (!texto || sinTildes([v.producto, v.cliente, v.vendedor, v.nota].filter(Boolean).join(' ').toLowerCase()).includes(texto)),
    );
    const columnasProducto: Columna<PorProducto>[] = [
        {
            id: 'nombre',
            titulo: 'Producto',
            ordenar: (p) => sinTildes(p.nombre.toLowerCase()),
            celda: (p) => (
                <span className="flex items-center gap-3">
                    <Miniatura foto={p.foto} className="size-8 rounded-lg" />
                    <span className="max-w-[320px] truncate font-medium">{p.nombre}</span>
                </span>
            ),
            pie: <span className="text-muted-foreground">Total</span>,
        },
        { id: 'unidades', titulo: 'Unidades', derecha: true, ordenar: (p) => p.unidades, celda: (p) => p.unidades, pie: totales.unidades },
        {
            id: 'total',
            titulo: 'Total',
            derecha: true,
            ordenar: (p) => p.total,
            celda: (p) => <span className="font-medium">{pesos(p.total)}</span>,
            pie: pesos(totales.total),
        },
        {
            id: 'comision',
            titulo: 'Comisión',
            derecha: true,
            ocultarBajo: 'sm',
            ordenar: (p) => p.comision,
            celda: (p) => <span className="text-muted-foreground">{pesos(p.comision)}</span>,
            pie: pesos(totales.comision),
        },
    ];
    const columnasVendedor: Columna<PorVendedor>[] = [
        {
            id: 'nombre',
            titulo: 'Vendedor',
            ordenar: (v) => sinTildes(v.nombre.toLowerCase()),
            celda: (v) => <span className="font-medium">{v.nombre}</span>,
            pie: <span className="text-muted-foreground">Total</span>,
        },
        { id: 'ventas', titulo: 'Ventas', derecha: true, ocultarBajo: 'sm', ordenar: (v) => v.ventas, celda: (v) => v.ventas, pie: totales.ventas },
        { id: 'unidades', titulo: 'Unidades', derecha: true, ordenar: (v) => v.unidades, celda: (v) => v.unidades, pie: totales.unidades },
        { id: 'total', titulo: 'Total', derecha: true, ordenar: (v) => v.total, celda: (v) => pesos(v.total), pie: pesos(totales.total) },
        {
            id: 'comision',
            titulo: 'Comisión',
            derecha: true,
            ordenar: (v) => v.comision,
            celda: (v) => <span className="font-medium">{pesos(v.comision)}</span>,
            pie: pesos(totales.comision),
        },
    ];
    const columnasDetalle: Columna<Venta>[] = [
        {
            id: 'fecha',
            titulo: 'Fecha',
            ordenar: (v) => v.fecha,
            celda: (v) => <span className="text-muted-foreground">{fecha(v.fecha)}</span>,
        },
        {
            id: 'producto',
            titulo: 'Producto',
            ordenar: (v) => sinTildes(v.producto.toLowerCase()),
            celda: (v) => {
                const sub = [`${v.cantidad} × ${pesos(v.precio)}`, v.cliente, variosLocales ? v.local : null, v.nota].filter(Boolean).join(' · ');
                return (
                    <span className="flex items-center gap-3">
                        <Miniatura foto={v.foto} className={cn('size-8 rounded-lg', v.anulada && 'opacity-50')} />
                        <span className="min-w-0">
                            <span className={cn('block max-w-[320px] truncate font-medium', v.anulada && 'line-through')}>{v.producto}</span>
                            <span className="text-muted-foreground block max-w-[320px] truncate text-[12px]">{sub}</span>
                        </span>
                    </span>
                );
            },
        },
        {
            id: 'vendedor',
            titulo: 'Vendedor',
            ocultarBajo: 'md',
            ordenar: (v) => v.vendedor ?? '',
            celda: (v) => <span className="text-muted-foreground">{v.vendedor ?? '—'}</span>,
        },
        {
            id: 'estado',
            titulo: 'Estado',
            ocultarBajo: 'sm',
            celda: (v) => <Badge variant={v.anulada ? 'secondary' : 'success'}>{v.anulada ? 'Anulada' : 'Vendida'}</Badge>,
        },
        {
            id: 'total',
            titulo: 'Total',
            derecha: true,
            ordenar: (v) => v.total,
            celda: (v) => <span className={cn('font-medium', v.anulada && 'line-through')}>{pesos(v.total)}</span>,
        },
        {
            id: 'comision',
            titulo: 'Comisión',
            derecha: true,
            ocultarBajo: 'lg',
            ordenar: (v) => v.comision,
            celda: (v) => <span className="text-muted-foreground">{pesos(v.comision)}</span>,
        },
    ];

    return (
        <AppLayout>
            <Head title="Venta de productos" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Venta de productos" className="h-full">
                    <ScrollAreaContent>
                        <div className="w-full px-5 pt-8 pb-24 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="inbox" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Productos</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Venta de productos</h1>
                                    </div>
                                </div>
                                <div className="ml-auto flex flex-wrap items-center gap-2">
                                    <Button render={<Link href="/productos" />} variant="ghost">
                                        <Icono icono={ArrowLeft01Icon} />
                                        Volver al inventario
                                    </Button>
                                    <Button render={<a href={reporte} />}>
                                        <Icono icono={Download04Icon} />
                                        Descargar reporte
                                    </Button>
                                </div>
                            </header>

                            <div className={cn('mt-6 grid grid-cols-2 gap-3', variosLocales && 'md:grid-cols-3')}>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span id="ventas-desde" className="text-muted-foreground text-xs">
                                        Desde
                                    </span>
                                    <DatePicker
                                        aria-labelledby="ventas-desde"
                                        locale="es-CL"
                                        max={filtros.hasta}
                                        value={filtros.desde}
                                        onValueChange={(v) => typeof v === 'string' && filtrar({ desde: v })}
                                    />
                                </div>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span id="ventas-hasta" className="text-muted-foreground text-xs">
                                        Hasta
                                    </span>
                                    <DatePicker
                                        aria-labelledby="ventas-hasta"
                                        locale="es-CL"
                                        min={filtros.desde}
                                        value={filtros.hasta}
                                        onValueChange={(v) => typeof v === 'string' && filtrar({ hasta: v })}
                                    />
                                </div>
                                {variosLocales && (
                                    <div className="col-span-2 flex min-w-0 flex-col gap-1 md:col-span-1">
                                        <span id="ventas-local" className="text-muted-foreground text-xs">
                                            Local
                                        </span>
                                        <Select
                                            value={filtros.local ? String(filtros.local) : 'todos'}
                                            onValueChange={(v) => v && filtrar({ local: v === 'todos' ? null : Number(v) })}
                                        >
                                            <SelectTrigger aria-labelledby="ventas-local" className="w-full">
                                                <SelectValue>
                                                    {locales.find((l) => l.id === filtros.local)?.nombre ?? 'Todos los locales'}
                                                </SelectValue>
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="todos">Todos los locales</SelectItem>
                                                {locales.map((l) => (
                                                    <SelectItem key={l.id} value={String(l.id)}>
                                                        {l.nombre}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                            </div>

                            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                                <Dato titulo="Ventas" valor={totales.ventas} />
                                <Dato titulo="Unidades" valor={totales.unidades} />
                                <Dato titulo="Total vendido" valor={pesos(totales.total)} />
                                <Dato titulo="Comisiones" valor={pesos(totales.comision)} />
                            </div>

                            {detalle.length === 0 ? (
                                <Empty className="border-border mt-5 rounded-3xl border">
                                    <EmptyHeader>
                                        <EmptyTitle>Sin ventas en estas fechas</EmptyTitle>
                                        <EmptyDescription>
                                            Vende desde el inventario con «Vender»: descuenta el stock y deja la comisión aquí.
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    <EmptyContent>
                                        <Button render={<Link href="/productos" />}>Ir al inventario</Button>
                                    </EmptyContent>
                                </Empty>
                            ) : (
                                <Tabs value={vista} onValueChange={(v) => setVista(v as Vista)} className="mt-5">
                                    <TabsList aria-label="Ver ventas">
                                        <TabsTab value="productos">Por producto</TabsTab>
                                        <TabsTab value="vendedores">Por vendedor</TabsTab>
                                        <TabsTab value="detalle">Detalle</TabsTab>
                                    </TabsList>
                                    <TabsPanels className="mt-4">
                                        <TabsPanel value="productos">
                                            <Tabla<PorProducto>
                                                nombre="Ventas por producto"
                                                filas={porProducto}
                                                columnas={columnasProducto}
                                                clave={(p) => p.nombre}
                                                ordenInicial={{ id: 'total', dir: 'descending' }}
                                            />
                                        </TabsPanel>
                                        <TabsPanel value="vendedores">
                                            <Tabla<PorVendedor>
                                                nombre="Ventas por vendedor"
                                                filas={porVendedor}
                                                columnas={columnasVendedor}
                                                clave={(v) => v.nombre}
                                                ordenInicial={{ id: 'total', dir: 'descending' }}
                                            />
                                        </TabsPanel>
                                        <TabsPanel value="detalle">
                                            <div className="mb-3 flex flex-wrap items-center gap-2">
                                                <Input
                                                    aria-label="Buscar en el detalle de ventas"
                                                    placeholder="Producto, cliente o nota"
                                                    value={busqueda}
                                                    onChange={(e) => setBusqueda(e.target.value)}
                                                    className="w-full max-w-[280px]"
                                                />
                                                <Select value={estado} onValueChange={(v) => v && setEstado(v as typeof estado)}>
                                                    <SelectTrigger aria-label="Estado de la venta" className="w-[150px]">
                                                        <SelectValue>
                                                            {{ todas: 'Todas', vendidas: 'Vendidas', anuladas: 'Anuladas' }[estado]}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="todas">Todas</SelectItem>
                                                        <SelectItem value="vendidas">Vendidas</SelectItem>
                                                        <SelectItem value="anuladas">Anuladas</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <span className="text-muted-foreground ml-auto text-[12px] tabular-nums">
                                                    {filtradas.length === 1 ? '1 venta' : `${filtradas.length} ventas`}
                                                </span>
                                            </div>
                                            <Tabla<Venta>
                                                nombre="Detalle de ventas"
                                                filas={filtradas}
                                                columnas={columnasDetalle}
                                                clave={(v) => String(v.id)}
                                                ordenInicial={{ id: 'fecha', dir: 'descending' }}
                                                atenuada={(v) => v.anulada}
                                                describir={(v) => `la venta ${v.id} de ${v.producto}`}
                                                vacio="Ninguna venta coincide. Prueba con otro texto o cambia el estado."
                                                acciones={
                                                    gestiona
                                                        ? (v) =>
                                                              v.anulada ? null : (
                                                                  <MenuItem
                                                                      value="anular"
                                                                      label={`Anular la venta ${v.id} de ${v.producto}`}
                                                                      data-agent-confirm="¿Anular esta venta? El stock vuelve al local."
                                                                      className="text-danger"
                                                                      disabled={anulando === v.id}
                                                                      onClick={() => anular(v)}
                                                                  >
                                                                      Anular venta
                                                                  </MenuItem>
                                                              )
                                                        : undefined
                                                }
                                            />
                                            {detalle.length === 200 && (
                                                <p className="text-muted-foreground mt-3 text-xs">
                                                    Se ven las 200 más recientes. Para el resto, acota las fechas o descarga el reporte.
                                                </p>
                                            )}
                                        </TabsPanel>
                                    </TabsPanels>
                                </Tabs>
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
