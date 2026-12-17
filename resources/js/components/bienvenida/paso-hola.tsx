import { Pixeles } from '@/components/landing/piezas';
import { SimboloOrbe } from '@/components/marca-orbe';
import { ArrowRight01Icon, Globe02Icon, InboxIcon, RoboticIcon, Target02Icon } from '@/lib/iconos';
import { EASE_SALIDA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Button } from '@hanami/ui/button';
import { DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { SparklesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { usePage } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

type Canal = 'whatsapp' | 'instagram' | 'web';
type Escena = {
    titulo: string;
    chip: { icono: IconSvgElement; texto: string };
    tarjetas: { nombre: string; canal: Canal; linea: string; pastilla: string }[];
};

/** Tres cosas que hace Orbe, contadas con tarjetas de conversaciones de mentira. */
const ESCENAS: Escena[] = [
    {
        titulo: 'Todos tus canales en una sola bandeja',
        chip: { icono: InboxIcon, texto: 'Llegando ahora' },
        tarjetas: [
            { nombre: 'Catalina Reyes', canal: 'whatsapp', linea: 'w-24', pastilla: 'Cotización' },
            { nombre: 'Matías González', canal: 'web', linea: 'w-32', pastilla: 'Reserva' },
            { nombre: 'Tomás Herrera', canal: 'instagram', linea: 'w-28', pastilla: 'Consulta' },
        ],
    },
    {
        titulo: 'Tu agente IA responde mientras vendes',
        chip: { icono: RoboticIcon, texto: 'Agente IA atendiendo' },
        tarjetas: [
            { nombre: 'Catalina Reyes', canal: 'whatsapp', linea: 'w-28', pastilla: 'Respondió en 4 s' },
            { nombre: 'Matías González', canal: 'web', linea: 'w-24', pastilla: 'Agendó una cita' },
            { nombre: 'Tomás Herrera', canal: 'instagram', linea: 'w-32', pastilla: 'Pasó al equipo' },
        ],
    },
    {
        titulo: 'Cada conversación, una venta',
        chip: { icono: Target02Icon, texto: 'Negocios en marcha' },
        tarjetas: [
            { nombre: 'Catalina Reyes', canal: 'whatsapp', linea: 'w-32', pastilla: '$450.000 · Propuesta' },
            { nombre: 'Matías González', canal: 'web', linea: 'w-24', pastilla: '$120.000 · Ganado' },
            { nombre: 'Tomás Herrera', canal: 'instagram', linea: 'w-28', pastilla: '$80.000 · Nuevo' },
        ],
    },
];

const CADA_MS = 4200;

function IconoCanal({ canal }: { canal: Canal }) {
    if (canal === 'web') return <HugeiconsIcon icon={Globe02Icon} size={16} className="text-info size-4" aria-hidden />;
    return <img src={`/image/canales/${canal}.svg`} alt="" className="size-4" />;
}

/** Un marco translúcido alrededor de una pieza blanca, como si flotara sobre el fondo. */
const marco = 'rounded-[18px] bg-white/55 p-1.5 shadow-[0_8px_24px_-12px_color-mix(in_oklab,var(--success)_45%,transparent)] ring-1 ring-white/70';

function Ilustracion({ escena, n }: { escena: Escena; n: number }) {
    const quieto = useReducedMotion();
    const sube = (i: number) => ({
        initial: { opacity: 0, y: quieto ? 0 : 14, scale: quieto ? 1 : 0.97 },
        animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: EASE_SALIDA, delay: quieto ? 0 : 0.08 + i * 0.07 } },
        exit: { opacity: 0, y: quieto ? 0 : -8, transition: SE_VA },
    });

    return (
        <AnimatePresence mode="wait" initial={false}>
            <motion.div key={n} className="relative flex flex-col items-center px-6 pt-8">
                <motion.p {...sube(0)} className="text-success flex items-center gap-2 text-sm font-semibold">
                    <span className="border-success/50 grid size-5 place-items-center rounded-full border text-[11px] tabular-nums">{n + 1}</span>
                    {escena.titulo}
                </motion.p>
                <motion.div {...sube(1)} className={cn(marco, 'mt-4 rounded-2xl p-1')}>
                    <span className="flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-sm font-medium">
                        <span className="bg-success grid size-5 place-items-center rounded-md text-white">
                            <HugeiconsIcon icon={escena.chip.icono} size={13} className="size-[13px]" aria-hidden />
                        </span>
                        <span className="text-success">{escena.chip.texto}</span>
                    </span>
                </motion.div>
                <ul className="mt-5 grid w-full max-w-[340px] gap-3">
                    {escena.tarjetas.map((t, i) => (
                        <motion.li key={t.nombre} {...sube(i + 2)} className={marco}>
                            <div className="rounded-xl bg-white px-3.5 py-3">
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <IconoCanal canal={t.canal} />
                                    {t.nombre}
                                </p>
                                <div className="mt-2 flex items-center justify-between gap-3">
                                    <span className={cn('bg-muted h-2 rounded-full', t.linea)} />
                                    <span className="bg-success/10 text-success flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">
                                        <HugeiconsIcon icon={SparklesIcon} size={11} strokeWidth={2} className="size-[11px]" aria-hidden />
                                        {t.pastilla}
                                    </span>
                                </div>
                            </div>
                        </motion.li>
                    ))}
                </ul>
            </motion.div>
        </AnimatePresence>
    );
}

/** Paso 0: la bienvenida. Arriba, Orbe andando en tres escenas que pasan solas; abajo, el saludo y «Empezar». */
export function PasoHola({ alEmpezar }: { alEmpezar: () => void }) {
    const plan = usePage<SharedData>().props.plan;
    const prueba = plan?.prueba && !plan.prueba.terminada ? plan.prueba : null;
    const [n, setN] = useState(0);
    const [pausa, setPausa] = useState(false);

    // Las escenas pasan solas; con el cursor encima se quedan quietas para leerlas.
    useEffect(() => {
        if (pausa) return;
        const t = window.setTimeout(() => setN((x) => (x + 1) % ESCENAS.length), CADA_MS);
        return () => window.clearTimeout(t);
    }, [n, pausa]);

    return (
        <div>
            <div
                aria-hidden
                onPointerEnter={() => setPausa(true)}
                onPointerLeave={() => setPausa(false)}
                className="bg-success/10 relative h-[424px] overflow-hidden"
            >
                <Pixeles
                    columnas={72}
                    filas={9}
                    hacia="abajo"
                    semilla={23}
                    recortar
                    animar
                    className="text-success/70 absolute inset-x-0 bottom-0 h-[170px] w-full"
                />
                <SimboloOrbe className="absolute top-5 left-6 size-6" />
                <Ilustracion escena={ESCENAS[n]} n={n} />
            </div>

            <div className="flex flex-col items-center px-8 pt-8 pb-9 text-center">
                {prueba && (
                    <p className="bg-success/10 text-success mb-3 flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold tabular-nums">
                        <HugeiconsIcon icon={SparklesIcon} size={13} strokeWidth={2} className="size-[13px]" aria-hidden />
                        Prueba gratis del plan {plan?.nombre} ·{' '}
                        {prueba.dias === 0 ? 'hoy es el último día' : prueba.dias === 1 ? 'te queda 1 día' : `te quedan ${prueba.dias} días`}
                    </p>
                )}
                <DialogTitle className="text-[26px] leading-tight font-semibold tracking-[-0.02em] text-balance">
                    {prueba ? 'Te damos la bienvenida a tu prueba de Orbe CRM' : 'Te damos la bienvenida a Orbe CRM'}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground mt-2.5 max-w-[460px] text-[15px] leading-relaxed text-pretty">
                    Orbe junta tus conversaciones, deja que un agente IA atienda por ti y convierte cada chat en una venta. Lo dejamos listo en un par
                    de minutos.
                    {prueba &&
                        ` Tienes todo el plan ${plan?.nombre} hasta el ${new Date(prueba.hasta).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}, sin pagar nada.`}
                </DialogDescription>

                <div aria-hidden className="mt-6 flex items-center gap-1.5">
                    {ESCENAS.map((e, i) => (
                        <button
                            key={e.titulo}
                            type="button"
                            tabIndex={-1}
                            onClick={() => setN(i)}
                            aria-label={e.titulo}
                            aria-current={i === n ? 'step' : undefined}
                            className="grid h-4 place-items-center px-0.5"
                        >
                            <span
                                className={cn(
                                    'block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
                                    i === n ? 'bg-success w-5' : 'bg-foreground/15 hover:bg-foreground/25 w-1.5',
                                )}
                            />
                        </button>
                    ))}
                </div>

                <Button
                    onClick={alEmpezar}
                    className="bg-success hover:bg-success/90 mt-5 h-11! gap-2 rounded-full! border-0 px-7! text-[15px] font-semibold text-white transition-[background-color,transform] duration-150 active:scale-[0.97]"
                >
                    Empezar
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} className="size-4" aria-hidden />
                </Button>
            </div>
        </div>
    );
}
