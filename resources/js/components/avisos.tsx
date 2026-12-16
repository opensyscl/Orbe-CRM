import { aviso, DURACION, leerAvisos, suscribir, type Aviso, type EstadoAviso } from '@/lib/aviso';
import { Alert02Icon, ArrowRight01Icon, Cancel01Icon, InformationCircleIcon, Loading03Icon, Tick02Icon } from '@/lib/iconos';
import { type SharedData } from '@/types';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { router } from '@inertiajs/react';
import { AnimatePresence, motion, type Transition } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

/** Alto de la pastilla y radio de las esquinas. El desenfoque del filtro sale del radio. */
const ALTO = 40;
const RADIO = 18;
const DESENFOQUE = RADIO * 0.5;
/** Resorte con un rebote corto: la pastilla se estira como líquido y se asienta. */
const RESORTE: Transition = { type: 'spring', bounce: 0.25, duration: 0.6 };
const SIN_REBOTE: Transition = { type: 'spring', bounce: 0, duration: 0.45 };

const ICONO: Record<EstadoAviso, IconSvgElement> = {
    exito: Tick02Icon,
    error: Cancel01Icon,
    atencion: Alert02Icon,
    info: InformationCircleIcon,
    cargando: Loading03Icon,
    accion: ArrowRight01Icon,
};

function useAncho() {
    const medir = () => Math.min(320, window.innerWidth - 24);
    const [ancho, setAncho] = useState(medir);
    useEffect(() => {
        const alCambiar = () => setAncho(medir());
        window.addEventListener('resize', alCambiar);
        return () => window.removeEventListener('resize', alCambiar);
    }, []);
    return ancho;
}

/** Mide un elemento en vivo (ancho o alto de su contenido). */
function useMedida(ref: React.RefObject<HTMLElement | null>, eje: 'ancho' | 'alto', clave: unknown) {
    const [medida, setMedida] = useState(0);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const medir = () => setMedida(eje === 'ancho' ? el.offsetWidth : el.scrollHeight);
        medir();
        const ro = new ResizeObserver(medir);
        ro.observe(el);
        return () => ro.disconnect();
    }, [ref, eje, clave]);
    return medida;
}

/** El filtro «gooey»: desenfoca y vuelve a cortar el alfa, así la pastilla y el cuerpo se funden en una sola forma. */
function FiltroLiquido({ id }: { id: string }) {
    return (
        <defs>
            <filter id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
                <feGaussianBlur in="SourceGraphic" stdDeviation={DESENFOQUE} result="borroso" />
                <feColorMatrix in="borroso" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10" result="liquido" />
                <feComposite in="SourceGraphic" in2="liquido" operator="atop" />
            </filter>
        </defs>
    );
}

function Isla({ aviso: a, ancho }: { aviso: Aviso; ancho: number }) {
    const conCuerpo = Boolean(a.descripcion || a.accion);
    const cargando = a.estado === 'cargando';
    const duracion = a.duracion === undefined ? DURACION : a.duracion;

    const [abierto, setAbierto] = useState(false);
    const [encima, setEncima] = useState(false);
    const tocado = useRef(false);

    const refCabeza = useRef<HTMLDivElement>(null);
    const refCuerpo = useRef<HTMLDivElement>(null);
    const anchoCabeza = useMedida(refCabeza, 'ancho', a.version);
    const altoCuerpo = useMedida(refCuerpo, 'alto', a.version);

    const abre = conCuerpo && !cargando && (abierto || encima);
    // Abierta, la pastilla se estira a todo el ancho: queda una sola tarjeta, sin cuello entre título y cuerpo.
    const anchoPildora = abre ? ancho : Math.min(ancho, Math.max(ALTO, anchoCabeza));
    const xPildora = (ancho - anchoPildora) / 2;
    const altoTotal = ALTO + altoCuerpo;

    // Piloto automático: se abre al tiro y se recoge 2 s antes de irse. Cada versión (cargando → listo) parte de nuevo.
    useEffect(() => {
        tocado.current = false;
        if (!conCuerpo || cargando) return setAbierto(false);
        const abrir = window.setTimeout(() => setAbierto(true), 150);
        const recoger = duracion ? window.setTimeout(() => setAbierto(false), Math.max(duracion - 2000, 1500)) : undefined;
        return () => {
            window.clearTimeout(abrir);
            window.clearTimeout(recoger);
        };
    }, [a.version, conCuerpo, cargando, duracion]);

    // Con el puntero encima no se va; al salir, le quedan 2,5 s.
    useEffect(() => {
        if (encima || duracion === null) return;
        const irse = window.setTimeout(() => aviso.cerrar(a.id), tocado.current ? 2500 : duracion);
        return () => window.clearTimeout(irse);
    }, [a.id, a.version, encima, duracion]);

    const filtro = `liquido-${a.id}`;

    return (
        <motion.div
            layout="position"
            role={a.estado === 'error' ? 'alert' : 'status'}
            aria-live={a.estado === 'error' ? 'assertive' : 'polite'}
            aria-atomic
            data-aviso-estado={a.estado}
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1, height: abre ? altoTotal : ALTO }}
            exit={{ opacity: 0, y: -10, scale: 0.94, transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] } }}
            transition={RESORTE}
            // Deslizar hacia arriba lo despacha.
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.5, bottom: 0.08 }}
            onDragEnd={(_, info) => (info.offset.y < -24 || info.velocity.y < -400) && aviso.cerrar(a.id)}
            onMouseEnter={() => setEncima(true)}
            onMouseLeave={() => {
                tocado.current = true;
                setEncima(false);
                setAbierto(false);
            }}
            className="aviso pointer-events-none relative shrink-0 touch-none select-none"
            style={{ width: ancho }}
        >
            <svg
                aria-hidden
                width={ancho}
                height={altoTotal}
                viewBox={`0 0 ${ancho} ${altoTotal}`}
                className="absolute inset-x-0 top-0 overflow-visible"
            >
                <FiltroLiquido id={filtro} />
                <g filter={`url(#${filtro})`} className="fill-(--aviso-fondo)">
                    <motion.rect
                        rx={RADIO}
                        ry={RADIO}
                        y={0}
                        height={ALTO}
                        initial={false}
                        animate={{ x: xPildora, width: anchoPildora }}
                        transition={RESORTE}
                    />
                    <motion.rect
                        rx={RADIO}
                        ry={RADIO}
                        x={0}
                        width={ancho}
                        initial={false}
                        // Abierto cubre también la pastilla: si sólo se tocaran, el filtro dejaría una muesca en la unión.
                        animate={{ y: abre ? 0 : ALTO, height: abre ? altoTotal : 0, opacity: abre ? 1 : 0 }}
                        transition={abre ? RESORTE : SIN_REBOTE}
                    />
                </g>
            </svg>

            {/* La pastilla: ícono y título. Al cambiar de estado, el título viejo se va hacia arriba y entra el nuevo. */}
            <div className="absolute inset-x-0 top-0 flex h-10 justify-center">
                <div ref={refCabeza} className="pointer-events-auto relative flex w-max items-center">
                    <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                            key={`${a.estado}-${a.titulo}`}
                            initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
                            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                            exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
                            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                            className="flex min-w-0 items-center gap-2 py-2 pr-3.5 pl-2"
                        >
                            <span className="aviso-insignia grid size-6 shrink-0 place-items-center rounded-full">
                                <HugeiconsIcon
                                    icon={ICONO[a.estado]}
                                    size={14}
                                    strokeWidth={2}
                                    aria-hidden
                                    className={cargando ? 'size-3.5 animate-spin' : 'size-3.5'}
                                />
                            </span>
                            <span className="aviso-titulo truncate text-[13px] font-semibold" style={{ maxWidth: ancho - 56 }}>
                                {a.titulo}
                            </span>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            {/* El cuerpo: descripción y acciones. Aparece cuando la forma termina de estirarse. */}
            {conCuerpo && (
                <motion.div
                    ref={refCuerpo}
                    initial={false}
                    animate={{ opacity: abre ? 1 : 0, y: abre ? 0 : -4, scale: abre ? 1 : 0.97 }}
                    transition={abre ? { ...RESORTE, delay: 0.06 } : { duration: 0.12 }}
                    className="absolute inset-x-0 grid origin-top justify-items-center gap-3 px-5 pt-1 pb-3.5 text-center"
                    style={{ top: ALTO, pointerEvents: abre ? 'auto' : 'none' }}
                    aria-hidden={!abre}
                >
                    {a.descripcion && <div className="aviso-descripcion text-[13px] leading-snug text-balance">{a.descripcion}</div>}
                    <div className="flex items-center justify-center gap-1.5">
                        {a.accion && (
                            <button
                                type="button"
                                tabIndex={abre ? 0 : -1}
                                onClick={() => {
                                    a.accion?.alHacer();
                                    aviso.cerrar(a.id);
                                }}
                                className="aviso-boton inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-semibold transition-[scale] duration-150 active:scale-[0.97]"
                            >
                                {a.accion.texto}
                            </button>
                        )}
                        <button
                            type="button"
                            tabIndex={abre ? 0 : -1}
                            onClick={() => aviso.cerrar(a.id)}
                            className="aviso-cerrar inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-semibold transition-[scale,background-color] duration-150 active:scale-[0.97]"
                        >
                            {a.accion ? 'Ahora no' : 'Entendido'}
                        </button>
                    </div>
                </motion.div>
            )}
        </motion.div>
    );
}

/**
 * Los mensajes de `->with('estado', …)` del servidor llegan como aviso de éxito; `->with('aviso', [estado, titulo,
 * descripcion])` elige el tono y trae el detalle.
 */
function useMensajesDelServidor() {
    useEffect(() => {
        // Una recarga parcial (`only`) mezcla sus props con las de antes: traería de nuevo el último mensaje.
        let parcial = false;
        const alPartir = router.on('start', (e) => {
            parcial = e.detail.visit.only.length > 0;
        });
        const alLlegar = router.on('success', (e) => {
            const flash = (e.detail.page.props as unknown as Partial<SharedData>).flash;
            if (parcial || !flash) return;
            if (flash.aviso) aviso[flash.aviso.estado]({ titulo: flash.aviso.titulo, descripcion: flash.aviso.descripcion });
            else if (flash.estado) aviso.exito({ titulo: flash.estado });
        });
        return () => {
            alPartir();
            alLlegar();
        };
    }, []);
}

/** Los avisos de la app: una isla arriba al centro que se estira para mostrar el detalle. Va una sola vez, en app.tsx. */
export function Avisos() {
    const avisos = useSyncExternalStore(suscribir, leerAvisos);
    const ancho = useAncho();
    useMensajesDelServidor();

    return (
        <section
            aria-label="Avisos"
            className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-100 flex flex-col items-center gap-2"
        >
            <AnimatePresence initial={false}>
                {[...avisos].reverse().map((a) => (
                    <Isla key={a.id} aviso={a} ancho={ancho} />
                ))}
            </AnimatePresence>
        </section>
    );
}
