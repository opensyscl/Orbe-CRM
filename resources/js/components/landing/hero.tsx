import { ArrowRight01Icon, BookOpen01Icon, Calendar03Icon, ContactBookIcon, InboxIcon, RoboticIcon, Target02Icon, UserGroupIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Marco, Pixeles, Sello } from './piezas';

const PESTANAS = [
    {
        id: 'bandeja',
        nombre: 'Bandeja',
        icono: InboxIcon,
        alt: 'La bandeja: conversaciones a la izquierda, el chat al centro y los datos del contacto a la derecha.',
    },
    {
        id: 'contactos',
        nombre: 'Contactos',
        icono: ContactBookIcon,
        alt: 'La lista de contactos con la ficha de uno abierta: datos, conversaciones y negocios.',
    },
    { id: 'ventas', nombre: 'Ventas', icono: Target02Icon, alt: 'El pipeline de ventas en columnas por etapa, con el monto de cada negocio.' },
    { id: 'agenda', nombre: 'Agenda', icono: Calendar03Icon, alt: 'La agenda de la semana con las actividades del equipo.' },
    { id: 'conocimiento', nombre: 'Conocimiento', icono: BookOpen01Icon, alt: 'Conocimiento: las carpetas con los documentos que lee el agente IA.' },
] as const;

export function Hero({ registro, conectado }: { registro: boolean; conectado: boolean }) {
    const [activa, setActiva] = useState<(typeof PESTANAS)[number]['id']>('bandeja');
    const reducir = useReducedMotion();
    const pestana = PESTANAS.find((p) => p.id === activa)!;

    return (
        <section className="relative isolate">
            {/* Fondo de píxeles: denso abajo, se disuelve hacia el texto. */}
            <Pixeles
                columnas={150}
                filas={110}
                hacia="abajo"
                semilla={11}
                recortar
                animar
                className="text-success absolute inset-0 -z-10 h-full w-full"
            />
            <div aria-hidden className="from-background via-background/85 absolute inset-x-0 top-0 -z-10 h-[48%] bg-gradient-to-b to-transparent" />

            <Marco className="border-transparent px-6 pt-16 md:px-10 md:pt-24">
                <a href="#agenda" className="text-foreground/80 hover:text-foreground inline-flex items-center gap-2 text-[15px] font-medium">
                    <span className="bg-success/15 text-success rounded-md px-2 py-0.5 text-xs font-bold">Nuevo</span>
                    Tu agente ya agenda reuniones
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden />
                </a>
                <h1 className="mt-6 max-w-[880px] text-[44px] leading-[1.02] font-semibold tracking-[-0.04em] text-balance md:text-[72px]">
                    El CRM que atiende, vende y agenda contigo
                </h1>
                <p className="text-foreground/75 mt-6 max-w-[620px] text-lg leading-relaxed text-pretty md:text-xl">
                    Tu agente IA, tus canales y tu pipeline de ventas en un solo lugar. Fácil de partir y hecho a la medida de cómo trabaja tu equipo.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                    {conectado ? (
                        <Link
                            href="/conversaciones"
                            className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl px-6 py-3.5 text-base font-bold transition-colors"
                        >
                            Ir a mi bandeja
                        </Link>
                    ) : (
                        <>
                            {registro && (
                                <Link
                                    href="/register"
                                    className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl px-6 py-3.5 text-base font-bold transition-colors"
                                >
                                    Crear mi cuenta
                                </Link>
                            )}
                            <Link
                                href="/login"
                                className="border-border bg-card hover:bg-muted rounded-xl border px-6 py-3.5 text-base font-bold shadow-[0_1px_2px_rgb(0_0_0/0.06)] transition-colors"
                            >
                                Iniciar sesión
                            </Link>
                        </>
                    )}
                </div>

                {/* La app de verdad, por pestañas. */}
                <div className="relative mt-20">
                    <Sello rotulo="Agente IA" icono={RoboticIcon} className="-top-9 right-[200px] hidden -rotate-[4deg] md:flex">
                        Contesta 24/7
                    </Sello>
                    <Sello rotulo="En vivo" icono={UserGroupIcon} className="-top-11 right-6 hidden rotate-[3deg] md:flex">
                        Todo el equipo
                    </Sello>
                    <div className="border-border bg-card overflow-hidden rounded-t-3xl border border-b-0 shadow-[0_24px_60px_-24px_rgb(15_59_44/0.35)]">
                        <div role="tablist" aria-label="Partes de la app" className="border-border grid grid-cols-5 border-b">
                            {PESTANAS.map((p) => {
                                const es = p.id === activa;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={es}
                                        aria-controls="lp-vista"
                                        onClick={() => setActiva(p.id)}
                                        className={cn(
                                            'border-border relative flex items-center justify-center gap-2.5 border-r px-3 py-4 text-[15px] font-semibold transition-colors last:border-r-0 md:justify-start md:px-5',
                                            es ? 'text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'grid size-7 shrink-0 place-items-center rounded-lg transition-colors',
                                                es ? 'bg-primary text-primary-foreground' : 'bg-muted',
                                            )}
                                        >
                                            <HugeiconsIcon icon={p.icono} size={16} aria-hidden />
                                        </span>
                                        <span className="hidden md:inline">{p.nombre}</span>
                                        {es && (
                                            <motion.span
                                                layoutId="lp-pestana"
                                                transition={reducir ? { duration: 0 } : { type: 'spring', duration: 0.35, bounce: 0 }}
                                                className="bg-primary absolute inset-x-0 -bottom-px h-0.5"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <div id="lp-vista" role="tabpanel" aria-label={pestana.nombre} className="bg-muted relative aspect-[1440/900]">
                            <AnimatePresence initial={false}>
                                <motion.img
                                    key={pestana.id}
                                    src={`/image/landing/app-${pestana.id}.webp`}
                                    alt={pestana.alt}
                                    width={1440}
                                    height={900}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: reducir ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] }}
                                    className="absolute inset-0 h-full w-full object-cover object-top"
                                />
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </Marco>
        </section>
    );
}
