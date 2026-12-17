import { IconoKubai } from '@/components/icono-kubai';
import { Tabla, type Columna } from '@/components/productos/tabla';
import { Campo, Icono, Opcion, sinTildes } from '@/components/reservas/comun';
import { Pesos } from '@/components/reservas/editor-servicio';
import { conPuntos, pesos, soloDigitos } from '@/components/reservas/servicio';
import { Badge } from '@/components/ui-hanami/badge';
import { Button } from '@/components/ui-hanami/button';
import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui-hanami/dialog';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui-hanami/empty';
import { Input } from '@/components/ui-hanami/input';
import { Item, ItemActions, ItemContent, ItemGroup, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui-hanami/menu';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui-hanami/segmented-control';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from '@/components/ui-hanami/tabs';
import AppLayout from '@/layouts/app-layout';
import {
    Add01Icon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    Download04Icon,
    Invoice01Icon,
    LeftToRightListBulletIcon,
    PencilEdit02Icon,
    UnavailableIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Alarmas, CargaMasiva, Vender } from '@/components/productos/dialogos';
import { ElegirFoto, Miniatura } from '@/components/productos/foto';
import { type Local, type OpcionProducto, type Producto, type Tipo } from '@/components/productos/tipos';

type Fila = Producto & { categoria: string | null; marca: string | null; formato: string | null; nivel: ReturnType<typeof nivel> };
type Props = { productos: Producto[]; opciones: OpcionProducto[]; locales: Local[]; motivos: Record<string, string> };

const TIPOS: Record<Tipo, { una: string; varias: string; nueva: string; ejemplo: string }> = {
    categoria: { una: 'categoría', varias: 'Categorías', nueva: 'Nueva categoría', ejemplo: 'Shampoo, Cremas, Esmaltes…' },
    marca: { una: 'marca', varias: 'Marcas', nueva: 'Nueva marca', ejemplo: "L'Oréal, Kérastase, OPI…" },
    formato: { una: 'formato', varias: 'Formatos', nueva: 'Nuevo formato', ejemplo: '250 ml, 500 g, Unidad…' },
};

const nombreDe = (opciones: OpcionProducto[], id: number | null) => (id ? (opciones.find((o) => o.id === id)?.nombre ?? null) : null);

/** Cómo está el stock de un producto en un local (o en todos): sin stock, bajo el mínimo o bien. */
function nivel(p: Producto, local: number | null): { cantidad: number; minimo: number | null; estado: 'sin' | 'bajo' | 'ok' } {
    const filas = local ? p.stock.filter((s) => s.local_id === local) : p.stock;
    const cantidad = filas.reduce((t, s) => t + s.cantidad, 0);
    const minimos = filas.filter((s) => s.minimo !== null);
    const minimo = p.alarma && minimos.length ? minimos.reduce((t, s) => t + (s.minimo ?? 0), 0) : null;
    const bajo = p.alarma && filas.some((s) => s.minimo !== null && s.cantidad <= s.minimo);
    return { cantidad, minimo, estado: cantidad <= 0 ? 'sin' : bajo ? 'bajo' : 'ok' };
}

/** Un filtro de la barra: etiqueta arriba y un Select con «Todos». */
type Vista = 'todos' | 'sin' | 'bajo' | 'ok' | 'inactivos';
const VISTAS: [Vista, string][] = [
    ['todos', 'Todos'],
    ['sin', 'Sin stock'],
    ['bajo', 'Stock bajo'],
    ['ok', 'Disponible'],
    ['inactivos', 'Inactivos'],
];

/** Cuánto queda, en número y en una barra con una rayita en el mínimo; la pastilla solo cuando falta. */
function NivelStock({ nivel: n, tope, activo }: { nivel: ReturnType<typeof nivel>; tope: number; activo: boolean }) {
    const color = n.estado === 'sin' ? 'bg-danger' : n.estado === 'bajo' ? 'bg-warning' : 'bg-success';
    return (
        <span className="flex items-center gap-2.5">
            <span className="w-7 text-right font-semibold">{n.cantidad}</span>
            <span className="bg-muted relative h-1.5 w-[110px] shrink-0 rounded-full" title={n.minimo !== null ? `Mínimo ${n.minimo}` : undefined}>
                {n.cantidad > 0 && (
                    <span
                        className={cn('absolute inset-y-0 left-0 rounded-full', activo ? color : 'bg-muted-foreground/40')}
                        style={{ width: `${Math.max(6, Math.min(100, (n.cantidad / tope) * 100))}%` }}
                    />
                )}
                {n.minimo !== null && (
                    <span
                        className="bg-foreground/45 absolute -top-[3px] h-3 w-0.5 rounded-full"
                        style={{ left: `${Math.min(100, (n.minimo / tope) * 100)}%` }}
                    />
                )}
            </span>
            {!activo ? (
                <Badge variant="secondary">Inactivo</Badge>
            ) : n.estado === 'sin' ? (
                <Badge variant="destructive" className="bg-danger/10 text-danger">
                    Sin stock
                </Badge>
            ) : n.estado === 'bajo' ? (
                <Badge variant="warning" className="bg-warning/10 text-warning">
                    Stock bajo
                </Badge>
            ) : null}
        </span>
    );
}

/** Elegir categoría, marca o formato, o crear una ahí mismo sin salir del producto. */
function ElegirOpcion({
    tipo,
    valor,
    onChange,
    opciones,
    error,
}: {
    tipo: Tipo;
    valor: string;
    onChange: (v: string) => void;
    opciones: OpcionProducto[];
    error?: string;
}) {
    const t = TIPOS[tipo];
    const [creando, setCreando] = useState(false);
    const [nombre, setNombre] = useState('');
    const [problema, setProblema] = useState<string>();
    const [enviando, setEnviando] = useState(false);
    const propias = opciones.filter((o) => o.tipo === tipo);
    const id = `elegir-${tipo}`;
    const crear = () => {
        const limpio = nombre.trim();
        if (!limpio) return;
        setEnviando(true);
        router.post(
            '/productos/opciones',
            { tipo, nombre: limpio },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['opciones', 'flash'],
                onSuccess: (pagina) => {
                    const nueva = (pagina.props.opciones as OpcionProducto[]).find((o) => o.tipo === tipo && o.nombre === limpio);
                    if (nueva) onChange(String(nueva.id));
                    setCreando(false);
                    setNombre('');
                    setProblema(undefined);
                },
                onError: (e) => setProblema(e.nombre),
                onFinish: () => setEnviando(false),
            },
        );
    };
    const titulo = t.una[0].toUpperCase() + t.una.slice(1);
    return (
        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
            <span id={id}>{titulo}</span>
            {creando ? (
                <div className="flex gap-2">
                    <Input
                        autoFocus
                        aria-label={t.nueva}
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                crear();
                            }
                            if (e.key === 'Escape') {
                                e.stopPropagation();
                                setCreando(false);
                            }
                        }}
                        placeholder={t.ejemplo}
                        maxLength={60}
                        className="min-w-0 flex-1"
                    />
                    <Button type="button" onClick={crear} disabled={enviando || !nombre.trim()} aria-label={`Crear ${t.una}`}>
                        {enviando && <LoaderCircle className="animate-spin" aria-hidden />}
                        Crear
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setCreando(false)} aria-label={`No crear ${t.una}`}>
                        Cancelar
                    </Button>
                </div>
            ) : (
                <Select value={valor} onValueChange={(v) => v && onChange(String(v))}>
                    <SelectTrigger aria-labelledby={id} className="w-full">
                        <SelectValue>{valor === 'ninguna' ? `Sin ${t.una}` : (nombreDe(opciones, Number(valor)) ?? `Sin ${t.una}`)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ninguna">Sin {t.una}</SelectItem>
                        {propias.map((o) => (
                            <SelectItem key={o.id} value={String(o.id)}>
                                {o.nombre}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
            {!creando && (
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground -ml-2 self-start" onClick={() => setCreando(true)}>
                    + {t.nueva}
                </Button>
            )}
            {(problema ?? error) && <span className="text-danger text-xs font-normal">{problema ?? error}</span>}
        </div>
    );
}

// Al abrir un diálogo, el foco va al primer campo y no a la X de cerrar.
const PRIMER_CAMPO = 'input:not([type=hidden]):not([type=file]):not([disabled]), textarea';

type Pestana = 'datos' | 'avanzadas' | 'alarmas';
const PESTANA_DE: Record<string, Pestana> = { costo: 'avanzadas', precio_interno: 'avanzadas', comision: 'avanzadas', comision_tipo: 'avanzadas' };

function Editor({ p, opciones, locales, onListo }: { p: Producto | null; opciones: OpcionProducto[]; locales: Local[]; onListo: () => void }) {
    const [pestana, setPestana] = useState<Pestana>('datos');
    const stockDe = (local: number) => p?.stock.find((s) => s.local_id === local);
    const form = useForm({
        nombre: p?.nombre ?? '',
        codigo: p?.codigo ?? '',
        categoria_id: p?.categoria_id ? String(p.categoria_id) : 'ninguna',
        marca_id: p?.marca_id ? String(p.marca_id) : 'ninguna',
        formato_id: p?.formato_id ? String(p.formato_id) : 'ninguna',
        precio: p ? String(p.precio) : '',
        costo: p?.costo != null ? String(p.costo) : '',
        precio_interno: p?.precio_interno != null ? String(p.precio_interno) : '',
        comision_tipo: p?.comision_tipo ?? ('%' as '%' | '$'),
        comision: p?.comision != null ? String(p.comision) : '',
        iva_incluido: p?.iva_incluido ?? true,
        alarma: p?.alarma ?? false,
        foto: null as File | null,
        quitar_foto: false,
        stock: locales.map((l) => ({
            local_id: l.id,
            cantidad: String(stockDe(l.id)?.cantidad ?? ''),
            minimo: stockDe(l.id)?.minimo != null ? String(stockDe(l.id)?.minimo) : '',
        })),
    });
    const errores = form.errors as Record<string, string | undefined>;
    const conError = (pes: Pestana) =>
        Object.keys(errores).some((k) => (PESTANA_DE[k] ?? (k.startsWith('stock') ? (p ? 'alarmas' : 'datos') : 'datos')) === pes);
    const punto = (pes: Pestana) =>
        conError(pes) ? <span className="bg-danger ml-1 inline-block size-1.5 rounded-full" aria-label="con errores" /> : null;
    const fijarStock = (i: number, campo: 'cantidad' | 'minimo', v: string) =>
        form.setData(
            'stock',
            form.data.stock.map((s, j) => (j === i ? { ...s, [campo]: v } : s)),
        );
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        const opcion = (v: string) => (v === 'ninguna' ? null : Number(v));
        const numero = (v: string) => (v === '' ? null : Number(v));
        form.transform((d) => ({
            ...d,
            ...(p && d.foto ? { _method: 'put' } : {}),
            codigo: d.codigo.trim() || null,
            categoria_id: opcion(d.categoria_id),
            marca_id: opcion(d.marca_id),
            formato_id: opcion(d.formato_id),
            precio: Number(d.precio || 0),
            costo: numero(d.costo),
            precio_interno: numero(d.precio_interno),
            comision: numero(d.comision),
            stock: d.stock.map((s) => ({ local_id: s.local_id, cantidad: Number(s.cantidad || 0), minimo: d.alarma ? numero(s.minimo) : null })),
        }));
        const op = {
            preserveScroll: true,
            onSuccess: onListo,
            onError: (e: Record<string, string>) => {
                const primero = Object.keys(e)[0];
                if (primero) setPestana(PESTANA_DE[primero] ?? (primero.startsWith('stock') && p ? 'alarmas' : 'datos'));
            },
        };
        if (p && form.data.foto) form.post(`/productos/${p.id}`, op);
        else if (p) form.put(`/productos/${p.id}`, op);
        else form.post('/productos', op);
    };
    const etiqueta = p ? `Editar ${p.nombre}` : 'Nuevo producto';

    return (
        <form onSubmit={guardar} noValidate aria-label={etiqueta} className="flex min-h-0 flex-col">
            <DialogHeader>
                <DialogTitle>{p ? `Editando ${p.nombre}` : 'Nuevo producto'}</DialogTitle>
                <DialogDescription>Lo que vendes o usas al atender, con su stock en cada local.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            <Tabs value={pestana} onValueChange={(v) => v && setPestana(v as Pestana)} className="mt-4 flex min-h-0 flex-1 flex-col">
                <TabsList aria-label={`Secciones de ${etiqueta}`} className="self-start">
                    <TabsTab value="datos">Datos básicos {punto('datos')}</TabsTab>
                    <TabsTab value="avanzadas">Opciones avanzadas {punto('avanzadas')}</TabsTab>
                    <TabsTab value="alarmas">Alarmas de stock {punto('alarmas')}</TabsTab>
                </TabsList>
                <TabsPanels className="mt-4">
                    <TabsPanel value="datos" className="grid gap-4">
                        <div className="grid grid-cols-[auto_1fr] items-start gap-4">
                            <ElegirFoto
                                actual={form.data.quitar_foto ? null : (p?.foto ?? null)}
                                nueva={form.data.foto}
                                error={errores.foto}
                                onNueva={(f) => form.setData('foto', f)}
                                onQuitar={() => form.setData('quitar_foto', true)}
                            />
                            <div className="grid gap-4">
                                <Campo titulo="Nombre" error={errores.nombre}>
                                    <Input
                                        autoFocus
                                        value={form.data.nombre}
                                        onChange={(e) => form.setData('nombre', e.target.value)}
                                        placeholder="Shampoo reparador"
                                        maxLength={120}
                                    />
                                </Campo>
                                <Campo titulo="Código de barras" error={errores.codigo}>
                                    <Input
                                        value={form.data.codigo}
                                        onChange={(e) => form.setData('codigo', e.target.value)}
                                        placeholder="Opcional: lo puedes escanear con la pistola"
                                        maxLength={60}
                                        className="tabular-nums"
                                    />
                                </Campo>
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <ElegirOpcion
                                tipo="marca"
                                valor={form.data.marca_id}
                                onChange={(v) => form.setData('marca_id', v)}
                                opciones={opciones}
                                error={errores.marca_id}
                            />
                            <ElegirOpcion
                                tipo="categoria"
                                valor={form.data.categoria_id}
                                onChange={(v) => form.setData('categoria_id', v)}
                                opciones={opciones}
                                error={errores.categoria_id}
                            />
                            <ElegirOpcion
                                tipo="formato"
                                valor={form.data.formato_id}
                                onChange={(v) => form.setData('formato_id', v)}
                                opciones={opciones}
                                error={errores.formato_id}
                            />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Campo titulo="Precio de venta al público" error={errores.precio}>
                                <Pesos
                                    label="Precio de venta al público"
                                    value={form.data.precio}
                                    onChange={(v) => form.setData('precio', v)}
                                    placeholder="0"
                                />
                            </Campo>
                            {!p && locales.length === 1 && (
                                <Campo titulo="Cantidad en stock" error={errores['stock.0.cantidad']}>
                                    <Input
                                        inputMode="numeric"
                                        value={form.data.stock[0]?.cantidad ?? ''}
                                        onChange={(e) => fijarStock(0, 'cantidad', soloDigitos(e.target.value))}
                                        placeholder="0"
                                        className="tabular-nums"
                                    />
                                </Campo>
                            )}
                        </div>
                        {!p && locales.length > 1 && (
                            <div className="grid gap-2">
                                <span className="text-[13px] font-medium">Cantidad en stock por local</span>
                                <ItemGroup className="border-border overflow-hidden rounded-2xl border">
                                    {locales.map((l, i) => (
                                        <div key={l.id}>
                                            {i > 0 && <ItemSeparator />}
                                            <Item size="sm" className="rounded-none">
                                                <ItemContent>
                                                    <ItemTitle>{l.nombre}</ItemTitle>
                                                </ItemContent>
                                                <ItemActions className="w-28">
                                                    <Input
                                                        aria-label={`Stock inicial en ${l.nombre}`}
                                                        inputMode="numeric"
                                                        value={form.data.stock[i].cantidad}
                                                        onChange={(e) => fijarStock(i, 'cantidad', soloDigitos(e.target.value))}
                                                        placeholder="0"
                                                        className="tabular-nums"
                                                    />
                                                </ItemActions>
                                            </Item>
                                        </div>
                                    ))}
                                </ItemGroup>
                            </div>
                        )}
                        {p && (
                            <p className="text-muted-foreground text-xs">
                                La cantidad no se cambia aquí: usa «Ajustar stock» en la lista, así queda en el movimiento de stock.
                            </p>
                        )}
                    </TabsPanel>

                    <TabsPanel value="avanzadas" className="grid gap-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Campo titulo="Costo de compra" error={errores.costo}>
                                <Pesos
                                    label="Costo de compra"
                                    value={form.data.costo}
                                    onChange={(v) => form.setData('costo', v)}
                                    placeholder="Opcional"
                                />
                            </Campo>
                            <Campo titulo="Precio de venta interna" error={errores.precio_interno}>
                                <Pesos
                                    label="Precio de venta interna"
                                    value={form.data.precio_interno}
                                    onChange={(v) => form.setData('precio_interno', v)}
                                    placeholder="Lo que paga tu equipo"
                                />
                            </Campo>
                        </div>
                        <div className="grid content-start gap-1.5">
                            <span id="comision-producto" className="text-[13px] font-medium">
                                Comisión de venta
                            </span>
                            <div className="flex gap-2 sm:max-w-[280px]">
                                <Input
                                    aria-labelledby="comision-producto"
                                    inputMode="numeric"
                                    value={form.data.comision_tipo === '$' ? conPuntos(form.data.comision) : form.data.comision}
                                    onChange={(e) => form.setData('comision', soloDigitos(e.target.value))}
                                    placeholder="0"
                                    className="min-w-0 flex-1 tabular-nums"
                                />
                                <Select value={form.data.comision_tipo} onValueChange={(v) => v && form.setData('comision_tipo', v as '%' | '$')}>
                                    <SelectTrigger aria-label="Comisión en porcentaje o en pesos" className="w-20">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="%">%</SelectItem>
                                        <SelectItem value="$">$</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            {errores.comision && <span className="text-danger text-xs">{errores.comision}</span>}
                            <span className="text-muted-foreground text-xs">Lo que gana quien lo vende, sobre el precio de venta.</span>
                        </div>
                        <Opcion
                            titulo="Precio incluye IVA en comprobante de caja"
                            detalle="Apágalo si el precio es neto y el IVA se suma al cobrar."
                            checked={form.data.iva_incluido}
                            onChange={(v) => form.setData('iva_incluido', v)}
                        />
                    </TabsPanel>

                    <TabsPanel value="alarmas" className="grid gap-4">
                        <Opcion
                            titulo="Activa alarmas de stock del producto"
                            detalle="Cuando en un local quede su mínimo o menos, avisamos por correo a quienes elegiste en Alarmas de local."
                            checked={form.data.alarma}
                            onChange={(v) => form.setData('alarma', v)}
                        >
                            {locales.map((l, i) => (
                                <div key={l.id} className="flex items-center gap-3">
                                    <span className="min-w-0 flex-1 truncate text-[13px]">{l.nombre}</span>
                                    <span className="text-muted-foreground text-xs">Avisar desde</span>
                                    <Input
                                        aria-label={`Stock mínimo en ${l.nombre}`}
                                        inputMode="numeric"
                                        value={form.data.stock[i].minimo}
                                        onChange={(e) => fijarStock(i, 'minimo', soloDigitos(e.target.value))}
                                        placeholder="Sin aviso"
                                        className="w-28 tabular-nums"
                                    />
                                </div>
                            ))}
                            {errores['stock.0.minimo'] && <span className="text-danger text-xs">{errores['stock.0.minimo']}</span>}
                        </Opcion>
                    </TabsPanel>
                </TabsPanels>
            </Tabs>
            <DialogFooter className="mt-5">
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.nombre.trim()}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    {p ? 'Guardar' : 'Agregar'}
                </Button>
            </DialogFooter>
        </form>
    );
}

type Modo = 'entrada' | 'salida' | 'fijar';
const MOTIVOS_DE: Record<Modo, string[]> = { entrada: ['compra', 'ajuste'], salida: ['uso', 'merma', 'ajuste'], fijar: ['ajuste'] };

/** Entra, sale o se cuenta lo que hay, y queda en el movimiento de stock. */
function Ajustar({
    p,
    locales,
    motivos,
    localInicial,
    onListo,
}: {
    p: Producto;
    locales: Local[];
    motivos: Record<string, string>;
    localInicial: number | null;
    onListo: () => void;
}) {
    const form = useForm({
        local_id: String(localInicial ?? locales[0]?.id ?? ''),
        modo: 'entrada' as Modo,
        cantidad: '',
        motivo: 'compra',
        nota: '',
    });
    const ahora = p.stock.find((s) => s.local_id === Number(form.data.local_id))?.cantidad ?? 0;
    const n = Number(form.data.cantidad || 0);
    const despues = form.data.modo === 'fijar' ? n : form.data.modo === 'salida' ? ahora - n : ahora + n;
    const cambiarModo = (m: Modo) => form.setData((d) => ({ ...d, modo: m, motivo: MOTIVOS_DE[m][0] }));
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, local_id: Number(d.local_id), cantidad: Number(d.cantidad || 0) }));
        form.post(`/productos/${p.id}/stock`, { preserveScroll: true, onSuccess: onListo });
    };
    return (
        <form onSubmit={guardar} noValidate aria-label={`Ajustar stock de ${p.nombre}`} className="grid gap-4">
            <DialogHeader>
                <DialogTitle>Ajustar stock</DialogTitle>
                <DialogDescription>{p.nombre}</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            {locales.length > 1 && (
                <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                    <span id="local-ajuste">Local</span>
                    <Select value={form.data.local_id} onValueChange={(v) => v && form.setData('local_id', String(v))}>
                        <SelectTrigger aria-labelledby="local-ajuste" className="w-full">
                            <SelectValue>{locales.find((l) => String(l.id) === form.data.local_id)?.nombre}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {locales.map((l) => (
                                <SelectItem key={l.id} value={String(l.id)}>
                                    {l.nombre}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            )}
            <SegmentedControl
                value={form.data.modo}
                onValueChange={(v) => cambiarModo(v as Modo)}
                aria-label="Qué pasó con el stock"
                className="w-full"
            >
                <SegmentedControlItem value="entrada" className="flex-1">
                    Entra
                </SegmentedControlItem>
                <SegmentedControlItem value="salida" className="flex-1">
                    Sale
                </SegmentedControlItem>
                <SegmentedControlItem value="fijar" className="flex-1">
                    Lo conté
                </SegmentedControlItem>
            </SegmentedControl>
            <div className="grid gap-3 sm:grid-cols-2">
                <Campo
                    titulo={form.data.modo === 'fijar' ? 'Cuántos hay' : form.data.modo === 'salida' ? 'Cuántos salen' : 'Cuántos entran'}
                    error={form.errors.cantidad}
                >
                    <Input
                        autoFocus
                        inputMode="numeric"
                        value={form.data.cantidad}
                        onChange={(e) => form.setData('cantidad', soloDigitos(e.target.value))}
                        placeholder="0"
                        className="tabular-nums"
                    />
                </Campo>
                <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                    <span id="motivo-ajuste">Motivo</span>
                    <Select value={form.data.motivo} onValueChange={(v) => v && form.setData('motivo', String(v))}>
                        <SelectTrigger aria-labelledby="motivo-ajuste" className="w-full">
                            <SelectValue>{motivos[form.data.motivo]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {MOTIVOS_DE[form.data.modo].map((m) => (
                                <SelectItem key={m} value={m}>
                                    {motivos[m]}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <Campo titulo="Nota" error={form.errors.nota}>
                <Input
                    value={form.data.nota}
                    onChange={(e) => form.setData('nota', e.target.value)}
                    placeholder="Opcional: factura, proveedor…"
                    maxLength={200}
                />
            </Campo>
            <p className="text-muted-foreground text-[13px] tabular-nums">
                Hay {ahora}.{' '}
                {form.data.cantidad !== '' && (
                    <span className={despues < 0 ? 'text-danger' : 'text-foreground'}>
                        Quedarán {despues}
                        {despues < 0 && ': más de lo que hay'}.
                    </span>
                )}
            </p>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || form.data.cantidad === ''}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    Guardar ajuste
                </Button>
            </DialogFooter>
        </form>
    );
}

/** Categorías, marcas y formatos: crear y borrar. */
function Listas({
    tipoInicial,
    opciones,
    productos,
    onListo,
}: {
    tipoInicial: Tipo;
    opciones: OpcionProducto[];
    productos: Producto[];
    onListo: () => void;
}) {
    const [tipo, setTipo] = useState<Tipo>(tipoInicial);
    const form = useForm({ tipo: tipoInicial, nombre: '' });
    const crear = (e: FormEvent) => {
        e.preventDefault();
        form.post('/productos/opciones', { preserveScroll: true, onSuccess: () => form.setData('nombre', '') });
    };
    const usos = (o: OpcionProducto) => productos.filter((p) => p[`${o.tipo}_id` as const] === o.id).length;
    return (
        <div className="flex min-h-0 flex-col">
            <DialogHeader>
                <DialogTitle>Categorías, marcas y formatos</DialogTitle>
                <DialogDescription>Para ordenar y filtrar tus productos.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            <Tabs
                value={tipo}
                onValueChange={(v) => {
                    if (!v) return;
                    setTipo(v as Tipo);
                    form.setData({ tipo: v as Tipo, nombre: '' });
                    form.clearErrors();
                }}
                className="mt-4 flex min-h-0 flex-col"
            >
                <TabsList aria-label="Qué lista" className="self-start">
                    {(Object.keys(TIPOS) as Tipo[]).map((t) => (
                        <TabsTab key={t} value={t}>
                            {TIPOS[t].varias}
                        </TabsTab>
                    ))}
                </TabsList>
                <form onSubmit={crear} noValidate aria-label={TIPOS[tipo].nueva} className="mt-4 flex gap-2">
                    <Input
                        autoFocus
                        aria-label={TIPOS[tipo].nueva}
                        value={form.data.nombre}
                        onChange={(e) => form.setData('nombre', e.target.value)}
                        placeholder={TIPOS[tipo].ejemplo}
                        maxLength={60}
                        className="min-w-0 flex-1"
                    />
                    <Button type="submit" variant="primary" disabled={form.processing || !form.data.nombre.trim()}>
                        {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                        Agregar
                    </Button>
                </form>
                {form.errors.nombre && <span className="text-danger mt-1.5 text-xs">{form.errors.nombre}</span>}
                <ScrollArea className="mt-4 max-h-[320px] min-h-0">
                    <ScrollAreaViewport aria-label={TIPOS[tipo].varias} className="max-h-[320px]">
                        <ScrollAreaContent>
                            {opciones.filter((o) => o.tipo === tipo).length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-[13px]">
                                    Todavía no tienes {TIPOS[tipo].varias.toLowerCase()}.
                                </p>
                            ) : (
                                <ItemGroup className="border-border overflow-hidden rounded-2xl border">
                                    {opciones
                                        .filter((o) => o.tipo === tipo)
                                        .map((o, i) => {
                                            const n = usos(o);
                                            const confirmar = n
                                                ? `¿Eliminar «${o.nombre}»? ${n === 1 ? 'El producto que la tiene queda' : `Los ${n} productos que la tienen quedan`} sin ${TIPOS[o.tipo].una}.`
                                                : `¿Eliminar «${o.nombre}»?`;
                                            return (
                                                <div key={o.id}>
                                                    {i > 0 && <ItemSeparator />}
                                                    <Item size="sm" className="rounded-none">
                                                        <ItemContent>
                                                            <ItemTitle>{o.nombre}</ItemTitle>
                                                        </ItemContent>
                                                        <ItemActions className="gap-2">
                                                            <span className="text-muted-foreground text-xs tabular-nums">
                                                                {n === 1 ? '1 producto' : `${n} productos`}
                                                            </span>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                aria-label={`Eliminar ${TIPOS[o.tipo].una} ${o.nombre}`}
                                                                data-agent-confirm={confirmar}
                                                                onClick={() =>
                                                                    window.confirm(confirmar) &&
                                                                    router.delete(`/productos/opciones/${o.id}`, {
                                                                        preserveScroll: true,
                                                                        preserveState: true,
                                                                    })
                                                                }
                                                            >
                                                                <Icono icono={Delete02Icon} />
                                                            </Button>
                                                        </ItemActions>
                                                    </Item>
                                                </div>
                                            );
                                        })}
                                </ItemGroup>
                            )}
                        </ScrollAreaContent>
                    </ScrollAreaViewport>
                    <ScrollAreaScrollbar>
                        <ScrollAreaThumb />
                    </ScrollAreaScrollbar>
                </ScrollArea>
            </Tabs>
            <DialogFooter className="mt-5">
                <Button type="button" onClick={onListo}>
                    Listo
                </Button>
            </DialogFooter>
        </div>
    );
}

export default function Inventario({ productos, opciones, locales, motivos }: Props) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const [local, setLocal] = useState('todos');
    // `undefined`: cerrado; `null`: uno nuevo.
    const [editando, setEditando] = useState<Producto | null | undefined>(undefined);
    const [ajustando, setAjustando] = useState<Producto>();
    const [listas, setListas] = useState<Tipo>();
    const [alarmas, setAlarmas] = useState(false);
    const [vendiendo, setVendiendo] = useState<Producto>();
    const [carga, setCarga] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const [estado, setEstado] = useState<Vista>('todos');
    const [categoria, setCategoria] = useState('todas');

    const localId = local === 'todos' ? null : Number(local);
    const filas: Fila[] = productos.map((p) => ({
        ...p,
        categoria: nombreDe(opciones, p.categoria_id) ?? null,
        marca: nombreDe(opciones, p.marca_id) ?? null,
        formato: nombreDe(opciones, p.formato_id) ?? null,
        nivel: nivel(p, localId),
    }));
    const categorias = opciones.filter((o) => o.tipo === 'categoria');
    const texto = sinTildes(busqueda.trim().toLowerCase());
    const enVista = (p: Fila, v: Vista) => (v === 'inactivos' ? !p.activo : p.activo && (v === 'todos' || p.nivel.estado === v));
    const tope = Math.max(1, ...filas.map((p) => Math.max(p.nivel.cantidad, (p.nivel.minimo ?? 0) * 2)));
    const visibles = filas.filter(
        (p) =>
            enVista(p, estado) &&
            (categoria === 'todas' || String(p.categoria_id) === categoria) &&
            (!texto || sinTildes([p.nombre, p.marca, p.codigo].filter(Boolean).join(' ').toLowerCase()).includes(texto)),
    );
    const columnas: Columna<Fila>[] = [
        {
            id: 'producto',
            titulo: 'Producto',
            ordenar: (p) => sinTildes(p.nombre.toLowerCase()),
            celda: (p) => {
                const detalle = [p.formato, p.codigo].filter(Boolean).join(' · ');
                return (
                    <span className="flex items-center gap-3">
                        <Miniatura foto={p.foto} className={cn('size-8 rounded-lg', !p.activo && 'opacity-50')} />
                        <span className="min-w-0">
                            <span className="block max-w-[320px] truncate font-medium">{p.nombre}</span>
                            {detalle && <span className="text-muted-foreground block max-w-[320px] truncate text-[12px]">{detalle}</span>}
                        </span>
                    </span>
                );
            },
        },
        {
            id: 'categoria',
            titulo: 'Categoría',
            ocultarBajo: 'md',
            ordenar: (p) => p.categoria ?? '',
            celda: (p) => (
                <>
                    <span className="block">{p.categoria ?? '—'}</span>
                    {p.marca && <span className="text-muted-foreground block text-[12px]">{p.marca}</span>}
                </>
            ),
        },
        { id: 'precio', titulo: 'Precio', derecha: true, ocultarBajo: 'sm', ordenar: (p) => p.precio, celda: (p) => pesos(p.precio) },
        {
            id: 'stock',
            titulo: localId || locales.length < 2 ? 'Stock' : 'Stock total',
            ordenar: (p) => p.nivel.cantidad,
            celda: (p) => <NivelStock nivel={p.nivel} tope={tope} activo={p.activo} />,
        },
    ];
    // El que se está ajustando, fresco de las props después de guardar.
    const ajustandoFresco = ajustando && productos.find((p) => p.id === ajustando.id);
    const vendiendoFresco = vendiendo && productos.find((p) => p.id === vendiendo.id);

    return (
        <AppLayout>
            <Head title="Inventario" />
            <ScrollArea className="h-full min-h-0">
                <ScrollAreaViewport aria-label="Inventario" className="h-full">
                    <ScrollAreaContent>
                        <div className="w-full px-5 pt-8 pb-24 md:px-8">
                            <header className="flex flex-wrap items-end gap-4">
                                <div className="flex items-center gap-3">
                                    <IconoKubai icono="inbox" size={44} />
                                    <div className="grid gap-1">
                                        <p className="text-muted-foreground text-[13px]">Productos</p>
                                        <h1 className="text-2xl font-semibold tracking-tight">Inventario</h1>
                                    </div>
                                </div>
                                <div className="ml-auto flex flex-wrap items-center gap-2">
                                    <Button render={<Link href="/productos/movimientos" />} variant="ghost">
                                        <Icono icono={LeftToRightListBulletIcon} />
                                        Movimiento de stock
                                    </Button>
                                    <Button render={<Link href="/productos/ventas" />} variant="ghost">
                                        <Icono icono={Invoice01Icon} />
                                        Venta de productos
                                    </Button>
                                    {gestiona && (
                                        <Menu>
                                            <MenuTrigger render={<Button variant="primary" size="lg" aria-label="Nuevo" />}>
                                                <Icono icono={Add01Icon} />
                                                Nuevo
                                            </MenuTrigger>
                                            <MenuContent align="end" className="w-[280px]">
                                                <MenuItem value="producto" label="Nuevo producto" onClick={() => setEditando(null)}>
                                                    <span className="grid gap-0.5">
                                                        <span>Nuevo producto</span>
                                                        <span className="text-muted-foreground text-xs">Agrega un producto a tu inventario</span>
                                                    </span>
                                                </MenuItem>
                                                <MenuItem value="carga" label="Carga masiva" onClick={() => setCarga(true)}>
                                                    <span className="grid gap-0.5">
                                                        <span>Carga masiva</span>
                                                        <span className="text-muted-foreground text-xs">Crea o cambia muchos con una planilla</span>
                                                    </span>
                                                </MenuItem>
                                                <MenuSeparator />
                                                {(Object.keys(TIPOS) as Tipo[]).map((t) => (
                                                    <MenuItem key={t} value={t} label={TIPOS[t].nueva} onClick={() => setListas(t)}>
                                                        {TIPOS[t].nueva}
                                                    </MenuItem>
                                                ))}
                                            </MenuContent>
                                        </Menu>
                                    )}
                                </div>
                            </header>
                            <p className="text-muted-foreground mt-3 max-w-[720px] text-[13px] text-pretty">
                                Lleva el stock de lo que vendes o usas en cada local. Programa alarmas para que te avisemos antes de quedarte sin.
                            </p>

                            {productos.length === 0 ? (
                                <Empty className="border-border mt-6 rounded-3xl border">
                                    <EmptyHeader>
                                        <EmptyTitle>Agrega tu primer producto</EmptyTitle>
                                        <EmptyDescription>
                                            Shampoos, cremas, esmaltes o lo que vendas y uses al atender, con cuánto tienes en cada local.
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    {gestiona && (
                                        <EmptyContent>
                                            <Button variant="primary" onClick={() => setEditando(null)}>
                                                <Icono icono={Add01Icon} />
                                                Crear el primero
                                            </Button>
                                        </EmptyContent>
                                    )}
                                </Empty>
                            ) : (
                                <>
                                    <div className="mt-6 flex flex-wrap items-center gap-2">
                                        <span className="flex-1" />
                                        {gestiona && (
                                            <Button variant="ghost" size="sm" onClick={() => setAlarmas(true)}>
                                                Alarmas de local
                                            </Button>
                                        )}
                                        {gestiona && (
                                            <Button variant="ghost" size="sm" onClick={() => setListas('categoria')}>
                                                Categorías y marcas
                                            </Button>
                                        )}
                                        <Button render={<a href="/productos/descargar" />} variant="ghost" size="sm">
                                            <Icono icono={Download04Icon} />
                                            Descargar inventario
                                        </Button>
                                    </div>

                                    <div className="mt-4 mb-3 flex flex-wrap items-center gap-2">
                                        <SegmentedControl value={estado} onValueChange={(v) => setEstado(v as Vista)} aria-label="Qué productos ver">
                                            {VISTAS.map(([v, nombre]) => (
                                                <SegmentedControlItem key={v} value={v}>
                                                    {nombre}
                                                    <span className="text-muted-foreground text-[11.5px] tabular-nums">
                                                        {filas.filter((p) => enVista(p, v)).length}
                                                    </span>
                                                </SegmentedControlItem>
                                            ))}
                                        </SegmentedControl>
                                        <span className="flex-1" />
                                        <Input
                                            aria-label="Buscar en el inventario"
                                            placeholder="Nombre, marca o código"
                                            value={busqueda}
                                            onChange={(e) => setBusqueda(e.target.value)}
                                            className="w-full max-w-[260px]"
                                        />
                                        {categorias.length > 0 && (
                                            <Select value={categoria} onValueChange={(v) => v && setCategoria(String(v))}>
                                                <SelectTrigger aria-label="Categoría" className="w-[200px]">
                                                    <SelectValue>
                                                        {categorias.find((c) => String(c.id) === categoria)?.nombre ?? 'Todas las categorías'}
                                                    </SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="todas">Todas las categorías</SelectItem>
                                                    {categorias.map((c) => (
                                                        <SelectItem key={c.id} value={String(c.id)}>
                                                            {c.nombre}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                        {locales.length > 1 && (
                                            <Select value={local} onValueChange={(v) => v && setLocal(String(v))}>
                                                <SelectTrigger aria-label="Stock de qué local" className="w-[190px]">
                                                    <SelectValue>
                                                        {local === 'todos'
                                                            ? 'Todos los locales'
                                                            : locales.find((l) => String(l.id) === local)?.nombre}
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
                                        )}
                                    </div>
                                    <Tabla<Fila>
                                        nombre="Productos del inventario"
                                        filas={visibles}
                                        columnas={columnas}
                                        clave={(p) => String(p.id)}
                                        describir={(p) => p.nombre}
                                        ordenInicial={{ id: 'producto', dir: 'ascending' }}
                                        porPagina={15}
                                        atenuada={(p) => !p.activo}
                                        vacio="Ningún producto coincide. Prueba con otra pestaña o limpia la búsqueda."
                                        acciones={(p) => {
                                            const confirmar = `¿Eliminar ${p.nombre}? Se borra también su movimiento de stock. No se puede deshacer.`;
                                            return (
                                                <>
                                                    <MenuItem
                                                        value="vender"
                                                        label={`Vender ${p.nombre}`}
                                                        disabled={!p.activo || p.stock.every((s) => s.cantidad < 1)}
                                                        onClick={() => setVendiendo(p)}
                                                    >
                                                        <Icono icono={Invoice01Icon} />
                                                        Vender
                                                    </MenuItem>
                                                    <MenuItem value="ajustar" label={`Ajustar stock de ${p.nombre}`} onClick={() => setAjustando(p)}>
                                                        <Icono icono={LeftToRightListBulletIcon} />
                                                        Ajustar stock
                                                    </MenuItem>
                                                    {gestiona && (
                                                        <>
                                                            <MenuSeparator />
                                                            <MenuItem value="editar" label={`Editar ${p.nombre}`} onClick={() => setEditando(p)}>
                                                                <Icono icono={PencilEdit02Icon} />
                                                                Editar
                                                            </MenuItem>
                                                            <MenuItem
                                                                value="estado"
                                                                label={p.activo ? `Desactivar ${p.nombre}` : `Activar ${p.nombre}`}
                                                                onClick={() =>
                                                                    router.patch(
                                                                        `/productos/${p.id}/estado`,
                                                                        { activo: !p.activo },
                                                                        { preserveScroll: true },
                                                                    )
                                                                }
                                                            >
                                                                <Icono icono={p.activo ? UnavailableIcon : CheckmarkCircle02Icon} />
                                                                {p.activo ? 'Desactivar' : 'Activar'}
                                                            </MenuItem>
                                                            <MenuSeparator />
                                                            <MenuItem
                                                                value="eliminar"
                                                                label={`Eliminar ${p.nombre}`}
                                                                data-agent-confirm={confirmar}
                                                                className="text-danger"
                                                                onClick={() =>
                                                                    window.confirm(confirmar) &&
                                                                    router.delete(`/productos/${p.id}`, { preserveScroll: true })
                                                                }
                                                            >
                                                                <Icono icono={Delete02Icon} />
                                                                Eliminar
                                                            </MenuItem>
                                                        </>
                                                    )}
                                                </>
                                            );
                                        }}
                                    />
                                    <p className="text-muted-foreground mt-4 text-xs">
                                        Cada entrada y salida queda en{' '}
                                        <Link href="/productos/movimientos" className="text-foreground underline">
                                            Movimiento de stock
                                        </Link>
                                        , con quién la hizo y por qué.
                                    </p>
                                </>
                            )}
                        </div>
                    </ScrollAreaContent>
                </ScrollAreaViewport>
                <ScrollAreaScrollbar>
                    <ScrollAreaThumb />
                </ScrollAreaScrollbar>
            </ScrollArea>

            <Dialog open={editando !== undefined} onOpenChange={(o: boolean) => !o && setEditando(undefined)}>
                <DialogBackdrop />
                <DialogContent initialFocus={PRIMER_CAMPO} className="w-[min(640px,calc(100vw-32px))]">
                    {editando !== undefined && (
                        <Editor
                            key={editando?.id ?? 'nuevo'}
                            p={editando}
                            opciones={opciones}
                            locales={locales}
                            onListo={() => setEditando(undefined)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={!!ajustandoFresco} onOpenChange={(o: boolean) => !o && setAjustando(undefined)}>
                <DialogBackdrop />
                <DialogContent initialFocus={PRIMER_CAMPO} className="w-[min(480px,calc(100vw-32px))]">
                    {ajustandoFresco && (
                        <Ajustar
                            key={ajustandoFresco.id}
                            p={ajustandoFresco}
                            locales={locales}
                            motivos={motivos}
                            localInicial={localId}
                            onListo={() => setAjustando(undefined)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={!!vendiendoFresco} onOpenChange={(o: boolean) => !o && setVendiendo(undefined)}>
                <DialogBackdrop />
                <DialogContent initialFocus={PRIMER_CAMPO} className="w-[min(520px,calc(100vw-32px))]">
                    {vendiendoFresco && (
                        <Vender
                            key={vendiendoFresco.id}
                            p={vendiendoFresco}
                            locales={locales}
                            localInicial={localId}
                            onListo={() => setVendiendo(undefined)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={carga} onOpenChange={(o: boolean) => !o && setCarga(false)}>
                <DialogBackdrop />
                <DialogContent initialFocus={PRIMER_CAMPO} className="w-[min(560px,calc(100vw-32px))]">
                    {carga && <CargaMasiva onListo={() => setCarga(false)} />}
                </DialogContent>
            </Dialog>

            <Dialog open={alarmas} onOpenChange={(o: boolean) => !o && setAlarmas(false)}>
                <DialogBackdrop />
                <DialogContent initialFocus={PRIMER_CAMPO} className="w-[min(520px,calc(100vw-32px))]">
                    {alarmas && <Alarmas locales={locales} onListo={() => setAlarmas(false)} />}
                </DialogContent>
            </Dialog>

            <Dialog open={listas !== undefined} onOpenChange={(o: boolean) => !o && setListas(undefined)}>
                <DialogBackdrop />
                <DialogContent initialFocus={PRIMER_CAMPO} className="w-[min(520px,calc(100vw-32px))]">
                    {listas && (
                        <Listas key={listas} tipoInicial={listas} opciones={opciones} productos={productos} onListo={() => setListas(undefined)} />
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
