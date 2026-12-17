import { dibujoDeContacto } from '@/components/bandeja/avatar';
import { iniciales } from '@/components/bandeja/util';
import { Campo, DIAS, Icono, Opcion, Semana, type Dia } from '@/components/reservas/comun';
import {
    conPuntos,
    minutos,
    pesos,
    soloDigitos,
    TIPOS,
    type Categoria,
    type HoraDeClase,
    type Incluido,
    type Pago,
    type Profesional,
    type Recurso,
    type Restriccion,
    type Servicio,
    type Tipo,
} from '@/components/reservas/servicio';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui-hanami/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui-hanami/avatar';
import { Button } from '@/components/ui-hanami/button';
import { Checkbox } from '@/components/ui-hanami/checkbox';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui-hanami/collapsible';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui-hanami/dialog';
import { FileInput, FileInputDropzone, FileInputTrigger } from '@/components/ui-hanami/file-input';
import { Input } from '@/components/ui-hanami/input';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui-hanami/input-group';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@/components/ui-hanami/item';
import { Radio, RadioGroup } from '@/components/ui-hanami/radio';
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from '@/components/ui-hanami/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui-hanami/select';
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from '@/components/ui-hanami/tabs';
import { Textarea } from '@/components/ui-hanami/textarea';
import { TimeInput } from '@/components/ui-hanami/time-input';
import { Add01Icon, Delete02Icon, Image01Icon, InformationCircleIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';

const MAX_IMAGENES = 3;

/** Hasta 3 imágenes: las que ya tiene (se pueden quitar) y las nuevas, con su vista previa. */
function Imagenes({
    actuales,
    nuevas,
    error,
    onNuevas,
    onQuitarActual,
}: {
    actuales: [string, string][];
    nuevas: File[];
    error?: string;
    onNuevas: (f: File[]) => void;
    onQuitarActual: (ruta: string) => void;
}) {
    const [rechazo, setRechazo] = useState<string | null>(null);
    const previas = useMemo(() => nuevas.map((f) => URL.createObjectURL(f)), [nuevas]);
    useEffect(() => () => previas.forEach((u) => URL.revokeObjectURL(u)), [previas]);
    const libres = MAX_IMAGENES - actuales.length - nuevas.length;

    return (
        <div className="grid gap-1.5">
            <span className="text-[13px] font-medium">Imágenes</span>
            <span className="text-muted-foreground text-xs">Hasta 3. Mínimo 200 × 200 px y hasta 3 MB cada una.</span>
            <div className="grid grid-cols-3 gap-2">
                {actuales.map(([ruta, url], i) => (
                    <figure key={ruta} className="relative">
                        <img src={url} alt={`Imagen ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
                        <Button
                            type="button"
                            size="sm"
                            className="absolute top-1.5 right-1.5"
                            aria-label={`Quitar imagen ${i + 1}`}
                            onClick={() => onQuitarActual(ruta)}
                        >
                            <Icono icono={Delete02Icon} />
                        </Button>
                    </figure>
                ))}
                {previas.map((url, i) => (
                    <figure key={url} className="relative">
                        <img src={url} alt={`Imagen nueva ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
                        <Button
                            type="button"
                            size="sm"
                            className="absolute top-1.5 right-1.5"
                            aria-label={`Quitar imagen nueva ${i + 1}`}
                            onClick={() => onNuevas(nuevas.filter((_, j) => j !== i))}
                        >
                            <Icono icono={Delete02Icon} />
                        </Button>
                    </figure>
                ))}
                {libres > 0 && (
                    <FileInput
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        maxFiles={libres}
                        maxSize={3 * 1024 * 1024}
                        value={[]}
                        onValueChange={(files: File[]) => {
                            setRechazo(null);
                            onNuevas([...nuevas, ...files].slice(0, MAX_IMAGENES - actuales.length));
                        }}
                        onReject={() => setRechazo(`Sube JPG, PNG o WebP de hasta 3 MB (te quedan ${libres}).`)}
                        className="aspect-square"
                    >
                        <FileInputDropzone className="h-full gap-2 p-2 text-center">
                            <Icono icono={Image01Icon} className="text-muted-foreground size-6" />
                            <span className="text-muted-foreground text-xs">Arrástrala aquí</span>
                            <FileInputTrigger aria-label="Elegir imagen">Elegir</FileInputTrigger>
                        </FileInputDropzone>
                    </FileInput>
                )}
            </div>
            {(rechazo || error) && <span className="text-danger text-xs">{rechazo ?? error}</span>}
        </div>
    );
}

/** Un campo de pesos con el «$» delante y los miles con punto. */
export function Pesos({
    value,
    onChange,
    placeholder,
    label,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    label?: string;
}) {
    return (
        <InputGroup>
            <InputGroupAddon>
                <InputGroupText>$</InputGroupText>
            </InputGroupAddon>
            <InputGroupInput
                aria-label={label}
                inputMode="numeric"
                value={conPuntos(value)}
                onChange={(e) => onChange(soloDigitos(e.target.value))}
                placeholder={placeholder}
                className="tabular-nums"
            />
        </InputGroup>
    );
}

function Minutos({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
    return (
        <InputGroup>
            <InputGroupInput
                aria-label={label}
                inputMode="numeric"
                value={value}
                onChange={(e) => onChange(soloDigitos(e.target.value))}
                placeholder={placeholder}
                className="tabular-nums"
            />
            <InputGroupAddon align="inline-end">
                <InputGroupText>min</InputGroupText>
            </InputGroupAddon>
        </InputGroup>
    );
}

/** Una caja con título, para agrupar una parte del formulario. */
function Bloque({ titulo, detalle, error, children }: { titulo: string; detalle?: string; error?: string; children: ReactNode }) {
    return (
        <section aria-label={titulo} className="grid gap-1.5">
            <span className="text-[13px] font-medium">{titulo}</span>
            {detalle && <span className="text-muted-foreground text-xs">{detalle}</span>}
            {children}
            {error && <span className="text-danger text-xs">{error}</span>}
        </section>
    );
}

/** Cuándo se da la clase: días y horas fijos, cada uno con quién la da. */
function HorarioClase({
    horas,
    profesionales,
    error,
    onChange,
}: {
    horas: HoraDeClase[];
    profesionales: Profesional[];
    error?: string;
    onChange: (h: HoraDeClase[]) => void;
}) {
    const cambiar = (i: number, c: Partial<HoraDeClase>) => onChange(horas.map((h, j) => (j === i ? { ...h, ...c } : h)));
    const ultima = horas[horas.length - 1];
    const agregar = () => onChange([...horas, ultima ? { ...ultima, dia: (ultima.dia % 7) + 1 } : { dia: 1, hora: '19:00', profesional_id: null }]);
    const nombre = (id: number | null) => profesionales.find((p) => p.id === id)?.nombre ?? 'Cualquiera';

    return (
        <Bloque titulo="Horario de la clase" detalle="Los días y horas en que se da. Así se muestra en tu sitio para reservar un cupo." error={error}>
            {horas.length === 0 ? (
                <p className="border-border text-muted-foreground rounded-2xl border border-dashed px-4 py-5 text-center text-[13px]">
                    Sin horario todavía: agrega el primero.
                </p>
            ) : (
                <ItemGroup className="border-border rounded-2xl border">
                    {horas.map((h, i) => (
                        <div key={i}>
                            {i > 0 && <ItemSeparator />}
                            <Item size="sm" className="flex-wrap gap-2 rounded-none">
                                <Select value={String(h.dia)} onValueChange={(v) => v && cambiar(i, { dia: Number(v) })}>
                                    <SelectTrigger aria-label={`Día del horario ${i + 1}`} className="w-32">
                                        <SelectValue>{DIAS[h.dia - 1]}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {DIAS.map((d, j) => (
                                            <SelectItem key={d} value={String(j + 1)}>
                                                {d}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <TimeInput
                                    aria-label={`Hora del horario ${i + 1}`}
                                    hourCycle={24}
                                    value={h.hora}
                                    onValueChange={(v) => v && cambiar(i, { hora: v.slice(0, 5) })}
                                />
                                <Select
                                    value={h.profesional_id ? String(h.profesional_id) : 'cualquiera'}
                                    onValueChange={(v) => v && cambiar(i, { profesional_id: v === 'cualquiera' ? null : Number(v) })}
                                >
                                    <SelectTrigger aria-label={`Quién da la clase del horario ${i + 1}`} className="min-w-0 flex-1">
                                        <SelectValue>{nombre(h.profesional_id)}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="cualquiera">Cualquiera</SelectItem>
                                        {profesionales.map((p) => (
                                            <SelectItem key={p.id} value={String(p.id)}>
                                                {p.nombre}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Quitar horario ${i + 1}`}
                                    onClick={() => onChange(horas.filter((_, j) => j !== i))}
                                >
                                    <Icono icono={Delete02Icon} />
                                </Button>
                            </Item>
                        </div>
                    ))}
                </ItemGroup>
            )}
            <Button type="button" className="justify-self-start" onClick={agregar}>
                <Icono icono={Add01Icon} />
                Agregar horario
            </Button>
        </Bloque>
    );
}

/** Los servicios del paquete, cada uno con su precio dentro de él; el paquete cuesta la suma. */
function Incluidos({
    incluidos,
    servicios,
    error,
    onChange,
}: {
    incluidos: Incluido[];
    servicios: Servicio[];
    error?: string;
    onChange: (i: Incluido[]) => void;
}) {
    const libres = servicios.filter((s) => !incluidos.some((i) => i.servicio_id === s.id));
    const de = (id: number) => servicios.find((s) => s.id === id);
    const total = incluidos.reduce((t, i) => t + i.precio, 0);

    return (
        <Bloque
            titulo="Servicios del paquete"
            detalle="Ponle a cada uno su precio dentro del paquete: la suma es el precio final y con eso se calculan las comisiones. Solo van servicios normales, no clases ni con sesiones."
            error={error}
        >
            {servicios.length < 2 ? (
                <p className="border-border text-muted-foreground rounded-2xl border border-dashed px-4 py-5 text-center text-[13px]">
                    Necesitas al menos 2 servicios creados para armar un paquete.
                </p>
            ) : (
                <ItemGroup className="border-border rounded-2xl border">
                    {incluidos.map((inc, i) => {
                        const s = de(inc.servicio_id);
                        return (
                            <div key={inc.servicio_id}>
                                {i > 0 && <ItemSeparator />}
                                <Item size="sm" className="rounded-none">
                                    <ItemContent className="min-w-0">
                                        <ItemTitle className="truncate">{s?.nombre ?? 'Servicio eliminado'}</ItemTitle>
                                        {s && (
                                            <ItemDescription className="tabular-nums">
                                                {minutos(s.duracion)} · precio normal {pesos(s.precio)}
                                            </ItemDescription>
                                        )}
                                    </ItemContent>
                                    <ItemActions className="gap-1">
                                        <div className="w-32">
                                            <Pesos
                                                label={`Precio de ${s?.nombre ?? 'servicio'} en el paquete`}
                                                value={String(inc.precio)}
                                                onChange={(v) => onChange(incluidos.map((x, j) => (j === i ? { ...x, precio: Number(v || 0) } : x)))}
                                            />
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            aria-label={`Sacar ${s?.nombre ?? 'servicio'} del paquete`}
                                            onClick={() => onChange(incluidos.filter((_, j) => j !== i))}
                                        >
                                            <Icono icono={Delete02Icon} />
                                        </Button>
                                    </ItemActions>
                                </Item>
                            </div>
                        );
                    })}
                    {incluidos.length > 0 && <ItemSeparator />}
                    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                        {libres.length > 0 && (
                            <Select
                                value={null}
                                onValueChange={(v) => {
                                    const s = v ? de(Number(v)) : undefined;
                                    if (s) onChange([...incluidos, { servicio_id: s.id, precio: s.precio }]);
                                }}
                            >
                                <SelectTrigger aria-label="Agregar servicio al paquete" className="w-56">
                                    <SelectValue placeholder="+ Agregar servicio" />
                                </SelectTrigger>
                                <SelectContent>
                                    {libres.map((s) => (
                                        <SelectItem key={s.id} value={String(s.id)}>
                                            {s.nombre}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        <span className="ml-auto text-[13px] tabular-nums">
                            Precio final <span className="font-semibold">{pesos(total)}</span>
                        </span>
                    </div>
                </ItemGroup>
            )}
        </Bloque>
    );
}

/** Lista con «Seleccionar todo», como en AgendaPro: quiénes lo hacen o qué recursos usa. */
function Seleccion<T extends { id: number; nombre: string; activo: boolean }>({
    titulo,
    items,
    marcados,
    vacio,
    verbo,
    media,
    detalle,
    onChange,
}: {
    titulo: string;
    items: T[];
    marcados: number[];
    vacio: ReactNode;
    verbo: (x: T) => string;
    media?: (x: T) => ReactNode;
    detalle?: (x: T) => string | null;
    onChange: (ids: number[]) => void;
}) {
    const n = marcados.length;
    return (
        <div className="border-border rounded-2xl border" aria-label={titulo}>
            {items.length === 0 ? (
                <div className="text-muted-foreground px-4 py-3 text-[13px]">{vacio}</div>
            ) : (
                <Collapsible defaultOpen>
                    <div className="flex items-center gap-1 py-1.5 pr-1.5 pl-4">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-[13px] font-medium">
                            <Checkbox
                                checked={n === items.length ? true : n > 0 ? 'indeterminate' : false}
                                onCheckedChange={(v) => onChange(v === true ? items.map((x) => x.id) : [])}
                            />
                            Seleccionar todo
                        </label>
                        <CollapsibleTrigger aria-label={`Ver u ocultar: ${titulo}`} className="w-auto shrink-0 tabular-nums">
                            {n} de {items.length}
                        </CollapsibleTrigger>
                    </div>
                    <CollapsiblePanel>
                        <ItemGroup className="border-border border-t">
                            {items.map((x, i) => {
                                const extra = detalle?.(x) ?? (x.activo ? null : 'Inactivo');
                                return (
                                    <div key={x.id}>
                                        {i > 0 && <ItemSeparator />}
                                        <Item size="sm" className="rounded-none pl-4" render={<label />}>
                                            <ItemMedia>
                                                <Checkbox
                                                    aria-label={verbo(x)}
                                                    checked={marcados.includes(x.id)}
                                                    onCheckedChange={(v) =>
                                                        onChange(v === true ? [...marcados, x.id] : marcados.filter((id) => id !== x.id))
                                                    }
                                                />
                                            </ItemMedia>
                                            {media && <ItemMedia>{media(x)}</ItemMedia>}
                                            <ItemContent className="min-w-0">
                                                <ItemTitle className="truncate">{x.nombre}</ItemTitle>
                                                {extra && <ItemDescription className="truncate">{extra}</ItemDescription>}
                                            </ItemContent>
                                        </Item>
                                    </div>
                                );
                            })}
                        </ItemGroup>
                    </CollapsiblePanel>
                </Collapsible>
            )}
        </div>
    );
}

const RESTRICCIONES: [Restriccion, string, string][] = [
    ['ninguna', 'Sin restricción de horario', 'Se reserva a cualquier hora en que atienda el profesional.'],
    ['rango', 'Solo en ciertas horas cada día', 'Por ejemplo, de lunes a viernes solo en la mañana y el sábado todo el día.'],
    ['horas', 'Solo a horas específicas', 'Por ejemplo, solo a las 14:30 y a las 18:30, los días que elijas.'],
];

type DatosEspeciales = { semana: Dia[]; horas: string[]; dias: number[] };

/** Cuándo se puede reservar el servicio, aparte del horario de quien lo hace (los masajes, solo en la mañana). */
function HorarioEspecial({
    tipo,
    datos,
    error,
    onTipo,
    onDatos,
}: {
    tipo: Restriccion;
    datos: DatosEspeciales;
    error?: string;
    onTipo: (t: Restriccion) => void;
    onDatos: (d: DatosEspeciales) => void;
}) {
    const nueva = () => {
        const ultima = datos.horas[datos.horas.length - 1];
        const [h, m] = (ultima ?? '09:00').split(':').map(Number);
        const siguiente = ultima ? `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}` : '09:00';
        onDatos({ ...datos, horas: [...datos.horas, siguiente] });
    };
    return (
        <Bloque
            titulo="Horario especial del servicio"
            detalle="Es aparte del horario de los profesionales: limita cuándo se puede reservar este servicio."
            error={error}
        >
            <RadioGroup
                aria-label="Horario especial del servicio"
                value={tipo}
                onValueChange={(v) => v && onTipo(v as Restriccion)}
                className="border-border gap-0 rounded-2xl border"
            >
                {RESTRICCIONES.map(([v, titulo, detalle], i) => (
                    <div key={v} className={cn(i > 0 && 'border-border border-t')}>
                        <label className="flex cursor-pointer items-start gap-3 px-4 py-3">
                            <Radio value={v} aria-label={titulo} className="mt-0.5" />
                            <span className="grid gap-0.5">
                                <span className="text-[13px] font-medium">{titulo}</span>
                                <span className="text-muted-foreground text-xs">{detalle}</span>
                            </span>
                        </label>
                        {tipo === v && v === 'rango' && (
                            <div className="px-4 pb-3">
                                <Semana
                                    horario={datos.semana}
                                    sujeto="servicio"
                                    aviso="Los días apagados no se reserva."
                                    onChange={(semana) => onDatos({ ...datos, semana })}
                                />
                            </div>
                        )}
                        {tipo === v && v === 'horas' && (
                            <div className="grid gap-3 px-4 pb-3 pl-11">
                                <div className="flex flex-wrap items-center gap-2">
                                    {datos.horas.map((h, j) => (
                                        <span key={j} className="flex items-center gap-0.5">
                                            <TimeInput
                                                aria-label={`Hora ${j + 1}`}
                                                hourCycle={24}
                                                value={h}
                                                onValueChange={(x) =>
                                                    x && onDatos({ ...datos, horas: datos.horas.map((y, k) => (k === j ? x.slice(0, 5) : y)) })
                                                }
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                aria-label={`Quitar hora ${j + 1}`}
                                                onClick={() => onDatos({ ...datos, horas: datos.horas.filter((_, k) => k !== j) })}
                                            >
                                                <Icono icono={Delete02Icon} />
                                            </Button>
                                        </span>
                                    ))}
                                    <Button type="button" size="sm" onClick={nueva}>
                                        <Icono icono={Add01Icon} />
                                        Agregar hora
                                    </Button>
                                </div>
                                <div className="flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="Días en que van esas horas">
                                    {DIAS.map((d, j) => (
                                        <label key={d} className="flex items-center gap-2 text-[13px]">
                                            <Checkbox
                                                aria-label={`A esas horas el ${d.toLowerCase()}`}
                                                checked={datos.dias.includes(j + 1)}
                                                onCheckedChange={(x) =>
                                                    onDatos({
                                                        ...datos,
                                                        dias: x === true ? [...datos.dias, j + 1].sort() : datos.dias.filter((y) => y !== j + 1),
                                                    })
                                                }
                                            />
                                            {d}
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </RadioGroup>
        </Bloque>
    );
}

type PestanaEditor = 'datos' | 'horario' | 'sitio' | 'avanzadas';
/** En qué pestaña cae cada error del servidor, para llevar ahí al que guarda. */
const PESTANA_DE: Record<string, PestanaEditor> = {
    horario_clase: 'horario',
    en_linea: 'sitio',
    mostrar_duracion: 'sitio',
    mostrar_precio: 'sitio',
    descripcion: 'sitio',
    pago: 'sitio',
    abono: 'sitio',
    imagenes: 'sitio',
    videollamada: 'avanzadas',
    a_domicilio: 'avanzadas',
    simultaneos: 'avanzadas',
    con_iva: 'avanzadas',
    descanso: 'avanzadas',
    comision: 'avanzadas',
    comision_tipo: 'avanzadas',
    recursos: 'avanzadas',
    restriccion: 'avanzadas',
    restriccion_datos: 'avanzadas',
};
const pestanaDe = (campo: string): PestanaEditor => PESTANA_DE[campo.split('.')[0]] ?? 'datos';

const PAGOS: [Pago, string, string][] = [
    ['no', 'No se paga en línea', 'Lo reservan en el sitio y pagan en el local.'],
    ['abono', 'Abono en línea', 'Pagan una parte al reservar y el resto en el local.'],
    ['total', 'Se paga en línea', 'Pagan el total al reservar.'],
];

/**
 * Crear o editar, en pestañas como AgendaPro: lo básico, el horario (solo la clase), lo que ve el cliente en el sitio y
 * opciones avanzadas (no el paquete, que toma las de sus servicios).
 */
export function EditorServicio({
    s,
    tipo,
    categorias,
    profesionales,
    recursos,
    servicios,
    categoriaInicial,
    onListo,
}: {
    s: Servicio | null;
    tipo: Tipo;
    categorias: Categoria[];
    profesionales: Profesional[];
    recursos: Recurso[];
    /** Para armar paquetes: solo los de tipo servicio. */
    servicios: Servicio[];
    categoriaInicial: number | null;
    onListo: () => void;
}) {
    const [pestana, setPestana] = useState<PestanaEditor>('datos');
    const paquete = tipo === 'paquete';
    const clase = tipo === 'clase';
    const info = TIPOS.find((t) => t.tipo === tipo)!;
    const form = useForm({
        tipo,
        nombre: s?.nombre ?? '',
        precio: s ? String(s.precio) : '',
        duracion: s ? String(s.duracion) : '60',
        sesiones: s?.sesiones ? String(s.sesiones) : '4',
        capacidad: s?.capacidad ? String(s.capacidad) : '10',
        // El id, o `nueva` para crearla con `categoria_nombre` al guardar.
        categoria_id: s ? String(s.categoria_id) : categoriaInicial ? String(categoriaInicial) : categorias[0] ? String(categorias[0].id) : 'nueva',
        categoria_nombre: '',
        profesionales: s?.profesionales ?? (paquete ? [] : profesionales.filter((p) => p.activo).map((p) => p.id)),
        recursos: s?.recursos ?? [],
        horario_clase: s?.horario_clase ?? [],
        incluidos: s?.incluidos ?? [],
        paquete_modo: s?.paquete_modo ?? 'secuencial',
        restriccion: s?.restriccion ?? ('ninguna' as Restriccion),
        restriccion_datos: {
            semana: s?.restriccion_datos.semana ?? DIAS.map((_, i) => ({ dia: i + 1, activo: i < 5, desde: '09:00', hasta: '13:00' })),
            horas: s?.restriccion_datos.horas ?? ['09:00'],
            dias: s?.restriccion_datos.dias ?? [1, 2, 3, 4, 5],
        },
        en_linea: s?.en_linea ?? true,
        mostrar_duracion: s?.mostrar_duracion ?? true,
        mostrar_precio: s?.mostrar_precio ?? true,
        descripcion: s?.descripcion ?? '',
        pago: (s?.pago ?? 'no') as Pago,
        abono: s?.abono ? String(s.abono) : '',
        mantener: s?.imagenes.map(([ruta]) => ruta) ?? [],
        imagenes: [] as File[],
        videollamada: s?.videollamada ?? false,
        a_domicilio: s?.a_domicilio ?? false,
        varios: !!s?.simultaneos,
        simultaneos: s?.simultaneos ? String(s.simultaneos) : '2',
        con_iva: s?.con_iva ?? false,
        descanso: String(s?.descanso ?? 0),
        comision: String(s?.comision ?? 0),
        comision_tipo: s?.comision_tipo ?? '%',
    });
    const errores = form.errors as Record<string, string | undefined>;
    const primerError = (prefijo: string) => Object.entries(errores).find(([k]) => k.startsWith(prefijo))?.[1];
    const conError = new Set(Object.keys(errores).map(pestanaDe));
    const elegibles = profesionales;

    // Con archivos el envío va como multipart, y PHP no lee multipart en PUT: se manda POST con `_method`.
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.transform(({ varios, simultaneos, abono, sesiones, capacidad, restriccion_datos, ...d }) => ({
            ...d,
            sesiones: tipo === 'sesiones' ? Number(sesiones) : null,
            capacidad: clase ? Number(capacidad) : null,
            simultaneos: tipo === 'servicio' && varios ? Number(simultaneos) : null,
            abono: d.pago === 'abono' ? Number(abono) : null,
            restriccion_datos:
                d.restriccion === 'rango'
                    ? { semana: restriccion_datos.semana }
                    : d.restriccion === 'horas'
                      ? { horas: restriccion_datos.horas, dias: restriccion_datos.dias }
                      : {},
            ...(s ? { _method: 'put' } : {}),
        }));
        form.post(s ? `/reservas/servicios/${s.id}` : '/reservas/servicios', {
            preserveScroll: true,
            onSuccess: onListo,
            onError: (e) => {
                const primera = Object.keys(e)[0];
                if (primera) setPestana(pestanaDe(primera));
            },
        });
    };

    const punto = (t: PestanaEditor) => conError.has(t) && <span className="bg-danger size-1.5 rounded-full" aria-label="Tiene errores" />;
    const nombreCategoria = (id: string) => (id === 'nueva' ? 'Nueva categoría' : (categorias.find((c) => String(c.id) === id)?.nombre ?? ''));
    const etiqueta = paquete ? 'paquete' : clase ? 'clase' : 'servicio';

    return (
        <form onSubmit={guardar} noValidate aria-label={s ? `Editar ${s.nombre}` : info.nuevo} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
                <DialogTitle>{s ? `Editando ${s.nombre}` : info.nuevo}</DialogTitle>
                <DialogDescription>{info.detalle}</DialogDescription>
            </DialogHeader>
            <DialogClose variant="icon" aria-label="Cerrar" />

            <Tabs value={pestana} onValueChange={(v) => v && setPestana(v as PestanaEditor)} className="mt-4 flex min-h-0 flex-1 flex-col">
                <TabsList aria-label={`Secciones de ${etiqueta}`} className="self-start">
                    <TabsTab value="datos">Datos básicos {punto('datos')}</TabsTab>
                    {clase && (
                        <TabsTab value="horario">
                            Horario <span className="text-muted-foreground tabular-nums">{form.data.horario_clase.length}</span> {punto('horario')}
                        </TabsTab>
                    )}
                    <TabsTab value="sitio">Sitio web {punto('sitio')}</TabsTab>
                    {!paquete && <TabsTab value="avanzadas">Opciones avanzadas {punto('avanzadas')}</TabsTab>}
                </TabsList>

                <ScrollArea className="-mx-5 mt-3 min-h-0 flex-1">
                    <ScrollAreaViewport aria-label={`Datos de ${etiqueta}`} className="h-[min(540px,calc(100dvh-250px))]">
                        <ScrollAreaContent className="px-5 pt-1 pb-4">
                            <TabsPanels>
                                <TabsPanel value="datos" className="grid gap-4">
                                    <Campo
                                        titulo={paquete ? 'Nombre del paquete' : clase ? 'Nombre de la clase' : 'Nombre del servicio'}
                                        error={errores.nombre}
                                    >
                                        <Input
                                            value={form.data.nombre}
                                            onChange={(e) => form.setData('nombre', e.target.value)}
                                            placeholder={paquete ? 'Corte y color' : clase ? 'Spinning' : 'Corte de cabello'}
                                            maxLength={120}
                                        />
                                    </Campo>
                                    {!paquete && (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Campo titulo={tipo === 'sesiones' ? 'Precio de todas las sesiones' : 'Precio'} error={errores.precio}>
                                                <Pesos value={form.data.precio} onChange={(v) => form.setData('precio', v)} placeholder="15.000" />
                                            </Campo>
                                            <Campo titulo={tipo === 'sesiones' ? 'Duración de cada sesión' : 'Duración'} error={errores.duracion}>
                                                <Minutos value={form.data.duracion} onChange={(v) => form.setData('duracion', v)} placeholder="60" />
                                            </Campo>
                                            {tipo === 'sesiones' && (
                                                <Campo titulo="Cantidad de sesiones" error={errores.sesiones}>
                                                    <Input
                                                        inputMode="numeric"
                                                        value={form.data.sesiones}
                                                        onChange={(e) => form.setData('sesiones', soloDigitos(e.target.value))}
                                                        className="tabular-nums"
                                                    />
                                                </Campo>
                                            )}
                                            {clase && (
                                                <Campo titulo="Cupos" error={errores.capacidad}>
                                                    <Input
                                                        inputMode="numeric"
                                                        value={form.data.capacidad}
                                                        onChange={(e) => form.setData('capacidad', soloDigitos(e.target.value))}
                                                        className="tabular-nums"
                                                    />
                                                    <span className="text-muted-foreground text-xs font-normal">
                                                        Cuántas personas caben en cada clase.
                                                    </span>
                                                </Campo>
                                            )}
                                        </div>
                                    )}
                                    <div className="grid gap-3">
                                        <div className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium">
                                            <span id="categoria-servicio">Categoría</span>
                                            <Select
                                                value={form.data.categoria_id}
                                                onValueChange={(v) => v && form.setData('categoria_id', String(v))}
                                            >
                                                <SelectTrigger aria-labelledby="categoria-servicio" className="w-full">
                                                    <SelectValue>{nombreCategoria(form.data.categoria_id)}</SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {categorias.map((c) => (
                                                        <SelectItem key={c.id} value={String(c.id)}>
                                                            {c.nombre}
                                                        </SelectItem>
                                                    ))}
                                                    <SelectItem value="nueva">+ Nueva categoría</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            {errores.categoria_id && <span className="text-danger text-xs font-normal">{errores.categoria_id}</span>}
                                        </div>
                                        {form.data.categoria_id === 'nueva' && (
                                            <Campo titulo="Nombre de la categoría nueva" error={errores.categoria_nombre}>
                                                <Input
                                                    value={form.data.categoria_nombre}
                                                    onChange={(e) => form.setData('categoria_nombre', e.target.value)}
                                                    placeholder="Corte, Color, Manicure…"
                                                    maxLength={60}
                                                />
                                            </Campo>
                                        )}
                                    </div>

                                    {paquete ? (
                                        <>
                                            <div className="grid gap-1.5">
                                                <span id="modo-paquete" className="text-[13px] font-medium">
                                                    Cómo se hacen
                                                </span>
                                                <RadioGroup
                                                    aria-labelledby="modo-paquete"
                                                    value={form.data.paquete_modo}
                                                    onValueChange={(v) => v && form.setData('paquete_modo', v as 'secuencial' | 'paralelo')}
                                                    className="border-border gap-0 rounded-2xl border sm:grid sm:grid-cols-2"
                                                >
                                                    {(
                                                        [
                                                            ['secuencial', 'Uno tras otro', 'Dura la suma de todos.'],
                                                            ['paralelo', 'A la vez', 'Dura lo del más largo; los hacen profesionales distintos.'],
                                                        ] as const
                                                    ).map(([v, t, d], i) => (
                                                        <label
                                                            key={v}
                                                            className={cn(
                                                                'flex cursor-pointer items-start gap-3 px-4 py-3',
                                                                i > 0 && 'border-border border-t sm:border-t-0 sm:border-l',
                                                            )}
                                                        >
                                                            <Radio value={v} aria-label={t} className="mt-0.5" />
                                                            <span className="grid gap-0.5">
                                                                <span className="text-[13px] font-medium">{t}</span>
                                                                <span className="text-muted-foreground text-xs">{d}</span>
                                                            </span>
                                                        </label>
                                                    ))}
                                                </RadioGroup>
                                            </div>
                                            <Incluidos
                                                incluidos={form.data.incluidos}
                                                servicios={servicios.filter((x) => x.id !== s?.id)}
                                                error={primerError('incluidos')}
                                                onChange={(i) => form.setData('incluidos', i)}
                                            />
                                        </>
                                    ) : (
                                        <Bloque titulo={clase ? 'Quiénes dan la clase' : 'Quiénes hacen el servicio'} error={errores.profesionales}>
                                            <Seleccion
                                                titulo="Profesionales"
                                                items={elegibles}
                                                marcados={form.data.profesionales}
                                                vacio={
                                                    <>
                                                        Todavía no tienes profesionales.{' '}
                                                        <Link href="/reservas/profesionales" className="text-foreground underline">
                                                            Créalos en Profesionales
                                                        </Link>{' '}
                                                        y súmalos después.
                                                    </>
                                                }
                                                verbo={(p) => `${p.nombre} lo hace`}
                                                media={(p) => (
                                                    <Avatar size="md" className={cn(!p.activo && 'opacity-50 grayscale')}>
                                                        <AvatarImage src={p.foto ?? dibujoDeContacto(p.id)} alt="" />
                                                        <AvatarFallback>{iniciales(p.nombre)}</AvatarFallback>
                                                    </Avatar>
                                                )}
                                                onChange={(ids) => form.setData('profesionales', ids)}
                                            />
                                            {form.data.profesionales.length === 0 && profesionales.length > 0 && (
                                                <span className="text-warning text-xs">Sin nadie que lo haga, no se puede reservar.</span>
                                            )}
                                        </Bloque>
                                    )}
                                </TabsPanel>

                                {clase && (
                                    <TabsPanel value="horario">
                                        <HorarioClase
                                            horas={form.data.horario_clase}
                                            profesionales={profesionales.filter((p) => form.data.profesionales.includes(p.id))}
                                            error={primerError('horario_clase')}
                                            onChange={(h) => form.setData('horario_clase', h)}
                                        />
                                    </TabsPanel>
                                )}

                                <TabsPanel value="sitio" className="grid gap-4">
                                    <Opcion
                                        titulo="Se reserva en línea"
                                        detalle="Tus clientes lo ven y lo reservan solos en tu sitio. Apagado, solo tu equipo lo agenda."
                                        checked={form.data.en_linea}
                                        onChange={(v) => form.setData('en_linea', v)}
                                    >
                                        <label className="flex items-center gap-3 text-[13px]">
                                            <Checkbox
                                                checked={form.data.mostrar_duracion}
                                                onCheckedChange={(v) => form.setData('mostrar_duracion', v === true)}
                                            />
                                            Mostrar la duración en el sitio
                                        </label>
                                        <label className="flex items-center gap-3 text-[13px]">
                                            <Checkbox
                                                checked={form.data.mostrar_precio}
                                                onCheckedChange={(v) => form.setData('mostrar_precio', v === true)}
                                            />
                                            Mostrar el precio en el sitio
                                        </label>
                                    </Opcion>
                                    <Campo titulo="Descripción" error={errores.descripcion}>
                                        <Textarea
                                            value={form.data.descripcion}
                                            onChange={(e) => form.setData('descripcion', e.target.value)}
                                            placeholder="Qué incluye, cómo llegar preparado, notas importantes."
                                            maxLength={1000}
                                            rows={4}
                                        />
                                        <span className="text-muted-foreground flex justify-between text-xs font-normal">
                                            La ven tus clientes al elegir qué reservar.
                                            <span className="tabular-nums">{form.data.descripcion.length}/1000</span>
                                        </span>
                                    </Campo>
                                    <div className="grid gap-1.5">
                                        <span id="pago-servicio" className="text-[13px] font-medium">
                                            Pago en línea
                                        </span>
                                        <RadioGroup
                                            aria-labelledby="pago-servicio"
                                            value={form.data.pago}
                                            onValueChange={(v) => v && form.setData('pago', v as Pago)}
                                            className="border-border gap-0 rounded-2xl border"
                                        >
                                            {PAGOS.map(([v, titulo, detalle], i) => (
                                                <label
                                                    key={v}
                                                    className={cn(
                                                        'flex cursor-pointer items-start gap-3 px-4 py-3',
                                                        i > 0 && 'border-border border-t',
                                                    )}
                                                >
                                                    <Radio value={v} aria-label={titulo} className="mt-0.5" />
                                                    <span className="grid gap-0.5">
                                                        <span className="text-[13px] font-medium">{titulo}</span>
                                                        <span className="text-muted-foreground text-xs">{detalle}</span>
                                                    </span>
                                                </label>
                                            ))}
                                        </RadioGroup>
                                    </div>
                                    {form.data.pago === 'abono' && (
                                        <Campo titulo="Cuánto abonan al reservar" error={errores.abono}>
                                            <Pesos value={form.data.abono} onChange={(v) => form.setData('abono', v)} placeholder="5.000" />
                                        </Campo>
                                    )}
                                    {form.data.pago !== 'no' && (
                                        <Alert>
                                            <Icono icono={InformationCircleIcon} />
                                            <AlertTitle>El cobro en línea todavía no está conectado</AlertTitle>
                                            <AlertDescription>
                                                Queda guardado cómo se paga; el cobro al reservar llega con el sitio de reservas.
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                    <Imagenes
                                        actuales={(s?.imagenes ?? []).filter(([ruta]) => form.data.mantener.includes(ruta))}
                                        nuevas={form.data.imagenes}
                                        error={primerError('imagenes')}
                                        onNuevas={(f) => form.setData('imagenes', f)}
                                        onQuitarActual={(ruta) =>
                                            form.setData(
                                                'mantener',
                                                form.data.mantener.filter((r) => r !== ruta),
                                            )
                                        }
                                    />
                                </TabsPanel>

                                {!paquete && (
                                    <TabsPanel value="avanzadas" className="grid gap-4">
                                        <Opcion
                                            titulo="Se hace por videollamada"
                                            detalle="Al reservar, el cliente recibe el enlace en vez de la dirección."
                                            checked={form.data.videollamada}
                                            onChange={(v) => form.setData('videollamada', v)}
                                        />
                                        <Opcion
                                            titulo="Se hace a domicilio"
                                            detalle="El profesional va a la casa del cliente."
                                            checked={form.data.a_domicilio}
                                            onChange={(v) => form.setData('a_domicilio', v)}
                                        />
                                        {tipo === 'servicio' && (
                                            <Opcion
                                                titulo="Varios clientes a la misma hora"
                                                detalle="Se puede reservar la misma hora con el mismo profesional hasta llenar los cupos."
                                                checked={form.data.varios}
                                                onChange={(v) => form.setData('varios', v)}
                                            >
                                                <Campo titulo="Cupos por hora" error={errores.simultaneos}>
                                                    <Input
                                                        inputMode="numeric"
                                                        value={form.data.simultaneos}
                                                        onChange={(e) => form.setData('simultaneos', soloDigitos(e.target.value))}
                                                        className="w-32 tabular-nums"
                                                    />
                                                </Campo>
                                            </Opcion>
                                        )}
                                        <Opcion
                                            titulo="El precio incluye IVA"
                                            detalle="Así sale en el comprobante de caja."
                                            checked={form.data.con_iva}
                                            onChange={(v) => form.setData('con_iva', v)}
                                        />
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Campo titulo="Tiempo libre después" error={errores.descanso}>
                                                <Minutos value={form.data.descanso} onChange={(v) => form.setData('descanso', v)} />
                                            </Campo>
                                            <div className="grid content-start gap-1.5">
                                                <span id="comision-servicio" className="text-[13px] font-medium">
                                                    Comisión del profesional
                                                </span>
                                                <div className="flex gap-2">
                                                    <Input
                                                        aria-labelledby="comision-servicio"
                                                        inputMode="numeric"
                                                        value={form.data.comision_tipo === '$' ? conPuntos(form.data.comision) : form.data.comision}
                                                        onChange={(e) => form.setData('comision', soloDigitos(e.target.value))}
                                                        className="min-w-0 flex-1 tabular-nums"
                                                    />
                                                    <Select
                                                        value={form.data.comision_tipo}
                                                        onValueChange={(v) => v && form.setData('comision_tipo', v as '%' | '$')}
                                                    >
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
                                            </div>
                                            <span className="text-muted-foreground text-xs sm:col-span-2">
                                                El tiempo libre es para ordenar o descansar: en ese rato no se reserva con el mismo profesional.
                                            </span>
                                        </div>
                                        <Bloque
                                            titulo="Recursos que necesita"
                                            detalle="Un box, una camilla, un sillón: si están todos ocupados, no se puede reservar a esa hora."
                                            error={primerError('recursos')}
                                        >
                                            <Seleccion
                                                titulo="Recursos"
                                                items={recursos}
                                                marcados={form.data.recursos}
                                                vacio={
                                                    <>
                                                        No tienes recursos.{' '}
                                                        <Link href="/reservas/recursos" className="text-foreground underline">
                                                            Créalos en Recursos
                                                        </Link>
                                                        .
                                                    </>
                                                }
                                                verbo={(r) => `Necesita ${r.nombre}`}
                                                detalle={(r) => [r.local, !r.activo && 'Inactivo'].filter(Boolean).join(' · ') || null}
                                                onChange={(ids) => form.setData('recursos', ids)}
                                            />
                                        </Bloque>
                                        {!clase && (
                                            <HorarioEspecial
                                                tipo={form.data.restriccion}
                                                datos={form.data.restriccion_datos}
                                                error={primerError('restriccion')}
                                                onTipo={(t) => form.setData('restriccion', t)}
                                                onDatos={(d) => form.setData('restriccion_datos', d)}
                                            />
                                        )}
                                    </TabsPanel>
                                )}
                            </TabsPanels>
                        </ScrollAreaContent>
                    </ScrollAreaViewport>
                    <ScrollAreaScrollbar>
                        <ScrollAreaThumb />
                    </ScrollAreaScrollbar>
                </ScrollArea>
            </Tabs>

            <DialogFooter className="border-border -mx-5 mt-0 border-t px-5 pt-4">
                <Button type="button" variant="ghost" onClick={onListo}>
                    Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={form.processing || !form.data.nombre.trim()}>
                    {form.processing && <LoaderCircle className="animate-spin" aria-hidden />}
                    {s ? 'Guardar' : `Crear ${etiqueta}`}
                </Button>
            </DialogFooter>
        </form>
    );
}
