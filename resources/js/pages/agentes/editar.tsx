import { ChatDePrueba } from '@/components/agentes/chat-de-prueba';
import { IconoAgente, NOMBRE_CANAL } from '@/components/agentes/piezas';
import { CANALES } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { ZonaScroll } from '@/components/zona-scroll';
import AppLayout from '@/layouts/app-layout';
import {
    Add01Icon,
    AiChat02Icon,
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    BookOpen01Icon,
    BubbleChatIcon,
    Calendar03Icon,
    Cancel01Icon,
    Copy01Icon,
    Delete02Icon,
    Folder01Icon,
    Message01Icon,
    MoreHorizontalIcon,
    Search01Icon,
    SecurityBlockIcon,
    SparklesIcon,
    TaskDone01Icon,
    Tick02Icon,
    UserEdit01Icon,
    UserIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type FichaAgente, type FormularioAgente, type OpcionCanal } from '@/types/agentes';
import { type Canal } from '@/types/bandeja';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { Input } from '@hanami/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@hanami/ui/menu';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * La ficha del agente, con la forma de la de wasin-lite: a la izquierda los bloques que lee en cada turno, con lo que
 * falta y cuánto pesan; al centro el bloque elegido, que se edita en el lugar; a la derecha su identidad, cómo sonaría
 * (con el chat de prueba) y lo que puede hacer. Se guarda sola mientras escribes.
 */
type Carpeta = { id: number; nombre: string; documentos: number; todos: boolean; lee: boolean };

type Props = {
    agente: FichaAgente;
    canales: OpcionCanal[];
    opciones: { tonos: string[]; largos: string[]; emojis: string[] };
    ia: boolean;
    carpetas: Carpeta[];
};

const documentos = (n: number) => (n === 0 ? 'Sin documentos' : `${n} ${n === 1 ? 'documento' : 'documentos'}`);

/** Las carpetas de arriba de Conocimiento que lee el agente (las de adentro heredan). Lo marcado se ve en el acto. */
function Conocimiento({ agenteId, carpetas }: { agenteId: number; carpetas: Carpeta[] }) {
    const [buscar, setBuscar] = useState('');
    const [marcadas, setMarcadas] = useState<Record<number, boolean>>({});
    const lee = (c: Carpeta) => marcadas[c.id] ?? c.lee;
    const q = buscar.trim().toLowerCase();
    const visibles = carpetas.filter((c) => !q || c.nombre.toLowerCase().includes(q));
    const leidas = carpetas.filter(lee);
    const total = leidas.reduce((n, c) => n + c.documentos, 0);
    const marcar = (c: Carpeta, v: boolean) => {
        setMarcadas((m) => ({ ...m, [c.id]: v }));
        router.patch(
            `/agentes/${agenteId}/carpetas/${c.id}`,
            { lee: v },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['carpetas', 'errors'],
                onFinish: () =>
                    setMarcadas((m) => {
                        const resto = { ...m };
                        delete resto[c.id];
                        return resto;
                    }),
            },
        );
    };

    return (
        <ZonaScroll etiqueta="Conocimiento del agente">
            <div className="grid grid-cols-1 items-start gap-6 px-5 pt-4 pb-10 md:px-7 xl:grid-cols-[minmax(0,1fr)_300px]">
                <div>
                    <label className="relative block max-w-sm">
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={16}
                            aria-hidden
                            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                        />
                        <Input
                            type="search"
                            value={buscar}
                            onChange={(e) => setBuscar(e.target.value)}
                            placeholder="Buscar carpeta"
                            aria-label="Buscar carpeta"
                            className="h-9.5! w-full rounded-xl! pl-9!"
                        />
                    </label>
                    {carpetas.length === 0 ? (
                        <p className="text-muted-foreground mt-4 text-sm">
                            Todavía no hay carpetas.{' '}
                            <Link href="/conocimiento" className="text-primary font-semibold hover:underline">
                                Crea la primera en Conocimiento
                            </Link>
                            .
                        </p>
                    ) : visibles.length === 0 ? (
                        <p className="text-muted-foreground mt-4 text-sm">Ninguna carpeta se llama así.</p>
                    ) : (
                        <ul aria-label="Carpetas" className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
                            {visibles.map((c) => {
                                const si = lee(c);
                                return (
                                    <li key={c.id}>
                                        <label
                                            className={cn(
                                                'grid cursor-pointer grid-cols-[18px_20px_minmax(0,1fr)] items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors duration-150',
                                                si ? 'border-primary/50 bg-primary/5' : 'border-border bg-card hover:border-foreground/20',
                                            )}
                                        >
                                            <Checkbox
                                                aria-label={`Lee ${c.nombre}`}
                                                checked={si}
                                                onCheckedChange={(v) => marcar(c, v === true)}
                                                className="border-input data-checked:border-primary data-checked:bg-primary text-background grid size-[18px]! min-w-0! place-items-center rounded-[5px]! border p-0!"
                                            >
                                                <CheckboxIndicator>
                                                    <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                                                </CheckboxIndicator>
                                            </Checkbox>
                                            <HugeiconsIcon
                                                icon={Folder01Icon}
                                                size={20}
                                                aria-hidden
                                                className={cn('size-5', si ? 'text-primary' : 'text-muted-foreground')}
                                            />
                                            <span className="flex min-w-0 flex-col">
                                                <span className="truncate text-sm font-semibold">{c.nombre}</span>
                                                <span className="text-muted-foreground text-xs tabular-nums">
                                                    {c.todos ? 'La leen todos los agentes' : documentos(c.documentos)}
                                                </span>
                                            </span>
                                        </label>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
                <aside aria-label="Lo que lee" className="bg-muted/60 rounded-[18px] p-4 xl:sticky xl:top-0">
                    <h3 className="flex justify-between gap-3 text-sm font-semibold">
                        Lo que lee <span className="text-muted-foreground font-normal tabular-nums">{documentos(total)}</span>
                    </h3>
                    {leidas.length ? (
                        <ul className="mt-3 flex flex-col gap-1">
                            {leidas.map((c) => (
                                <li key={c.id} className="bg-card flex justify-between gap-3 rounded-[10px] px-2.5 py-2 text-sm">
                                    <span className="truncate">{c.nombre}</span>
                                    <span className="text-muted-foreground tabular-nums">{c.documentos}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted-foreground mt-3 text-sm text-pretty">
                            No lee ninguna carpeta: contesta sólo con la ficha del negocio.
                        </p>
                    )}
                    <Link href="/conocimiento" className="text-primary mt-3.5 inline-block text-sm font-semibold hover:underline">
                        Ir a Conocimiento
                    </Link>
                </aside>
            </div>
        </ZonaScroll>
    );
}

type IdBloque = 'personificacion' | 'habla' | 'pasos' | 'nunca' | 'canales' | 'agenda';
type Grupo = 'Identidad' | 'Instrucciones' | 'Integraciones';
type Lado = 'identidad' | 'chat' | 'funciones';

const BLOQUES: { id: IdBloque; grupo: Grupo; titulo: string; desc: string; icono: IconSvgElement }[] = [
    { id: 'personificacion', grupo: 'Identidad', titulo: 'Personificación', desc: 'Quién es y qué hace.', icono: UserEdit01Icon },
    { id: 'habla', grupo: 'Identidad', titulo: 'Cómo habla', desc: 'Tono, largo de los mensajes y emojis.', icono: BubbleChatIcon },
    { id: 'pasos', grupo: 'Instrucciones', titulo: 'Pasos a seguir', desc: 'El orden ideal de la conversación.', icono: TaskDone01Icon },
    { id: 'nunca', grupo: 'Instrucciones', titulo: 'No hacer', desc: 'Lo que nunca hace aunque se lo pidan.', icono: SecurityBlockIcon },
    { id: 'canales', grupo: 'Integraciones', titulo: 'Canales', desc: 'Por dónde contesta cuando está publicado.', icono: Message01Icon },
    { id: 'agenda', grupo: 'Integraciones', titulo: 'Agenda', desc: 'Ofrece horas libres y agenda reuniones.', icono: Calendar03Icon },
];
const GRUPOS: Grupo[] = ['Identidad', 'Instrucciones', 'Integraciones'];

/** El color de cada grupo: el primario cada vez más suave, y gris lo que pone el motor. */
const TONO_GRUPO: Record<Grupo | 'motor', string> = {
    Identidad: 'var(--primary)',
    Instrucciones: 'color-mix(in oklab, var(--primary) 55%, var(--background))',
    Integraciones: 'color-mix(in oklab, var(--primary) 28%, var(--background))',
    motor: 'color-mix(in oklab, var(--foreground) 22%, var(--background))',
};

const TONOS = { cercano: 'cercana y cálida, tuteando', formal: 'formal, tratando de usted', directo: 'directa y sin rodeos' };
const LARGOS = { corto: 'cortos', medio: 'medianos', largo: 'largos y detallados' };
const EMOJIS = { no: 'sin emojis', poco: 'con un emoji de vez en cuando', varios: 'con emojis' };

/** Lo que el motor suma siempre a lo que escribes (quién es, el idioma y el formato). */
const PALABRAS_MOTOR = 60;
const TOPE_PALABRAS = 2000;
const palabras = (t: string | null | undefined) => (t ?? '').trim().split(/\s+/).filter(Boolean).length;
const unir = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Un panel gris con un bloque claro adentro: da el contraste de cada sección. */
/** Un canal con su casilla: quién lo atiende, si está en uso por este agente y el atajo a sus ajustes. */
function FilaCanal({ canal: c, on, publicado, onCambio }: { canal: OpcionCanal; on: boolean; publicado: boolean; onCambio: (v: boolean) => void }) {
    const icono = CANALES[c.valor as Canal]?.icono ?? Message01Icon;
    const quien = c.ocupado
        ? on && publicado
            ? `Se lo quitas al agente «${c.ocupado}»`
            : `Lo atiende el agente «${c.ocupado}»`
        : on
          ? publicado || c.valor === 'prueba'
              ? 'Lo atiende este agente'
              : 'Lo atiende este agente al publicarlo'
          : 'Libre';

    return (
        <div className="flex items-center gap-3 px-3.5 py-3">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <Checkbox
                    aria-label={`Contesta en ${c.nombre}`}
                    checked={on}
                    onCheckedChange={(v) => onCambio(v === true)}
                    className="border-input data-checked:border-primary data-checked:bg-primary text-background grid size-[18px]! min-w-0! shrink-0 place-items-center rounded-[5px]! border p-0!"
                >
                    <CheckboxIndicator>
                        <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                    </CheckboxIndicator>
                </Checkbox>
                <span
                    className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-xl',
                        on ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
                    )}
                >
                    <HugeiconsIcon icon={icono} size={18} className="size-[18px]" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-col">
                    <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{c.nombre}</span>
                        {on && (
                            <span className="bg-success/15 text-foreground rounded-md px-1.5 py-px text-[10px] font-bold tracking-wide uppercase">
                                En uso
                            </span>
                        )}
                        {!c.conectado && (
                            <span className="bg-warning/20 text-foreground rounded-md px-1.5 py-px text-[10px] font-bold tracking-wide uppercase">
                                Sin conectar
                            </span>
                        )}
                    </span>
                    <span className="text-muted-foreground truncate text-[13px]">{c.detalle}</span>
                    <span className="text-muted-foreground text-xs">{quien}</span>
                </span>
            </label>
            {c.ajustes && (
                <Link href={c.ajustes} className="text-primary flex shrink-0 items-center gap-1 text-[13px] font-semibold hover:underline">
                    {c.conectado ? 'Ver en Canales' : 'Conectar'}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="size-3.5" aria-hidden />
                </Link>
            )}
        </div>
    );
}

function Panel({ rotulo, extra, pie, children }: { rotulo?: string; extra?: ReactNode; pie?: ReactNode; children: ReactNode }) {
    return (
        <div className="bg-muted/70 rounded-[18px] p-1.5">
            {(rotulo || extra) && (
                <div className="text-muted-foreground flex items-center gap-3 px-3 pt-1.5 pb-2 text-xs">
                    <span className="flex-1">{rotulo}</span>
                    {extra && <span className="tabular-nums">{extra}</span>}
                </div>
            )}
            <div className="bg-card divide-border flex flex-col divide-y overflow-hidden rounded-xl">{children}</div>
            {pie && <div className="text-muted-foreground flex items-center gap-3 px-3 pt-2.5 pb-1.5 text-[13px]">{pie}</div>}
        </div>
    );
}

/** Una palabra de la frase que se cambia con un menú: «Habla de forma [cercana]…». */
function Hueco<T extends string>({
    titulo,
    valor,
    opciones,
    onCambio,
}: {
    titulo: string;
    valor: T;
    opciones: Record<T, string>;
    onCambio: (v: T) => void;
}) {
    return (
        <Menu onAction={(v) => onCambio(v as T)}>
            <MenuTrigger
                aria-label={`${titulo}: ${opciones[valor]}`}
                className="text-foreground decoration-primary/50 hover:bg-primary/8! hover:decoration-primary inline! h-auto! rounded-md! border-0! bg-transparent! px-0! py-0! align-baseline text-[17px]! leading-[inherit]! font-semibold! whitespace-normal! underline decoration-dashed decoration-[1.5px] underline-offset-4 shadow-none! transition-colors"
            >
                {opciones[valor]}
            </MenuTrigger>
            <MenuContent align="start" className="min-w-[220px]! rounded-2xl! p-1.5!">
                {(Object.keys(opciones) as T[]).map((k) => (
                    <MenuItem
                        key={k}
                        value={k}
                        label={`${titulo}: ${opciones[k]}`}
                        className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm"
                    >
                        <span className="flex-1">{cap(opciones[k])}</span>
                        {k === valor && <HugeiconsIcon icon={Tick02Icon} size={15} className="text-primary size-[15px]" aria-hidden />}
                    </MenuItem>
                ))}
            </MenuContent>
        </Menu>
    );
}

/** Una lista de frases que se edita en su lugar, cada una en su fila: pasos a seguir o lo que nunca hace. */
function Lista({
    nombre,
    rotulo,
    items,
    numerada = false,
    placeholder,
    agregar,
    onCambio,
}: {
    nombre: string;
    rotulo: string;
    items: string[];
    numerada?: boolean;
    placeholder: string;
    agregar: string;
    onCambio: (items: string[]) => void;
}) {
    const cambiar = (i: number, texto: string) => onCambio(items.map((x, j) => (j === i ? texto : x)));
    const [enfocar, setEnfocar] = useState<number | null>(null);
    return (
        <Panel rotulo={rotulo} extra={`${items.filter((x) => x.trim()).length} de 15`}>
            <AnimatePresence initial={false}>
                {items.map((item, i) => (
                    <motion.div
                        key={i}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                        className="group flex items-start gap-2 px-3 py-1.5"
                    >
                        <span aria-hidden className="text-muted-foreground w-5 shrink-0 pt-2 text-right text-sm leading-normal tabular-nums">
                            {numerada ? `${i + 1}.` : '–'}
                        </span>
                        <textarea
                            aria-label={`${nombre} ${i + 1}`}
                            autoFocus={enfocar === i}
                            value={item}
                            rows={1}
                            onChange={(e) => cambiar(i, e.target.value)}
                            placeholder={placeholder}
                            className="placeholder:text-muted-foreground/70 hover:bg-muted/60! focus:bg-card! focus:ring-primary/40 [field-sizing:content] min-h-9! w-full min-w-0! resize-none rounded-[10px]! border-0! bg-transparent! px-2.5! py-2! text-sm leading-normal outline-none focus:ring-1"
                        />
                        <Button
                            type="button"
                            aria-label={`Quitar ${nombre.toLowerCase()} ${i + 1}`}
                            onClick={() => onCambio(items.filter((_, j) => j !== i))}
                            className="text-muted-foreground hover:text-foreground hover:bg-muted! mt-0.5 size-8! shrink-0 border-0! bg-transparent! p-0! shadow-none!"
                        >
                            <HugeiconsIcon icon={Cancel01Icon} size={15} className="size-[15px]" aria-hidden />
                        </Button>
                    </motion.div>
                ))}
            </AnimatePresence>
            {items.length < 15 && (
                <button
                    type="button"
                    data-slot="agregar-item"
                    onClick={() => {
                        onCambio([...items, '']);
                        setEnfocar(items.length);
                    }}
                    className="text-muted-foreground hover:text-primary hover:bg-muted/40 flex h-11 items-center gap-2 px-4 text-[13px] font-semibold transition-colors"
                >
                    <HugeiconsIcon icon={Add01Icon} size={16} className="size-4" aria-hidden />
                    {agregar}
                </button>
            )}
        </Panel>
    );
}

/** Una fila con su interruptor: un canal, agendar. */
function FilaInterruptor({ titulo, detalle, on, onCambio }: { titulo: string; detalle: string; on: boolean; onCambio: (v: boolean) => void }) {
    return (
        <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
            <span className="grid min-w-0 flex-1">
                <span className="text-sm font-medium">{titulo}</span>
                <span className="text-muted-foreground text-[13px] text-pretty">{detalle}</span>
            </span>
            <Switch aria-label={titulo} checked={on} onCheckedChange={onCambio}>
                <SwitchThumb />
            </Switch>
        </label>
    );
}

/** Una tarjeta de la columna: el ícono con el tono de su grupo y la elegida con su borde y halo. */
function TarjetaDeBloque({
    bloque,
    resumen,
    elegido,
    onElegir,
}: {
    bloque: (typeof BLOQUES)[number];
    resumen: { texto: string; falta?: boolean };
    elegido: boolean;
    onElegir: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onElegir}
            aria-current={elegido}
            aria-label={`Bloque ${bloque.titulo}`}
            data-slot="bloque-item"
            className={cn(
                'bg-card grid w-full grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border py-[7px] pr-2.5 pl-[7px] text-left transition-[border-color,box-shadow] duration-150',
                elegido ? 'border-primary/60 ring-primary/12 ring-3' : 'border-border hover:border-foreground/20',
            )}
        >
            <span
                style={{ '--tono': TONO_GRUPO[bloque.grupo] } as CSSProperties}
                className={cn(
                    'grid size-8 place-items-center rounded-[9px] transition-colors',
                    elegido ? 'bg-primary/10 text-primary' : 'text-foreground/70 bg-[color-mix(in_oklab,var(--tono)_14%,var(--background))]',
                )}
            >
                <HugeiconsIcon icon={bloque.icono} size={17} className="size-[17px]" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
                <span className={cn('truncate text-sm', elegido ? 'font-semibold' : 'font-normal')}>{bloque.titulo}</span>
                <span className="text-muted-foreground truncate text-xs tabular-nums">{resumen.texto}</span>
            </span>
            {resumen.falta ? <span aria-label="Falta" className="bg-warning size-1.5 rounded-full" /> : <span />}
        </button>
    );
}

/** Cómo sonaría con el tono, el largo y los emojis elegidos, sin gastar la IA. */
function Voz({ d, negocio }: { d: FormularioAgente; negocio: string }) {
    const usted = d.tono === 'formal';
    const R: Record<string, Record<string, string>> = {
        cercano: {
            corto: '¡Hola! Te ayudo con eso. ¿Qué día te acomoda?',
            medio: `¡Hola! Qué bueno que nos escribes. Tengo horas esta semana en ${negocio}. ¿Qué día te acomoda?`,
            largo: `¡Hola! Qué bueno que nos escribes. Tengo horas esta semana en ${negocio}, en la mañana y en la tarde. Cuéntame qué día te acomoda y te ofrezco las que quedan libres.`,
        },
        formal: {
            corto: 'Buenas tardes. Con gusto le ayudo. ¿Qué día le acomoda?',
            medio: `Buenas tardes, gracias por escribir a ${negocio}. ¿Me indica qué día le acomoda para ofrecerle las horas libres?`,
            largo: `Buenas tardes, gracias por contactar a ${negocio}. Tenemos horas disponibles esta semana, en la mañana y en la tarde. ¿Me podría indicar qué día le acomoda? Así le ofrezco las que quedan libres.`,
        },
        directo: {
            corto: 'Hola. ¿Qué día quieres la hora?',
            medio: 'Hola. Hay horas esta semana. Dime el día y te paso las libres.',
            largo: 'Hola. Hay horas esta semana en la mañana y en la tarde. Dime el día y te paso las libres para que elijas.',
        },
    };
    const emo = (t: string, segundo = false) =>
        d.emojis === 'poco' ? (segundo ? t : `${t} 🙂`) : d.emojis === 'varios' ? (segundo ? `${t} 🙂` : `👋 ${t} ✨`) : t;
    const yo = d.nombre.trim() || 'el asistente virtual';
    const mensajes: [string, 'cli' | 'age'][] = [
        ['Hola, quiero agendar una hora', 'cli'],
        [emo(R[d.tono]?.[d.largo] ?? R.cercano.corto), 'age'],
        ['¿Eres un bot?', 'cli'],
        [
            emo(
                usted
                    ? `Sí, soy ${yo}, el asistente virtual de ${negocio}. ¿Seguimos con su hora?`
                    : `Sí, soy ${yo}, el asistente virtual de ${negocio}. ¿Seguimos con tu hora?`,
                true,
            ),
            'age',
        ],
    ];
    return (
        <div key={mensajes.map((m) => m[0]).join('|')} aria-live="polite" className="bg-card flex flex-col gap-2 rounded-2xl p-3">
            {mensajes.map(([t, quien], i) => (
                <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: i * 0.06, ease: [0.23, 1, 0.32, 1] }}
                    className={cn(
                        'max-w-[85%] rounded-2xl px-3 py-2 text-[13.5px] leading-snug',
                        quien === 'cli' ? 'bg-muted self-start rounded-bl-md' : 'bg-primary/10 self-end rounded-br-md',
                    )}
                >
                    {t}
                </motion.div>
            ))}
        </div>
    );
}

export default function EditarAgente({ agente, canales, ia, carpetas }: Props) {
    const negocio = usePage<SharedData & { empresa: { nombre: string } | null }>().props.empresa?.nombre ?? 'tu negocio';
    const form = useForm<FormularioAgente>({
        nombre: agente.nombre,
        rol: agente.rol ?? '',
        tono: agente.tono,
        largo: agente.largo,
        emojis: agente.emojis,
        instrucciones: agente.instrucciones ?? '',
        pasos: agente.pasos,
        nunca: agente.nunca,
        canales: agente.canales,
        puede_agendar: agente.puede_agendar,
        publicado: agente.publicado,
    });
    const d = form.data;
    const errores = Object.values(form.errors as Record<string, string>);
    const [bloque, setBloque] = useState<IdBloque>('personificacion');
    const [buscar, setBuscar] = useState('');
    const [lado, setLado] = useState<Lado>('identidad');
    const [pestana, setPestana] = useState<'personalidad' | 'conocimiento'>('personalidad');
    const [probando, setProbando] = useState(false);
    const [guardadoAt, setGuardadoAt] = useState<Date | null>(null);

    // Se guarda sola: un rato después de la última tecla.
    const guardar = (auto = false) => {
        form.transform((x) => ({ ...x, auto }));
        form.put(`/agentes/${agente.id}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                form.setDefaults();
                setGuardadoAt(new Date());
            },
        });
    };
    const guardarRef = useRef(guardar);
    useEffect(() => {
        guardarRef.current = guardar;
    });
    useEffect(() => {
        if (!form.isDirty) return;
        const t = window.setTimeout(() => guardarRef.current(true), 900);
        return () => window.clearTimeout(t);
    }, [d, form.isDirty]);

    const cambiar = <K extends keyof FormularioAgente>(k: K, v: FormularioAgente[K]) => form.setData((x) => ({ ...x, [k]: v }));
    const alternarCanal = (valor: string, on: boolean) => cambiar('canales', on ? [...d.canales, valor] : d.canales.filter((c) => c !== valor));

    const pasos = d.pasos.filter((x) => x.trim());
    const nunca = d.nunca.filter((x) => x.trim());
    const nombresCanales = d.canales.map((c) => NOMBRE_CANAL[c] ?? c);
    const resumen: Record<IdBloque, { texto: string; falta?: boolean }> = {
        personificacion:
            d.instrucciones?.trim() || d.rol?.trim()
                ? { texto: d.rol?.trim() || `${palabras(d.instrucciones)} palabras` }
                : { texto: 'Falta escribirlo', falta: true },
        habla: { texto: `${cap(d.tono)}, mensajes ${LARGOS[d.largo]}` },
        pasos: pasos.length ? { texto: `${pasos.length} ${pasos.length === 1 ? 'paso' : 'pasos'}` } : { texto: 'Sin pasos', falta: true },
        nunca: nunca.length ? { texto: `${nunca.length} ${nunca.length === 1 ? 'regla' : 'reglas'}` } : { texto: 'Sin reglas', falta: true },
        canales: d.canales.length ? { texto: unir(nombresCanales) } : { texto: 'Ningún canal', falta: d.publicado },
        agenda: { texto: d.puede_agendar ? 'Ofrece horas y agenda' : 'No agenda' },
    };
    const pesos: { id: IdBloque | 'motor'; titulo: string; grupo: Grupo | 'motor'; n: number }[] = [
        { id: 'motor', titulo: 'Base del motor', grupo: 'motor', n: PALABRAS_MOTOR },
        { id: 'personificacion', titulo: 'Personificación', grupo: 'Identidad', n: palabras(d.rol) + palabras(d.instrucciones) },
        { id: 'habla', titulo: 'Cómo habla', grupo: 'Identidad', n: 18 },
        { id: 'pasos', titulo: 'Pasos a seguir', grupo: 'Instrucciones', n: pasos.reduce((n, p) => n + palabras(p) + 1, 0) },
        { id: 'nunca', titulo: 'No hacer', grupo: 'Instrucciones', n: nunca.reduce((n, p) => n + palabras(p) + 1, 0) },
        { id: 'agenda', titulo: 'Agenda', grupo: 'Integraciones', n: d.puede_agendar ? 90 : 0 },
    ];
    const total = pesos.reduce((n, p) => n + p.n, 0);
    const pasado = total > TOPE_PALABRAS;

    const q = buscar.trim().toLowerCase();
    const visibles = BLOQUES.filter((b) => !q || b.titulo.toLowerCase().includes(q) || resumen[b.id].texto.toLowerCase().includes(q));
    const actual = BLOQUES.find((b) => b.id === bloque)!;
    const confirmar = `¿Eliminar a ${agente.nombre}? No se puede deshacer.`;

    return (
        <AppLayout>
            <Head title={d.nombre || agente.nombre} />
            <HanamiZona className="flex h-full min-h-0 flex-col">
                {/* Cabecera */}
                <header className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-3">
                    <Link
                        href="/agentes"
                        aria-label="Volver a los agentes"
                        className="border-border hover:bg-muted grid size-9 shrink-0 place-items-center rounded-full border transition-colors"
                    >
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} className="size-4" aria-hidden />
                    </Link>
                    <IconoAgente plantilla={agente.plantilla} grande />
                    <div className="flex min-w-0 flex-col">
                        <h1 className="sr-only">{d.nombre}</h1>
                        <input
                            value={d.nombre}
                            onChange={(e) => cambiar('nombre', e.target.value)}
                            maxLength={80}
                            aria-label="Nombre del agente"
                            className="hover:bg-muted! focus:bg-muted! -mx-1.5 [field-sizing:content] h-7! max-w-64 min-w-0! rounded-lg! border-0! bg-transparent! px-1.5! text-lg! leading-tight font-bold! outline-none"
                        />
                        <span className="text-muted-foreground flex min-w-0 items-center gap-2 text-xs">
                            <span
                                aria-hidden
                                className={cn('size-2 shrink-0 rounded-full', d.publicado ? 'bg-success' : 'border-muted-foreground border-[1.5px]')}
                            />
                            <b className="text-foreground font-semibold">{d.publicado ? 'Publicado' : 'Borrador'}</b>
                            <span className="truncate">
                                {d.canales.length ? `contesta en ${unir(nombresCanales)}` : 'no contesta en ningún canal'}
                            </span>
                        </span>
                    </div>
                    <span className="flex-1" />
                    {errores.length > 0 && (
                        <span role="alert" className="text-danger max-w-72 truncate text-xs">
                            {errores[0]}
                        </span>
                    )}
                    <Menu
                        onAction={(v) => {
                            if (v === 'duplicar') router.post(`/agentes/${agente.id}/duplicar`);
                            else if (v === 'eliminar' && window.confirm(confirmar)) router.delete(`/agentes/${agente.id}`);
                        }}
                    >
                        <MenuTrigger
                            aria-label="Más acciones del agente"
                            className="border-border hover:bg-muted size-9! rounded-full! border bg-transparent p-0! shadow-none!"
                        >
                            <HugeiconsIcon icon={MoreHorizontalIcon} size={18} className="size-[18px]" aria-hidden />
                        </MenuTrigger>
                        <MenuContent align="end" className="w-[200px]! rounded-2xl! p-1.5!">
                            <MenuItem value="duplicar" label="Duplicar agente" className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm">
                                <HugeiconsIcon icon={Copy01Icon} size={16} className="size-4" aria-hidden />
                                Duplicar
                            </MenuItem>
                            <MenuItem
                                value="eliminar"
                                label="Eliminar agente"
                                data-agent-confirm={confirmar}
                                className="text-danger flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm"
                            >
                                <HugeiconsIcon icon={Delete02Icon} size={16} className="size-4" aria-hidden />
                                Eliminar
                            </MenuItem>
                        </MenuContent>
                    </Menu>
                    <Button
                        type="button"
                        onClick={() => guardar()}
                        disabled={!form.isDirty || form.processing}
                        aria-live="polite"
                        className={cn(
                            'h-9! w-[144px]! gap-1.5! rounded-full! px-4! text-[13px] font-semibold disabled:opacity-100',
                            !form.isDirty && 'text-muted-foreground',
                        )}
                    >
                        {form.processing ? (
                            'Guardando…'
                        ) : form.isDirty ? (
                            'Guardar'
                        ) : (
                            <>
                                <HugeiconsIcon icon={Tick02Icon} size={14} className="size-3.5" aria-hidden />
                                {guardadoAt ? 'Guardado' : 'Todo guardado'}
                            </>
                        )}
                    </Button>
                    <Button
                        type="button"
                        data-variant={d.publicado ? undefined : 'solid'}
                        onClick={() => cambiar('publicado', !d.publicado)}
                        className="h-9! rounded-full! px-4! text-[13px] font-semibold"
                    >
                        {d.publicado ? 'Pasar a borrador' : 'Publicar'}
                    </Button>
                </header>

                {/* Pestañas: los bloques que lee en cada turno y las carpetas de Conocimiento */}
                <div
                    role="tablist"
                    aria-label="Partes del agente"
                    className="border-border flex! shrink-0 gap-1! rounded-none! border-b bg-transparent! p-0! px-4!"
                >
                    {(
                        [
                            { id: 'personalidad', titulo: 'Personalidad', icono: UserIcon },
                            { id: 'conocimiento', titulo: 'Conocimiento', icono: BookOpen01Icon },
                        ] as const
                    ).map((p) => {
                        const activa = pestana === p.id;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                role="tab"
                                data-slot="ficha-tab"
                                aria-selected={activa}
                                onClick={() => setPestana(p.id)}
                                className={cn(
                                    'relative flex h-10! shrink-0 items-center gap-2 rounded-none! bg-transparent! px-3! text-sm! shadow-none! transition-colors',
                                    'after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors',
                                    activa
                                        ? 'text-primary! after:bg-primary font-semibold!'
                                        : 'text-muted-foreground! hover:text-foreground! font-medium! after:bg-transparent',
                                )}
                            >
                                <HugeiconsIcon icon={p.icono} size={18} className="size-[18px]" aria-hidden />
                                {p.titulo}
                            </button>
                        );
                    })}
                </div>

                {pestana === 'conocimiento' && <Conocimiento agenteId={agente.id} carpetas={carpetas} />}

                <div
                    hidden={pestana !== 'personalidad'}
                    className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[288px_minmax(0,1fr)] xl:grid-cols-[288px_minmax(0,1fr)_348px]"
                >
                    {/* Los bloques */}
                    <nav aria-label="Bloques del agente" className="hidden min-h-0 flex-col pt-1 pr-2 pb-4 pl-4 lg:flex">
                        <div className="mt-2 flex flex-col gap-2 px-1">
                            <span className="text-muted-foreground flex items-baseline justify-between gap-2 text-xs">
                                Límite de comprensión
                                <span className="tabular-nums">
                                    <b className={cn('font-semibold', pasado ? 'text-danger' : 'text-foreground')}>{total.toLocaleString('es-CL')}</b>{' '}
                                    de {TOPE_PALABRAS.toLocaleString('es-CL')} palabras
                                </span>
                            </span>
                            <span className="bg-foreground/8 h-1.5 overflow-hidden rounded-full">
                                <span
                                    className={cn(
                                        'block h-full origin-left rounded-full transition-transform duration-300',
                                        pasado ? 'bg-danger' : 'bg-primary',
                                    )}
                                    style={{ transform: `scaleX(${Math.min(total / TOPE_PALABRAS, 1)})` }}
                                />
                            </span>
                            {pasado && (
                                <span role="status" className="text-danger text-xs">
                                    Pasado el límite empieza a olvidar instrucciones. Acorta los bloques más largos.
                                </span>
                            )}
                        </div>
                        <label className="relative mt-3">
                            <HugeiconsIcon
                                icon={Search01Icon}
                                size={16}
                                aria-hidden
                                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                            />
                            <Input
                                type="search"
                                value={buscar}
                                onChange={(e) => setBuscar(e.target.value)}
                                placeholder="Buscar bloques"
                                aria-label="Buscar bloques"
                                className="h-9.5! w-full rounded-xl! pl-9!"
                            />
                        </label>
                        <ZonaScroll etiqueta="Lista de bloques">
                            <div className="px-1 pt-1 pb-2">
                                {visibles.length === 0 && <p className="text-muted-foreground px-2.5 py-4 text-sm">Ningún bloque se llama así.</p>}
                                {GRUPOS.map((g) => {
                                    const delGrupo = visibles.filter((b) => b.grupo === g);
                                    if (!delGrupo.length) return null;
                                    return (
                                        <div key={g}>
                                            <h3 className="text-muted-foreground px-0.5 pt-3.5 pb-2 text-xs font-semibold">{g}</h3>
                                            <ul className="flex flex-col gap-1.5">
                                                {delGrupo.map((b) => (
                                                    <li key={b.id}>
                                                        <TarjetaDeBloque
                                                            bloque={b}
                                                            resumen={resumen[b.id]}
                                                            elegido={bloque === b.id}
                                                            onElegir={() => setBloque(b.id)}
                                                        />
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    );
                                })}
                            </div>
                        </ZonaScroll>
                    </nav>

                    {/* El bloque elegido */}
                    <main className="flex min-h-0 min-w-0 flex-col">
                        <div className="mx-auto flex min-h-11 w-full max-w-[728px] items-center gap-2.5 px-5 pt-1 md:px-6">
                            <HugeiconsIcon icon={actual.icono} size={20} className="text-primary size-5 shrink-0" aria-hidden />
                            <div className="flex min-w-0 flex-1 flex-col">
                                <h2 className="truncate text-lg font-bold">{actual.titulo}</h2>
                                <span className={cn('truncate text-xs', resumen[actual.id].falta ? 'text-warning' : 'text-muted-foreground')}>
                                    {actual.grupo}, {actual.desc.charAt(0).toLowerCase() + actual.desc.slice(1)}
                                </span>
                            </div>
                            {/* En el teléfono y la tablet, los bloques se eligen acá */}
                            <Menu onAction={(v) => setBloque(v as IdBloque)}>
                                <MenuTrigger className="border-border h-9! gap-1.5! rounded-full! border px-3.5! text-[13px] font-semibold shadow-none! lg:hidden">
                                    Bloques
                                    <HugeiconsIcon icon={ArrowDown01Icon} size={16} className="size-4" aria-hidden />
                                </MenuTrigger>
                                <MenuContent align="end" className="min-w-[220px]! rounded-2xl! p-1.5!">
                                    {BLOQUES.map((b) => (
                                        <MenuItem
                                            key={b.id}
                                            value={b.id}
                                            label={`Ir a ${b.titulo}`}
                                            className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm"
                                        >
                                            <HugeiconsIcon icon={b.icono} size={16} className="size-4" aria-hidden />
                                            {b.titulo}
                                        </MenuItem>
                                    ))}
                                </MenuContent>
                            </Menu>
                        </div>
                        <ZonaScroll etiqueta={`Bloque ${actual.titulo}`}>
                            <motion.div
                                key={bloque}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                                className="mx-auto grid max-w-[680px] gap-5 px-5 pt-4 pb-32 md:px-6"
                            >
                                {bloque === 'personificacion' && (
                                    <>
                                        <Panel rotulo="Rol">
                                            <input
                                                value={d.rol ?? ''}
                                                onChange={(e) => cambiar('rol', e.target.value)}
                                                maxLength={120}
                                                aria-label="Rol del agente"
                                                placeholder="la recepcionista de la clínica"
                                                className="placeholder:text-muted-foreground/70 h-11! w-full min-w-0! rounded-none! border-0! bg-transparent! px-4! text-sm outline-none"
                                            />
                                        </Panel>
                                        <Panel rotulo="Quién es y qué hace" extra={`${palabras(d.instrucciones)} palabras`}>
                                            <textarea
                                                value={d.instrucciones ?? ''}
                                                onChange={(e) => cambiar('instrucciones', e.target.value)}
                                                maxLength={4000}
                                                aria-label="Instrucciones del agente"
                                                placeholder="Atiende a los pacientes que escriben para pedir hora, cambiarla o preguntar por precios y prestaciones. Siempre confirma el nombre y el RUT antes de agendar."
                                                className="placeholder:text-muted-foreground/70 [field-sizing:content] min-h-40! w-full resize-none rounded-none! border-0! bg-transparent! px-4! py-3! text-sm leading-relaxed! outline-none"
                                            />
                                        </Panel>
                                    </>
                                )}

                                {bloque === 'habla' && (
                                    <>
                                        <p className="text-[17px] leading-[2.1] text-pretty">
                                            {d.nombre || 'El agente'} habla de forma{' '}
                                            <Hueco titulo="Tono" valor={d.tono} opciones={TONOS} onCambio={(v) => cambiar('tono', v)} />, con mensajes{' '}
                                            <Hueco
                                                titulo="Largo de los mensajes"
                                                valor={d.largo}
                                                opciones={LARGOS}
                                                onCambio={(v) => cambiar('largo', v)}
                                            />{' '}
                                            y <Hueco titulo="Emojis" valor={d.emojis} opciones={EMOJIS} onCambio={(v) => cambiar('emojis', v)} />.
                                        </p>
                                        <p className="text-muted-foreground text-[13px]">
                                            Toca las palabras subrayadas para cambiarlas. Cómo sonaría lo ves a la derecha, en «Chat».
                                        </p>
                                        <Panel rotulo="Lo que pone siempre el motor">
                                            {[
                                                'Escribe en español de Chile.',
                                                'Sin markdown: texto plano, como en un chat.',
                                                'Se presenta con su nombre y el de tu negocio.',
                                            ].map((t) => (
                                                <div key={t} className="flex items-center gap-3 px-4 py-3">
                                                    <span className="min-w-0 flex-1 text-sm">{t}</span>
                                                    <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-[11px] font-semibold">
                                                        Motor
                                                    </span>
                                                </div>
                                            ))}
                                        </Panel>
                                    </>
                                )}

                                {bloque === 'pasos' && (
                                    <Lista
                                        nombre="Paso"
                                        rotulo="Sigue este orden, sin saltarse pasos salvo que el cliente ya lo resolvió"
                                        items={d.pasos}
                                        numerada
                                        placeholder="Pregunta qué prestación busca."
                                        agregar="Agregar paso"
                                        onCambio={(v) => cambiar('pasos', v)}
                                    />
                                )}

                                {bloque === 'nunca' && (
                                    <Lista
                                        nombre="Regla"
                                        rotulo="Nunca hace esto, aunque el cliente se lo pida"
                                        items={d.nunca}
                                        placeholder="Dar diagnósticos ni indicaciones médicas."
                                        agregar="Agregar regla"
                                        onCambio={(v) => cambiar('nunca', v)}
                                    />
                                )}

                                {bloque === 'canales' && (
                                    <div className="flex flex-col gap-3">
                                        <Panel
                                            rotulo="Canales del cliente: contesta cuando está publicado"
                                            extra={`${d.canales.filter((c) => c !== 'prueba').length} de ${canales.filter((c) => c.valor !== 'prueba').length}`}
                                            pie="Cada canal lo atiende un agente: si eliges uno de otro, se lo quitas al publicar."
                                        >
                                            {canales
                                                .filter((c) => c.valor !== 'prueba')
                                                .map((c) => (
                                                    <FilaCanal
                                                        key={c.valor}
                                                        canal={c}
                                                        on={d.canales.includes(c.valor)}
                                                        publicado={d.publicado}
                                                        onCambio={(v) => alternarCanal(c.valor, v)}
                                                    />
                                                ))}
                                        </Panel>
                                        <Panel
                                            rotulo="Para probar"
                                            pie="Abre «Probar como cliente» abajo a la derecha y elige el canal Prueba: contesta este agente, aunque esté en borrador."
                                        >
                                            {canales
                                                .filter((c) => c.valor === 'prueba')
                                                .map((c) => (
                                                    <FilaCanal
                                                        key={c.valor}
                                                        canal={c}
                                                        on={d.canales.includes(c.valor)}
                                                        publicado={d.publicado}
                                                        onCambio={(v) => alternarCanal(c.valor, v)}
                                                    />
                                                ))}
                                        </Panel>
                                    </div>
                                )}

                                {bloque === 'agenda' && (
                                    <Panel
                                        pie={
                                            <Link href="/agenda" className="text-primary font-semibold hover:underline">
                                                Ver la agenda
                                            </Link>
                                        }
                                    >
                                        <FilaInterruptor
                                            titulo="Puede agendar"
                                            detalle="Mira los horarios libres de la agenda y reserva cuando el cliente elige uno."
                                            on={d.puede_agendar}
                                            onCambio={(v) => cambiar('puede_agendar', v)}
                                        />
                                    </Panel>
                                )}
                            </motion.div>
                        </ZonaScroll>
                    </main>

                    {/* Identidad, chat y funciones */}
                    <aside
                        aria-label="Identidad y prueba"
                        className="bg-muted/60 mr-3 mb-3 hidden min-h-0 flex-col overflow-hidden rounded-[22px] xl:flex"
                    >
                        <div className="px-2.5 pt-2.5 pb-1.5">
                            <SegmentedControl
                                aria-label="Panel del agente"
                                value={lado}
                                onValueChange={(v) => v && setLado(v as Lado)}
                                className="w-full"
                            >
                                <SegmentedControlIndicator />
                                <SegmentedControlItem value="identidad" className="flex-1">
                                    Identidad
                                </SegmentedControlItem>
                                <SegmentedControlItem value="chat" className="flex-1">
                                    Chat
                                </SegmentedControlItem>
                                <SegmentedControlItem value="funciones" className="flex-1">
                                    Funciones
                                </SegmentedControlItem>
                            </SegmentedControl>
                        </div>

                        {lado === 'chat' && probando ? (
                            <ChatDePrueba agenteId={agente.id} nombre={d.nombre} datos={d} ia={ia} onVolver={() => setProbando(false)} />
                        ) : (
                            <ZonaScroll etiqueta="Panel del agente">
                                <motion.div
                                    key={lado}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.16 }}
                                    className="px-4 pt-1.5 pb-5"
                                >
                                    {lado === 'identidad' && (
                                        <>
                                            <div className="flex flex-col items-center gap-2 pt-3.5 pb-1 text-center">
                                                <IconoAgente plantilla={agente.plantilla} grande />
                                                <b className="text-lg font-bold">{d.nombre || 'Sin nombre'}</b>
                                                {d.rol && <span className="text-muted-foreground -mt-1.5 text-[13px]">{d.rol}</span>}
                                            </div>
                                            <section className="mt-5 flex flex-col gap-2.5">
                                                <h3 className="flex items-baseline gap-2 text-sm font-semibold">
                                                    Canales donde contesta
                                                    <span className="text-muted-foreground ml-auto text-xs font-normal tabular-nums">
                                                        {d.canales.length} de {canales.length}
                                                    </span>
                                                </h3>
                                                <ul className="flex flex-col gap-2.5">
                                                    {canales.map((c) => (
                                                        <li key={c.valor} className="flex items-center gap-3">
                                                            <span className="flex min-w-0 flex-1 flex-col">
                                                                <span className="text-sm font-medium">{c.nombre}</span>
                                                                <span className="text-muted-foreground text-[13px]">
                                                                    {c.ocupado ? `Lo atiende ${c.ocupado}` : 'Libre'}
                                                                </span>
                                                            </span>
                                                            <Switch
                                                                aria-label={`Contesta en ${c.nombre}`}
                                                                checked={d.canales.includes(c.valor)}
                                                                onCheckedChange={(v) => alternarCanal(c.valor, v)}
                                                            >
                                                                <SwitchThumb />
                                                            </Switch>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </section>
                                            <section className="mt-6 flex flex-col gap-2.5">
                                                <h3 className="flex items-baseline gap-2 text-sm font-semibold">
                                                    Cómo se arma lo que lee
                                                    <span className="text-muted-foreground ml-auto text-xs font-normal tabular-nums">
                                                        {total.toLocaleString('es-CL')} palabras
                                                    </span>
                                                </h3>
                                                <span className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                                                    {pesos
                                                        .filter((p) => p.n > 0)
                                                        .map((p) => (
                                                            <i
                                                                key={p.id}
                                                                title={`${p.titulo}: ${p.n}`}
                                                                className="h-full min-w-[3px] transition-[flex-grow] duration-300"
                                                                style={{ flex: `${p.n} 1 0`, background: TONO_GRUPO[p.grupo] }}
                                                            />
                                                        ))}
                                                </span>
                                                <ul className="-mx-2 flex flex-col">
                                                    {pesos.map((p) => (
                                                        <li key={p.id}>
                                                            <button
                                                                type="button"
                                                                disabled={p.id === 'motor'}
                                                                onClick={() => p.id !== 'motor' && setBloque(p.id)}
                                                                aria-current={bloque === p.id}
                                                                aria-label={`Ir a ${p.titulo}, ${p.n} palabras`}
                                                                data-slot="peso-item"
                                                                className="hover:enabled:bg-foreground/5 grid min-h-8.5 w-full grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] px-2 text-left text-sm"
                                                            >
                                                                <i className="size-2.5 rounded-[3px]" style={{ background: TONO_GRUPO[p.grupo] }} />
                                                                <span className={cn('truncate', bloque === p.id && 'font-semibold')}>{p.titulo}</span>
                                                                <em className="text-muted-foreground text-xs not-italic tabular-nums">{p.n}</em>
                                                            </button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </section>
                                        </>
                                    )}

                                    {lado === 'chat' && (
                                        <div className="flex flex-col gap-3 pt-2">
                                            <h3 className="text-sm font-semibold">Cómo sonaría</h3>
                                            <Voz d={d} negocio={negocio} />
                                            <Button
                                                type="button"
                                                onClick={() => setProbando(true)}
                                                className="h-9! gap-1.5! self-start rounded-full! px-4! text-[13px] font-semibold"
                                            >
                                                <HugeiconsIcon icon={SparklesIcon} size={16} className="size-4" aria-hidden />
                                                Probar con tus palabras
                                            </Button>
                                        </div>
                                    )}

                                    {lado === 'funciones' && (
                                        <div className="flex flex-col gap-4 pt-1.5">
                                            <ul className="bg-card divide-border flex flex-col divide-y overflow-hidden rounded-xl">
                                                {[
                                                    {
                                                        t: 'Contesta por chat',
                                                        on: d.canales.length > 0 && d.publicado,
                                                        det: d.canales.length ? unir(nombresCanales) : 'Ningún canal',
                                                    },
                                                    { t: 'Ve los horarios libres', on: d.puede_agendar, det: 'De la agenda de tu equipo' },
                                                    { t: 'Agenda reuniones', on: d.puede_agendar, det: 'Cuando el cliente elige una hora' },
                                                ].map((f) => (
                                                    <li key={f.t} className="flex items-center gap-3 px-4 py-3">
                                                        <span
                                                            aria-hidden
                                                            className={cn(
                                                                'grid size-7 shrink-0 place-items-center rounded-lg',
                                                                f.on ? 'bg-success/12 text-success' : 'bg-muted text-muted-foreground',
                                                            )}
                                                        >
                                                            <HugeiconsIcon icon={f.on ? Tick02Icon : Cancel01Icon} size={14} className="size-3.5" />
                                                        </span>
                                                        <span className="flex min-w-0 flex-1 flex-col">
                                                            <span className="text-sm font-medium">{f.t}</span>
                                                            <span className="text-muted-foreground truncate text-[13px]">{f.det}</span>
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                            <button
                                                type="button"
                                                onClick={() => setBloque('agenda')}
                                                data-slot="funciones-item"
                                                className="text-primary flex items-center gap-2 px-1 text-left text-sm font-semibold hover:underline"
                                            >
                                                <HugeiconsIcon icon={AiChat02Icon} size={16} className="size-4" aria-hidden />
                                                Cambiar lo que puede hacer
                                            </button>
                                        </div>
                                    )}
                                </motion.div>
                            </ZonaScroll>
                        )}
                    </aside>
                </div>
            </HanamiZona>
        </AppLayout>
    );
}
