import { AvisoSinRespuesta, type SinRespuesta } from '@/components/aviso-sin-respuesta';
import { Avatar } from '@/components/bandeja/avatar';
import { CANALES } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { ABRIR_PROBADOR } from '@/components/inicio/puesta-en-marcha';
import { PasosDelAgente } from '@/components/pensando';
import { ZonaScroll } from '@/components/zona-scroll';
import { useCanalDeEmpresa } from '@/hooks/use-canal-de-empresa';
import { Add01Icon, ArrowDown01Icon, ArrowUpRight01Icon, BubbleChatIcon, Cancel01Icon, InboxIcon, SentIcon, UserGroupIcon } from '@/lib/iconos';
import { ENTRA, REACOMODA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type Canal } from '@/types/bandeja';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@hanami/ui/menu';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Skeleton } from 'skullet/react';

/**
 * El probador, como el de wasin lite: una ventana flotante donde se escribe como un cliente inventado.
 * El mensaje entra de verdad a la bandeja (`ProbadorController`) y aquí se ven las respuestas del equipo.
 * Varias conversaciones van en pestañas; abierto o cerrado, las pestañas se recuerdan entre pantallas.
 */

type Persona = { nombre: string; telefono: string };

// Igual que ProbadorController::estadoDe().
type Mensaje = { id: number; autor: 'contacto' | 'agente' | 'bot'; cuerpo: string; at: string; nombre: string | null; foto: string | null };

interface Estado {
    canal: Canal;
    persona: Persona | null;
    conversacion: {
        id: number;
        estado: string;
        contacto: { id: number; nombre: string };
        agente: string | null;
        /** El bot está armando la respuesta. */
        piensa: boolean;
        /** Por qué nadie le va a contestar, para avisarle a quien prueba. */
        sinRespuesta: SinRespuesta | null;
        mensajes: Mensaje[];
    } | null;
}

/** Una conversación de prueba. Sin `conversacion` todavía no escribe: la pestaña guarda su `persona` para que no cambie. */
interface Pestana {
    id: string;
    canal: Canal;
    conversacion: number | null;
    contacto: { id: number | null; nombre: string } | null;
    persona: Persona | null;
}

const CLAVE = 'nuevo-crm:probador';
const TOPE = 6;
const NOMBRE_CANAL = (c: Canal) => (c === 'prueba' ? 'Prueba' : `${CANALES[c].nombre} demo`);
const SUGERENCIAS_INICIO = ['Hola, quiero cotizar', 'Hola, ¿qué servicios tienen?'];
const SUGERENCIAS = ['¿Cuánto cuesta?', 'Quiero hablar con alguien', 'Gracias, eso era todo'];

// Forma del esqueleto la primera vez que carga una pestaña (Skullet la mide invisible y dibuja sus huesos); después
// recuerda la forma real de esa pestaña.
const MUESTRA: Mensaje[] = [
    { id: -1, autor: 'contacto', cuerpo: 'Hola, quiero cotizar un evento', at: '2026-01-01T10:00:00Z', nombre: null, foto: null },
    { id: -2, autor: 'agente', cuerpo: '¡Hola! Claro, cuéntame qué fecha tienes en mente', at: '2026-01-01T10:01:00Z', nombre: 'Equipo', foto: null },
    { id: -3, autor: 'contacto', cuerpo: 'El sábado 14', at: '2026-01-01T10:02:00Z', nombre: null, foto: null },
];

const nuevoId = () => Math.random().toString(36).slice(2, 10);
const pestanaNueva = (canal: Canal = 'prueba'): Pestana => ({ id: nuevoId(), canal, conversacion: null, contacto: null, persona: null });
const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? nombre;
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function sin<T>(registro: Record<string, T>, id: string): Record<string, T> {
    if (!(id in registro)) return registro;
    const copia = { ...registro };
    delete copia[id];
    return copia;
}

function leer(): { abierto: boolean; pestanas: Pestana[]; activa: string } {
    try {
        const g = JSON.parse(localStorage.getItem(CLAVE) ?? '') as { abierto?: boolean; pestanas?: Pestana[]; activa?: string };
        const pestanas = (g.pestanas ?? [])
            .filter((p) => p && typeof p.id === 'string' && (p.canal === 'whatsapp' || p.canal === 'web' || p.canal === 'prueba'))
            .slice(0, TOPE);
        if (pestanas.length > 0) {
            return { abierto: !!g.abierto, pestanas, activa: pestanas.find((p) => p.id === g.activa)?.id ?? pestanas[0].id };
        }
    } catch {
        // Nada guardado o ilegible: parte con una pestaña vacía.
    }
    const p = pestanaNueva();
    return { abierto: false, pestanas: [p], activa: p.id };
}

const xsrf = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '');

async function pedir<T = Estado>(url: string, cuerpo?: Record<string, unknown>): Promise<T> {
    const r = await fetch(url, {
        method: cuerpo ? 'POST' : 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(), 'X-Requested-With': 'XMLHttpRequest' },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    if (!r.ok) {
        const e = (await r.json().catch(() => null)) as { message?: string; errors?: Record<string, string[]> } | null;
        throw new Error(Object.values(e?.errors ?? {})[0]?.[0] ?? e?.message ?? 'No se pudo conectar con el probador.');
    }
    return r.json();
}

// Abajo a la derecha, sobre la pastilla «Agente» de Hanami devtools (ocupa los 52 px de abajo).
const botonIcono =
    'text-muted-foreground hover:bg-muted! hover:text-foreground grid! size-8! shrink-0 cursor-pointer place-items-center rounded-lg! border-0! bg-transparent! p-0! shadow-none! disabled:cursor-not-allowed disabled:opacity-40';

/** Flotante abajo a la derecha o, con `solo`, ocupando su propia pestaña del navegador (`/probador`). */
export function Probador({ solo = false }: { solo?: boolean }) {
    const [guardado] = useState(leer);
    const [abierto, setAbierto] = useState(solo || guardado.abierto);
    const [pestanas, setPestanas] = useState<Pestana[]>(guardado.pestanas);
    // Las respuestas que llegan tarde y el socket leen la lista sin esperar al render.
    const pestanasRef = useRef(guardado.pestanas);
    const ponerPestanas = useCallback((cambio: (ps: Pestana[]) => Pestana[]) => {
        pestanasRef.current = cambio(pestanasRef.current);
        setPestanas(pestanasRef.current);
    }, []);
    const [activa, setActiva] = useState(guardado.activa);
    const [estados, setEstados] = useState<Record<string, Estado>>({});
    const [errores, setErrores] = useState<Record<string, string>>({});
    // Pestañas con una respuesta del equipo sin ver.
    const [nuevas, setNuevas] = useState<Record<string, true>>({});
    const [enfocar, setEnfocar] = useState<string | null>(null);
    // Lo que se acaba de mandar se ve al tiro, sin esperar al servidor; al llegar el mensaje real conserva la misma
    // clave, así no vuelve a entrar.
    // Prueba de carga: N clientes escriben a la vez (`ProbadorController::simular`).
    const [simulacion, setSimulacion] = useState<{ cargando: number } | { listo: number; segundos: number } | { error: string } | null>(null);
    useEffect(() => {
        if (!simulacion || 'cargando' in simulacion) return;
        // El aviso dura lo que tardan en llegar todos.
        const t = window.setTimeout(() => setSimulacion(null), 'listo' in simulacion ? (simulacion.segundos + 4) * 1000 : 6000);
        return () => window.clearTimeout(t);
    }, [simulacion]);
    const simular = (cantidad: number) => {
        setSimulacion({ cargando: cantidad });
        pedir<{ creadas: number; segundos: number }>('/probador/simular', { cantidad, canal: pestana.canal })
            .then((r) => setSimulacion({ listo: r.creadas, segundos: r.segundos }))
            .catch((e: Error) => setSimulacion({ error: e.message }));
    };
    const [pendientes, setPendientes] = useState<Record<string, { clave: string; cuerpo: string; at: string }>>({});
    const alias = useRef(new Map<number, string>());

    // «Probar ahora» en la puesta en marcha de Inicio abre la ventana.
    useEffect(() => {
        const abrir = () => setAbierto(true);
        window.addEventListener(ABRIR_PROBADOR, abrir);
        return () => window.removeEventListener(ABRIR_PROBADOR, abrir);
    }, []);

    const pestana = pestanas.find((p) => p.id === activa) ?? pestanas[0];
    const estado = estados[pestana.id] ?? null;
    const lleno = pestanas.length >= TOPE;

    useEffect(() => {
        // La pestaña aparte comparte las conversaciones, pero no decide si la ventana flotante queda abierta.
        localStorage.setItem(CLAVE, JSON.stringify({ abierto: solo ? guardado.abierto : abierto, pestanas, activa }));
    }, [abierto, pestanas, activa, solo, guardado.abierto]);

    const recibir = useCallback(
        (id: string, pedido: { canal: Canal; conversacion: number | null }, e: Estado) => {
            const p = pestanasRef.current.find((x) => x.id === id);
            // Si la pestaña se cerró o cambió mientras tanto, la respuesta ya no le sirve.
            if (!p || p.canal !== pedido.canal || p.conversacion !== pedido.conversacion) return;
            const persona = e.conversacion ? null : (p.persona ?? e.persona);
            const contacto = e.conversacion
                ? { id: e.conversacion.contacto.id, nombre: e.conversacion.contacto.nombre }
                : persona
                  ? { id: null, nombre: persona.nombre }
                  : null;
            ponerPestanas((ps) =>
                ps.map((x) => (x.id === id ? { ...x, canal: e.canal, conversacion: e.conversacion?.id ?? null, persona, contacto } : x)),
            );
            setEstados((x) => ({ ...x, [id]: e }));
            setErrores((x) => sin(x, id));
        },
        [ponerPestanas],
    );

    const cargar = useCallback(
        (p: Pestana) => {
            const q = new URLSearchParams({ canal: p.canal });
            if (p.conversacion) q.set('conversacion', String(p.conversacion));
            return pedir(`/probador/estado?${q}`)
                .then((e) => {
                    // La conversación se borró (por ejemplo, junto con el contacto): la pestaña vuelve a empezar.
                    if (p.conversacion && !e.conversacion) {
                        ponerPestanas((ps) => ps.map((x) => (x.id === p.id ? { ...x, conversacion: null, contacto: null, persona: null } : x)));
                        recibir(p.id, { canal: p.canal, conversacion: null }, e);
                        return;
                    }
                    recibir(p.id, { canal: p.canal, conversacion: p.conversacion }, e);
                })
                .catch((e: Error) => setErrores((x) => ({ ...x, [p.id]: e.message })));
        },
        [recibir, ponerPestanas],
    );

    const recargar = useCallback(() => {
        const p = pestanasRef.current.find((x) => x.id === activa);
        if (p) cargar(p);
    }, [cargar, activa]);

    // La activa se carga al abrir.
    useEffect(() => {
        if (abierto) recargar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    // Cuando alguien contesta en la bandeja: la activa se recarga y las otras quedan marcadas.
    const canalEnVivo = useCanalDeEmpresa('bandeja');
    useEcho<{ conversacionId: number; tipo: string; porUsuario: number | null }>(
        canalEnVivo,
        '.bandeja.cambio',
        ({ conversacionId, tipo, porUsuario }) => {
            const p = pestanasRef.current.find((x) => x.conversacion === conversacionId);
            if (!p) return;
            if (p.id === activa && abierto) {
                recargar();
                return;
            }
            if (tipo === 'mensaje' && porUsuario !== null) setNuevas((x) => ({ ...x, [p.id]: true }));
        },
        [activa, abierto, recargar],
    );

    // Por si el socket no llega: con una conversación a la vista, se pregunta cada 8 s (cada 2 s si el bot piensa).
    const conConversacion = abierto && !!pestana.conversacion;
    const botPiensa = !!estados[activa]?.conversacion?.piensa;
    useEffect(() => {
        if (!conConversacion) return;
        const t = window.setInterval(recargar, botPiensa ? 2000 : 8000);
        return () => window.clearInterval(t);
    }, [conConversacion, botPiensa, recargar]);

    const elegir = (id: string) => {
        if (id === activa) return;
        const p = pestanasRef.current.find((x) => x.id === id);
        if (!p) return;
        setNuevas((x) => sin(x, id));
        setActiva(id);
        setEnfocar(null);
        cargar(p);
    };

    // «+»: otra persona inventada en otra pestaña; la de antes sigue donde estaba.
    const abrir = (canal: Canal) => {
        if (pestanasRef.current.length >= TOPE) return;
        const p = pestanaNueva(canal);
        ponerPestanas((ps) => [...ps, p]);
        setActiva(p.id);
        setEnfocar(p.id);
        cargar(p);
    };

    // Cerrar no borra nada: la conversación sigue en la bandeja.
    const cerrar = (id: string) => {
        const ps = pestanasRef.current;
        const i = ps.findIndex((x) => x.id === id);
        if (ps.length < 2 || i < 0) return;
        const resto = ps.filter((x) => x.id !== id);
        ponerPestanas(() => resto);
        setNuevas((x) => sin(x, id));
        setEstados((x) => sin(x, id));
        setErrores((x) => sin(x, id));
        if (id !== activa) return;
        const vecina = resto[i] ?? resto[i - 1];
        setNuevas((x) => sin(x, vecina.id));
        setActiva(vecina.id);
        cargar(vecina);
    };

    // Sin mensajes, la pestaña cambia de canal; con mensajes, se abre otra en ese canal.
    const cambiarCanal = (canal: Canal) => {
        if (canal === pestana.canal) return;
        if (pestana.conversacion) {
            abrir(canal);
            return;
        }
        const cambiada = { ...pestana, canal };
        ponerPestanas((ps) => ps.map((x) => (x.id === pestana.id ? cambiada : x)));
        cargar(cambiada);
    };

    const avisos = Object.keys(nuevas).length;
    const contacto = pestana.contacto;
    const pendiente = pendientes[pestana.id] ?? null;
    const mensajes = [
        ...(estado?.conversacion?.mensajes ?? []),
        ...(pendiente ? [{ id: 0, autor: 'contacto' as const, cuerpo: pendiente.cuerpo, at: pendiente.at, nombre: null, foto: null }] : []),
    ];

    const ventana = (
        <motion.section
            key="ventana"
            initial={solo ? false : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: ENTRA }}
            exit={{ opacity: 0, scale: 0.97, y: 6, transition: SE_VA }}
            style={{ transformOrigin: 'bottom right' }}
            aria-label="Probador"
            className={cn(
                'bg-card border-border flex flex-col overflow-hidden rounded-3xl border',
                solo
                    ? 'mx-auto h-[min(820px,calc(100dvh-2rem))] w-[min(460px,calc(100vw-2rem))]'
                    : 'fixed right-4 bottom-16 z-40 h-[min(620px,calc(100dvh-5rem))] w-[min(380px,calc(100vw-2rem))] shadow-2xl',
            )}
        >
            <header className="flex items-center gap-2.5 py-3 pr-2 pl-3.5">
                <span className="relative shrink-0">
                    {contacto ? (
                        <Avatar nombre={contacto.nombre} semilla={contacto.id ?? undefined} className="size-9" />
                    ) : (
                        <span className="bg-muted text-muted-foreground grid size-9 place-items-center rounded-full">
                            <HugeiconsIcon icon={BubbleChatIcon} size={16} className="size-4" aria-hidden />
                        </span>
                    )}
                    <span className="bg-card text-success absolute -right-1 -bottom-1 grid size-[18px] place-items-center rounded-full">
                        <HugeiconsIcon icon={CANALES[pestana.canal].icono} size={12} className="size-3" aria-hidden />
                    </span>
                </span>
                <div className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-semibold">{contacto?.nombre ?? 'Probador'}</b>
                    <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs whitespace-nowrap">
                        <Menu onAction={(v) => cambiarCanal(v as Canal)}>
                            <MenuTrigger
                                aria-label={`Canal: ${NOMBRE_CANAL(pestana.canal)}`}
                                className="text-foreground hover:bg-muted -ml-1 h-5! w-auto! min-w-0 gap-0.5! rounded-md! border-0 bg-transparent px-1! text-xs font-normal"
                            >
                                <span className="truncate">{NOMBRE_CANAL(pestana.canal)}</span>
                                <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="size-3 shrink-0" aria-hidden />
                            </MenuTrigger>
                            <MenuContent align="start">
                                {(['prueba', 'whatsapp', 'web'] as const).map((c) => (
                                    <MenuItem
                                        key={c}
                                        value={c}
                                        label={NOMBRE_CANAL(c)}
                                        disabled={c !== pestana.canal && !!pestana.conversacion && lleno}
                                    >
                                        <HugeiconsIcon icon={CANALES[c].icono} size={14} className="size-3.5" aria-hidden />
                                        {NOMBRE_CANAL(c)}
                                    </MenuItem>
                                ))}
                            </MenuContent>
                        </Menu>
                        {contacto && (
                            <span className="shrink-0 truncate pl-0.5">
                                {estado?.conversacion
                                    ? estado.conversacion.agente
                                        ? `atiende ${primerNombre(estado.conversacion.agente)}`
                                        : 'sin asignar'
                                    : pestana.conversacion
                                      ? null
                                      : 'escribe primero'}
                            </span>
                        )}
                    </span>
                </div>
                <Menu onAction={(v) => simular(Number(v))}>
                    <MenuTrigger
                        aria-label="Simular muchos clientes escribiendo"
                        title="Simular muchos clientes escribiendo"
                        disabled={!!simulacion && 'cargando' in simulacion}
                        className={botonIcono}
                    >
                        <HugeiconsIcon icon={UserGroupIcon} size={16} className="size-4" aria-hidden />
                    </MenuTrigger>
                    <MenuContent align="end">
                        {[20, 40].map((n) => (
                            <MenuItem key={n} value={String(n)} label={`Simular ${n} conversaciones`}>
                                Simular {n} conversaciones
                            </MenuItem>
                        ))}
                    </MenuContent>
                </Menu>
                {pestana.conversacion && (
                    <Link
                        href={`/conversaciones/${pestana.conversacion}`}
                        target={solo ? '_blank' : undefined}
                        aria-label="Ver en la bandeja"
                        title="Ver en la bandeja"
                        className={botonIcono}
                    >
                        <HugeiconsIcon icon={InboxIcon} size={16} className="size-4" aria-hidden />
                    </Link>
                )}
                {!solo && (
                    <button
                        type="button"
                        onClick={() => {
                            window.open('/probador', '_blank');
                            setAbierto(false);
                        }}
                        aria-label="Abrir el probador en una pestaña aparte"
                        title="Abrir en una pestaña aparte"
                        className={botonIcono}
                    >
                        <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} className="size-4" aria-hidden />
                    </button>
                )}
                {!solo && (
                    <button
                        type="button"
                        onClick={() => setAbierto(false)}
                        aria-label="Minimizar el probador"
                        title="Minimizar"
                        className={botonIcono}
                    >
                        <HugeiconsIcon icon={ArrowDown01Icon} size={16} className="size-4" aria-hidden />
                    </button>
                )}
            </header>

            {simulacion && (
                <p
                    role="status"
                    className={cn(
                        'border-border flex items-center gap-2 border-t px-3.5 py-2 text-xs',
                        'error' in simulacion ? 'bg-danger/10 text-danger' : 'bg-success/10 text-foreground',
                    )}
                >
                    {'cargando' in simulacion ? (
                        <>Preparando {simulacion.cargando} clientes…</>
                    ) : 'listo' in simulacion ? (
                        <>
                            <span className="min-w-0 flex-1">
                                {simulacion.listo} clientes van escribiendo de a uno durante {Math.max(1, Math.round(simulacion.segundos / 60))} min.
                            </span>
                            <Link href="/conversaciones" target={solo ? '_blank' : undefined} className="text-primary shrink-0 font-semibold">
                                Ver la bandeja
                            </Link>
                        </>
                    ) : (
                        simulacion.error
                    )}
                </p>
            )}

            <Pestanas
                pestanas={pestanas}
                activa={pestana.id}
                nuevas={nuevas}
                lleno={lleno}
                onElegir={elegir}
                onCerrar={cerrar}
                onAbrir={() => abrir(pestana.canal)}
            />

            <Hilo
                clave={pestana.id}
                cargando={!estado && !errores[pestana.id]}
                canal={pestana.canal}
                contacto={contacto}
                mensajes={mensajes}
                piensa={!!estado?.conversacion?.piensa && !pendiente}
                sinRespuesta={pendiente ? null : (estado?.conversacion?.sinRespuesta ?? null)}
                claveDe={(m) => (m.id === 0 ? (pendiente?.clave ?? 'pendiente') : (alias.current.get(m.id) ?? String(m.id)))}
            />

            {/* Uno por pestaña: lo que se está escribiendo no pasa a la otra conversación. */}
            <Componer
                key={pestana.id}
                pestana={pestana}
                primero={mensajes.length === 0}
                error={errores[pestana.id] ?? null}
                enfocar={enfocar === pestana.id}
                onPendiente={(cuerpo) => setPendientes((x) => ({ ...x, [pestana.id]: { clave: nuevoId(), cuerpo, at: new Date().toISOString() } }))}
                onEnviado={(e) => {
                    const p = pendientes[pestana.id];
                    const real = [...(e.conversacion?.mensajes ?? [])].reverse().find((m) => m.autor === 'contacto');
                    if (p && real) alias.current.set(real.id, p.clave);
                    setPendientes((x) => sin(x, pestana.id));
                    recibir(pestana.id, { canal: pestana.canal, conversacion: pestana.conversacion }, e);
                }}
                onError={(m) => {
                    if (m) setPendientes((x) => sin(x, pestana.id));
                    setErrores((x) => (m ? { ...x, [pestana.id]: m } : sin(x, pestana.id)));
                }}
            />
        </motion.section>
    );

    return (
        <HanamiZona>
            <AnimatePresence initial={false}>
                {abierto ? (
                    ventana
                ) : (
                    <motion.button
                        key="lanzador"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1, transition: { ...ENTRA, delay: 0.06 } }}
                        exit={{ opacity: 0, scale: 0.9, transition: SE_VA }}
                        style={{ transformOrigin: 'bottom right' }}
                        type="button"
                        onClick={() => setAbierto(true)}
                        className="bg-primary! text-primary-foreground hover:bg-primary/90! fixed right-4 bottom-16 z-40 flex! h-11! cursor-pointer items-center gap-2! rounded-full! border-0! px-4! text-sm font-semibold shadow-lg! active:scale-[0.97] max-md:size-11! max-md:justify-center max-md:px-0!"
                    >
                        <HugeiconsIcon icon={BubbleChatIcon} size={17} className="size-[17px]" aria-hidden />
                        <span className="max-md:sr-only">Probar como cliente</span>
                        {avisos > 0 && (
                            <span className="bg-danger text-primary-foreground grid min-w-5 place-items-center rounded-full px-1 text-[11px] tabular-nums">
                                {avisos}
                                <span className="sr-only"> con respuesta nueva</span>
                            </span>
                        )}
                    </motion.button>
                )}
            </AnimatePresence>
        </HanamiZona>
    );
}

/** Una pestaña por conversación de prueba. Flechas, Inicio y Fin entre pestañas; Supr cierra. El «+» queda fijo al final. */
function Pestanas({
    pestanas,
    activa,
    nuevas,
    lleno,
    onElegir,
    onCerrar,
    onAbrir,
}: {
    pestanas: Pestana[];
    activa: string;
    nuevas: Record<string, true>;
    lleno: boolean;
    onElegir: (id: string) => void;
    onCerrar: (id: string) => void;
    onAbrir: () => void;
}) {
    const botones = useRef(new Map<string, HTMLButtonElement>());
    const enfocarActiva = useRef(false);

    useEffect(() => {
        const boton = botones.current.get(activa);
        boton?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
        if (enfocarActiva.current) {
            boton?.focus();
            enfocarActiva.current = false;
        }
    }, [activa]);

    const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
        const i = pestanas.findIndex((p) => botones.current.get(p.id) === document.activeElement);
        if (i < 0) return;
        const n = pestanas.length;
        if (e.key === 'Delete' && n > 1) {
            e.preventDefault();
            enfocarActiva.current = true;
            onCerrar(pestanas[i].id);
            return;
        }
        const destino = { ArrowRight: pestanas[(i + 1) % n], ArrowLeft: pestanas[(i - 1 + n) % n], Home: pestanas[0], End: pestanas[n - 1] }[e.key];
        if (!destino) return;
        e.preventDefault();
        enfocarActiva.current = true;
        if (destino.id === activa) botones.current.get(destino.id)?.focus();
        else onElegir(destino.id);
    };

    return (
        <div className="bg-muted/60 border-border flex h-9 shrink-0 items-stretch border-y">
            <div
                role="tablist"
                aria-label="Conversaciones de prueba"
                onKeyDown={teclas}
                className="flex! h-auto! min-w-0 flex-1 items-stretch gap-0.5! overflow-x-auto rounded-none! bg-transparent! px-1.5! py-0! [scrollbar-width:none]"
            >
                <AnimatePresence initial={false} mode="popLayout">
                    {pestanas.map((p) => {
                        const es = p.id === activa;
                        const nombre = p.contacto?.nombre ?? 'Persona nueva';
                        const primero = primerNombre(nombre);
                        const nueva = !es && nuevas[p.id];
                        return (
                            <motion.div
                                key={p.id}
                                layout="position"
                                initial={{ opacity: 0, scale: 0.92 }}
                                animate={{ opacity: 1, scale: 1, transition: ENTRA }}
                                exit={{ opacity: 0, scale: 0.92, transition: SE_VA }}
                                transition={REACOMODA}
                                className={cn(
                                    'group relative mt-1 -mb-px flex shrink-0 items-center rounded-t-lg transition-colors duration-150',
                                    es ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {es && (
                                    <motion.span
                                        layoutId="probador-pestana-activa"
                                        transition={REACOMODA}
                                        aria-hidden
                                        className="bg-card border-border absolute inset-0 rounded-t-lg border border-b-0"
                                    />
                                )}
                                <button
                                    ref={(el) => {
                                        if (el) botones.current.set(p.id, el);
                                        else botones.current.delete(p.id);
                                    }}
                                    type="button"
                                    role="tab"
                                    aria-selected={es}
                                    tabIndex={es ? 0 : -1}
                                    title={nombre}
                                    onClick={() => onElegir(p.id)}
                                    className={cn(
                                        'focus-visible:outline-ring relative flex! h-auto! cursor-pointer items-center gap-1.5! self-stretch rounded-md! border-0! bg-transparent! p-0! pr-0.5! pl-1.5! text-xs shadow-none! outline-none focus-visible:outline-2 focus-visible:-outline-offset-2',
                                        es && 'font-semibold',
                                    )}
                                >
                                    <Avatar nombre={nombre} semilla={p.contacto?.id ?? undefined} className="size-5 text-[9px]" />
                                    <span className="max-w-[76px] truncate">{primero}</span>
                                    {nueva && <span className="sr-only">, respuesta nueva</span>}
                                </button>
                                {/* Hueco fijo al final: el punto de respuesta nueva, o la «x» al pasar (no cambia el ancho). */}
                                <span className="relative mr-1 grid size-5 shrink-0 place-items-center">
                                    {nueva && (
                                        <span
                                            aria-hidden
                                            className="bg-primary size-1.5 rounded-full transition-opacity duration-150 group-focus-within:opacity-0 group-hover:opacity-0"
                                        />
                                    )}
                                    {pestanas.length > 1 && (
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            onClick={() => onCerrar(p.id)}
                                            aria-label={`Cerrar la pestaña de ${primero}`}
                                            title="Cerrar"
                                            className={cn(
                                                'text-muted-foreground hover:text-foreground hover:bg-muted! absolute inset-0 grid! size-auto! h-auto! cursor-pointer place-items-center rounded-md! border-0! bg-transparent! p-0! opacity-0 shadow-none! transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100',
                                                es ? '[@media(hover:none)]:opacity-100' : '[@media(hover:none)]:pointer-events-none',
                                            )}
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} size={12} className="size-3" aria-hidden />
                                        </button>
                                    )}
                                </span>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
            <button
                type="button"
                onClick={onAbrir}
                disabled={lleno}
                aria-label="Nueva conversación de prueba"
                title={lleno ? 'Cierra una pestaña para abrir otra' : 'Nueva conversación de prueba'}
                className="border-border text-muted-foreground hover:enabled:text-foreground hover:enabled:bg-card! grid! h-auto! w-9! shrink-0 cursor-pointer place-items-center rounded-none! border-0! border-l! bg-transparent! p-0! shadow-none! disabled:cursor-not-allowed disabled:opacity-40"
            >
                <HugeiconsIcon icon={Add01Icon} size={15} className="size-[15px]" aria-hidden />
            </button>
        </div>
    );
}

function Hilo({
    clave,
    cargando,
    canal,
    contacto,
    mensajes,
    piensa,
    sinRespuesta,
    claveDe,
}: {
    clave: string;
    cargando: boolean;
    canal: Canal;
    contacto: Pestana['contacto'];
    mensajes: Mensaje[];
    piensa: boolean;
    sinRespuesta: SinRespuesta | null;
    /** Estable entre el mensaje optimista y el real, para que no vuelva a entrar. */
    claveDe: (m: Mensaje) => string;
}) {
    const fin = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        fin.current?.scrollIntoView({ block: 'end' });
    }, [mensajes.length, clave, cargando, piensa]);

    return (
        <ZonaScroll etiqueta="Mensajes de la conversación de prueba">
            <div role="log" aria-live="polite" className="p-3.5">
                {/* Mientras carga, Skullet dibuja el esqueleto con la forma de MUESTRA y al llegar la conversación la revela. */}
                <Skeleton id={`probador-${clave}`} data={cargando ? null : mensajes} sample={MUESTRA} label="Cargando la conversación">
                    {(lista) =>
                        lista.length === 0 ? (
                            <motion.p
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1, transition: ENTRA }}
                                className="text-muted-foreground px-5 py-8 text-center text-xs text-pretty"
                            >
                                Escribe el primer mensaje como si fueras un cliente de {NOMBRE_CANAL(canal)}. Le llega al equipo en la bandeja.
                            </motion.p>
                        ) : (
                            // Por pestaña: lo que ya estaba no entra de nuevo; sólo lo que llega después.
                            <ol key={clave} className="flex flex-col gap-1.5">
                                <AnimatePresence initial={false}>
                                    {lista.map((m, i) => (
                                        <Burbuja
                                            // La respuesta del bot toma la clave de la burbuja que pensaba: se aclara en su lugar.
                                            key={
                                                m.autor === 'bot' && lista[i - 1]?.autor === 'contacto'
                                                    ? `bot-tras-${claveDe(lista[i - 1])}`
                                                    : claveDe(m)
                                            }
                                            m={m}
                                            seguido={lista[i - 1]?.autor === m.autor && lista[i - 1]?.nombre === m.nombre}
                                            primera={i === 0}
                                            contacto={contacto}
                                        />
                                    ))}
                                    {piensa && lista.length > 0 && (
                                        <Burbuja
                                            key={`bot-tras-${claveDe(lista[lista.length - 1])}`}
                                            m={{ id: -1, autor: 'bot', cuerpo: '', at: '', nombre: null, foto: null }}
                                            seguido={false}
                                            primera={false}
                                            contacto={contacto}
                                            pensando
                                        />
                                    )}
                                    {sinRespuesta && !piensa && (
                                        <motion.li
                                            key={`aviso-${sinRespuesta}`}
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                            exit={{ opacity: 0, transition: SE_VA }}
                                            className="mt-2"
                                        >
                                            <AvisoSinRespuesta motivo={sinRespuesta} canal={NOMBRE_CANAL(canal)} />
                                        </motion.li>
                                    )}
                                </AnimatePresence>
                            </ol>
                        )
                    }
                </Skeleton>
                <div ref={fin} />
            </div>
        </ZonaScroll>
    );
}

function Burbuja({
    m,
    seguido,
    primera,
    contacto,
    pensando = false,
}: {
    m: Mensaje;
    seguido: boolean;
    primera: boolean;
    contacto: Pestana['contacto'];
    /** La burbuja del bot mientras arma la respuesta: opaca, con los pasos adentro. */
    pensando?: boolean;
}) {
    const mio = m.autor === 'contacto';
    const procesando = pensando || m.id === 0;
    const espera = usePage<{ agenteEspera?: number }>().props.agenteEspera ?? 0;
    return (
        <motion.li
            // Sube un poco desde su lado, como en un chat; sin rebote: se lee al tiro.
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: procesando ? (pensando ? 0.8 : 0.55) : 1, y: 0, scale: 1, transition: ENTRA }}
            aria-busy={procesando || undefined}
            style={{ transformOrigin: mio ? 'bottom right' : 'bottom left' }}
            className={cn('flex max-w-[85%] items-end gap-1.5', mio ? 'self-end' : 'self-start', !seguido && !primera && 'mt-1.5')}
        >
            {!mio &&
                (seguido ? <span className="w-6 shrink-0" /> : <Avatar nombre={m.nombre ?? 'Equipo'} foto={m.foto} className="size-6 text-[10px]" />)}
            <div className={cn('flex min-w-0 flex-col gap-0.5', mio ? 'items-end' : 'items-start')}>
                {!mio && !seguido && (
                    <span className="text-muted-foreground px-1 text-[11px]">{m.autor === 'bot' ? 'Asistente' : (m.nombre ?? 'Equipo')}</span>
                )}
                <div
                    className={cn(
                        'rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap',
                        mio ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md',
                    )}
                    title={mio ? contacto?.nombre : undefined}
                >
                    {pensando ? <PasosDelAgente espera={espera} /> : m.cuerpo}
                </div>
                {!pensando && (
                    <time dateTime={m.at} className={cn('text-muted-foreground px-1 text-[10px] tabular-nums', m.id === 0 && 'opacity-60')}>
                        {m.id === 0 ? 'Enviando…' : hora(m.at)}
                    </time>
                )}
            </div>
        </motion.li>
    );
}

function Componer({
    pestana,
    primero,
    error,
    enfocar,
    onPendiente,
    onEnviado,
    onError,
}: {
    pestana: Pestana;
    primero: boolean;
    error: string | null;
    enfocar: boolean;
    onPendiente: (cuerpo: string) => void;
    onEnviado: (e: Estado) => void;
    onError: (m: string | null) => void;
}) {
    const [texto, setTexto] = useState('');
    const [enviando, setEnviando] = useState(false);
    // Sin persona todavía (cargando), no hay con quién escribir.
    const listo = !!pestana.conversacion || !!pestana.persona;

    const enviar = (cuerpo: string, e?: FormEvent) => {
        e?.preventDefault();
        if (!cuerpo.trim() || enviando || !listo) return;
        setEnviando(true);
        // Se ve al tiro en el hilo y la caja queda libre; si falla, el texto vuelve a la caja.
        onPendiente(cuerpo.trim());
        setTexto('');
        pedir('/probador/mensajes', {
            canal: pestana.canal,
            cuerpo: cuerpo.trim(),
            ...(pestana.conversacion ? { conversacion_id: pestana.conversacion } : { persona: pestana.persona }),
        })
            .then((estado) => {
                onEnviado(estado);
                onError(null);
            })
            .catch((err: Error) => {
                setTexto(cuerpo);
                onError(err.message);
            })
            .finally(() => setEnviando(false));
    };

    return (
        <form onSubmit={(e) => enviar(texto, e)} aria-label="Escribir como el cliente" className="flex shrink-0 flex-col gap-1.5 p-2.5">
            {error && (
                <p role="alert" className="text-danger px-1 text-xs">
                    {error}
                </p>
            )}
            <div className="flex gap-1.5 overflow-x-auto px-0.5 [scrollbar-width:none]">
                {(primero ? SUGERENCIAS_INICIO : SUGERENCIAS).map((s, i) => (
                    <motion.button
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0, transition: { ...ENTRA, delay: i * 0.04 } }}
                        key={s}
                        type="button"
                        onClick={() => enviar(s)}
                        disabled={enviando || !listo}
                        aria-label={`Enviar «${s}»`}
                        className="border-border! bg-card! hover:bg-muted! text-foreground h-7! shrink-0 cursor-pointer rounded-full! border! px-2.5! text-xs! font-normal! whitespace-nowrap shadow-none! transition-colors duration-150 active:scale-[0.97] disabled:opacity-50"
                    >
                        {s}
                    </motion.button>
                ))}
            </div>
            <div className="border-border focus-within:border-primary flex items-end gap-2 rounded-2xl border p-1 pl-3 transition-colors">
                <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            enviar(texto);
                        }
                    }}
                    rows={1}
                    autoFocus={enfocar}
                    maxLength={2000}
                    placeholder="Escribe como el cliente"
                    aria-label="Mensaje del cliente"
                    className="placeholder:text-muted-foreground [field-sizing:content] max-h-28 min-h-8 flex-1 resize-none border-0! bg-transparent! p-0! py-1.5! text-sm shadow-none! outline-none"
                />
                <button
                    type="submit"
                    disabled={!texto.trim() || enviando || !listo}
                    aria-label="Enviar como el cliente"
                    className="bg-primary! text-primary-foreground hover:bg-primary/90! grid! size-8! shrink-0 cursor-pointer place-items-center rounded-xl! border-0! p-0! shadow-none! transition-transform active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-40"
                >
                    <HugeiconsIcon icon={SentIcon} size={15} className="size-[15px]" aria-hidden />
                </button>
            </div>
        </form>
    );
}
