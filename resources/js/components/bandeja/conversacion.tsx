import { EsqueletoQueLlena } from '@/components/esqueleto-que-llena';
import { Subrayado } from '@/components/subrayado';
import { useNavegando } from '@/hooks/use-navegando';
import {
    ArrowDown01Icon,
    ArrowLeft01Icon,
    CheckmarkCircle02Icon,
    MoreVerticalIcon,
    RoboticIcon,
    SentIcon,
    Tick02Icon,
    TickDouble02Icon,
} from '@/lib/iconos';
import { ENTRA } from '@/lib/movimiento';
import { mensajeEnviado } from '@/lib/sonidos';
import { cn } from '@/lib/utils';
import { type ConversacionDetalle, type Estado, type Mensaje, type Persona } from '@/types/bandeja';
import { Button } from '@hanami/ui/button';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@hanami/ui/menu';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@hanami/ui/tabs';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar } from './avatar';
import { FichaContacto } from './ficha';
import { MenuMenciones, useMenciones } from './menciones';
import { MenuRespuestas, useRespuestasRapidas } from './respuestas-rapidas';
import { CANALES, ESTADOS, diaDe, horaCorta } from './util';

type Vista = 'mensajes' | 'ficha';
type Modo = 'respuesta' | 'nota';

const pestana =
    'text-muted-foreground hover:text-foreground aria-selected:text-foreground flex h-10! items-center rounded-none! border-0! bg-transparent! px-0! text-sm font-medium shadow-none!';
const listaPestanas = 'border-border relative flex! h-10 shrink-0 gap-5! rounded-none! border-b bg-transparent! p-0! px-4!';

/** En las notas, las menciones (@Nombre Apellido) en negrita. */
function conMenciones(texto: string) {
    return texto.split(/(@\p{Lu}\p{L}*(?: \p{Lu}\p{L}*)?)/u).map((parte, i) =>
        i % 2 === 1 ? (
            <strong key={i} className="text-warning font-semibold">
                {parte}
            </strong>
        ) : (
            parte
        ),
    );
}

/** Diez minutos: dos mensajes seguidos del mismo autor, más cerca que esto, van en el mismo grupo. */
const GRUPO_MS = 10 * 60 * 1000;

/** Si `b` sigue el grupo de `a`: el mismo autor (y la misma persona del equipo), ambos notas o ambos no, el mismo día y a menos de diez minutos. */
function mismoGrupo(a: Mensaje | undefined, b: Mensaje | undefined) {
    if (!a || !b) return false;
    return (
        a.autor === b.autor &&
        a.usuario?.id === b.usuario?.id &&
        a.privado === b.privado &&
        diaDe(a.at) === diaDe(b.at) &&
        Math.abs(new Date(b.at).getTime() - new Date(a.at).getTime()) < GRUPO_MS
    );
}

function Burbuja({ m, contacto, uneArriba, uneAbajo }: { m: Mensaje; contacto: Persona; uneArriba: boolean; uneAbajo: boolean }) {
    const delEquipo = m.autor !== 'contacto';
    const autor = m.autor === 'bot' ? 'Agente IA' : m.autor === 'agente' ? (m.usuario?.nombre ?? 'Equipo') : contacto.nombre;
    const nombre = m.privado ? `Nota privada · ${autor}` : autor;

    return (
        // Los que llegan con la conversación abierta suben desde su lado; los que ya estaban no se mueven.
        <motion.li
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: ENTRA }}
            style={{ transformOrigin: delEquipo ? 'bottom right' : 'bottom left' }}
            // Dentro de un grupo, las burbujas casi se tocan (4 px en vez de los 12 entre grupos).
            className={cn('flex max-w-full flex-col gap-1.5', delEquipo ? 'items-end self-end' : 'items-start self-start', uneArriba && '-mt-2')}
        >
            {/* El primero del grupo lleva quién habla; los que siguen, sólo la burbuja. */}
            {uneArriba ? (
                <span className="sr-only">{nombre}:</span>
            ) : (
                <span className={cn('flex items-center gap-2', delEquipo && 'flex-row-reverse')}>
                    {m.autor === 'bot' ? (
                        <span aria-hidden className="bg-purple/10 text-purple grid size-7 shrink-0 place-items-center rounded-full">
                            <HugeiconsIcon icon={RoboticIcon} size={14} className="size-3.5" />
                        </span>
                    ) : (
                        <Avatar
                            nombre={autor}
                            semilla={delEquipo ? undefined : contacto.id}
                            foto={delEquipo ? m.usuario?.foto : undefined}
                            className="size-7 text-[10px]"
                        />
                    )}
                    <span className={cn('text-xs font-semibold', m.privado && 'text-warning')}>
                        {nombre}
                        <span className="sr-only">:</span>
                    </span>
                </span>
            )}
            <div
                className={cn(
                    // La hora va al lado del texto y baja con la última línea si no cabe.
                    'flex max-w-[min(560px,calc(100vw-96px))] min-w-0 flex-wrap items-end gap-x-2.5 gap-y-0.5 rounded-2xl px-3.5 py-2 text-sm',
                    delEquipo ? 'mr-9' : 'ml-9',
                    !delEquipo && 'bg-muted',
                    delEquipo && !m.privado && 'bg-success/12',
                    m.privado && 'bg-warning/10 border-warning/30 border',
                    // La esquina del lado del autor se achica donde toca a otra burbuja del grupo.
                    uneArriba && (delEquipo ? 'rounded-tr-md' : 'rounded-tl-md'),
                    uneAbajo && (delEquipo ? 'rounded-br-md' : 'rounded-bl-md'),
                )}
            >
                <p className="min-w-0 [overflow-wrap:anywhere] break-words whitespace-pre-wrap">{m.privado ? conMenciones(m.cuerpo) : m.cuerpo}</p>
                <span className="text-muted-foreground ml-auto flex items-center gap-1 pb-px text-[11px] leading-none whitespace-nowrap tabular-nums">
                    <time dateTime={m.at}>{horaCorta(m.at)}</time>
                    {delEquipo && !m.privado && (
                        <HugeiconsIcon
                            icon={m.leido ? TickDouble02Icon : Tick02Icon}
                            size={14}
                            className={cn('size-3.5', m.leido && 'text-primary')}
                            aria-label={m.leido ? 'Leído' : 'Enviado'}
                        />
                    )}
                </span>
            </div>
        </motion.li>
    );
}

function Mensajes({ mensajes, contacto }: { mensajes: Mensaje[]; contacto: Persona }) {
    const caja = useRef<HTMLDivElement>(null);
    const primero = mensajes[0]?.id;

    // Al abrir la conversación o llegar un mensaje, al final, como en cualquier chat.
    useLayoutEffect(() => {
        const el = caja.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [mensajes.length, primero]);

    return (
        <div ref={caja} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
            {mensajes.length === 0 ? (
                <p className="text-muted-foreground py-16 text-center text-sm">Todavía no hay mensajes en esta conversación.</p>
            ) : (
                <ol aria-label="Mensajes" className="flex flex-col gap-3">
                    <AnimatePresence initial={false}>
                        {mensajes.map((m, i) => {
                            const dia = diaDe(m.at);
                            const nuevoDia = i === 0 || diaDe(mensajes[i - 1].at) !== dia;
                            return (
                                <Fragment key={m.id}>
                                    {nuevoDia && (
                                        <li className="text-muted-foreground border-border my-1 self-center rounded-full border px-2.5 py-0.5 text-xs">
                                            {dia}
                                        </li>
                                    )}
                                    <Burbuja
                                        m={m}
                                        contacto={contacto}
                                        uneArriba={!nuevoDia && mismoGrupo(mensajes[i - 1], m)}
                                        uneAbajo={mismoGrupo(m, mensajes[i + 1])}
                                    />
                                </Fragment>
                            );
                        })}
                    </AnimatePresence>
                </ol>
            )}
        </div>
    );
}

function Compositor({ conversacion, equipo }: { conversacion: ConversacionDetalle; equipo: Persona[] }) {
    const [modo, setModo] = useState<Modo>('respuesta');
    const [borradores, setBorradores] = useState<Record<Modo, string>>({ respuesta: '', nota: '' });
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const nombre = conversacion.contacto.nombre;
    const escribir = (texto: string) => setBorradores((b) => ({ ...b, [modo]: texto }));
    const rapidas = useRespuestasRapidas(borradores[modo], nombre, escribir);
    const menciones = useMenciones(borradores[modo], equipo, modo === 'nota', escribir);

    const enviar = () => {
        const cuerpo = borradores[modo].trim();
        if (!cuerpo || enviando) {
            if (!cuerpo) setError(modo === 'nota' ? 'Escribe la nota antes de enviarla.' : 'Escribe la respuesta antes de enviarla.');
            return;
        }
        const enviado = modo;
        router.post(
            `/conversaciones/${conversacion.id}/mensajes`,
            { cuerpo, privado: modo === 'nota' },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setEnviando(true),
                onFinish: () => setEnviando(false),
                onSuccess: () => {
                    setError(null);
                    setBorradores((b) => ({ ...b, [enviado]: '' }));
                    // Sólo lo que le llega al cliente suena; una nota interna, no.
                    if (enviado === 'respuesta') mensajeEnviado();
                },
                onError: (e) => setError(e.cuerpo ?? 'No se pudo enviar. Inténtalo de nuevo.'),
            },
        );
    };

    const campo = (m: Modo, etiqueta: string, ayuda: string) => (
        <Field invalid={!!error && modo === m} className="flex flex-col gap-0!">
            <FieldLabel className="sr-only">{etiqueta}</FieldLabel>
            {modo === m && rapidas.abierta && <MenuRespuestas opciones={rapidas.opciones} indice={rapidas.indice} elegir={rapidas.elegir} />}
            {modo === m && menciones.abierta && <MenuMenciones opciones={menciones.opciones} indice={menciones.indice} elegir={menciones.elegir} />}
            <Textarea
                onKeyDown={(e) => {
                    rapidas.onKeyDown(e);
                    if (!e.defaultPrevented) menciones.onKeyDown(e);
                }}
                aria-expanded={modo === m ? rapidas.abierta || menciones.abierta : undefined}
                value={borradores[m]}
                onValueChange={(v) => {
                    setBorradores((b) => ({ ...b, [m]: v }));
                    if (error) setError(null);
                }}
                autoResize
                submitShortcut="mod+enter"
                onSubmit={enviar}
                placeholder={ayuda}
                className={cn(
                    'max-h-48 min-h-[72px] w-full resize-none border-0! bg-transparent! px-4! py-3! text-sm shadow-none! outline-none focus-visible:outline-none',
                    m === 'nota' && 'bg-warning/5!',
                )}
            />
            {error && modo === m && (
                <FieldError match className="text-danger px-4 pb-1 text-xs">
                    {error}
                </FieldError>
            )}
        </Field>
    );

    return (
        <div className="px-4 pb-4 md:px-6">
            <div className={cn('border-border bg-card overflow-hidden rounded-2xl border', modo === 'nota' && 'border-warning/40')}>
                <Tabs value={modo} onValueChange={(v) => v && setModo(v as Modo)}>
                    <TabsList aria-label="Tipo de mensaje" className={cn(listaPestanas, 'h-9 gap-4!')}>
                        <TabsTab value="respuesta" className={cn(pestana, 'h-9! text-[13px]')}>
                            Responder
                        </TabsTab>
                        <TabsTab value="nota" className={cn(pestana, 'h-9! text-[13px]')}>
                            Nota privada
                        </TabsTab>
                        <Subrayado className={modo === 'nota' ? 'bg-warning' : undefined} />
                    </TabsList>
                    <TabsPanel value="respuesta" className="p-0!">
                        {campo('respuesta', `Respuesta para ${nombre}`, `Escribe tu respuesta para ${nombre}…`)}
                    </TabsPanel>
                    <TabsPanel value="nota" className="p-0!">
                        {campo('nota', `Nota privada sobre ${nombre}`, 'Solo la ve tu equipo, no el cliente. Usa @ para avisarle a alguien…')}
                    </TabsPanel>
                </Tabs>
                <div className="flex items-center gap-3 px-3 pb-3">
                    <span className="text-muted-foreground hidden text-xs sm:inline">
                        <kbd className="font-sans">Ctrl</kbd> + <kbd className="font-sans">Enter</kbd> para enviar ·{' '}
                        <kbd className="font-sans">/</kbd> respuestas rápidas
                    </span>
                    <Button
                        onClick={enviar}
                        disabled={enviando}
                        data-variant="solid"
                        className="rounded-control ml-auto h-8! gap-1.5! px-3! text-[13px]"
                    >
                        {enviando ? (
                            <LoaderCircle className="size-4 animate-spin" aria-hidden />
                        ) : (
                            <HugeiconsIcon icon={SentIcon} size={14} className="size-3.5" aria-hidden />
                        )}
                        {modo === 'nota' ? 'Enviar nota' : 'Enviar'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

function AccionesEstado({ conversacion }: { conversacion: ConversacionDetalle }) {
    const nombre = conversacion.contacto.nombre;
    const cambiar = (estado: Estado) =>
        router.patch(`/conversaciones/${conversacion.id}/estado`, { estado }, { preserveScroll: true, preserveState: true });
    const resuelta = conversacion.estado === 'resuelta';
    const otros: { estado: Estado; texto: string; confirmar?: string }[] = [
        { estado: 'resuelta', texto: 'Resolver', confirmar: `¿Marcar como resuelta la conversación con ${nombre}?` },
        { estado: 'pospuesta', texto: 'Posponer' },
        { estado: 'pendiente', texto: 'Marcar como pendiente' },
        { estado: 'abierta', texto: 'Reabrir' },
    ];

    return (
        <div className="flex items-center">
            {resuelta ? (
                <Button onClick={() => cambiar('abierta')} className="h-8! rounded-r-none! px-3! text-[13px]">
                    Reabrir
                </Button>
            ) : (
                <Button
                    onClick={() => cambiar('resuelta')}
                    data-variant="solid"
                    data-agent-confirm={`¿Marcar como resuelta la conversación con ${nombre}?`}
                    className="h-8! gap-1.5! rounded-r-none! px-3! text-[13px]"
                >
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="size-3.5" aria-hidden />
                    <span className="max-sm:sr-only">Resolver</span>
                </Button>
            )}
            <Menu onAction={(v) => cambiar(v as Estado)}>
                <MenuTrigger
                    aria-label="Cambiar estado"
                    data-variant={resuelta ? undefined : 'solid'}
                    className="border-l-primary-foreground/20 h-8! w-8! rounded-l-none! border-l px-0!"
                >
                    <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="size-3.5" aria-hidden />
                </MenuTrigger>
                <MenuContent align="end">
                    {otros
                        .filter((o) => o.estado !== conversacion.estado)
                        .map((o) => (
                            <MenuItem key={o.estado} value={o.estado} label={o.texto} data-agent-confirm={o.confirmar}>
                                {o.texto}
                            </MenuItem>
                        ))}
                </MenuContent>
            </Menu>
        </div>
    );
}

function MasOpciones({
    conversacion,
    yo,
    volver,
    fichaAlLado,
    onAlternarFicha,
}: {
    conversacion: ConversacionDetalle;
    yo: number;
    volver: string;
    fichaAlLado: boolean | null;
    onAlternarFicha: () => void;
}) {
    const asignar = (userId: number | null) =>
        router.patch(`/conversaciones/${conversacion.id}/asignacion`, { user_id: userId }, { preserveScroll: true, preserveState: true });
    const acciones: Record<string, () => void> = {
        ficha: onAlternarFicha,
        asignarme: () => asignar(yo),
        desasignar: () => asignar(null),
        // Vuelve a la lista: quedarse en la conversación la marcaría leída de nuevo.
        'no-leida': () => router.patch(`/conversaciones/${conversacion.id}/leida`, { leida: false, volver }, { preserveScroll: true }),
    };

    return (
        <Menu onAction={(v) => acciones[v]?.()}>
            <MenuTrigger aria-label="Más opciones" className="text-muted-foreground hover:bg-accent size-8! rounded-lg border-0 bg-transparent p-0!">
                <HugeiconsIcon icon={MoreVerticalIcon} size={16} className="size-4" aria-hidden />
            </MenuTrigger>
            <MenuContent align="end">
                {fichaAlLado !== null && (
                    <MenuItem value="ficha">{fichaAlLado ? 'Ocultar ficha del contacto' : 'Mostrar ficha del contacto'}</MenuItem>
                )}
                {fichaAlLado !== null && <MenuSeparator />}
                {conversacion.agente?.id !== yo && <MenuItem value="asignarme">Asignarme la conversación</MenuItem>}
                {conversacion.agente && <MenuItem value="desasignar">Quitar la asignación</MenuItem>}
                <MenuSeparator />
                <MenuItem value="no-leida">Marcar como no leída</MenuItem>
            </MenuContent>
        </Menu>
    );
}

/** La columna del medio: cabecera, pestañas Mensajes / Ficha, los mensajes y el compositor. */
export function VistaConversacion({
    conversacion,
    agentes,
    yo,
    volver,
    vista,
    onVista,
    fichaAlLado,
    onAlternarFicha,
    className,
}: {
    conversacion: ConversacionDetalle;
    agentes: Persona[];
    yo: number;
    volver: string;
    vista: Vista;
    onVista: (v: Vista) => void;
    /** null: no hay espacio para la ficha al lado (sólo la pestaña). */
    fichaAlLado: boolean | null;
    onAlternarFicha: () => void;
    className?: string;
}): ReactNode {
    const { contacto } = conversacion;
    const canal = CANALES[conversacion.canal];
    const cambiando = useNavegando((ruta) => ruta.startsWith('/conversaciones/'));

    return (
        <section aria-label={`Conversación con ${contacto.nombre}`} className={cn('flex min-h-0 min-w-0 flex-col', className)}>
            <header className="border-border flex h-14 shrink-0 items-center gap-2 border-b px-2 md:px-4">
                <Button
                    render={<Link href={volver} preserveScroll />}
                    aria-label="Volver a la lista"
                    className="text-muted-foreground hover:bg-accent grid size-8 shrink-0 place-items-center rounded-lg md:hidden"
                >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={18} className="size-[18px]" aria-hidden />
                </Button>
                <Avatar nombre={contacto.nombre} semilla={contacto.id} />
                <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-semibold">{contacto.nombre}</h2>
                    <p className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                        <HugeiconsIcon icon={canal.icono} size={12} className="size-3 shrink-0" aria-hidden />
                        {canal.nombre}
                        {conversacion.estado !== 'abierta' && <span> · {ESTADOS[conversacion.estado].singular}</span>}
                    </p>
                </div>
                <AccionesEstado conversacion={conversacion} />
                <MasOpciones conversacion={conversacion} yo={yo} volver={volver} fichaAlLado={fichaAlLado} onAlternarFicha={onAlternarFicha} />
            </header>

            <Tabs value={vista} onValueChange={(v) => v && onVista(v as Vista)} className="flex min-h-0 flex-1 flex-col">
                <TabsList aria-label="Vista de la conversación" className={listaPestanas}>
                    <TabsTab value="mensajes" className={pestana}>
                        Mensajes
                    </TabsTab>
                    <TabsTab value="ficha" className={pestana}>
                        Ficha
                    </TabsTab>
                    <Subrayado />
                </TabsList>
                <TabsPanel value="mensajes" className="flex min-h-0 flex-1 flex-col p-0! data-[hidden]:hidden">
                    {/* Mientras llega otra conversación, el esqueleto con la forma de esta (Skullet la mide). */}
                    <EsqueletoQueLlena loading={cambiando} label="Cargando la conversación">
                        <Mensajes mensajes={conversacion.mensajes} contacto={contacto} />
                    </EsqueletoQueLlena>
                    <Compositor key={conversacion.id} conversacion={conversacion} equipo={agentes.filter((a) => a.id !== yo)} />
                </TabsPanel>
                <TabsPanel value="ficha" className="min-h-0 flex-1 overflow-y-auto p-0!">
                    <FichaContacto conversacion={conversacion} agentes={agentes} className="mx-auto max-w-xl" />
                </TabsPanel>
            </Tabs>
        </section>
    );
}

/** Burbujas de mentira para el esqueleto: de quién es y qué tan ancha. */
const BURBUJAS: { mia: boolean; ancho: string }[] = [
    { mia: false, ancho: 'w-56' },
    { mia: false, ancho: 'w-40' },
    { mia: true, ancho: 'w-64' },
    { mia: false, ancho: 'w-48' },
    { mia: true, ancho: 'w-36' },
];

/**
 * Lo que se ve en la columna del medio mientras llega la conversación que se abrió desde «Elige una conversación»:
 * la cabecera, las pestañas, unas burbujas y el compositor, con la misma forma que la conversación de verdad.
 */
export function CargandoConversacion({ className }: { className?: string }) {
    const bloque = 'bg-(--skullet-base) motion-safe:animate-pulse';
    return (
        <section aria-label="Cargando la conversación" aria-busy="true" className={cn('flex min-h-0 min-w-0 flex-col', className)}>
            <header className="border-border flex h-14 shrink-0 items-center gap-2 border-b px-2 md:px-4">
                <span className={cn(bloque, 'size-8 shrink-0 rounded-full')} />
                <span className="grid flex-1 gap-1.5">
                    <span className={cn(bloque, 'h-3 w-32 rounded')} />
                    <span className={cn(bloque, 'h-2.5 w-20 rounded')} />
                </span>
                <span className={cn(bloque, 'h-8 w-28 rounded-full')} />
            </header>
            <div className="border-border flex h-10 shrink-0 items-center gap-5 border-b px-4 md:px-6">
                <span className={cn(bloque, 'h-3 w-16 rounded')} />
                <span className={cn(bloque, 'h-3 w-10 rounded')} />
            </div>
            <ol className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 py-4 md:px-6">
                <li className={cn(bloque, 'my-1 h-6 w-14 self-center rounded-full')} />
                {BURBUJAS.map((b, i) => (
                    <li key={i} className={cn('flex items-end gap-2', b.mia && 'flex-row-reverse')}>
                        {!b.mia && <span className={cn(bloque, 'size-7 shrink-0 rounded-full')} />}
                        <span className={cn(bloque, b.ancho, 'h-12 max-w-[70%] rounded-2xl')} />
                    </li>
                ))}
            </ol>
            <div className="border-border shrink-0 border-t p-3 md:p-4">
                <span className={cn(bloque, 'block h-20 rounded-2xl')} />
            </div>
        </section>
    );
}
