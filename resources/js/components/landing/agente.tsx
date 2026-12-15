import { Calendar03Icon, CheckmarkCircle02Icon, Globe02Icon, RoboticIcon, UserGroupIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Encabezado, Marco, Pasos, Pixeles, Sello, Tarjeta } from './piezas';

const PASOS = [
    {
        titulo: 'Aprende de tus documentos',
        texto: 'Dale tu web, tus PDF, Word o Excel. Los lee, arma la ficha de tu negocio y se pone al día cuando los cambias.',
    },
    {
        titulo: 'Contesta las conversaciones',
        texto: 'Responde lo de siempre de punta a punta, con tu tono, y le pasa la conversación a una persona cuando hace falta.',
    },
    { titulo: 'Agenda reuniones', texto: 'Ve tus horarios libres, ofrece dos o tres y deja la reunión en tu agenda y en tu Google Calendar.' },
    {
        titulo: 'Te dice lo que no sabe',
        texto: 'Si un cliente pregunta algo que tus documentos no dicen, lo marca en la ficha para que lo completes.',
    },
];

/** Burbuja de chat: la del cliente a la izquierda, la del agente a la derecha en el color primario. */
function Burbuja({ de, children }: { de: 'cliente' | 'agente'; children: ReactNode }) {
    return (
        <p
            className={cn(
                'max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug shadow-[0_1px_2px_rgb(0_0_0/0.06)]',
                de === 'cliente'
                    ? 'bg-card border-border self-start rounded-bl-md border'
                    : 'bg-primary text-primary-foreground self-end rounded-br-md',
            )}
        >
            {children}
        </p>
    );
}

function Dato({ etiqueta, valor, pendiente }: { etiqueta: string; valor?: string; pendiente?: boolean }) {
    return (
        <div className="border-border flex items-center gap-3 border-b px-4 py-2.5 text-[13px] last:border-b-0">
            <span className="text-muted-foreground w-28 shrink-0">{etiqueta}</span>
            {pendiente ? (
                <span className="bg-warning/12 text-warning rounded-md px-2 py-0.5 font-semibold">Falta</span>
            ) : (
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                    <span className="truncate">{valor}</span>
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="text-success shrink-0" aria-hidden />
                </span>
            )}
        </div>
    );
}

function Escena({ paso }: { paso: number }) {
    if (paso === 0) {
        return (
            <div className="grid w-full max-w-[460px] gap-4">
                <div className="flex flex-wrap gap-2">
                    {['tusitio.cl', 'condiciones.pdf', 'precios.xlsx'].map((f) => (
                        <span
                            key={f}
                            className="bg-card border-border inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium"
                        >
                            <HugeiconsIcon icon={Globe02Icon} size={14} className="text-muted-foreground" aria-hidden />
                            {f}
                        </span>
                    ))}
                </div>
                <div className="bg-card border-border overflow-hidden rounded-2xl border">
                    <p className="border-border border-b px-4 py-2.5 text-[13px] font-bold">Ficha del negocio</p>
                    <Dato etiqueta="Horario" valor="Lun a vie, 9:00 a 18:00" />
                    <Dato etiqueta="Despachos" valor="A todo Chile, 2 a 4 días" />
                    <Dato etiqueta="Cambios" valor="30 días con boleta" />
                    <Dato etiqueta="Medios de pago" pendiente />
                </div>
            </div>
        );
    }
    if (paso === 1) {
        return (
            <div className="flex w-full max-w-[420px] flex-col gap-2.5">
                <Burbuja de="cliente">¿Hacen despachos a regiones?</Burbuja>
                <Burbuja de="agente">¡Sí! Despachamos a todo Chile en 2 a 4 días hábiles. ¿A qué ciudad sería?</Burbuja>
                <Burbuja de="cliente">A Temuco, gracias</Burbuja>
                <span className="bg-success/12 text-success mt-1 inline-flex items-center gap-1.5 self-end rounded-md px-2 py-1 text-xs font-semibold">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} aria-hidden />
                    Resuelta por el agente
                </span>
            </div>
        );
    }
    if (paso === 2) {
        return (
            <div className="flex w-full max-w-[420px] flex-col gap-2.5">
                <Burbuja de="cliente">¿Podemos conversar el martes?</Burbuja>
                <Burbuja de="agente">Claro. Tengo martes a las 10:00, 10:30 u 11:30. ¿Cuál te acomoda?</Burbuja>
                <Burbuja de="cliente">11:30, soy Ana: ana@correo.cl</Burbuja>
                <div className="bg-card border-border mt-1 flex items-center gap-3 self-end rounded-xl border px-3.5 py-2.5 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)]">
                    <span className="bg-purple/12 text-purple grid size-8 place-items-center rounded-lg">
                        <HugeiconsIcon icon={Calendar03Icon} size={16} aria-hidden />
                    </span>
                    <span className="text-[13px] leading-tight">
                        <b className="block">Reunión con Ana</b>
                        <span className="text-muted-foreground">Martes 22, 11:30 · en tu agenda</span>
                    </span>
                </div>
            </div>
        );
    }
    return (
        <div className="grid w-full max-w-[460px] gap-3">
            <Burbuja de="cliente">¿Puedo pagar con transferencia?</Burbuja>
            <div className="bg-card border-border overflow-hidden rounded-2xl border">
                <p className="border-border flex items-center justify-between border-b px-4 py-2.5 text-[13px] font-bold">
                    Lo que preguntan y no está
                    <span className="bg-warning/12 text-warning rounded-md px-2 py-0.5 text-xs">2</span>
                </p>
                <Dato etiqueta="Medios de pago" pendiente />
                <Dato etiqueta="Retiro en tienda" pendiente />
            </div>
        </div>
    );
}

export function SeccionAgente() {
    const [paso, setPaso] = useState(0);
    const [pausado, setPausado] = useState(false);
    const reducir = useReducedMotion();

    return (
        <section id="agente" className="scroll-mt-20">
            <Marco>
                <Encabezado icono={RoboticIcon} etiqueta="Agente IA" titulo="Un agente que conoce tu negocio">
                    Contesta a tus clientes con lo que dicen tus documentos, agenda reuniones y te avisa cuando le falta algo.
                </Encabezado>

                <div className="border-border grid border-t md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                    <div
                        className="border-border border-b md:border-r md:border-b-0"
                        onMouseEnter={() => setPausado(true)}
                        onMouseLeave={() => setPausado(false)}
                    >
                        <Pasos pasos={PASOS} activo={paso} onElegir={setPaso} duracion={6000} pausado={pausado} />
                    </div>
                    <div className="lp-tinte relative flex min-h-[440px] items-center justify-center overflow-hidden px-6 py-14">
                        <Sello rotulo="Agente IA" icono={RoboticIcon} className="top-5 right-5 rotate-[3deg]">
                            Resuelta sin derivar
                        </Sello>
                        <Pixeles columnas={8} filas={6} hacia="izquierda" semilla={3} className="absolute top-4 left-4 h-12 w-16" />
                        <Pixeles columnas={8} filas={6} hacia="derecha" semilla={5} className="absolute right-4 bottom-4 h-12 w-16" />
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={paso}
                                initial={reducir ? { opacity: 0 } : { opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                                className="flex w-full justify-center"
                            >
                                <Escena paso={paso} />
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
            </Marco>
            <Resultados />
            <Marco>
                <div className="border-border grid gap-4 border-t px-6 py-8 md:grid-cols-3 md:px-10">
                    <Tarjeta
                        rotulo="Probador"
                        titulo="Pruébalo antes que tus clientes"
                        ilustracion={
                            <div className="flex w-full flex-col gap-2">
                                <Burbuja de="cliente">¿Cuál es su horario?</Burbuja>
                                <Burbuja de="agente">De lunes a viernes, de 9:00 a 18:00.</Burbuja>
                            </div>
                        }
                    >
                        Escríbele como si fueras un cliente y ve qué contesta, sin salir del CRM.
                    </Tarjeta>
                    <Tarjeta
                        rotulo="Tono"
                        titulo="Habla como tu marca"
                        ilustracion={
                            <div className="bg-card border-border grid w-full grid-cols-3 gap-1 rounded-xl border p-1 text-center text-[13px] font-semibold">
                                <span className="bg-primary text-primary-foreground rounded-lg py-2">Cercano</span>
                                <span className="text-muted-foreground py-2">Formal</span>
                                <span className="text-muted-foreground py-2">Breve</span>
                            </div>
                        }
                    >
                        Cercano y tuteando, formal tratando de usted o breve y directo. Lo cambias cuando quieras.
                    </Tarjeta>
                    <Tarjeta
                        rotulo="Derivar"
                        titulo="Sabe cuándo pasarle a una persona"
                        ilustracion={
                            <div className="bg-card border-border flex w-full items-center gap-3 rounded-xl border px-3.5 py-3">
                                <span className="bg-info/12 text-info grid size-9 place-items-center rounded-lg">
                                    <HugeiconsIcon icon={UserGroupIcon} size={18} aria-hidden />
                                </span>
                                <span className="text-[13px] leading-tight">
                                    <b className="block">Asignada a Josefa</b>
                                    <span className="text-muted-foreground">Pidió hablar con alguien del equipo</span>
                                </span>
                            </div>
                        }
                    >
                        No inventa precios ni datos: si no lo sabe, lo dice y ofrece derivar a tu equipo.
                    </Tarjeta>
                </div>
            </Marco>
        </section>
    );
}

/**
 * La franja de resultados (la de «Fewer tickets» en Chatwoot): el texto a la izquierda y un flujo de cómo se van
 * cerrando las conversaciones. Es ilustrativo, sin cifras.
 */
function Resultados() {
    return (
        <div className="relative">
            <Pixeles
                columnas={10}
                filas={14}
                hacia="izquierda"
                semilla={61}
                recortar
                className="text-success absolute inset-y-0 left-0 hidden h-full w-[calc((100%-1200px)/2)] xl:block"
            />
            <Pixeles
                columnas={10}
                filas={14}
                hacia="derecha"
                semilla={63}
                recortar
                className="text-success absolute inset-y-0 right-0 hidden h-full w-[calc((100%-1200px)/2)] xl:block"
            />
            <Marco className="bg-success/14 border-success/30 relative grid border-y md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
                <div className="px-6 py-10 md:px-10">
                    <h3 className="text-[30px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance">
                        Menos pendientes, no sólo respuestas más rápidas
                    </h3>
                    <p className="text-foreground/70 mt-4 text-[15px] leading-relaxed text-pretty">
                        El agente resuelve lo de siempre y le pasa el resto a tu equipo, así la bandeja de verdad se achica.
                    </p>
                </div>
                <div className="border-success/30 relative min-h-[220px] border-t md:border-t-0 md:border-l">
                    <svg aria-hidden viewBox="0 0 700 220" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                        <path
                            d="M10 40 C 220 40, 220 40, 340 40 L 690 40 L 690 150 L 340 150 C 220 150, 220 120, 10 120 Z"
                            className="fill-success/35"
                        />
                        <path
                            d="M10 120 C 220 120, 230 175, 340 175 L 420 175 L 420 195 L 340 195 C 230 195, 220 150, 10 150 Z"
                            className="fill-success/20"
                        />
                        <path d="M420 175 L 690 175 L 690 195 L 420 195 Z" className="fill-success/12" />
                        <line x1="10" y1="30" x2="10" y2="160" className="stroke-primary" strokeWidth="5" />
                        <line x1="340" y1="30" x2="340" y2="205" className="stroke-primary" strokeWidth="5" />
                        <line x1="690" y1="30" x2="690" y2="205" className="stroke-primary" strokeWidth="5" />
                    </svg>
                    {[
                        ['Resueltas por el agente', 'top-[24%] left-[4%]'],
                        ['Derivadas al equipo', 'top-[64%] left-[30%]'],
                        ['Siguen cerradas', 'top-[30%] left-[60%]'],
                        ['Reabiertas', 'top-[80%] right-[3%]'],
                    ].map(([t, pos]) => (
                        <span
                            key={t}
                            className={`bg-card border-border absolute rounded-md border px-2.5 py-1 text-[13px] font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.08)] ${pos}`}
                        >
                            {t}
                        </span>
                    ))}
                </div>
            </Marco>
        </div>
    );
}
