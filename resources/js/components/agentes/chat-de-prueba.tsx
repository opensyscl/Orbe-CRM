import { PasosDelAgente } from '@/components/pensando';
import { ZonaScroll } from '@/components/zona-scroll';
import { ArrowLeft01Icon, RefreshIcon, SentIcon } from '@/lib/iconos';
import { ENTRA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type FormularioAgente } from '@/types/agentes';
import { Button } from '@hanami/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

type Burbuja = { autor: 'cliente' | 'agente'; cuerpo: string };

const xsrf = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '');

/**
 * El chat de prueba de la ficha: le escribes como un cliente y contesta con lo que hay en el formulario, aunque no
 * esté guardado. Mira la agenda de verdad pero no agenda nada. La conversación no se guarda.
 */
export function ChatDePrueba({
    agenteId,
    nombre,
    datos,
    ia,
    onVolver,
}: {
    agenteId: number;
    nombre: string;
    datos: FormularioAgente;
    ia: boolean;
    onVolver?: () => void;
}) {
    const [mensajes, setMensajes] = useState<Burbuja[]>([]);
    const [texto, setTexto] = useState('');
    const [pensando, setPensando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const zona = useRef<HTMLDivElement>(null);

    useEffect(() => {
        zona.current?.scrollTo({ top: zona.current.scrollHeight, behavior: 'smooth' });
    }, [mensajes, pensando]);

    const enviar = async (e: FormEvent) => {
        e.preventDefault();
        const cuerpo = texto.trim();
        if (!cuerpo || pensando) return;
        const conEste: Burbuja[] = [...mensajes, { autor: 'cliente', cuerpo }];
        setMensajes(conEste);
        setTexto('');
        setError(null);
        setPensando(true);
        try {
            const r = await fetch(`/agentes/${agenteId}/probar`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': xsrf(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({ mensajes: conEste, agente: datos }),
            });
            const json = (await r.json().catch(() => null)) as { respuesta?: string; message?: string } | null;
            if (!r.ok || !json?.respuesta) throw new Error(json?.message ?? 'El agente no pudo contestar.');
            setMensajes((m) => [...m, { autor: 'agente', cuerpo: json.respuesta! }]);
        } catch (falla) {
            setError(falla instanceof Error ? falla.message : 'El agente no pudo contestar.');
        } finally {
            setPensando(false);
        }
    };

    return (
        <section aria-label="Probar al agente" className="flex min-h-0 flex-1 flex-col">
            <header className="border-border flex h-14 shrink-0 items-center gap-2 border-b px-3">
                {onVolver && (
                    <Button
                        type="button"
                        aria-label="Volver a cómo sonaría"
                        onClick={onVolver}
                        className="text-muted-foreground hover:text-foreground hover:bg-muted size-8! border-0! bg-transparent p-0! shadow-none!"
                    >
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} className="size-4" aria-hidden />
                    </Button>
                )}
                <div className="grid min-w-0 flex-1">
                    <h2 className="text-sm font-semibold">Probar</h2>
                    <span className="text-muted-foreground truncate text-xs">Habla con {nombre || 'el agente'} como un cliente</span>
                </div>
                {mensajes.length > 0 && (
                    <Button
                        type="button"
                        aria-label="Empezar de nuevo"
                        title="Empezar de nuevo"
                        onClick={() => {
                            setMensajes([]);
                            setError(null);
                        }}
                        className="text-muted-foreground hover:text-foreground hover:bg-muted size-8! border-0! bg-transparent p-0! shadow-none!"
                    >
                        <HugeiconsIcon icon={RefreshIcon} size={16} className="size-4" aria-hidden />
                    </Button>
                )}
            </header>

            <ZonaScroll etiqueta="Conversación de prueba" refZona={zona}>
                <div className="flex min-h-full flex-col gap-2 p-4">
                    {mensajes.length === 0 && !pensando && (
                        <p className="text-muted-foreground m-auto max-w-[260px] text-center text-[13px] text-pretty">
                            {ia
                                ? 'Escribe lo que escribiría un cliente. Contesta con lo que tienes en la ficha, aunque no lo hayas guardado.'
                                : 'Para probar al agente falta configurar la IA (ANTHROPIC_API_KEY).'}
                        </p>
                    )}
                    <AnimatePresence initial={false}>
                        {mensajes.map((m, i) => (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                className={cn(
                                    'max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-snug whitespace-pre-line',
                                    m.autor === 'cliente'
                                        ? 'bg-primary text-primary-foreground self-end rounded-br-md'
                                        : 'bg-card border-border self-start rounded-bl-md border',
                                )}
                            >
                                {m.cuerpo}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {pensando && (
                        <motion.div
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            aria-label={`${nombre || 'El agente'} está pensando`}
                            className="self-start px-1 pt-1"
                        >
                            <PasosDelAgente />
                        </motion.div>
                    )}
                    {error && (
                        <p role="alert" className="text-danger self-start text-xs">
                            {error}
                        </p>
                    )}
                </div>
            </ZonaScroll>

            <form onSubmit={enviar} aria-label="Escribir como cliente" className="border-border flex shrink-0 items-end gap-2 border-t p-3">
                <textarea
                    aria-label="Mensaje del cliente"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            e.currentTarget.form?.requestSubmit();
                        }
                    }}
                    disabled={!ia}
                    rows={1}
                    placeholder="Hola, quiero una hora para el jueves"
                    className="border-border bg-card focus-visible:ring-ring [field-sizing:content] max-h-32 min-h-10 flex-1 resize-none rounded-2xl border px-3.5 py-2.5 text-[13.5px] outline-none focus-visible:ring-2 disabled:opacity-60"
                />
                <Button
                    type="submit"
                    data-variant="solid"
                    aria-label="Enviar como cliente"
                    disabled={!ia || pensando || !texto.trim()}
                    className="size-10! shrink-0 rounded-full! p-0!"
                >
                    <HugeiconsIcon icon={SentIcon} size={17} className="size-[17px]" aria-hidden />
                </Button>
            </form>
        </section>
    );
}
