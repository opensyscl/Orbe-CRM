import { AvisoSinRespuesta } from '@/components/aviso-sin-respuesta';
import { EsqueletoQueLlena } from '@/components/esqueleto-que-llena';
import { IconoKubai } from '@/components/icono-kubai';
import { PasosDelAgente, TextoPensando } from '@/components/pensando';
import { Subrayado } from '@/components/subrayado';
import { ZonaScroll } from '@/components/zona-scroll';
import { useNavegando } from '@/hooks/use-navegando';
import {
    ArrowDown01Icon,
    ArrowLeft01Icon,
    Attachment01Icon,
    Call02Icon,
    Cancel01Icon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    File01Icon,
    FlashIcon,
    Mail01Icon,
    Mic01Icon,
    MoreVerticalIcon,
    PauseIcon,
    PlayIcon,
    RoboticIcon,
    SentIcon,
    SmileIcon,
    Tick02Icon,
    TickDouble02Icon,
} from '@/lib/iconos';
import { ENTRA, SE_VA } from '@/lib/movimiento';
import { mensajeEnviado } from '@/lib/sonidos';
import { cn } from '@/lib/utils';
import { type BandejaProps, type ConversacionDetalle, type Estado, type Mensaje, type Persona } from '@/types/bandeja';
import { Button } from '@hanami/ui/button';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from '@hanami/ui/menu';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@hanami/ui/tabs';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AdjuntosDelMensaje, EMOJI, peso } from './adjuntos';
import { fmtDuracion, OndaEnVivo, Reproductor, useGrabadora, type AudioGrabado } from './audio';
import { Avatar } from './avatar';
import { FichaContacto } from './ficha';
import { MenuMenciones, useMenciones } from './menciones';
import { ItemConIcono } from './menu-fila';
import { MenuRespuestas, useRespuestasRapidas } from './respuestas-rapidas';
import { CANALES, diaCorto, diaDe, ESTADOS, horaCorta } from './util';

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

/** Lo que mandó el equipo y todavía puede no estar en la página: se ve al instante, opaco, hasta que llega el real. */
type Enviado = { clave: string; cuerpo: string; privado: boolean; at: string; antes: Set<number> };

/**
 * Junta los mensajes reales con los enviados: cada enviado toma el primer mensaje nuevo del equipo con su mismo texto
 * y le presta su clave, así la burbuja opaca se aclara en su lugar en vez de irse y volver a entrar.
 */
function conEnviados(
    mensajes: Mensaje[],
    enviados: Enviado[],
    yo: Persona | null,
    piensa: boolean,
): { m: Mensaje; clave: string; pendiente: boolean }[] {
    const tomados = new Map<number, string>();
    const sueltos: Enviado[] = [];
    for (const e of enviados) {
        const real = mensajes.find(
            (m) => m.autor === 'agente' && !e.antes.has(m.id) && !tomados.has(m.id) && m.cuerpo === e.cuerpo && m.privado === e.privado,
        );
        if (real) tomados.set(real.id, e.clave);
        else sueltos.push(e);
    }

    // La respuesta del bot lleva la clave del mensaje que contesta: la misma que tuvo su burbuja mientras pensaba.
    const claveDe = (m: Mensaje, i: number) =>
        tomados.get(m.id) ?? (m.autor === 'bot' && mensajes[i - 1]?.autor === 'contacto' ? `bot-tras-${mensajes[i - 1].id}` : String(m.id));
    const ultimo = mensajes.at(-1);

    return [
        ...mensajes.map((m, i) => ({ m, clave: claveDe(m, i), pendiente: false })),
        ...(piensa && ultimo
            ? [
                  {
                      m: { id: -1000, autor: 'bot' as const, cuerpo: '', privado: false, leido: false, at: new Date().toISOString(), usuario: null },
                      clave: `bot-tras-${ultimo.id}`,
                      pendiente: true,
                  },
              ]
            : []),
        ...sueltos.map((e, i) => ({
            m: { id: -1 - i, autor: 'agente' as const, cuerpo: e.cuerpo, privado: e.privado, leido: false, at: e.at, usuario: yo },
            clave: e.clave,
            pendiente: true,
        })),
    ];
}

function Burbuja({
    m,
    contacto,
    uneArriba,
    uneAbajo,
    pendiente = false,
}: {
    m: Mensaje;
    contacto: Persona;
    uneArriba: boolean;
    uneAbajo: boolean;
    pendiente?: boolean;
}) {
    // La burbuja del bot mientras arma la respuesta: los pasos adentro, hasta que llega el texto.
    const pensando = pendiente && m.autor === 'bot';
    const espera = usePage<{ agenteEspera?: number }>().props.agenteEspera ?? 0;
    const delEquipo = m.autor !== 'contacto';
    const autor = m.autor === 'bot' ? 'Agente IA' : m.autor === 'agente' ? (m.usuario?.nombre ?? 'Equipo') : contacto.nombre;
    const nombre = m.privado ? `Nota privada · ${autor}` : autor;

    return (
        // Los que llegan con la conversación abierta suben desde su lado; los que ya estaban no se mueven.
        // Mientras se procesa queda opaco; al confirmarse se aclara en el mismo lugar, sin saltos.
        <motion.li
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: pendiente ? (m.autor === 'bot' ? 0.8 : 0.55) : 1, y: 0, scale: 1, transition: ENTRA }}
            aria-busy={pendiente || undefined}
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
                {pensando && <PasosDelAgente titulo="Pensando…" espera={espera} className="py-0.5" />}
                {!!m.adjuntos?.length && <AdjuntosDelMensaje adjuntos={m.adjuntos} />}
                {m.cuerpo !== '' && (
                    <p className="min-w-0 [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
                        {m.privado ? conMenciones(m.cuerpo) : m.cuerpo}
                    </p>
                )}
                <span
                    className={cn(
                        'text-muted-foreground ml-auto flex items-center gap-1 pb-px text-[11px] leading-none whitespace-nowrap tabular-nums',
                        pensando && 'hidden',
                    )}
                >
                    <time dateTime={m.at}>{horaCorta(m.at)}</time>
                    {pendiente ? (
                        <span
                            aria-label="Enviando"
                            className="border-muted-foreground/40 border-t-muted-foreground size-3 animate-spin rounded-full border-[1.5px]"
                        />
                    ) : (
                        delEquipo &&
                        !m.privado && (
                            <HugeiconsIcon
                                icon={m.leido ? TickDouble02Icon : Tick02Icon}
                                size={14}
                                className={cn('size-3.5', m.leido && 'text-primary')}
                                aria-label={m.leido ? 'Leído' : 'Enviado'}
                            />
                        )
                    )}
                </span>
            </div>
        </motion.li>
    );
}

const tarjeta =
    'text-foreground flex w-full items-center justify-start gap-3.5 h-auto! min-h-16 rounded-2xl px-3! py-3! text-left transition-[filter] duration-150 hover:brightness-[0.98] active:brightness-95';

/** Lo primero del chat: con quién hablas, por dónde le llega lo que respondes y tres atajos. */
function Presentacion({ conversacion, onFicha, onNota }: { conversacion: ConversacionDetalle; onFicha: () => void; onNota: () => void }) {
    const { contacto } = conversacion;
    const canal = CANALES[conversacion.canal];
    const primer = contacto.nombre.split(' ')[0];
    const quien = [contacto.cargo, contacto.empresa].filter(Boolean).join(' en ');
    const boton =
        'text-foreground! border-border bg-card hover:bg-accent flex h-9 w-full items-center justify-center gap-2 rounded-xl border text-[13px] font-medium transition-colors';
    const atajos = [
        {
            titulo: 'Abrir un negocio',
            texto: `Lleva esta conversación a Ventas como oportunidad`,
            icono: 'briefcase' as const,
            tono: 'bg-success/8 [--tono:var(--success)]',
            href: '/ventas',
        },
        {
            titulo: 'Agendar una reunión',
            texto: `Agrega una cita con ${primer} en la agenda`,
            icono: 'calendar' as const,
            tono: 'bg-info/8 [--tono:var(--info)]',
            href: '/agenda',
        },
        {
            titulo: 'Dejar una nota interna',
            texto: `Avisa al equipo sin que ${primer} lo vea`,
            icono: 'notebook' as const,
            tono: 'bg-purple/8 [--tono:var(--purple)]',
            onClick: onNota,
        },
    ];

    return (
        <li className="mx-auto mt-6 mb-8 flex w-full max-w-[536px] flex-col">
            <h3 className="text-foreground text-base font-semibold text-balance">Chat con {contacto.nombre}</h3>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed text-pretty">
                Escribió por {canal.nombre}. Lo que respondas aquí le llega a {primer}
                {quien && ` (${quien})`} por {canal.nombre} y queda en su historial.
            </p>
            <div className="mt-5 flex flex-col gap-2">
                <Button onClick={onFicha} className={boton}>
                    <Avatar nombre={contacto.nombre} semilla={contacto.id} className="size-4.5 text-[8px]" />
                    Ver la ficha de {primer}
                </Button>
                {contacto.correo ? (
                    <Button render={<a href={`mailto:${contacto.correo}`} />} className={boton}>
                        <HugeiconsIcon icon={Mail01Icon} size={16} className="text-muted-foreground size-4" aria-hidden />
                        Escribir a {primer} por correo
                    </Button>
                ) : (
                    contacto.telefono && (
                        <Button render={<a href={`tel:${contacto.telefono}`} />} className={boton}>
                            <HugeiconsIcon icon={Call02Icon} size={16} className="text-muted-foreground size-4" aria-hidden />
                            Llamar a {primer}
                        </Button>
                    )
                )}
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
                {atajos.map((a) => {
                    const contenido = (
                        <>
                            <span
                                aria-hidden
                                className="grid size-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--tono)_16%,transparent)] text-(--tono)"
                            >
                                <IconoKubai icono={a.icono} size={22} className="text-(--tono)" />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-[13px] font-semibold">{a.titulo}</span>
                                <span className="text-muted-foreground block truncate text-xs">{a.texto}</span>
                            </span>
                        </>
                    );
                    return a.href ? (
                        <Link key={a.titulo} href={a.href} data-kubai-trigger="" className={cn(tarjeta, a.tono)}>
                            {contenido}
                        </Link>
                    ) : (
                        <button key={a.titulo} type="button" onClick={a.onClick} data-kubai-trigger="" className={cn(tarjeta, a.tono)}>
                            {contenido}
                        </button>
                    );
                })}
            </div>
        </li>
    );
}

/** El día, en una pastilla sobre una línea que cruza todo el chat. */
function SeparadorDia({ at }: { at: string }) {
    return (
        <li className="my-2 flex items-center gap-3" aria-label={diaDe(at)}>
            <span aria-hidden className="bg-border h-px flex-1" />
            <time dateTime={at} className="border-border bg-background text-muted-foreground rounded-full border px-3 py-1 text-xs font-medium">
                {diaCorto(at)}
            </time>
            <span aria-hidden className="bg-border h-px flex-1" />
        </li>
    );
}

function Mensajes({
    mensajes: reales,
    conversacion,
    enviados,
    yo,
    onFicha,
    onNota,
}: {
    mensajes: Mensaje[];
    conversacion: ConversacionDetalle;
    enviados: Enviado[];
    yo: Persona | null;
    onFicha: () => void;
    onNota: () => void;
}) {
    const contacto = conversacion.contacto;
    const caja = useRef<HTMLDivElement>(null);
    const piensa = conversacion.ia.piensa;
    const filas = conEnviados(reales, enviados, yo, piensa);
    const mensajes = filas.map((f) => f.m);
    const primero = mensajes[0]?.id;

    // Al abrir la conversación o llegar un mensaje, al final, como en cualquier chat.
    useLayoutEffect(() => {
        const el = caja.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [mensajes.length, primero, piensa]);

    return (
        <ZonaScroll etiqueta="Mensajes de la conversación" refZona={caja}>
            <div className="px-4 py-4 md:px-6">
                <ol aria-label="Mensajes" className="flex flex-col gap-3">
                    <Presentacion conversacion={conversacion} onFicha={onFicha} onNota={onNota} />
                    {mensajes.length === 0 && (
                        <p className="text-muted-foreground text-center text-sm">Todavía no hay mensajes en esta conversación.</p>
                    )}
                    <AnimatePresence initial={false}>
                        {filas.map(({ m, clave, pendiente }, i) => {
                            const dia = diaDe(m.at);
                            const nuevoDia = i === 0 || diaDe(mensajes[i - 1].at) !== dia;
                            return (
                                <Fragment key={clave}>
                                    {nuevoDia && <SeparadorDia at={m.at} />}
                                    <Burbuja
                                        m={m}
                                        pendiente={pendiente}
                                        contacto={contacto}
                                        uneArriba={!nuevoDia && mismoGrupo(mensajes[i - 1], m)}
                                        uneAbajo={mismoGrupo(m, mensajes[i + 1])}
                                    />
                                </Fragment>
                            );
                        })}
                        {conversacion.ia.sinRespuesta && !piensa && (
                            <motion.li
                                key={`aviso-${conversacion.ia.sinRespuesta}`}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                exit={{ opacity: 0, transition: SE_VA }}
                                className="mt-1"
                            >
                                <AvisoSinRespuesta
                                    motivo={conversacion.ia.sinRespuesta}
                                    canal={CANALES[conversacion.canal].nombre}
                                    onVolverAIa={() =>
                                        router.patch(
                                            `/conversaciones/${conversacion.id}/agente-ia`,
                                            { agente_ia_id: conversacion.ia.agenteId, bot_pausado: false },
                                            { preserveScroll: true, preserveState: true },
                                        )
                                    }
                                />
                            </motion.li>
                        )}
                    </AnimatePresence>
                </ol>
            </div>
        </ZonaScroll>
    );
}

const herramienta =
    'text-muted-foreground hover:text-foreground hover:bg-muted size-8! shrink-0 rounded-lg border-0 bg-transparent p-0! transition-colors disabled:opacity-40';

function Compositor({
    conversacion,
    equipo,
    pideNota,
    onEnviado,
    onFallo,
}: {
    conversacion: ConversacionDetalle;
    equipo: Persona[];
    pideNota: number;
    onEnviado: (e: Enviado) => void;
    onFallo: (clave: string) => void;
}) {
    const [modo, setModo] = useState<Modo>('respuesta');
    const raiz = useRef<HTMLDivElement>(null);

    // «Dejar una nota interna» desde la presentación: pasa a Nota privada y deja el cursor en el campo.
    useEffect(() => {
        if (pideNota) setModo('nota');
    }, [pideNota]);
    useEffect(() => {
        if (pideNota && modo === 'nota') raiz.current?.querySelector<HTMLTextAreaElement>('textarea[placeholder^="Solo la ve"]')?.focus();
    }, [pideNota, modo]);
    const [borradores, setBorradores] = useState<Record<Modo, string>>({ respuesta: '', nota: '' });
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const nombre = conversacion.contacto.nombre;
    const escribir = (texto: string) => setBorradores((b) => ({ ...b, [modo]: texto }));
    const rapidas = useRespuestasRapidas(borradores[modo], nombre, escribir);
    const menciones = useMenciones(borradores[modo], equipo, modo === 'nota', escribir);

    // Archivos, fotos y nota de voz: sólo en la respuesta (al cliente), como en Wasin.
    const [adjuntos, setAdjuntos] = useState<{ archivo: File; url: string | null }[]>([]);
    const [audio, setAudio] = useState<AudioGrabado | null>(null);
    const [soltando, setSoltando] = useState(false);
    const elegirArchivo = useRef<HTMLInputElement>(null);
    const grabadora = useGrabadora((a) => {
        setAudio(a);
        setError(null);
    });
    const conAdjuntos = modo === 'respuesta' && (adjuntos.length > 0 || audio !== null);

    const textarea = () => raiz.current?.querySelector<HTMLTextAreaElement>(`[data-campo="${modo}"] textarea`) ?? null;
    const enfocar = () => window.requestAnimationFrame(() => textarea()?.focus({ preventScroll: true }));
    /** Mete el texto donde está el cursor (un emoji). */
    const meter = (agregado: string) => {
        const t = textarea();
        const actual = borradores[modo];
        const p = t?.selectionStart ?? actual.length;
        escribir(actual.slice(0, p) + agregado + actual.slice(t?.selectionEnd ?? p));
        window.requestAnimationFrame(() => {
            t?.focus({ preventScroll: true });
            t?.setSelectionRange(p + agregado.length, p + agregado.length);
        });
    };
    const agregarArchivos = (lista: FileList | File[]) => {
        const nuevos = [...lista];
        if (nuevos.length === 0) return;
        if (adjuntos.length + nuevos.length > 10) return setError('Hasta 10 archivos por mensaje.');
        if (nuevos.some((f) => f.size > 20 * 1024 * 1024)) return setError('Cada archivo puede pesar hasta 20 MB.');
        setAdjuntos((a) => [...a, ...nuevos.map((f) => ({ archivo: f, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : null }))]);
        setError(null);
    };
    const soltarAdjuntos = () => {
        adjuntos.forEach((a) => a.url && URL.revokeObjectURL(a.url));
        if (audio) URL.revokeObjectURL(audio.url);
        setAdjuntos([]);
        setAudio(null);
    };

    const enviar = () => {
        const cuerpo = borradores[modo].trim();
        if ((!cuerpo && !conAdjuntos) || enviando || grabadora.grabando) {
            if (!cuerpo && !conAdjuntos) setError(modo === 'nota' ? 'Escribe la nota antes de enviarla.' : 'Escribe la respuesta antes de enviarla.');
            return;
        }
        const enviado = modo;
        // Sólo texto: se ve al instante en la lista (opaco) y el campo queda libre para seguir escribiendo.
        const clave = conAdjuntos ? null : `enviado-${Date.now()}`;
        if (clave) {
            onEnviado({
                clave,
                cuerpo,
                privado: modo === 'nota',
                at: new Date().toISOString(),
                antes: new Set(conversacion.mensajes.map((m) => m.id)),
            });
            setBorradores((b) => ({ ...b, [enviado]: '' }));
        }
        router.post(
            `/conversaciones/${conversacion.id}/mensajes`,
            conAdjuntos
                ? {
                      cuerpo,
                      privado: false,
                      archivos: adjuntos.map((a) => a.archivo),
                      ...(audio ? { audio: audio.archivo, segundos: audio.segundos, muestras: audio.muestras } : {}),
                  }
                : { cuerpo, privado: modo === 'nota' },
            {
                preserveScroll: true,
                preserveState: true,
                forceFormData: conAdjuntos,
                onStart: () => setEnviando(!clave),
                onFinish: () => setEnviando(false),
                onSuccess: (pagina) => {
                    // Si el servidor lo guardó distinto (no hay uno igual), la burbuja opaca no se queda colgada.
                    const llegados = (pagina.props as unknown as BandejaProps).conversacion?.mensajes ?? [];
                    if (
                        clave &&
                        !llegados.some((m) => m.autor === 'agente' && m.cuerpo === cuerpo && !conversacion.mensajes.some((x) => x.id === m.id))
                    ) {
                        onFallo(clave);
                    }
                    setError(null);
                    // Con texto solo, el campo ya se limpió al enviar: lo que se escribió después no se borra.
                    if (!clave) setBorradores((b) => ({ ...b, [enviado]: '' }));
                    if (enviado === 'respuesta') soltarAdjuntos();
                    // Sólo lo que le llega al cliente suena; una nota interna, no.
                    if (enviado === 'respuesta') mensajeEnviado();
                },
                onError: (e) => {
                    if (clave) {
                        onFallo(clave);
                        setBorradores((b) => ({ ...b, [enviado]: b[enviado] || cuerpo }));
                    }
                    setError(
                        e.cuerpo ??
                            e.archivos ??
                            Object.entries(e).find(([k]) => k.startsWith('archivos.') || k === 'audio')?.[1] ??
                            'No se pudo enviar. Inténtalo de nuevo.',
                    );
                },
            },
        );
    };

    const campo = (m: Modo, etiqueta: string, ayuda: string) => (
        <Field invalid={!!error && modo === m} data-campo={m} className="flex flex-col gap-0!">
            <FieldLabel className="sr-only">{etiqueta}</FieldLabel>
            {modo === m && rapidas.abierta && <MenuRespuestas opciones={rapidas.opciones} indice={rapidas.indice} elegir={rapidas.elegir} />}
            {modo === m && menciones.abierta && <MenuMenciones opciones={menciones.opciones} indice={menciones.indice} elegir={menciones.elegir} />}
            <Textarea
                onKeyDown={(e) => {
                    rapidas.onKeyDown(e);
                    if (!e.defaultPrevented) menciones.onKeyDown(e);
                }}
                aria-expanded={modo === m ? rapidas.abierta || menciones.abierta : undefined}
                onPaste={(e) => {
                    // Pegar una captura la adjunta, como en Wasin.
                    if (m !== 'respuesta' || audio || e.clipboardData.files.length === 0) return;
                    e.preventDefault();
                    agregarArchivos(e.clipboardData.files);
                }}
                value={borradores[m]}
                onValueChange={(v) => {
                    setBorradores((b) => ({ ...b, [m]: v }));
                    if (error) setError(null);
                }}
                autoResize
                submitShortcut="mod+enter"
                onSubmit={enviar}
                placeholder={m === 'respuesta' && conAdjuntos ? 'Agrega un mensaje (opcional)…' : ayuda}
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
        <div ref={raiz} className="grid gap-2 px-4 pb-4 md:px-6">
            <AnimatePresence initial={false}>
                {grabadora.grabando && (
                    <motion.div
                        role="group"
                        aria-label="Grabando nota de voz"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0, transition: ENTRA }}
                        exit={{ opacity: 0, y: 6, transition: SE_VA }}
                        className="border-border bg-card flex items-center gap-3 rounded-2xl border py-2 ps-4 pe-2"
                    >
                        <span aria-hidden className="bg-danger size-2.5 shrink-0 rounded-full motion-safe:animate-pulse" />
                        <OndaEnVivo niveles={grabadora.niveles} />
                        <span role="timer" className="shrink-0 text-xs font-semibold tabular-nums">
                            {fmtDuracion(grabadora.ms / 1000)}
                        </span>
                        <Button
                            onClick={grabadora.descartar}
                            aria-label="Descartar la nota de voz"
                            className="text-muted-foreground hover:text-danger hover:bg-danger/8 size-8! shrink-0 rounded-lg border-0 bg-transparent p-0!"
                        >
                            <HugeiconsIcon icon={Delete02Icon} size={16} className="size-4" aria-hidden />
                        </Button>
                        <Button
                            onClick={grabadora.listo}
                            autoFocus
                            data-variant="solid"
                            className="h-8! shrink-0 gap-1.5! rounded-full! px-3.5! text-[13px]"
                        >
                            <HugeiconsIcon icon={Tick02Icon} size={14} className="size-3.5" aria-hidden />
                            Listo
                        </Button>
                    </motion.div>
                )}
            </AnimatePresence>
            <div
                onDragOver={(e) => {
                    if (modo !== 'respuesta' || audio || !e.dataTransfer.types.includes('Files')) return;
                    e.preventDefault();
                    setSoltando(true);
                }}
                onDragLeave={() => setSoltando(false)}
                onDrop={(e) => {
                    setSoltando(false);
                    if (modo !== 'respuesta' || audio || !e.dataTransfer.files.length) return;
                    e.preventDefault();
                    agregarArchivos(e.dataTransfer.files);
                }}
                className={cn(
                    'border-border bg-card overflow-hidden rounded-2xl border transition-colors',
                    modo === 'nota' && 'border-warning/40',
                    soltando && 'border-primary bg-primary/3',
                )}
            >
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
                        {(adjuntos.length > 0 || audio) && (
                            <div role="group" aria-label="Lo que va con el mensaje" className="flex flex-wrap gap-2 px-3 pt-3">
                                {adjuntos.map((a, i) => (
                                    <div
                                        key={`${a.archivo.name}-${i}`}
                                        className="border-border bg-background flex max-w-[240px] items-center gap-2 rounded-xl border p-1.5 pe-1"
                                    >
                                        {a.url ? (
                                            <img src={a.url} alt="" className="size-9 shrink-0 rounded-lg object-cover" />
                                        ) : (
                                            <span
                                                aria-hidden
                                                className="bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-lg"
                                            >
                                                <HugeiconsIcon icon={File01Icon} size={16} className="size-4" />
                                            </span>
                                        )}
                                        <span className="grid min-w-0 flex-1 leading-tight">
                                            <span className="truncate text-[13px] font-medium" title={a.archivo.name}>
                                                {a.archivo.name}
                                            </span>
                                            <span className="text-muted-foreground text-[11px] tabular-nums">{peso(a.archivo.size)}</span>
                                        </span>
                                        <Button
                                            onClick={() => {
                                                if (a.url) URL.revokeObjectURL(a.url);
                                                setAdjuntos((l) => l.filter((_, k) => k !== i));
                                                enfocar();
                                            }}
                                            aria-label={`Quitar ${a.archivo.name}`}
                                            className="text-muted-foreground hover:text-foreground hover:bg-muted size-7! shrink-0 rounded-lg border-0 bg-transparent p-0!"
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} size={14} className="size-3.5" aria-hidden />
                                        </Button>
                                    </div>
                                ))}
                                {audio && (
                                    <div className="border-border bg-background flex w-full max-w-[420px] items-center gap-2 rounded-xl border py-1.5 ps-1.5 pe-1">
                                        <Reproductor
                                            url={audio.url}
                                            segundos={audio.segundos}
                                            muestras={audio.muestras}
                                            barras={36}
                                            className="w-auto flex-1"
                                        />
                                        <Button
                                            onClick={() => {
                                                URL.revokeObjectURL(audio.url);
                                                setAudio(null);
                                                enfocar();
                                            }}
                                            aria-label="Quitar la nota de voz"
                                            className="text-muted-foreground hover:text-foreground hover:bg-muted size-7! shrink-0 rounded-lg border-0 bg-transparent p-0!"
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} size={14} className="size-3.5" aria-hidden />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                        {campo('respuesta', `Respuesta para ${nombre}`, `Escribe tu respuesta para ${nombre}…`)}
                    </TabsPanel>
                    <TabsPanel value="nota" className="p-0!">
                        {campo('nota', `Nota privada sobre ${nombre}`, 'Solo la ve tu equipo, no el cliente. Usa @ para avisarle a alguien…')}
                    </TabsPanel>
                </Tabs>
                <div className="flex items-center gap-3 px-3 pb-3">
                    <div role="group" aria-label="Agregar al mensaje" className="flex items-center gap-0.5">
                        {modo === 'respuesta' && (
                            <>
                                <input
                                    ref={elegirArchivo}
                                    type="file"
                                    multiple
                                    hidden
                                    onChange={(e) => {
                                        if (e.target.files) agregarArchivos(e.target.files);
                                        e.target.value = '';
                                    }}
                                />
                                <Button
                                    onClick={() => elegirArchivo.current?.click()}
                                    disabled={!!audio || grabadora.grabando}
                                    aria-label="Adjuntar archivo"
                                    title="Adjuntar archivo"
                                    className={herramienta}
                                >
                                    <HugeiconsIcon icon={Attachment01Icon} size={17} className="size-[17px]" aria-hidden />
                                </Button>
                                <Button
                                    onClick={() => void grabadora.empezar()}
                                    disabled={!!audio || adjuntos.length > 0 || grabadora.grabando}
                                    aria-label="Grabar nota de voz"
                                    title="Grabar nota de voz"
                                    className={cn(herramienta, grabadora.grabando && 'bg-danger/10! text-danger!')}
                                >
                                    <HugeiconsIcon icon={Mic01Icon} size={17} className="size-[17px]" aria-hidden />
                                </Button>
                            </>
                        )}
                        <Button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                                rapidas.alternar();
                                enfocar();
                            }}
                            aria-pressed={rapidas.abierta}
                            aria-label="Respuestas rápidas"
                            title="Respuestas rápidas (/)"
                            className={cn(herramienta, rapidas.abierta && 'bg-muted! text-foreground!')}
                        >
                            <HugeiconsIcon icon={FlashIcon} size={17} className="size-[17px]" aria-hidden />
                        </Button>
                        <Menu onAction={(v) => meter(String(v))}>
                            <MenuTrigger aria-label="Emoji" title="Emoji" className={herramienta}>
                                <HugeiconsIcon icon={SmileIcon} size={17} className="size-[17px]" aria-hidden />
                            </MenuTrigger>
                            <MenuContent side="top" align="start" finalFocus="none" className="grid! w-[264px]! grid-cols-8! gap-0.5! p-1.5!">
                                {EMOJI.map(([emo, nom]) => (
                                    <MenuItem
                                        key={emo}
                                        value={emo}
                                        label={nom}
                                        aria-label={nom}
                                        title={nom}
                                        className="grid size-8! min-h-0! place-items-center rounded-lg p-0! text-lg"
                                    >
                                        {emo}
                                    </MenuItem>
                                ))}
                            </MenuContent>
                        </Menu>
                    </div>
                    <span className="text-muted-foreground hidden text-xs xl:inline">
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
                        {modo === 'nota' ? 'Enviar nota' : conAdjuntos && !borradores.respuesta.trim() ? 'Enviar archivo' : 'Enviar'}
                    </Button>
                </div>
            </div>
            {grabadora.error && (
                <p role="alert" className="text-danger px-1 text-xs">
                    {grabadora.error}
                </p>
            )}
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

/**
 * Qué agente IA contesta esta conversación: el elegido o, si no hay, el publicado en su canal. Cuando contesta una
 * persona el bot queda en pausa hasta que alguien lo devuelve con «Volver a IA».
 */
function AgenteIaDeLaConversacion({ conversacion }: { conversacion: ConversacionDetalle }) {
    const agentes = usePage<BandejaProps>().props.agentesIa ?? [];
    const { agenteId, delCanal, pausado, piensa } = conversacion.ia;
    const elegido = agentes.find((a) => a.id === agenteId) ?? null;
    const contesta = elegido ?? delCanal;
    const cambiar = (datos: { agente_ia_id: number | null; bot_pausado: boolean }) =>
        router.patch(`/conversaciones/${conversacion.id}/agente-ia`, datos, { preserveScroll: true, preserveState: true });
    const acciones: Record<string, () => void> = {
        pausar: () => cambiar({ agente_ia_id: agenteId, bot_pausado: true }),
        reanudar: () => cambiar({ agente_ia_id: agenteId, bot_pausado: false }),
        'del-canal': () => cambiar({ agente_ia_id: null, bot_pausado: false }),
    };
    const elegir = (v: string) => (v.startsWith('agente-') ? cambiar({ agente_ia_id: Number(v.slice(7)), bot_pausado: false }) : acciones[v]?.());
    const texto = pausado ? 'Bot en pausa' : (contesta?.nombre ?? 'Sin agente IA');

    return (
        <Menu onAction={(v) => elegir(String(v))}>
            <MenuTrigger
                aria-label={`Agente IA: ${texto}`}
                className={cn(
                    'h-8! max-w-40 gap-1.5! rounded-lg! px-2.5! text-[13px] font-medium',
                    pausado
                        ? 'bg-warning/15! text-foreground border-warning/30!'
                        : contesta
                          ? 'bg-primary/8! border-primary/20!'
                          : 'text-muted-foreground',
                )}
            >
                <HugeiconsIcon icon={pausado ? PauseIcon : RoboticIcon} size={14} className="size-3.5 shrink-0" aria-hidden />
                {piensa ? (
                    <TextoPensando className="truncate max-sm:sr-only">{texto}</TextoPensando>
                ) : (
                    <span className="truncate max-sm:sr-only">{texto}</span>
                )}
                <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="size-3 shrink-0 opacity-60" aria-hidden />
            </MenuTrigger>
            <MenuContent align="end" className="w-72">
                <MenuGroup>
                    <MenuGroupLabel className="text-muted-foreground px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide uppercase">
                        Cambiar agente
                    </MenuGroupLabel>
                    {agentes.length === 0 && <p className="text-muted-foreground px-2.5 py-2 text-sm">Todavía no creas agentes.</p>}
                    {agentes.map((a) => (
                        <MenuItem key={a.id} value={`agente-${a.id}`} label={`Usar el agente ${a.nombre}`} className="gap-2!">
                            <HugeiconsIcon icon={RoboticIcon} size={14} className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                            <span className="min-w-0 flex-1 truncate">{a.nombre}</span>
                            {!a.publicado && <span className="text-muted-foreground text-[11px]">Borrador</span>}
                            {a.id === contesta?.id && (
                                <HugeiconsIcon icon={Tick02Icon} size={14} className="text-primary size-3.5 shrink-0" aria-hidden />
                            )}
                        </MenuItem>
                    ))}
                </MenuGroup>
                {(pausado || contesta || agenteId !== null) && <MenuSeparator />}
                {pausado ? (
                    <>
                        <p className="px-2.5 pt-1 pb-1.5 text-xs">
                            <b className="font-semibold">El bot está en pausa.</b>{' '}
                            <span className="text-muted-foreground">Responde una persona hasta que lo devuelvas.</span>
                        </p>
                        <MenuItem value="reanudar" label="Volver a IA" className="gap-2!">
                            <HugeiconsIcon icon={PlayIcon} size={14} className="size-3.5" aria-hidden />
                            Volver a IA
                        </MenuItem>
                    </>
                ) : (
                    contesta && (
                        <MenuItem value="pausar" label="Pausar el bot" className="gap-2!">
                            <HugeiconsIcon icon={PauseIcon} size={14} className="size-3.5" aria-hidden />
                            Pausar el bot
                        </MenuItem>
                    )
                )}
                {agenteId !== null && (
                    <MenuItem value="del-canal" label="Sin agente propio" className="gap-2!">
                        <span className="min-w-0 flex-1">
                            Sin agente propio
                            <span className="text-muted-foreground block text-xs">
                                {delCanal ? `Contesta el del canal: ${delCanal.nombre}` : 'El canal no tiene agente publicado'}
                            </span>
                        </span>
                    </MenuItem>
                )}
            </MenuContent>
        </Menu>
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
                    <ItemConIcono value="ficha" icono="contactBook">
                        {fichaAlLado ? 'Ocultar ficha del contacto' : 'Mostrar ficha del contacto'}
                    </ItemConIcono>
                )}
                {fichaAlLado !== null && <MenuSeparator />}
                {conversacion.agente?.id !== yo && (
                    <ItemConIcono value="asignarme" icono="userCheck">
                        Asignarme la conversación
                    </ItemConIcono>
                )}
                {conversacion.agente && (
                    <ItemConIcono value="desasignar" icono="userCheck">
                        Quitar la asignación
                    </ItemConIcono>
                )}
                <MenuSeparator />
                <ItemConIcono value="no-leida" icono="mail">
                    Marcar como no leída
                </ItemConIcono>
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
    const [pideNota, setPideNota] = useState(0);
    // Lo que mandé en esta conversación: se reinicia al abrir otra.
    const [enviados, setEnviados] = useState<{ de: number; lista: Enviado[] }>({ de: conversacion.id, lista: [] });
    const misEnviados = enviados.de === conversacion.id ? enviados.lista : [];
    const agregarEnviado = (e: Enviado) => setEnviados((x) => ({ de: conversacion.id, lista: [...(x.de === conversacion.id ? x.lista : []), e] }));
    const quitarEnviado = (clave: string) => setEnviados((x) => ({ ...x, lista: x.lista.filter((e) => e.clave !== clave) }));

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
                <AgenteIaDeLaConversacion conversacion={conversacion} />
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
                        <Mensajes
                            mensajes={conversacion.mensajes}
                            conversacion={conversacion}
                            enviados={misEnviados}
                            yo={agentes.find((a) => a.id === yo) ?? null}
                            onFicha={() => onVista('ficha')}
                            onNota={() => setPideNota((n) => n + 1)}
                        />
                    </EsqueletoQueLlena>
                    <Compositor
                        key={conversacion.id}
                        conversacion={conversacion}
                        equipo={agentes.filter((a) => a.id !== yo)}
                        pideNota={pideNota}
                        onEnviado={agregarEnviado}
                        onFallo={quitarEnviado}
                    />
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
