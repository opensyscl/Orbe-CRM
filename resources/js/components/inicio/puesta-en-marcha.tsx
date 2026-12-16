import {
    ArrowRight01Icon,
    BookOpen01Icon,
    Calendar03Icon,
    Globe02Icon,
    Message01Icon,
    RoboticIcon,
    Target02Icon,
    Tick02Icon,
    UserGroupIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type PasoPuestaEnMarcha } from '@/types/inicio';
import { Button } from '@hanami/ui/button';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';

/** El evento que abre el probador flotante («Probar como cliente»). */
export const ABRIR_PROBADOR = 'orbe:abrir-probador';

const PASOS: Record<PasoPuestaEnMarcha['id'], { titulo: string; texto: string; accion: string; icono: IconSvgElement; href?: string }> = {
    conocimiento: {
        titulo: 'Cuéntale a tu agente de tu negocio',
        texto: 'Suma tu sitio, precios o preguntas frecuentes para que responda con tus datos.',
        accion: 'Abrir Conocimiento',
        icono: BookOpen01Icon,
        href: '/conocimiento',
    },
    probar: {
        titulo: 'Prueba al agente como si fueras cliente',
        texto: 'Escríbele una pregunta de verdad y mira cómo contesta.',
        accion: 'Probar ahora',
        icono: RoboticIcon,
    },
    widget: {
        titulo: 'Instala el chat en tu sitio',
        texto: 'Pega una línea de código y tus visitas te escriben desde la web.',
        accion: 'Ver el código',
        icono: Globe02Icon,
        href: '/settings/canales/chat-en-vivo',
    },
    equipo: {
        titulo: 'Invita a tu equipo',
        texto: 'Reparte las conversaciones y deja notas internas entre ustedes.',
        accion: 'Invitar',
        icono: UserGroupIcon,
        href: '/settings/equipo',
    },
    responder: {
        titulo: 'Responde tu primera conversación',
        texto: 'Contesta desde la bandeja: al cliente le llega por su mismo canal.',
        accion: 'Abrir la bandeja',
        icono: Message01Icon,
        href: '/conversaciones',
    },
    negocio: {
        titulo: 'Crea tu primer negocio',
        texto: 'Sigue cada oportunidad por etapas hasta cerrarla.',
        accion: 'Abrir Ventas',
        icono: Target02Icon,
        href: '/ventas',
    },
    agenda: {
        titulo: 'Agenda tu primera reunión',
        texto: 'Llamadas y citas con recordatorio, ligadas al contacto.',
        accion: 'Abrir la agenda',
        icono: Calendar03Icon,
        href: '/agenda',
    },
};

/** «Pon en marcha Orbe»: los primeros pasos de la cuenta, que se marcan solos. El siguiente va destacado. */
export function PuestaEnMarcha({ pasos }: { pasos: PasoPuestaEnMarcha[] }) {
    const hechos = pasos.filter((p) => p.hecho).length;
    const siguiente = pasos.find((p) => !p.hecho)?.id;
    const ocultar = () => router.post('/inicio/puesta-en-marcha/ocultar', {}, { preserveScroll: true });

    return (
        <section aria-labelledby="pem-titulo" className="bg-card border-border mt-8 rounded-3xl border p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h2 id="pem-titulo" className="text-lg font-semibold">
                        Pon en marcha Orbe
                    </h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        <span className="text-foreground font-semibold tabular-nums">
                            {hechos} de {pasos.length}
                        </span>{' '}
                        pasos listos. Se marcan solos a medida que avanzas.
                    </p>
                </div>
                <Button
                    onClick={ocultar}
                    data-agent-confirm="¿Ocultar la lista de primeros pasos? No vuelve a aparecer."
                    className="text-muted-foreground hover:bg-muted hover:text-foreground h-8 shrink-0 rounded-lg border-0 bg-transparent px-2.5 text-[13px] font-medium"
                >
                    Ocultar lista
                </Button>
            </div>

            <div
                role="progressbar"
                aria-label="Avance de la puesta en marcha"
                aria-valuemin={0}
                aria-valuemax={pasos.length}
                aria-valuenow={hechos}
                className="bg-muted mt-5 h-1.5 overflow-hidden rounded-full"
            >
                <div
                    className="bg-success h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
                    style={{ width: `${(hechos / pasos.length) * 100}%` }}
                />
            </div>

            <ol className="mt-4 -mb-2">
                {pasos.map((p) => {
                    const paso = PASOS[p.id];
                    const destacado = p.id === siguiente;
                    const accion = cn(
                        'flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors',
                        destacado ? 'bg-success hover:bg-success/90 text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    );
                    const contenido = (
                        <>
                            {paso.accion}
                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="size-3.5" aria-hidden />
                        </>
                    );
                    return (
                        <li
                            key={p.id}
                            className={cn(
                                'border-border flex items-center gap-4 border-t py-3.5 first:border-t-0',
                                destacado && 'bg-success/5 -mx-3 rounded-2xl border-t-transparent px-3 [&+li]:border-t-transparent',
                            )}
                        >
                            <span
                                aria-hidden
                                className={cn(
                                    'grid size-9 shrink-0 place-items-center rounded-full',
                                    p.hecho ? 'bg-success text-white' : 'bg-muted text-muted-foreground',
                                )}
                            >
                                <HugeiconsIcon icon={p.hecho ? Tick02Icon : paso.icono} size={18} className="size-[18px]" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className={cn('block text-sm font-semibold', p.hecho && 'text-muted-foreground line-through decoration-1')}>
                                    {paso.titulo}
                                    <span className="sr-only">{p.hecho ? ' (listo)' : ' (pendiente)'}</span>
                                </span>
                                {!p.hecho && <span className="text-muted-foreground mt-0.5 block text-[13px]">{paso.texto}</span>}
                            </span>
                            {!p.hecho &&
                                (paso.href ? (
                                    <Link href={paso.href} className={accion} aria-label={`${paso.accion}: ${paso.titulo}`}>
                                        {contenido}
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => window.dispatchEvent(new Event(ABRIR_PROBADOR))}
                                        className={accion}
                                    >
                                        {contenido}
                                    </button>
                                ))}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
