import { pedir, type Preparado } from '@/components/bienvenida/pedir';
import { Cancel01Icon } from '@/lib/iconos';
import { ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon } from '@hugeicons/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';

type Mensaje = { autor: 'cliente' | 'agente' | 'aviso'; cuerpo: string };

const SALUDO = '¡Hola! ¿En qué te puedo ayudar hoy?';
const TONOS = [
    { value: 'cercano', label: 'Cercano, tuteando' },
    { value: 'formal', label: 'Formal, de usted' },
    { value: 'breve', label: 'Breve y directo' },
];
const SIN_IA = 'Tu agente todavía no tiene la IA conectada (falta ANTHROPIC_API_KEY en el servidor), así que no puede contestar.';
const boton = 'h-10! rounded-full! px-5! text-sm font-semibold';

function Burbuja({ m }: { m: Mensaje }) {
    if (m.autor === 'aviso') return <p className="text-muted-foreground mx-auto max-w-[90%] text-center text-xs text-pretty">{m.cuerpo}</p>;
    const cliente = m.autor === 'cliente';
    return (
        <p
            className={cn(
                'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm break-words whitespace-pre-wrap',
                cliente ? 'bg-primary text-primary-foreground self-end rounded-br-md' : 'border-border bg-card self-start rounded-bl-md border',
            )}
        >
            {m.cuerpo}
        </p>
    );
}

/** Paso 3: el dueño le escribe al agente como si fuera un cliente y ve cómo contesta. */
export function PasoAgente({ preparado, alTerminar, terminando }: { preparado: Preparado; alTerminar: () => void; terminando: boolean }) {
    const nombre = `Agente IA de ${preparado.nombre ?? 'tu negocio'}`;
    const [mensajes, setMensajes] = useState<Mensaje[]>([]);
    const [texto, setTexto] = useState('');
    const [pensando, setPensando] = useState(false);
    const [ajustes, setAjustes] = useState(false);
    const [tono, setTono] = useState(preparado.tono);
    const caja = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const el = caja.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [mensajes.length, pensando]);

    const preguntar = async (pregunta: string) => {
        const cuerpo = pregunta.trim();
        if (!cuerpo || pensando) return;
        const conversacion = [...mensajes, { autor: 'cliente' as const, cuerpo }];
        setMensajes(conversacion);
        setTexto('');
        setPensando(true);
        try {
            const r = await pedir<{ respuesta: string | null; motivo: 'sin_ia' | 'error' | null }>('/bienvenida/agente', {
                mensajes: [{ autor: 'agente', cuerpo: SALUDO }, ...conversacion].filter((m) => m.autor !== 'aviso'),
            });
            const nuevo: Mensaje = r.respuesta
                ? { autor: 'agente', cuerpo: r.respuesta }
                : { autor: 'aviso', cuerpo: r.motivo === 'sin_ia' ? SIN_IA : 'El agente no pudo contestar. Inténtalo de nuevo.' };
            setMensajes((l) => [...l, nuevo]);
        } catch (e) {
            setMensajes((l) => [...l, { autor: 'aviso', cuerpo: (e as Error).message }]);
        } finally {
            setPensando(false);
        }
    };

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        void preguntar(texto);
    };

    const cambiarTono = (valor: string | null) => {
        if (!valor) return;
        setTono(valor);
        void pedir('/bienvenida/tono', { tono: valor }).catch(() => undefined);
    };

    const sinPreguntas = !mensajes.some((m) => m.autor === 'cliente');

    return (
        <div className="flex h-[min(660px,calc(100dvh-48px))] flex-col">
            <header className="relative grid gap-1 px-7 pt-6 pb-5">
                <DialogTitle className="pr-8 text-[22px] leading-tight font-semibold tracking-tight text-balance">{nombre}</DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm">Hazle una pregunta como si fueras un cliente.</DialogDescription>
                <Button
                    aria-label="Cerrar y terminar la bienvenida"
                    onClick={alTerminar}
                    disabled={terminando}
                    className="text-muted-foreground hover:bg-muted! hover:text-foreground absolute! top-4 right-4 grid! size-8! place-items-center rounded-full! border-0! bg-transparent! p-0! shadow-none!"
                >
                    <HugeiconsIcon icon={Cancel01Icon} size={16} className="size-4" aria-hidden />
                </Button>
            </header>

            <div ref={caja} className="bg-muted/60 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-5">
                <div className="flex items-start gap-3">
                    <img src="/logo.svg" alt="" className="size-8 shrink-0 rounded-full" />
                    <div className="grid min-w-0 gap-1.5">
                        <span className="text-muted-foreground text-xs">{nombre}</span>
                        <Burbuja m={{ autor: 'agente', cuerpo: SALUDO }} />
                    </div>
                </div>
                <ol aria-label="Conversación de prueba" className="flex flex-col gap-3 pl-11">
                    {mensajes.map((m, i) => (
                        <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: ENTRA }} className="flex flex-col">
                            <Burbuja m={m} />
                        </motion.li>
                    ))}
                    {pensando && (
                        <li
                            aria-label="El agente está escribiendo"
                            className="border-border bg-card flex w-fit gap-1 rounded-2xl rounded-bl-md border px-3.5 py-3"
                        >
                            {[0, 1, 2].map((i) => (
                                <span
                                    key={i}
                                    className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full"
                                    style={{ animationDelay: `${i * 120}ms` }}
                                />
                            ))}
                        </li>
                    )}
                </ol>

                <AnimatePresence initial={false}>
                    {sinPreguntas && (
                        <motion.div
                            exit={{ opacity: 0, y: 4, transition: SE_VA }}
                            className="mt-auto flex flex-col items-end gap-2 pt-4"
                            aria-label="Preguntas de ejemplo"
                            role="group"
                        >
                            {preparado.sugerencias.map((s) => (
                                <Button
                                    key={s}
                                    onClick={() => void preguntar(s)}
                                    className="border-border bg-card! hover:bg-card/70! h-auto! rounded-full! border px-4! py-2! text-left text-sm font-normal"
                                >
                                    {s}
                                </Button>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <form onSubmit={enviar} className="flex items-center gap-3 px-6 py-4">
                <Input
                    aria-label="Pregunta para el agente"
                    placeholder="Escribe una pregunta de cliente…"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    maxLength={1000}
                    autoFocus
                    className="h-11! flex-1 rounded-full! px-4!"
                />
                <Button type="submit" data-variant="solid" disabled={pensando || !texto.trim()} className={cn(boton, 'h-11! gap-1.5!')}>
                    {pensando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Enviar
                </Button>
            </form>

            <AnimatePresence initial={false}>
                {ajustes && (
                    <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0, transition: ENTRA }}
                        exit={{ opacity: 0, transition: SE_VA }}
                        className="px-6 pb-3"
                    >
                        <Select label="Tono del agente" value={tono} onValueChange={cambiarTono} items={TONOS} />
                    </motion.div>
                )}
            </AnimatePresence>

            <footer className="border-border flex items-center justify-between gap-2 border-t px-6 py-4">
                <button
                    type="button"
                    aria-expanded={ajustes}
                    onClick={() => setAjustes((a) => !a)}
                    className="text-primary h-auto! w-fit rounded-none! border-0! bg-transparent! p-0! text-[13px] font-semibold underline-offset-4 shadow-none! hover:underline"
                >
                    {ajustes ? 'Ocultar tono y voz' : 'Ajustar tono y voz'}
                </button>
                <Button onClick={alTerminar} disabled={terminando} className={cn(boton, 'border-border gap-1.5! border')}>
                    {terminando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Listo
                </Button>
            </footer>
        </div>
    );
}
