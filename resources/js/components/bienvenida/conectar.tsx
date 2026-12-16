import { Avatar } from '@/components/bandeja/avatar';
import { ArrowRight01Icon, BubbleChatIcon, InboxIcon, Mail01Icon, Tick02Icon } from '@/lib/iconos';
import { EASE_SALIDA, ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

type Datos = {
    widget: { script: string; empresa: string; clave: string } | null;
    direcciones: { direccion: string; entrada: string }[];
};
export type Conectado = { chat: boolean; correo: boolean };

const xsrf = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '');
const escapar = (texto: string) => texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function Copiar({ texto, etiqueta, alCopiar }: { texto: string; etiqueta: string; alCopiar?: () => void }) {
    const [copiado, setCopiado] = useState(false);
    return (
        <Button
            type="button"
            onClick={async () => {
                await navigator.clipboard.writeText(texto);
                setCopiado(true);
                alCopiar?.();
                window.setTimeout(() => setCopiado(false), 2000);
            }}
            className="bg-success hover:bg-success/90 h-9! gap-1.5 rounded-full! border-0 px-4! text-[13px] font-semibold text-white"
        >
            {copiado && <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.5} className="size-3.5" aria-hidden />}
            {copiado ? 'Copiado' : etiqueta}
        </Button>
    );
}

function Chat({ widget, alCopiar }: { widget: NonNullable<Datos['widget']>; alCopiar: () => void }) {
    const codigo = `<script src="${widget.script}" data-clave="${widget.clave}" data-empresa="${escapar(widget.empresa)}" async></script>`;
    return (
        <div className="grid gap-3">
            <p className="text-muted-foreground text-[13px]">Pega este código antes de &lt;/body&gt; en las páginas donde quieras el chat.</p>
            <pre aria-label="Código para pegar" className="bg-muted rounded-xl p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                {codigo}
            </pre>
            <div className="flex items-center justify-end gap-2">
                <Button
                    render={<a href={`/widget/demo?clave=${widget.clave}`} target="_blank" rel="noreferrer" />}
                    className="text-muted-foreground hover:bg-muted hover:text-foreground h-9! rounded-full! border-0 bg-transparent px-3.5! text-[13px] font-semibold"
                >
                    Ver la demo
                </Button>
                <Copiar texto={codigo} etiqueta="Copiar código" alCopiar={alCopiar} />
            </div>
        </div>
    );
}

function Correo({ direcciones, alAgregar }: { direcciones: Datos['direcciones']; alAgregar: () => Promise<void> }) {
    const [direccion, setDireccion] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    // La ruta de Ajustes responde con una redirección: la tomamos como éxito y volvemos a pedir las casillas.
    const agregar = async () => {
        if (!direccion.includes('@') || enviando) return;
        setEnviando(true);
        setError(null);
        try {
            const r = await fetch('/settings/canales/correo/direcciones', {
                method: 'POST',
                credentials: 'same-origin',
                redirect: 'manual',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': xsrf(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({ direccion }),
            });
            if (r.type !== 'opaqueredirect' && !r.ok) {
                const j = (await r.json().catch(() => null)) as { errors?: Record<string, string[]> } | null;
                throw new Error(Object.values(j?.errors ?? {})[0]?.[0] ?? 'No pudimos agregar la casilla.');
            }
            setDireccion('');
            await alAgregar();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div className="grid gap-3">
            {direcciones.map((d) => (
                <div key={d.direccion} className="bg-success/6 grid gap-2 rounded-xl p-3">
                    <p className="text-[13px]">
                        Reenvía los correos de <b className="font-semibold">{d.direccion}</b> a:
                    </p>
                    <div className="flex items-center gap-2">
                        <code className="border-border min-w-0 flex-1 truncate rounded-lg border bg-white px-2.5 py-2 font-mono text-xs">
                            {d.entrada}
                        </code>
                        <Copiar texto={d.entrada} etiqueta="Copiar" />
                    </div>
                </div>
            ))}
            <div className="grid gap-1.5">
                <span className="text-muted-foreground text-[13px]">
                    {direcciones.length ? 'Agrega otra casilla' : 'La casilla donde te escriben tus clientes'}
                </span>
                <div className="flex gap-2">
                    <Input
                        type="email"
                        aria-label="Casilla de soporte"
                        value={direccion}
                        onChange={(e) => setDireccion(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            void agregar();
                        }}
                        placeholder="hola@tuempresa.cl"
                        className="h-10! flex-1"
                    />
                    <Button
                        type="button"
                        onClick={() => void agregar()}
                        disabled={!direccion.includes('@') || enviando}
                        focusableWhenDisabled
                        className="border-border bg-card hover:bg-muted h-10! rounded-full! border px-4! text-[13px] font-semibold aria-disabled:opacity-50"
                    >
                        Agregar
                    </Button>
                </div>
                {error && <p className="text-danger text-[13px]">{error}</p>}
            </div>
        </div>
    );
}

const OPCIONES: { id: keyof Conectado; nombre: string; detalle: string; icono: IconSvgElement }[] = [
    { id: 'chat', nombre: 'Chat en vivo en tu sitio', detalle: 'Una línea de código', icono: BubbleChatIcon },
    { id: 'correo', nombre: 'Correo de soporte', detalle: 'Reenvías tu casilla a Orbe', icono: Mail01Icon },
];

const OTROS = ['whatsapp', 'instagram', 'facebook', 'telegram'];

/** Pantalla final, a la izquierda: conectar el chat en vivo o el correo. Arriba va el que eligió en «¿Por dónde te contactan?». */
export function ConectarCanal({ canales, conectado, cambiar }: { canales: string[]; conectado: Conectado; cambiar: (c: Conectado) => void }) {
    const quieto = useReducedMotion();
    const [datos, setDatos] = useState<Datos | null>(null);
    const primero = canales.includes('correo') && !canales.includes('web') ? 'correo' : 'chat';
    const [abierto, setAbierto] = useState<keyof Conectado | null>(null);
    const orden = primero === 'correo' ? [...OPCIONES].reverse() : OPCIONES;

    const cargar = async () => {
        const r = await fetch('/bienvenida/canales', { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
        if (r.ok) setDatos((await r.json()) as Datos);
    };
    useEffect(() => {
        void cargar();
    }, []);
    // Las casillas que ya existían cuentan como correo conectado.
    useEffect(() => {
        if (datos?.direcciones.length && !conectado.correo) cambiar({ ...conectado, correo: true });
    }, [datos, conectado, cambiar]);

    return (
        <div className="mt-6">
            <p className="text-muted-foreground mb-3 text-[13px] font-semibold">Elige por dónde empezar</p>
            <div className="grid gap-2.5">
                {orden.map((o) => {
                    const abre = abierto === o.id;
                    return (
                        <div
                            key={o.id}
                            className={cn('border-border rounded-2xl border transition-colors duration-150', abre && 'border-success/40')}
                        >
                            <button
                                type="button"
                                aria-expanded={abre}
                                onClick={() => setAbierto(abre ? null : o.id)}
                                className="flex h-14 w-full items-center gap-3 rounded-2xl px-3.5 text-left"
                            >
                                <span className="bg-success/10 text-success grid size-8 shrink-0 place-items-center rounded-lg">
                                    <HugeiconsIcon icon={o.icono} size={17} className="size-[17px]" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-semibold">{o.nombre}</span>
                                    <span className="text-muted-foreground block text-xs">{o.detalle}</span>
                                </span>
                                {conectado[o.id] && (
                                    <span className="bg-success/10 text-success flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold">
                                        <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={2.5} className="size-[11px]" aria-hidden />
                                        Listo
                                    </span>
                                )}
                                <HugeiconsIcon
                                    icon={ArrowRight01Icon}
                                    size={16}
                                    aria-hidden
                                    className={cn(
                                        'text-muted-foreground size-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
                                        abre && 'rotate-90',
                                    )}
                                />
                            </button>
                            <AnimatePresence initial={false}>
                                {abre && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto', transition: { duration: quieto ? 0 : 0.24, ease: EASE_SALIDA } }}
                                        exit={{ opacity: 0, height: 0, transition: { duration: quieto ? 0 : 0.16, ease: EASE_SALIDA } }}
                                        className="overflow-hidden"
                                    >
                                        <div className="px-3.5 pb-3.5">
                                            {!datos ? (
                                                <div className="bg-muted h-24 animate-pulse rounded-xl" />
                                            ) : o.id === 'chat' && datos.widget ? (
                                                <Chat widget={datos.widget} alCopiar={() => cambiar({ ...conectado, chat: true })} />
                                            ) : (
                                                <Correo direcciones={datos.direcciones} alAgregar={cargar} />
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    );
                })}
            </div>
            <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
                <b className="text-foreground/80 font-semibold">Usa la casilla que tu equipo ya usa con clientes, no una personal.</b> Lo que ya usas
                sigue igual y puedes desconectarlo cuando quieras.
            </p>

            <div className="border-border mt-5 flex flex-col items-center gap-2.5 border-t pt-5 text-center">
                <div className="flex gap-2">
                    {OTROS.map((c) => (
                        <span key={c} className="border-border grid size-7 place-items-center rounded-lg border bg-white">
                            <img src={`/image/canales/${c}.svg`} alt="" className="size-4" />
                        </span>
                    ))}
                </div>
                <p className="text-muted-foreground max-w-[340px] text-xs leading-relaxed">
                    Para WhatsApp, Instagram, Facebook, Telegram y más, ve a{' '}
                    <a href="/settings/canales" target="_blank" rel="noreferrer" className="text-success font-semibold hover:underline">
                        Ajustes de canales
                    </a>
                    .
                </p>
            </div>
        </div>
    );
}

const FILAS = [
    { canal: 'chat' as const, nombre: 'Matías González', texto: '¿Tienen hora el sábado?', semilla: 4 },
    { canal: 'correo' as const, nombre: 'Sofía Pérez', texto: 'Consulta por la cotización', semilla: 9 },
];

/** Pantalla final, a la derecha: la bandeja, que se llena con lo que conecta. */
export function BandejaVista({ conectado }: { conectado: Conectado }) {
    const quieto = useReducedMotion();
    const llegan = FILAS.filter((f) => conectado[f.canal]);

    return (
        <div className="absolute top-16 left-10 w-[620px] rounded-[22px] bg-white/55 p-1.5 shadow-[0_8px_24px_-12px_color-mix(in_oklab,var(--success)_45%,transparent)] ring-1 ring-white/70">
            <div className="grid h-[520px] grid-cols-[330px_1fr] rounded-[17px] bg-white">
                <div className="border-border border-r px-4 pt-5">
                    <div className="flex items-center justify-between">
                        <p className="flex items-center gap-2 text-lg font-bold tracking-[-0.01em]">
                            <HugeiconsIcon icon={InboxIcon} size={20} className="text-success size-5" aria-hidden />
                            Bandeja
                        </p>
                        <span className="flex -space-x-2">
                            {['Camila Rojas', 'Diego Soto', 'Valentina Muñoz'].map((n, i) => (
                                <Avatar key={n} nombre={n} semilla={i * 3 + 2} className="size-7 ring-2 ring-white" />
                            ))}
                        </span>
                    </div>
                    <ul className="mt-5 grid gap-2.5">
                        <AnimatePresence initial={false}>
                            {llegan.map((f) => (
                                <motion.li
                                    key={f.canal}
                                    layout={!quieto}
                                    initial={{ opacity: 0, y: quieto ? 0 : -8 }}
                                    animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                    exit={{ opacity: 0, transition: SE_VA }}
                                    className="bg-success/6 flex items-center gap-2.5 rounded-xl px-3 py-3"
                                >
                                    <Avatar nombre={f.nombre} semilla={f.semilla} className="size-8" />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                                            <HugeiconsIcon
                                                icon={f.canal === 'chat' ? BubbleChatIcon : Mail01Icon}
                                                size={13}
                                                className="text-success size-[13px]"
                                                aria-hidden
                                            />
                                            {f.nombre}
                                        </span>
                                        <span className="text-muted-foreground block truncate text-xs">{f.texto}</span>
                                    </span>
                                </motion.li>
                            ))}
                        </AnimatePresence>
                        {Array.from({ length: 3 - llegan.length }, (_, i) => (
                            <motion.li key={`vacia-${i}`} layout={!quieto} className="bg-muted/50 h-[62px] rounded-xl" />
                        ))}
                    </ul>
                </div>
                <div className="px-4 pt-5">
                    <span className="bg-muted/70 block h-3 w-24 rounded-full" />
                    <span className="bg-muted/50 mt-2 block h-3 w-16 rounded-full" />
                    <div className="border-border mt-6 h-40 rounded-xl border p-3">
                        <span className="bg-muted/60 block size-8 rounded-full" />
                    </div>
                </div>
            </div>
        </div>
    );
}
