import { CargandoConversacion, VistaConversacion } from '@/components/bandeja/conversacion';
import { FichaContacto } from '@/components/bandeja/ficha';
import { ListaConversaciones } from '@/components/bandeja/lista';
import { PanelFiltros } from '@/components/bandeja/panel-filtros';
import { conQuery, queryDe } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { useBandejaEnVivo } from '@/hooks/use-bandeja-en-vivo';
import { useNavegando } from '@/hooks/use-navegando';
import AppLayout from '@/layouts/app-layout';
import { Globe02Icon } from '@/lib/iconos';
import { EASE_SALIDA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type BandejaProps } from '@/types/bandeja';
import { BanIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, usePage } from '@inertiajs/react';
import { motion, useReducedMotion } from 'motion/react';
import { useState, useSyncExternalStore } from 'react';

const ANCHO = '(min-width: 1280px)';
const suscribir = (avisar: () => void) => {
    const mq = window.matchMedia(ANCHO);
    mq.addEventListener('change', avisar);
    return () => mq.removeEventListener('change', avisar);
};

/** Si cabe la tercera columna (la ficha al lado de la conversación). */
const useHayEspacio = () =>
    useSyncExternalStore(
        suscribir,
        () => window.matchMedia(ANCHO).matches,
        () => false,
    );

function Atajo({ teclas, texto }: { teclas: string; texto: string }) {
    return (
        <div className="flex items-center justify-between gap-6 text-sm">
            <span className="text-muted-foreground">{texto}</span>
            <kbd className="border-border bg-card rounded-md border px-1.5 py-0.5 font-sans text-xs">{teclas}</kbd>
        </div>
    );
}

/** Una tarjeta de atrás del dibujo: asoma el canal y un par de líneas. */
function TarjetaAtras({ canal, className }: { canal: 'whatsapp' | 'web'; className: string }) {
    return (
        <div className={cn('border-border relative mt-3 w-[200px] rounded-2xl border bg-white/80 p-3.5', className)}>
            <span className={cn('flex items-center gap-2', canal === 'web' && 'flex-row-reverse')}>
                {canal === 'web' ? (
                    <HugeiconsIcon icon={Globe02Icon} size={14} className="text-info size-3.5" />
                ) : (
                    <img src="/image/canales/whatsapp.svg" alt="" className="size-3.5" />
                )}
                <span className="bg-muted h-1.5 w-16 rounded-full" />
            </span>
            <span className={cn('bg-muted/70 mt-3 block h-1.5 w-28 rounded-full', canal === 'web' && 'ml-auto')} />
            <span className={cn('bg-muted/70 mt-2 block h-1.5 w-20 rounded-full', canal === 'web' && 'ml-auto')} />
        </div>
    );
}

/** El dibujo del vacío: una conversación de muestra al frente y dos canales asomando detrás. */
function Dibujo() {
    const quieto = useReducedMotion();
    const abre = (rotar: number, x: number, demora: number) => ({
        initial: { opacity: 0, rotate: 0, x: 0 },
        animate: { opacity: 1, rotate: rotar, x, transition: { duration: quieto ? 0 : 0.45, ease: EASE_SALIDA, delay: quieto ? 0 : demora } },
    });

    return (
        <div aria-hidden className="relative h-[210px] w-[340px]">
            <span className="bg-success/15 absolute inset-x-12 bottom-3 h-16 rounded-full blur-2xl" />
            <motion.div {...abre(-8, -92, 0.08)} className="absolute inset-x-0 top-0 flex justify-center">
                <TarjetaAtras canal="whatsapp" className="" />
            </motion.div>
            <motion.div {...abre(8, 92, 0.12)} className="absolute inset-x-0 top-0 flex justify-center">
                <TarjetaAtras canal="web" className="" />
            </motion.div>

            <motion.div
                initial={{ opacity: 0, y: quieto ? 0 : 10, scale: quieto ? 1 : 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: quieto ? 0 : 0.4, ease: EASE_SALIDA } }}
                className="border-border absolute top-0 left-1/2 w-[240px] -translate-x-1/2 rounded-[20px] border bg-white p-1.5 shadow-[0_18px_40px_-18px_color-mix(in_oklab,var(--success)_45%,transparent)]"
            >
                <div className="px-2.5 pt-2 pb-2.5">
                    <div className="flex items-center gap-2">
                        <img src="/image/avatars/persona-4.png" alt="" className="bg-muted size-6 rounded-full" />
                        <span className="text-[13px] font-semibold">Conversación</span>
                        <span className="bg-muted text-muted-foreground ml-auto rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                            Sin abrir
                        </span>
                    </div>
                    <div className="mt-3.5 grid gap-1.5">
                        <span className="bg-muted h-5 w-[70%] rounded-xl rounded-bl-sm" />
                        <span className="bg-success/20 h-5 w-[55%] justify-self-end rounded-xl rounded-br-sm" />
                        <span className="bg-muted h-5 w-[45%] rounded-xl rounded-bl-sm" />
                    </div>
                </div>
                <div className="bg-muted/60 text-muted-foreground flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-xs font-medium">
                    <HugeiconsIcon icon={BanIcon} size={13} className="size-[13px]" />
                    Responder
                </div>
            </motion.div>
        </div>
    );
}

function SinElegir({ className }: { className?: string }) {
    return (
        <div className={cn('flex min-w-0 flex-1 flex-col items-center justify-center gap-7 p-8 text-center', className)}>
            <Dibujo />
            <div className="grid gap-1.5">
                <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-balance">Elige una conversación para leerla y responder</h2>
                <p className="text-muted-foreground text-sm text-pretty">Las que tienen mensajes sin leer van marcadas en la lista.</p>
            </div>
            <div className="grid w-full max-w-[260px] gap-2">
                <Atajo teclas="Ctrl K" texto="Buscar" />
                <Atajo teclas="Ctrl /" texto="Atajos de teclado" />
            </div>
        </div>
    );
}

export default function Conversaciones({
    filtros,
    conteos,
    porEstado,
    cuantasArchivadas,
    conversaciones,
    siguiente,
    conversacion,
    agentes,
}: BandejaProps) {
    const { auth } = usePage<SharedData>().props;
    useBandejaEnVivo(auth.user.id);
    const hayEspacio = useHayEspacio();
    // Abriendo una conversación desde «Elige una conversación»: el esqueleto al tiro, en vez del vacío.
    const abriendo = useNavegando((ruta) => ruta.startsWith('/conversaciones/'));
    const [fichaOculta, setFichaOculta] = useState(false);
    // El panel de filtros, a la izquierda en pantallas anchas; se recuerda si lo ocultaste.
    const [filtrosAlLado, setFiltrosAlLado] = useState(() => typeof window === 'undefined' || localStorage.getItem('bandeja-filtros') !== '0');
    const alternarFiltros = () =>
        setFiltrosAlLado((v) => {
            localStorage.setItem('bandeja-filtros', v ? '0' : '1');
            return !v;
        });
    const [vista, setVista] = useState<'mensajes' | 'ficha'>('mensajes');
    const abierta = conversacion?.id ?? null;
    const fichaAlLado = hayEspacio && !fichaOculta && vista === 'mensajes';

    // Al cambiar de conversación se vuelve a los mensajes.
    const [ultima, setUltima] = useState(abierta);
    if (ultima !== abierta) {
        setUltima(abierta);
        setVista('mensajes');
    }

    return (
        <AppLayout>
            <Head title={conversacion ? conversacion.contacto.nombre : 'Conversaciones'} />
            <HanamiZona className="flex h-full min-h-0">
                {filtrosAlLado && (
                    <PanelFiltros
                        filtros={filtros}
                        porEstado={porEstado}
                        cuantasArchivadas={cuantasArchivadas}
                        abierta={abierta}
                        className="border-border bg-sidebar hidden w-[220px] shrink-0 border-r xl:flex"
                    />
                )}
                <ListaConversaciones
                    cuantasArchivadas={cuantasArchivadas}
                    filtrosAlLado={filtrosAlLado}
                    onAlternarFiltros={alternarFiltros}
                    filtros={filtros}
                    conteos={conteos}
                    conversaciones={conversaciones}
                    siguiente={siguiente}
                    abierta={abierta}
                    className={cn('border-border w-full shrink-0 md:w-[360px] md:border-r', (conversacion || abriendo) && 'hidden md:flex')}
                />
                {conversacion ? (
                    <>
                        <VistaConversacion
                            key={conversacion.id}
                            conversacion={conversacion}
                            agentes={agentes}
                            yo={auth.user.id}
                            volver={conQuery('/conversaciones', queryDe(filtros))}
                            vista={vista}
                            onVista={setVista}
                            fichaAlLado={hayEspacio ? !fichaOculta : null}
                            onAlternarFicha={() => setFichaOculta((o) => !o)}
                            className="flex-1"
                        />
                        {fichaAlLado && (
                            <FichaContacto conversacion={conversacion} agentes={agentes} className="border-border w-[320px] shrink-0 border-l" />
                        )}
                    </>
                ) : abriendo ? (
                    <CargandoConversacion className="flex-1" />
                ) : (
                    <SinElegir className="hidden md:flex" />
                )}
            </HanamiZona>
        </AppLayout>
    );
}
