import { Avatar } from '@/components/bandeja/avatar';
import { BandejaVista, type Conectado, ConectarCanal } from '@/components/bienvenida/conectar';
import { ElegirEtapas, type Embudo, embudoListo, etapasDe, recomendadas, Tablero } from '@/components/bienvenida/embudo';
import { Pixeles } from '@/components/landing/piezas';
import { SimboloOrbe } from '@/components/marca-orbe';
import { ArrowRight01Icon, Call02Icon, Globe02Icon, Mail01Icon, MoreHorizontalIcon, Tick02Icon } from '@/lib/iconos';
import { EASE_SALIDA, ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Radio, RadioGroup } from '@hanami/ui/radio';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { router } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { type ReactNode, useState } from 'react';

type Respuestas = { equipo: string; rubro: string; tamano: string; canales: string[]; herramienta: string };
type Opcion = { valor: string; texto: string };
type Campo = { id: keyof Respuestas; pregunta?: string; opciones: Opcion[]; varias?: boolean };
type Pantalla = { titulo: string; texto?: string; campos: Campo[]; dibujo: 'espacio' | 'canales' | 'embudo' | 'conectar' };

/** Las pantallas del paso. Los valores son los de `BienvenidaController::PERFIL`. */
const PANTALLAS: Pantalla[] = [
    {
        titulo: 'Empecemos por tu equipo',
        texto: '¿Quiénes van a usar Orbe principalmente? Así ordenamos la bandeja y el agente para ellos.',
        dibujo: 'espacio',
        campos: [
            {
                id: 'equipo',
                opciones: [
                    { valor: 'ventas', texto: 'Ventas' },
                    { valor: 'atencion', texto: 'Atención al cliente' },
                    { valor: 'reservas', texto: 'Reservas y agenda' },
                    { valor: 'marketing', texto: 'Marketing' },
                    { valor: 'toda', texto: 'Toda la empresa' },
                    { valor: 'otro', texto: 'Otro' },
                ],
            },
        ],
    },
    {
        titulo: '¿A qué se dedica tu negocio?',
        texto: 'Con esto tu agente IA parte hablando como alguien de tu rubro.',
        dibujo: 'espacio',
        campos: [
            {
                id: 'rubro',
                opciones: [
                    { valor: 'inmobiliaria', texto: 'Inmobiliaria' },
                    { valor: 'turismo', texto: 'Turismo y arriendos' },
                    { valor: 'salud', texto: 'Salud y estética' },
                    { valor: 'educacion', texto: 'Educación' },
                    { valor: 'retail', texto: 'Retail y e-commerce' },
                    { valor: 'gastronomia', texto: 'Restaurantes y eventos' },
                    { valor: 'servicios', texto: 'Servicios profesionales' },
                    { valor: 'otro', texto: 'Otro' },
                ],
            },
        ],
    },
    {
        titulo: '¿Cuántas personas atienden clientes?',
        texto: 'Contando a quienes responden mensajes, venden o agendan.',
        dibujo: 'espacio',
        campos: [
            {
                id: 'tamano',
                opciones: [
                    { valor: '1', texto: 'Solo yo' },
                    { valor: '2-5', texto: '2 a 5' },
                    { valor: '6-20', texto: '6 a 20' },
                    { valor: '21-50', texto: '21 a 50' },
                    { valor: '50+', texto: 'Más de 50' },
                ],
            },
        ],
    },
    {
        titulo: 'Tus canales y herramientas',
        dibujo: 'canales',
        campos: [
            {
                id: 'canales',
                pregunta: '¿Por dónde te contactan hoy tus clientes?',
                varias: true,
                opciones: [
                    { valor: 'whatsapp', texto: 'WhatsApp' },
                    { valor: 'instagram', texto: 'Instagram' },
                    { valor: 'web', texto: 'Sitio web' },
                    { valor: 'correo', texto: 'Correo' },
                    { valor: 'facebook', texto: 'Facebook' },
                    { valor: 'telefono', texto: 'Teléfono' },
                    { valor: 'otro', texto: 'Otro' },
                ],
            },
            {
                id: 'herramienta',
                pregunta: '¿Usan hoy alguna herramienta para atender a sus clientes?',
                opciones: [
                    { valor: 'si', texto: 'Sí' },
                    { valor: 'no', texto: 'No' },
                ],
            },
        ],
    },
];

/** La última pantalla, sólo si el plan incluye Ventas. */
const EMBUDO: Pantalla = {
    titulo: 'Arma tu embudo de ventas',
    texto: 'Cada conversación que se vuelve oportunidad avanza por estas etapas hasta que la ganas o la pierdes.',
    dibujo: 'embudo',
    campos: [],
};

/** La última: conectar el primer canal. */
const CONECTAR: Pantalla = {
    titulo: 'Conecta tu primer canal',
    texto: 'Los mensajes empiezan a llegar a tu bandeja y tu agente IA los contesta con lo que sabe de tu negocio.',
    dibujo: 'conectar',
    campos: [],
};

const CAMPOS = PANTALLAS.flatMap((p) => p.campos);
const texto = (id: keyof Respuestas, valor: string) => CAMPOS.find((c) => c.id === id)?.opciones.find((o) => o.valor === valor)?.texto;
const respondido = (r: Respuestas, id: keyof Respuestas) => (Array.isArray(r[id]) ? r[id].length > 0 : r[id] !== '');

function IconoCanal({ canal, className }: { canal: string; className?: string }) {
    const hugeicon: Record<string, IconSvgElement> = { web: Globe02Icon, correo: Mail01Icon, telefono: Call02Icon, otro: MoreHorizontalIcon };
    if (hugeicon[canal]) return <HugeiconsIcon icon={hugeicon[canal]} size={16} className={cn('text-success size-4', className)} aria-hidden />;
    return <img src={`/image/canales/${canal}.svg`} alt="" className={cn('size-4', className)} />;
}

const marco = 'rounded-[20px] bg-white/55 p-1.5 shadow-[0_8px_24px_-12px_color-mix(in_oklab,var(--success)_45%,transparent)] ring-1 ring-white/70';

/** Cuántas caras muestra la tarjeta según el tamaño del equipo. */
const CARAS: Record<string, number> = { '1': 1, '2-5': 3, '6-20': 4, '21-50': 5, '50+': 5 };
const PERSONAS = ['Camila Rojas', 'Diego Soto', 'Valentina Muñoz', 'Benjamín Díaz', 'Antonia Silva'];

/** Pantallas 1 a 3: el espacio de trabajo que se arma con cada respuesta. */
function Espacio({ r }: { r: Respuestas }) {
    const quieto = useReducedMotion();
    const caras = r.tamano ? CARAS[r.tamano] : 3;
    const aparece = {
        initial: { opacity: 0, y: quieto ? 0 : 6 },
        animate: { opacity: 1, y: 0, transition: ENTRA },
        exit: { opacity: 0, transition: SE_VA },
    };

    return (
        <div className={cn(marco, '-mt-16 w-[300px]')}>
            <div className="rounded-[15px] bg-white px-5 pt-5 pb-4">
                <div className="flex h-10 items-center -space-x-2.5">
                    <AnimatePresence initial={false}>
                        {PERSONAS.slice(0, caras).map((nombre, i) => (
                            <motion.span
                                key={nombre}
                                initial={{ opacity: 0, scale: quieto ? 1 : 0.9 }}
                                animate={{ opacity: 1, scale: 1, transition: { duration: 0.24, ease: EASE_SALIDA, delay: quieto ? 0 : i * 0.04 } }}
                                exit={{ opacity: 0, scale: quieto ? 1 : 0.9, transition: SE_VA }}
                                className="rounded-full ring-3 ring-white"
                            >
                                <Avatar nombre={nombre} semilla={i * 3 + 2} className="size-10" />
                            </motion.span>
                        ))}
                    </AnimatePresence>
                    {r.tamano === '50+' && (
                        <span className="bg-success/10 text-success relative grid size-10 place-items-center rounded-full text-xs font-bold ring-3 ring-white">
                            +45
                        </span>
                    )}
                </div>

                <p className="mt-4 text-xs font-medium text-[color-mix(in_oklab,var(--foreground)_55%,transparent)]">Tu espacio en Orbe</p>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.p key={r.equipo || 'vacio'} {...aparece} className="mt-0.5 text-[22px] leading-tight font-bold tracking-[-0.02em]">
                        {r.equipo ? (r.equipo === 'toda' ? 'Toda la empresa' : `Equipo de ${texto('equipo', r.equipo)}`) : 'Tu equipo'}
                    </motion.p>
                </AnimatePresence>

                <div className="border-border mt-4 grid gap-2.5 border-t pt-4 text-[13px]">
                    <Fila etiqueta="Rubro">{r.rubro && <motion.span {...aparece}>{texto('rubro', r.rubro)}</motion.span>}</Fila>
                    <Fila etiqueta="Personas">{r.tamano && <motion.span {...aparece}>{texto('tamano', r.tamano)}</motion.span>}</Fila>
                </div>
            </div>
        </div>
    );
}

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
    return (
        <div className="flex h-6 items-center justify-between gap-3">
            <span className="text-muted-foreground">{etiqueta}</span>
            <span className="font-semibold">{children || <span className="bg-muted block h-2 w-16 rounded-full" />}</span>
        </div>
    );
}

const CONVERSACIONES = [
    { canal: 'whatsapp', nombre: 'Catalina Reyes', linea: 'w-28' },
    { canal: 'instagram', nombre: 'Tomás Herrera', linea: 'w-36' },
    { canal: 'web', nombre: 'Matías González', linea: 'w-24' },
    { canal: 'correo', nombre: 'Sofía Pérez', linea: 'w-32' },
    { canal: 'facebook', nombre: 'Ignacio Vera', linea: 'w-28' },
    { canal: 'telefono', nombre: 'Fernanda Castro', linea: 'w-20' },
];

/** Pantalla 4: una conversación por canal; las de los canales elegidos se encienden. */
function Canales({ r }: { r: Respuestas }) {
    const quieto = useReducedMotion();
    const ninguno = r.canales.length === 0;

    return (
        <ul className="grid w-[320px] gap-2.5">
            {CONVERSACIONES.map((c, i) => {
                const elegido = r.canales.includes(c.canal);
                return (
                    <motion.li
                        key={c.canal}
                        initial={{ opacity: 0, y: quieto ? 0 : 10 }}
                        animate={{
                            opacity: elegido ? 1 : ninguno ? 0.7 : 0.4,
                            y: 0,
                            scale: elegido && !quieto ? 1.02 : 1,
                            transition: { duration: 0.3, ease: EASE_SALIDA, delay: quieto ? 0 : i * 0.04 },
                        }}
                        className={cn(marco, 'rounded-2xl p-1')}
                    >
                        <div className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5">
                            <IconoCanal canal={c.canal} />
                            <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold">{c.nombre}</span>
                                <span className={cn('bg-muted mt-1.5 block h-1.5 rounded-full', c.linea)} />
                            </span>
                            {elegido && (
                                <motion.span
                                    initial={{ opacity: 0, scale: quieto ? 1 : 0.9 }}
                                    animate={{ opacity: 1, scale: 1, transition: ENTRA }}
                                    className="bg-success/10 text-success rounded-md px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                                >
                                    En tu bandeja
                                </motion.span>
                            )}
                        </div>
                    </motion.li>
                );
            })}
        </ul>
    );
}

const chip =
    'flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 text-sm font-medium transition-[border-color,background-color] duration-150 hover:border-foreground/25 has-data-checked:border-success has-data-checked:bg-success/6 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring';

/** Las opciones de una pregunta: casillas si se puede elegir varias, radios si es una sola. */
function Opciones({ campo, r, cambiar }: { campo: Campo; r: Respuestas; cambiar: (id: keyof Respuestas, valor: string | string[]) => void }) {
    const nombre = campo.pregunta;
    if (campo.varias) {
        const marcados = r[campo.id] as string[];
        return (
            <div role="group" aria-label={nombre} className="flex flex-wrap gap-2.5">
                {campo.opciones.map((o) => (
                    <label key={o.valor} className={chip}>
                        <Checkbox
                            checked={marcados.includes(o.valor)}
                            onCheckedChange={(m) => cambiar(campo.id, m === true ? [...marcados, o.valor] : marcados.filter((x) => x !== o.valor))}
                            className="border-input data-checked:border-success data-checked:bg-success grid size-[18px]! min-w-0! shrink-0 place-items-center rounded-[5px]! border p-0! text-white"
                        >
                            <CheckboxIndicator>
                                <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                            </CheckboxIndicator>
                        </Checkbox>
                        <IconoCanal canal={o.valor} />
                        {o.texto}
                    </label>
                ))}
            </div>
        );
    }

    return (
        <RadioGroup
            aria-label={nombre}
            value={r[campo.id] as string}
            onValueChange={(v) => cambiar(campo.id, String(v))}
            className="flex! flex-row! flex-wrap gap-2.5"
        >
            {campo.opciones.map((o) => (
                <label key={o.valor} className={cn(chip, campo.opciones.length === 2 && 'min-w-20')}>
                    <Radio
                        value={o.valor}
                        className="border-input data-checked:border-success relative size-[18px]! min-w-0! shrink-0 rounded-full! border p-0! transition-[border-width,border-color] duration-150 after:hidden data-checked:border-[5px]"
                    />
                    {o.texto}
                </label>
            ))}
        </RadioGroup>
    );
}

const boton = 'h-10! rounded-full! px-4! text-sm font-semibold transition-[background-color,opacity,transform] duration-150 active:scale-[0.97]';

/** Paso 1: preguntas cortas sobre el negocio, una pantalla a la vez, y el embudo de ventas si el plan lo trae. Todo se puede omitir. */
export function PasoPerfil({ alSeguir, conEmbudo }: { alSeguir: () => void; conEmbudo: boolean }) {
    const quieto = useReducedMotion();
    const [n, setN] = useState(0);
    const [atras, setAtras] = useState(false);
    const [r, setR] = useState<Respuestas>({ equipo: '', rubro: '', tamano: '', canales: [], herramienta: '' });
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [embudo, setEmbudo] = useState<Embudo>({ modo: 'recomendadas', propias: [] });
    const [conectado, setConectado] = useState<Conectado>({ chat: false, correo: false });

    const pantallas = conEmbudo ? [...PANTALLAS, EMBUDO, CONECTAR] : [...PANTALLAS, CONECTAR];
    const p = pantallas[n];
    const enEmbudo = p.dibujo === 'embudo';
    const enConectar = p.dibujo === 'conectar';
    const lista = enConectar ? conectado.chat || conectado.correo : enEmbudo ? embudoListo(embudo) : p.campos.every((c) => respondido(r, c.id));
    const ultima = n === pantallas.length - 1;
    const ultimaPregunta = n === PANTALLAS.length - 1;

    const ir = (a: number) => {
        setAtras(a < n);
        setN(a);
    };
    const cambiar = (id: keyof Respuestas, valor: string | string[]) => {
        setR((x) => ({ ...x, [id]: valor }));
        setError(null);
    };
    const guardar = (url: string, datos: Record<string, string | string[]>, despues: () => void) =>
        router.post(url, datos, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setGuardando(true),
            onFinish: () => setGuardando(false),
            onError: (e) => setError(Object.values(e)[0] ?? 'No pudimos guardar tus respuestas.'),
            onSuccess: despues,
        });
    // Al terminar las preguntas se guardan; después viene el embudo, si está.
    const tras = ultima ? alSeguir : () => ir(n + 1);
    const avanzar = () => {
        if (enConectar) return alSeguir();
        if (enEmbudo) return guardar('/bienvenida/etapas', { etapas: etapasDe(embudo, r.rubro) }, tras);
        if (!ultimaPregunta) return ir(n + 1);
        guardar('/bienvenida/perfil', r, tras);
    };
    // Omitir deja en blanco lo de esta pantalla, aunque se haya marcado algo. En el embudo, deja las etapas como están.
    const omitir = () => {
        if (enConectar || enEmbudo) return tras();
        const limpio = { ...r, ...Object.fromEntries(p.campos.map((c) => [c.id, c.varias ? [] : ''])) };
        setR(limpio);
        if (!ultimaPregunta) return ir(n + 1);
        guardar('/bienvenida/perfil', limpio, tras);
    };
    const cambiarEmbudo = (e: Embudo) => {
        // La primera vez que elige armar las suyas, parte de las recomendadas.
        setEmbudo(e.modo === 'propias' && e.propias.length === 0 ? { ...e, propias: [...recomendadas(r.rubro)] } : e);
        setError(null);
    };

    const desliza = quieto ? 0 : 16;

    return (
        <div className="grid h-[min(600px,calc(100dvh-32px))] md:grid-cols-[minmax(0,1fr)_440px]">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    if (lista) avanzar();
                }}
                className="flex min-h-0 flex-col px-8 pt-8 pb-7 sm:px-10"
            >
                <SimboloOrbe className="size-6 shrink-0" />

                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={n}
                        initial={{ opacity: 0, x: atras ? -desliza : desliza }}
                        animate={{ opacity: 1, x: 0, transition: ENTRA }}
                        exit={{ opacity: 0, transition: SE_VA }}
                        className="-mx-1 mt-10 min-h-0 overflow-x-hidden overflow-y-auto px-1 pb-1"
                    >
                        <DialogTitle className="text-[28px] leading-tight font-bold tracking-[-0.02em] text-balance">{p.titulo}</DialogTitle>
                        {p.texto && (
                            <DialogDescription className="text-muted-foreground mt-2 max-w-[440px] text-[15px] leading-relaxed text-pretty">
                                {p.texto}
                            </DialogDescription>
                        )}

                        {p.campos.map((c) => (
                            <div key={c.id} className="mt-7">
                                {c.pregunta && <p className="text-muted-foreground mb-3 text-[13px] font-semibold">{c.pregunta}</p>}
                                <Opciones campo={c} r={r} cambiar={cambiar} />
                            </div>
                        ))}
                        {enConectar && <ConectarCanal canales={r.canales} conectado={conectado} cambiar={setConectado} />}
                        {enEmbudo && <ElegirEtapas embudo={embudo} rubro={r.rubro} rubroTexto={texto('rubro', r.rubro)} cambiar={cambiarEmbudo} />}
                        {error && <p className="text-danger mt-4 text-sm">{error}</p>}
                    </motion.div>
                </AnimatePresence>

                <div className="mt-auto flex items-center justify-between gap-4 pt-8">
                    <p className="text-muted-foreground text-sm whitespace-nowrap tabular-nums">
                        <span className="text-foreground font-semibold">{n + 1}</span> de {pantallas.length}
                    </p>
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            onClick={omitir}
                            disabled={guardando}
                            className={cn(boton, 'text-muted-foreground hover:bg-muted hover:text-foreground border-0 bg-transparent')}
                        >
                            {enEmbudo || enConectar ? 'Configurar después' : 'Omitir'}
                        </Button>
                        {n > 0 && (
                            <Button
                                type="button"
                                onClick={() => ir(n - 1)}
                                className={cn(boton, 'border-border bg-card hover:bg-muted text-foreground border')}
                            >
                                Anterior
                            </Button>
                        )}
                        <Button
                            type="submit"
                            disabled={!lista || guardando}
                            focusableWhenDisabled
                            className={cn(boton, 'bg-success hover:bg-success/90 ml-1 gap-1.5 border-0 px-5! text-white aria-disabled:opacity-40')}
                        >
                            {ultima ? 'Continuar' : 'Siguiente'}
                            <HugeiconsIcon icon={ArrowRight01Icon} size={16} className="size-4" aria-hidden />
                        </Button>
                    </div>
                </div>
            </form>

            <div aria-hidden className="bg-success/10 relative hidden place-items-center overflow-hidden md:grid">
                <Pixeles
                    columnas={44}
                    filas={10}
                    hacia="abajo"
                    semilla={41}
                    recortar
                    animar
                    className="text-success/70 absolute inset-x-0 bottom-0 h-[200px] w-full"
                />
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={p.dibujo}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: ENTRA }}
                        exit={{ opacity: 0, transition: SE_VA }}
                        className={p.dibujo === 'embudo' || p.dibujo === 'conectar' ? 'absolute inset-0' : 'relative'}
                    >
                        {p.dibujo === 'espacio' && <Espacio r={r} />}
                        {p.dibujo === 'canales' && <Canales r={r} />}
                        {p.dibujo === 'conectar' && <BandejaVista conectado={conectado} />}
                        {p.dibujo === 'embudo' && <Tablero etapas={etapasDe(embudo, r.rubro)} />}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
