import { useClientes } from '@/components/agenda/editor-cita';
import { Miniatura } from '@/components/productos/foto';
import { type Local, type Producto } from '@/components/productos/tipos';
import { Campo, Icono, Opcion } from '@/components/reservas/comun';
import { Pesos } from '@/components/reservas/editor-servicio';
import { pesos, soloDigitos } from '@/components/reservas/servicio';
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteList } from '@/components/ui-hanami/autocomplete';
import { Button } from '@/components/ui-hanami/button';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui-hanami/dialog';
import { FileInput, FileInputDropzone, FileInputTrigger } from '@/components/ui-hanami/file-input';
import { Input } from '@/components/ui-hanami/input';
import { Item, ItemActions, ItemContent, ItemGroup, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import { Cancel01Icon, Download04Icon, Mail01Icon, Upload04Icon, UserIcon } from '@/lib/iconos';
import { useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';

/** Vender: descuenta el stock del local y deja la comisión de quien vende. A un cliente o al equipo, a precio interno. */
export function Vender({ p, locales, localInicial, onListo }: { p: Producto; locales: Local[]; localInicial: number | null; onListo: () => void }) {
    // Parte en el local elegido o, si no, en el primero que tenga stock.
    const inicial = localInicial ?? p.stock.find((s) => s.cantidad > 0)?.local_id ?? locales[0]?.id;
    const form = useForm({
        local_id: String(inicial ?? ''),
        cantidad: '1',
        precio: String(p.precio),
        interna: false,
        cliente: '',
        nota: '',
    });
    const { lista, buscando } = useClientes(form.data.cliente);
    const elegido = lista.find((c) => c.nombre === form.data.cliente.trim()) ?? null;
    const nombres = useMemo(() => lista.map((c) => c.nombre), [lista]);
    const hay = p.stock.find((s) => s.local_id === Number(form.data.local_id))?.cantidad ?? 0;
    const cantidad = Number(form.data.cantidad || 0);
    const total = cantidad * Number(form.data.precio || 0);
    const sinCliente = !form.data.interna && form.data.cliente.trim() !== '' && !elegido;
    const errores = form.errors as Record<string, string | undefined>;

    const cambiarInterna = (v: boolean) =>
        form.setData((d) => ({ ...d, interna: v, precio: String(v ? (p.precio_interno ?? p.precio) : p.precio), cliente: v ? '' : d.cliente }));
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            local_id: Number(d.local_id),
            cantidad: Number(d.cantidad || 0),
            precio: Number(d.precio || 0),
            interna: d.interna,
            contacto_id: d.interna ? null : (elegido?.id ?? null),
            nota: d.nota.trim() || null,
        }));
        form.post(`/productos/${p.id}/vender`, { preserveScroll: true, onSuccess: onListo });
    };

    return (
        <form onSubmit={guardar} noValidate aria-label={`Vender ${p.nombre}`} className="grid gap-4">
            <DialogHeader>
                <div className="flex items-center gap-3">
                    <Miniatura foto={p.foto} className="size-12" />
                    <div className="grid gap-0.5">
                        <DialogTitle>Vender</DialogTitle>
                        <DialogDescription>{p.nombre}</DialogDescription>
                    </div>
                </div>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                {locales.length > 1 ? (
                    <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                        <span id="local-venta">Local</span>
                        <Select value={form.data.local_id} onValueChange={(v) => v && form.setData('local_id', String(v))}>
                            <SelectTrigger aria-labelledby="local-venta" className="w-full">
                                <SelectValue>{locales.find((l) => String(l.id) === form.data.local_id)?.nombre}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {locales.map((l) => (
                                    <SelectItem key={l.id} value={String(l.id)}>
                                        {l.nombre} · quedan {p.stock.find((s) => s.local_id === l.id)?.cantidad ?? 0}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                ) : (
                    <span className="text-muted-foreground self-end pb-2 text-[13px] tabular-nums">
                        Quedan {hay} en {locales[0]?.nombre}.
                    </span>
                )}
                <Campo titulo="Cantidad" error={errores.cantidad}>
                    <Input
                        autoFocus
                        inputMode="numeric"
                        value={form.data.cantidad}
                        onChange={(e) => form.setData('cantidad', soloDigitos(e.target.value))}
                        className="tabular-nums"
                    />
                </Campo>
            </div>
            <Opcion
                titulo="Venta interna"
                detalle={
                    p.precio_interno != null
                        ? `A alguien de tu equipo, a ${pesos(p.precio_interno)} la unidad.`
                        : 'A alguien de tu equipo. Este producto no tiene precio interno.'
                }
                checked={form.data.interna}
                onChange={cambiarInterna}
            />
            {!form.data.interna && (
                <Campo titulo="Cliente" error={errores.contacto_id}>
                    <Autocomplete
                        value={form.data.cliente}
                        onValueChange={(v: string) => form.setData('cliente', v)}
                        items={nombres}
                        filter={false}
                        presentation="popover"
                        status={buscando ? 'loading' : 'idle'}
                    >
                        <AutocompleteInput placeholder="Opcional: busca por nombre, teléfono o correo" maxLength={120} autoComplete="off" />
                        <AutocompleteContent>
                            <AutocompleteEmpty>{buscando ? 'Buscando…' : 'Nadie con ese nombre en Contactos.'}</AutocompleteEmpty>
                            <AutocompleteList />
                        </AutocompleteContent>
                    </Autocomplete>
                    {elegido && (
                        <span className="text-muted-foreground flex items-center gap-1.5 text-xs font-normal">
                            <Icono icono={UserIcon} className="size-3.5" />
                            {elegido.nombre}
                            {elegido.detalle ? ` · ${elegido.detalle}` : ''}
                        </span>
                    )}
                    {sinCliente && <span className="text-warning text-xs font-normal">Elige a alguien de la lista o deja el campo vacío.</span>}
                </Campo>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
                <Campo titulo="Precio por unidad" error={errores.precio}>
                    <Pesos label="Precio por unidad" value={form.data.precio} onChange={(v) => form.setData('precio', v)} />
                </Campo>
                <Campo titulo="Nota" error={errores.nota}>
                    <Input value={form.data.nota} onChange={(e) => form.setData('nota', e.target.value)} placeholder="Opcional" maxLength={200} />
                </Campo>
            </div>
            <p className="text-[13px] tabular-nums">
                Total <span className="font-semibold">{pesos(total)}</span>
                {cantidad > hay && <span className="text-danger"> · solo quedan {hay}</span>}
            </p>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || cantidad < 1 || cantidad > hay || sinCliente}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    Vender {pesos(total)}
                </Button>
            </DialogFooter>
        </form>
    );
}

/** Carga masiva, como AgendaPro: bajas la planilla con tus productos, cambias o agregas filas y la subes. */
export function CargaMasiva({ onListo }: { onListo: () => void }) {
    const form = useForm<{ archivo: File | null }>({ archivo: null });
    const subir = (e: FormEvent) => {
        e.preventDefault();
        form.post('/productos/carga', { forceFormData: true, preserveScroll: true, onSuccess: onListo });
    };
    return (
        <form onSubmit={subir} aria-label="Carga masiva de productos" className="grid gap-4">
            <DialogHeader>
                <DialogTitle>Carga masiva</DialogTitle>
                <DialogDescription>Crea o cambia muchos productos de una vez, con su stock en cada local.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            <ol className="grid gap-3">
                <li className="border-border grid gap-2 rounded-2xl border px-4 py-3">
                    <span className="text-[13px] font-medium">1. Descarga la planilla</span>
                    <span className="text-muted-foreground text-xs">
                        Trae tus productos como están hoy. Cambia lo que quieras; para uno nuevo, agrega una fila sin ID. Si una categoría o marca no
                        existe, se crea. Las celdas vacías no cambian nada.
                    </span>
                    <Button className="justify-self-start" render={<a href="/productos/plantilla" download />}>
                        <Icono icono={Download04Icon} />
                        Descargar planilla
                    </Button>
                </li>
                <li className="border-border grid gap-2 rounded-2xl border px-4 py-3">
                    <span className="text-[13px] font-medium">2. Súbela</span>
                    <FileInput
                        accept=".csv,text/csv"
                        maxFiles={1}
                        maxSize={2 * 1024 * 1024}
                        value={form.data.archivo ? [form.data.archivo] : []}
                        onValueChange={(files: File[]) => form.setData('archivo', files[0] ?? null)}
                    >
                        <FileInputDropzone className="gap-2 py-5 text-center">
                            <Icono icono={Upload04Icon} className="text-muted-foreground size-6" />
                            <span className="text-muted-foreground text-xs">
                                {form.data.archivo ? form.data.archivo.name : 'Arrastra aquí la planilla en CSV'}
                            </span>
                            <FileInputTrigger aria-label="Elegir planilla">{form.data.archivo ? 'Cambiar' : 'Elegir'}</FileInputTrigger>
                        </FileInputDropzone>
                    </FileInput>
                    {form.errors.archivo && <span className="text-danger text-xs">{form.errors.archivo}</span>}
                    <span className="text-muted-foreground text-xs">Si cambias el stock, queda en el movimiento de stock como «Carga masiva».</span>
                </li>
            </ol>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.archivo}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    Cargar productos
                </Button>
            </DialogFooter>
        </form>
    );
}

const esCorreo = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

/** Los correos de un local, uno por fila, y un campo para sumar otro (Enter o coma). */
function Correos({ local, correos, error, onChange }: { local: string; correos: string[]; error?: string; onChange: (c: string[]) => void }) {
    const [texto, setTexto] = useState('');
    const [malo, setMalo] = useState<string>();
    const sumar = () => {
        const nuevos = texto
            .split(/[\s,;]+/)
            .map((c) => c.trim().toLowerCase())
            .filter(Boolean);
        if (!nuevos.length) return;
        const invalido = nuevos.find((c) => !esCorreo(c));
        if (invalido) {
            setMalo(`Revisa «${invalido}».`);
            return;
        }
        onChange([...new Set([...correos, ...nuevos])].slice(0, 10));
        setTexto('');
        setMalo(undefined);
    };
    return (
        <div className="grid gap-2">
            <span className="text-[13px] font-medium">{local}</span>
            {correos.length > 0 && (
                <ItemGroup className="border-border overflow-hidden rounded-2xl border">
                    {correos.map((c, i) => (
                        <div key={c}>
                            {i > 0 && <ItemSeparator />}
                            <Item size="sm" className="rounded-none">
                                <ItemContent className="min-w-0">
                                    <ItemTitle className="flex min-w-0 items-center gap-2 font-normal">
                                        <Icono icono={Mail01Icon} className="text-muted-foreground shrink-0" />
                                        <span className="truncate">{c}</span>
                                    </ItemTitle>
                                </ItemContent>
                                <ItemActions>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label={`Quitar ${c} de ${local}`}
                                        onClick={() => onChange(correos.filter((x) => x !== c))}
                                    >
                                        <Icono icono={Cancel01Icon} />
                                    </Button>
                                </ItemActions>
                            </Item>
                        </div>
                    ))}
                </ItemGroup>
            )}
            {correos.length < 10 && (
                <div className="flex gap-2">
                    <Input
                        type="email"
                        aria-label={`Agregar correo a ${local}`}
                        value={texto}
                        onChange={(e) => {
                            setTexto(e.target.value);
                            setMalo(undefined);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ',') {
                                e.preventDefault();
                                sumar();
                            }
                        }}
                        onBlur={() => texto.trim() && sumar()}
                        placeholder={correos.length ? 'Otro correo' : 'bodega@tuempresa.cl'}
                        className="min-w-0 flex-1"
                    />
                    <Button
                        type="button"
                        className="h-auto self-stretch"
                        onClick={sumar}
                        disabled={!texto.trim()}
                        aria-label={`Agregar el correo a ${local}`}
                    >
                        Agregar
                    </Button>
                </div>
            )}
            {(malo ?? error) && <span className="text-danger text-xs">{malo ?? error}</span>}
            {correos.length === 0 && <span className="text-muted-foreground text-xs">Sin correos: avisamos a quienes administran el equipo.</span>}
        </div>
    );
}

/** A qué correos avisar cuando algo baja de su mínimo en cada local. */
export function Alarmas({ locales, onListo }: { locales: Local[]; onListo: () => void }) {
    const form = useForm({ locales: locales.map((l) => ({ id: l.id, correos: l.correos_stock ?? [] })) });
    const errores = form.errors as Record<string, string | undefined>;
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.put('/productos/alarmas', { preserveScroll: true, onSuccess: onListo });
    };
    return (
        <form onSubmit={guardar} noValidate aria-label="Alarmas de local" className="grid gap-5">
            <DialogHeader>
                <DialogTitle>Alarmas de local</DialogTitle>
                <DialogDescription>Quiénes reciben el correo cuando un producto con alarma queda en su mínimo o menos.</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />
            {locales.map((l, i) => (
                <Correos
                    key={l.id}
                    local={l.nombre}
                    correos={form.data.locales[i].correos}
                    error={Object.entries(errores).find(([k]) => k.startsWith(`locales.${i}.`))?.[1]}
                    onChange={(c) =>
                        form.setData(
                            'locales',
                            form.data.locales.map((x, j) => (j === i ? { ...x, correos: c } : x)),
                        )
                    }
                />
            ))}
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    Guardar
                </Button>
            </DialogFooter>
        </form>
    );
}
