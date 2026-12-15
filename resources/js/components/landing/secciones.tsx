import {
    BubbleChatIcon,
    Calendar03Icon,
    CheckmarkCircle02Icon,
    InboxIcon,
    Mail01Icon,
    Message01Icon,
    RoboticIcon,
    Target02Icon,
    TickDouble02Icon,
    UserGroupIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Encabezado, Marco, Pasos, Pixeles, Sello, Tarjeta } from './piezas';

/* ───────── Canales ───────── */

const PASOS_CANALES = [
    { titulo: 'Chat en vivo para tu web', texto: 'Una burbuja de chat con tus colores. Lo que escriben tus visitantes llega a la bandeja al tiro.' },
    { titulo: 'El correo, como un chat', texto: 'Los correos a tu casilla de soporte entran como conversaciones y las respuestas salen desde ella.' },
    { titulo: 'WhatsApp, Instagram y más', texto: 'Cada canal llega a la misma bandeja, con su ícono, para que nadie tenga que saltar entre apps.' },
    { titulo: 'Todo el equipo, en vivo', texto: 'Asigna, deja notas internas y menciona a alguien. Lo que hace uno, los demás lo ven al instante.' },
];

function Burbuja({ de, children }: { de: 'cliente' | 'equipo'; children: ReactNode }) {
    return (
        <p
            className={cn(
                'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug',
                de === 'cliente' ? 'bg-muted self-start rounded-bl-md' : 'bg-primary text-primary-foreground self-end rounded-br-md',
            )}
        >
            {children}
        </p>
    );
}

function EscenaCanal({ paso }: { paso: number }) {
    if (paso === 0) {
        return (
            <div className="bg-card border-border w-full max-w-[340px] overflow-hidden rounded-3xl border shadow-[0_20px_50px_-24px_rgb(0_0_0/0.35)]">
                <div className="bg-primary text-primary-foreground px-5 py-4">
                    <p className="text-lg font-bold">¡Hola! ¿En qué te ayudamos?</p>
                    <p className="text-primary-foreground/75 text-[13px]">Respondemos en pocos minutos</p>
                </div>
                <div className="flex flex-col gap-2 px-4 py-4">
                    <Burbuja de="cliente">¿Tienen talla M en azul?</Burbuja>
                    <Burbuja de="equipo">Sí, nos quedan tres. ¿Te la reservo?</Burbuja>
                </div>
                <div className="border-border text-muted-foreground border-t px-4 py-3 text-[13px]">Escribe un mensaje…</div>
            </div>
        );
    }
    if (paso === 1) {
        return (
            <div className="bg-card border-border w-full max-w-[400px] overflow-hidden rounded-2xl border text-[13px] shadow-[0_20px_50px_-24px_rgb(0_0_0/0.35)]">
                <div className="border-border grid gap-1.5 border-b px-4 py-3">
                    <p>
                        <span className="text-muted-foreground">Para: </span>sofia@empresa.cl
                    </p>
                    <p>
                        <span className="text-muted-foreground">Asunto: </span>Re: Cotización para 50 personas
                    </p>
                </div>
                <div className="grid gap-2 px-4 py-4 leading-relaxed">
                    <p>Hola Sofía,</p>
                    <p>Gracias por escribirnos. Te adjunto la cotización con el menú y los horarios disponibles en enero.</p>
                </div>
                <div className="flex justify-end px-4 pb-4">
                    <span className="bg-primary text-primary-foreground rounded-lg px-3.5 py-1.5 font-semibold">Enviar</span>
                </div>
            </div>
        );
    }
    if (paso === 2) {
        return (
            <div className="grid w-full max-w-[380px] gap-2">
                {[
                    { logo: 'whatsapp', nombre: 'Martina Díaz', texto: '¿Hacen envíos el sábado?' },
                    { logo: 'instagram', nombre: 'tomas.herrera', texto: 'Te mencionó en su historia' },
                    { logo: 'facebook', nombre: 'Catalina Reyes', texto: '¿Sigue disponible?' },
                ].map((c) => (
                    <div key={c.logo} className="bg-card border-border flex items-center gap-3 rounded-xl border px-3.5 py-3">
                        <img src={`/image/canales/${c.logo}.svg`} alt="" className="size-7" />
                        <span className="min-w-0 text-[13px] leading-tight">
                            <b className="block">{c.nombre}</b>
                            <span className="text-muted-foreground block truncate">{c.texto}</span>
                        </span>
                    </div>
                ))}
            </div>
        );
    }
    return (
        <div className="grid w-full max-w-[400px] gap-2.5">
            <div className="bg-warning/10 border-warning/25 rounded-xl border px-3.5 py-3 text-[13px] leading-snug">
                <b className="text-warning block text-xs">Nota interna</b>
                <span className="text-info font-semibold">@Josefa</span> este cliente es de los grandes, ¿lo tomas tú?
            </div>
            <div className="bg-card border-border flex items-center gap-3 rounded-xl border px-3.5 py-3 text-[13px]">
                <span className="bg-info/12 text-info grid size-8 place-items-center rounded-lg">
                    <HugeiconsIcon icon={UserGroupIcon} size={16} aria-hidden />
                </span>
                <span className="leading-tight">
                    <b className="block">Josefa se asignó la conversación</b>
                    <span className="text-muted-foreground">Recién · lo ve todo el equipo</span>
                </span>
            </div>
        </div>
    );
}

export function SeccionCanales() {
    const [paso, setPaso] = useState(0);
    const [pausado, setPausado] = useState(false);
    const reducir = useReducedMotion();

    return (
        <section id="canales" className="scroll-mt-20">
            <Marco>
                <div className="grid md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                    <Encabezado icono={Message01Icon} etiqueta="Canales" titulo="Todas tus conversaciones en un solo lugar">
                        Tu web, el correo y las redes, todo en una bandeja compartida por tu equipo.
                    </Encabezado>
                    {/* Los canales en rombo (1, 2, 3, 2, 1), con la burbuja de chat al centro. */}
                    <div className="lp-cuadricula border-border hidden flex-col items-center justify-center gap-2.5 border-l px-8 py-10 md:flex">
                        {[['mail'], ['whatsapp', 'instagram'], ['facebook', 'chat', 'telegram'], ['slack', 'teams'], ['discord']].map((fila) => (
                            <div key={fila.join()} className="flex gap-2.5">
                                {fila.map((c) =>
                                    c === 'chat' || c === 'mail' ? (
                                        <span
                                            key={c}
                                            className={cn(
                                                'grid size-12 place-items-center rounded-xl border',
                                                c === 'chat'
                                                    ? 'bg-primary text-primary-foreground border-primary shadow-[0_8px_20px_-8px_var(--primary)]'
                                                    : 'bg-card border-border text-primary',
                                            )}
                                        >
                                            <HugeiconsIcon icon={c === 'chat' ? BubbleChatIcon : Mail01Icon} size={22} aria-hidden />
                                        </span>
                                    ) : (
                                        <span key={c} className="bg-card border-border grid size-12 place-items-center rounded-xl border">
                                            <img src={`/image/canales/${c}.svg`} alt="" className="size-[22px]" />
                                        </span>
                                    ),
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="border-border grid border-t md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                    <div className="lp-tinte border-border relative order-2 flex min-h-[420px] items-center justify-center overflow-hidden border-t px-6 py-12 md:order-1 md:border-t-0 md:border-r">
                        <Pixeles columnas={10} filas={6} hacia="izquierda" semilla={21} className="absolute top-4 left-4 h-12 w-20" />
                        <Sello rotulo="Bandeja" icono={InboxIcon} className="top-5 right-5 -rotate-[3deg]">
                            Todo en un hilo
                        </Sello>
                        <Pixeles columnas={10} filas={6} hacia="derecha" semilla={23} className="absolute right-4 bottom-4 h-12 w-20" />
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={paso}
                                initial={reducir ? { opacity: 0 } : { opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                                className="flex w-full justify-center"
                            >
                                <EscenaCanal paso={paso} />
                            </motion.div>
                        </AnimatePresence>
                    </div>
                    <div className="order-1 md:order-2" onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}>
                        <Pasos pasos={PASOS_CANALES} activo={paso} onElegir={setPaso} duracion={6000} pausado={pausado} />
                    </div>
                </div>

                <div className="border-border grid gap-4 border-t px-6 py-8 md:grid-cols-3 md:px-10">
                    <Tarjeta
                        rotulo="Respuestas rápidas"
                        titulo="Lo de siempre, en dos teclas"
                        ilustracion={
                            <div className="bg-card border-border w-full overflow-hidden rounded-xl border text-[13px]">
                                <p className="border-border text-muted-foreground border-b px-3 py-2">/horario</p>
                                <p className="bg-muted/60 px-3 py-2">
                                    <b>Horario</b> · Atendemos de lunes a viernes…
                                </p>
                                <p className="px-3 py-2">
                                    <b>Despachos</b> · Enviamos a todo Chile…
                                </p>
                            </div>
                        }
                    >
                        Guarda las respuestas que más escribes y úsalas con «/» desde cualquier conversación.
                    </Tarjeta>
                    <Tarjeta
                        rotulo="Reparto"
                        titulo="Las nuevas se reparten solas"
                        ilustracion={
                            <div className="grid w-full gap-1.5 text-[13px]">
                                {[
                                    ['Josefa', '4 abiertas'],
                                    ['Diego', '3 abiertas'],
                                    ['Camila', 'Ausente'],
                                ].map(([n, e]) => (
                                    <p key={n} className="bg-card border-border flex justify-between rounded-lg border px-3 py-2">
                                        <b>{n}</b>
                                        <span className={e === 'Ausente' ? 'text-muted-foreground' : 'text-success'}>{e}</span>
                                    </p>
                                ))}
                            </div>
                        }
                    >
                        Cada conversación nueva va a quien tiene menos, y nadie recibe mientras está ausente.
                    </Tarjeta>
                    <Tarjeta
                        rotulo="Estado"
                        titulo="Nada se queda sin responder"
                        ilustracion={
                            <div className="flex w-full flex-wrap gap-1.5 text-[13px] font-semibold">
                                <span className="bg-danger/12 text-danger rounded-md px-2 py-1">Urgente</span>
                                <span className="bg-info/12 text-info rounded-md px-2 py-1">Abierta</span>
                                <span className="bg-warning/12 text-warning rounded-md px-2 py-1">Pospuesta</span>
                                <span className="bg-success/12 text-success inline-flex items-center gap-1 rounded-md px-2 py-1">
                                    <HugeiconsIcon icon={TickDouble02Icon} size={13} aria-hidden />
                                    Resuelta
                                </span>
                            </div>
                        }
                    >
                        Prioridad, etiquetas y estados para saber qué atender primero y qué ya está listo.
                    </Tarjeta>
                </div>
            </Marco>
        </section>
    );
}

/* ───────── Agenda ───────── */

const SEMANA = [
    { dia: 'Lun', n: 21, items: [{ t: 'Llamar a Diego', h: '10:00', c: 'bg-info/14 text-info' }] },
    {
        dia: 'Mar',
        n: 22,
        items: [
            { t: 'Reunión con Ana', h: '11:30', c: 'bg-purple/14 text-purple', agente: true },
            { t: 'Dentista', h: '15:00', c: 'bg-muted text-muted-foreground', google: true },
        ],
    },
    { dia: 'Mié', n: 23, items: [{ t: 'Enviar cotización', h: '09:30', c: 'bg-warning/14 text-warning' }] },
    { dia: 'Jue', n: 24, items: [{ t: 'Seguimiento Andes', h: '12:00', c: 'bg-success/14 text-success' }] },
    { dia: 'Vie', n: 25, items: [] },
];

export function SeccionAgenda() {
    return (
        <section id="agenda" className="scroll-mt-20">
            <Marco>
                <Encabezado icono={Calendar03Icon} etiqueta="Agenda" titulo="La agenda que se llena sola">
                    Llamadas, reuniones y seguimientos de todo el equipo, conectados con tu Google Calendar y con tu agente.
                </Encabezado>
                <div className="border-border grid border-t md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                    <div className="divide-border border-border divide-y border-b md:border-r md:border-b-0">
                        {[
                            {
                                icono: RoboticIcon,
                                titulo: 'Tu agente agenda por ti',
                                texto: 'Ofrece tus horarios libres en el chat, pide nombre y correo, y deja la reunión en tu agenda. Nunca encima de otra.',
                            },
                            {
                                icono: Calendar03Icon,
                                titulo: 'Con tu Google Calendar',
                                texto: 'Tus actividades se copian a Google y tus eventos de Google se ven aquí, para no cruzar nada.',
                            },
                            {
                                icono: UserGroupIcon,
                                titulo: 'Las tuyas o las de todos',
                                texto: 'Arrastra para mover, estira para cambiar la duración y mira la semana de todo el equipo cuando quieras.',
                            },
                        ].map((f) => (
                            <div key={f.titulo} className="flex gap-4 px-6 py-7 md:px-10">
                                <span className="bg-primary/8 text-primary grid size-10 shrink-0 place-items-center rounded-xl">
                                    <HugeiconsIcon icon={f.icono} size={20} aria-hidden />
                                </span>
                                <span>
                                    <b className="block text-lg">{f.titulo}</b>
                                    <span className="text-muted-foreground mt-1 block text-[15px] leading-relaxed">{f.texto}</span>
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="lp-tinte relative flex items-center justify-center overflow-hidden px-6 py-12">
                        <Pixeles columnas={10} filas={6} hacia="derecha" semilla={31} className="absolute top-4 right-4 h-12 w-20" />
                        <Sello rotulo="Google Calendar" icono={Calendar03Icon} className="bottom-6 left-6 -rotate-[3deg]">
                            Sincronizado
                        </Sello>
                        <div className="bg-card border-border w-full max-w-[560px] overflow-hidden rounded-2xl border shadow-[0_20px_50px_-24px_rgb(0_0_0/0.35)]">
                            <p className="border-border flex items-center justify-between border-b px-4 py-3 text-[15px] font-bold">
                                Diciembre de 2026
                                <span className="text-muted-foreground text-xs font-semibold">Semana</span>
                            </p>
                            <div className="divide-border grid grid-cols-5 divide-x">
                                {SEMANA.map((d) => (
                                    <div key={d.dia} className="min-h-[220px] px-1.5 py-2">
                                        <p className="text-muted-foreground mb-2 text-center text-xs uppercase">
                                            {d.dia} <b className={cn('text-foreground', d.n === 22 && 'text-primary')}>{d.n}</b>
                                        </p>
                                        <div className="grid gap-1.5">
                                            {d.items.map((i) => (
                                                <p key={i.t} className={cn('rounded-lg px-2 py-1.5 text-[11px] leading-tight', i.c)}>
                                                    <b className="text-foreground block truncate">{i.t}</b>
                                                    <span className="tabular-nums">{i.h}</span>
                                                    {'agente' in i && (
                                                        <span className="text-purple mt-1 block text-[10px] font-bold uppercase">Por el agente</span>
                                                    )}
                                                    {'google' in i && <span className="mt-1 block text-[10px] font-bold uppercase">Google</span>}
                                                </p>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </Marco>
        </section>
    );
}

/* ───────── Ventas ───────── */

const ETAPAS = [
    { id: 'nuevo', nombre: 'Nuevo', total: '$480.000', negocios: [['Cóctel aniversario', '$480.000']] },
    {
        id: 'calificado',
        nombre: 'Calificado',
        total: '$2.530.000',
        negocios: [
            ['Degustación de vinos', '$960.000'],
            ['Cumpleaños 40', '$720.000'],
        ],
    },
    {
        id: 'cotizado',
        nombre: 'Cotizado',
        total: '$11.820.000',
        negocios: [
            ['Matrimonio 120 invitados', '$6.200.000'],
            ['Graduación Ingeniería', '$3.400.000'],
        ],
    },
    { id: 'ganado', nombre: 'Ganado', total: '$4.000.000', negocios: [['Cena de directorio', '$1.100.000']] },
];

export function SeccionVentas() {
    const [etapa, setEtapa] = useState('cotizado');

    return (
        <section id="ventas" className="scroll-mt-20">
            <Marco>
                <Encabezado icono={Target02Icon} etiqueta="Ventas" titulo="Cada conversación, un negocio que avanza">
                    Crea el negocio desde el chat y muévelo por tus etapas hasta ganarlo. Con el monto, el contacto y lo que falta por hacer.
                </Encabezado>
                <div role="tablist" aria-label="Etapas" className="border-border grid grid-cols-2 border-t md:grid-cols-4">
                    {ETAPAS.map((e, i) => {
                        const es = e.id === etapa;
                        return (
                            <button
                                key={e.id}
                                type="button"
                                role="tab"
                                aria-selected={es}
                                onClick={() => setEtapa(e.id)}
                                className={cn(
                                    'border-border relative border-r border-b px-6 py-4 text-left transition-colors md:border-b-0 md:px-8',
                                    es ? 'bg-card' : 'bg-muted/40 hover:bg-muted/70',
                                )}
                            >
                                <span className="text-muted-foreground block text-xs tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                                <span className={cn('block text-[15px] font-bold', !es && 'text-foreground/70')}>{e.nombre}</span>
                                <span className="text-muted-foreground block text-[13px] tabular-nums">{e.total}</span>
                                {es && <span aria-hidden className="bg-primary absolute inset-x-0 bottom-0 h-0.5" />}
                            </button>
                        );
                    })}
                </div>
                <div className="lp-tinte border-border relative grid gap-4 overflow-hidden border-t px-6 py-10 md:grid-cols-4 md:px-10">
                    {ETAPAS.map((e) => (
                        <div
                            key={e.id}
                            className={cn('grid content-start gap-2 transition-opacity duration-200', e.id === etapa ? 'opacity-100' : 'opacity-45')}
                        >
                            <p className="flex items-center justify-between text-[13px] font-bold">
                                {e.nombre}
                                <span className="text-muted-foreground font-semibold tabular-nums">{e.total}</span>
                            </p>
                            {e.negocios.map(([t, m]) => (
                                <div key={t} className="bg-card border-border rounded-xl border px-3.5 py-3 text-[13px]">
                                    <b className="block leading-tight">{t}</b>
                                    <span className="text-muted-foreground tabular-nums">{m}</span>
                                    {e.id === 'ganado' && (
                                        <span className="text-success mt-1.5 flex items-center gap-1 text-xs font-semibold">
                                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} aria-hidden />
                                            Ganado
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </Marco>
        </section>
    );
}
