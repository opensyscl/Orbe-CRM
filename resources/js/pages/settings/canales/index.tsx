import { CANALES_AJUSTES, type CanalAjuste, type EstadoCanal } from '@/components/canales';
import { HanamiZona } from '@/components/hanami-zona';
import { IconoCanal } from '@/components/icono-canal';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { ArrowRight01Icon } from '@/lib/iconos';
import { ENTRA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, Link } from '@inertiajs/react';
import { motion } from 'motion/react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Canales', href: '/settings/canales' }];

export function EstadoDelCanal({ estado }: { estado: EstadoCanal }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
                estado.activo ? 'bg-success/12 text-success' : 'bg-muted text-muted-foreground',
            )}
        >
            <span aria-hidden className={cn('size-1.5 rounded-full', estado.activo ? 'bg-success' : 'bg-muted-foreground/50')} />
            {estado.activo ? 'Conectado' : 'Sin conectar'}
        </span>
    );
}

function Tarjeta({ canal: c, estado, orden }: { canal: CanalAjuste; estado: EstadoCanal; orden: number }) {
    return (
        // Entran de a una, 30 ms entre tarjeta y tarjeta.
        <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { ...ENTRA, delay: orden * 0.03 } }}>
            <Link
                href={`/settings/canales/${c.slug}`}
                prefetch
                aria-label={`${c.nombre}: ${estado.activo ? 'conectado' : 'sin conectar'}`}
                className="border-border bg-card hover:border-foreground/20 flex h-full flex-col gap-3.5 rounded-3xl border p-5 transition-[border-color,translate,scale] duration-150 ease-(--ease-salida) hover:-translate-y-0.5 active:scale-[0.99]"
            >
                <IconoCanal canal={c} tamano="tarjeta" />
                <span className="grid gap-1">
                    <span className="text-[15px] leading-snug font-semibold">{c.nombre}</span>
                    <span className="text-muted-foreground text-[13px] leading-snug text-pretty">{c.descripcion}</span>
                </span>
                <span className="border-border mt-auto flex items-center justify-between gap-3 border-t border-dashed pt-3.5 text-[13px]">
                    {estado.activo ? (
                        <>
                            <EstadoDelCanal estado={estado} />
                            {estado.conversaciones > 0 && (
                                <span className="text-muted-foreground tabular-nums">{estado.conversaciones} en 30 días</span>
                            )}
                        </>
                    ) : (
                        <>
                            <span className="text-muted-foreground tabular-nums">
                                {c.requisitos.length} {c.requisitos.length === 1 ? 'paso' : 'pasos'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold">
                                Conectar
                                <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden className="size-3.5" />
                            </span>
                        </>
                    )}
                </span>
            </Link>
        </motion.li>
    );
}

/** Ajustes > Canales: la portada y los canales, los populares arriba. Cada tarjeta lleva a su página. */
export default function Canales({ canales }: { canales: EstadoCanal[] }) {
    const estadoDe = (slug: string) => canales.find((e) => e.slug === slug) ?? { slug, activo: false, conversaciones: 0 };
    const populares = CANALES_AJUSTES.filter((c) => c.popular);
    const mas = CANALES_AJUSTES.filter((c) => !c.popular);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Canales" />
            <SettingsLayout completo>
                <HanamiZona className="space-y-8">
                    <header className="border-border flex flex-col gap-6 border-b border-dashed pb-8 md:flex-row md:items-center">
                        <img
                            src="/image/canales-portada.webp"
                            alt="Una bandeja compartida con conversaciones que llegan por WhatsApp, correo, Instagram, chat y teléfono"
                            width={1200}
                            height={751}
                            className="border-border bg-muted aspect-[8/5] w-full shrink-0 rounded-2xl border object-cover md:w-80"
                        />
                        <div className="grid gap-3">
                            <h2 className="text-2xl leading-tight font-semibold tracking-tight text-balance">
                                Encuentra a tus clientes donde estén, todo en una sola bandeja
                            </h2>
                            <p className="text-muted-foreground text-sm text-pretty">
                                Chat en vivo, correo, teléfono, WhatsApp, SMS y redes sociales: lo que te escriben por cada canal llega a la misma
                                bandeja, con su ficha y su historial.
                            </p>
                            <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                                <Link href="/conversaciones" className="font-medium underline underline-offset-4">
                                    Ir a la bandeja
                                </Link>
                                <Link href="/settings/canales/chat-en-vivo" className="font-medium underline underline-offset-4">
                                    Instalar el chat en tu web
                                </Link>
                            </p>
                        </div>
                    </header>

                    <section aria-labelledby="canales-populares" className="grid gap-3">
                        <h3 id="canales-populares" className="text-sm font-semibold">
                            Canales populares
                        </h3>
                        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-3">
                            {populares.map((c, i) => (
                                <Tarjeta key={c.slug} canal={c} estado={estadoDe(c.slug)} orden={i} />
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="mas-canales" className="grid gap-3">
                        <h3 id="mas-canales" className="text-sm font-semibold">
                            Más canales
                        </h3>
                        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
                            {mas.map((c, i) => (
                                <Tarjeta key={c.slug} canal={c} estado={estadoDe(c.slug)} orden={populares.length + i} />
                            ))}
                        </ul>
                    </section>
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
