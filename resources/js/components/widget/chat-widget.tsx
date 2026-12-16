import { AdjuntosDelMensaje } from '@/components/bandeja/adjuntos';
import { HanamiZona } from '@/components/hanami-zona';
import { Cancel01Icon, Message01Icon, RoboticIcon, SentIcon } from '@/lib/iconos';
import { mensajeEnviado, mensajeRecibido } from '@/lib/sonidos';
import { cn } from '@/lib/utils';
import { type Adjunto } from '@/types/bandeja';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEchoPublic } from '@laravel/echo-react';
import { LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

// Igual que WidgetMensaje::paraElVisitante().
type MensajeWidget = { id: number; autor: 'contacto' | 'agente' | 'bot'; cuerpo: string; adjuntos?: Adjunto[]; at: string; nombre: string | null };

const CLAVE = 'nuevo-crm:widget-token';
const BIENVENIDA = '¡Hola! ¿En qué te podemos ayudar? Te respondemos en minutos.';

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function agregar(lista: MensajeWidget[], nuevo: MensajeWidget) {
    return lista.some((m) => m.id === nuevo.id) ? lista : [...lista, nuevo];
}

/** Escucha las respuestas del equipo. Va aparte porque sólo existe cuando ya hay token. */
function Escucha({ token, onMensaje }: { token: string; onMensaje: (m: MensajeWidget) => void }) {
    useEchoPublic<{ mensaje: MensajeWidget }>(
        `widget.${token}`,
        '.widget.mensaje',
        (e) => {
            // Cuando le responden al cliente, suena; lo que escribe él mismo, no.
            if (e.mensaje.autor !== 'contacto') mensajeRecibido();
            onMensaje(e.mensaje);
        },
        [token],
    );
    return null;
}

function Burbuja({ m }: { m: MensajeWidget }) {
    const mio = m.autor === 'contacto';
    return (
        <li className={cn('flex max-w-[85%] flex-col gap-0.5', mio ? 'items-end self-end' : 'items-start self-start')}>
            {!mio && (
                <span className="text-muted-foreground flex items-center gap-1 px-1 text-[11px]">
                    {m.autor === 'bot' && <HugeiconsIcon icon={RoboticIcon} size={11} className="size-[11px]" aria-hidden />}
                    {m.autor === 'bot' ? 'Asistente' : (m.nombre ?? 'Equipo')}
                </span>
            )}
            {!!m.adjuntos?.length && (
                <div className="bg-muted rounded-2xl rounded-bl-md p-1.5">
                    <AdjuntosDelMensaje adjuntos={m.adjuntos} />
                </div>
            )}
            {m.cuerpo !== '' && (
                <p
                    className={cn(
                        'rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap',
                        mio ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md',
                    )}
                >
                    {m.cuerpo}
                </p>
            )}
            <time dateTime={m.at} className="text-muted-foreground px-1 text-[10px]">
                {hora(m.at)}
            </time>
        </li>
    );
}

/** La burbuja de chat para la web del cliente: abre un panel, y lo que escribe entra a la bandeja como canal Web. */
export function ChatWidget({
    empresa = 'Orbe CRM',
    clave = null,
    logo = null,
    pagina = false,
    alCambiar,
}: {
    empresa?: string;
    /** El logo de la empresa (Ajustes › Empresa); sin él, el de Orbe. */
    logo?: string | null;
    /** En `/c/{slug}`: el chat ocupa la página, siempre abierto y sin botón flotante. */
    pagina?: boolean;
    /** La clave pública de la empresa: el primer mensaje entra a su bandeja. */
    clave?: string | null;
    alCambiar?: (abierto: boolean) => void;
}) {
    // Un token por empresa: el mismo navegador puede chatear con dos webs distintas.
    const guardado = `${CLAVE}:${clave ?? ''}`;
    const [abierto, setAbierto] = useState(pagina);
    const [token, setToken] = useState<string | null>(() => localStorage.getItem(guardado));
    const [mensajes, setMensajes] = useState<MensajeWidget[]>([]);
    const [nombre, setNombre] = useState('');
    const [texto, setTexto] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sinLeer, setSinLeer] = useState(0);
    const caja = useRef<HTMLOListElement>(null);
    const abiertoRef = useRef(abierto);
    abiertoRef.current = abierto;

    // Al volver, la conversación de antes.
    useEffect(() => {
        if (!token) return;
        fetch(`/widget/api/conversacion?token=${encodeURIComponent(token)}`, { headers: { Accept: 'application/json' } })
            .then(async (r) => {
                if (r.status === 404) {
                    localStorage.removeItem(guardado);
                    setToken(null);
                    return;
                }
                if (r.ok) setMensajes(((await r.json()) as { mensajes: MensajeWidget[] }).mensajes);
            })
            .catch(() => undefined);
        // Sólo al montar: después el token cambia porque lo creamos nosotros.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useLayoutEffect(() => {
        const el = caja.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [mensajes.length, abierto]);

    const llego = useCallback((m: MensajeWidget) => {
        setMensajes((lista) => agregar(lista, m));
        if (!abiertoRef.current) setSinLeer((n) => n + 1);
    }, []);

    const enviar = async () => {
        const cuerpo = texto.trim();
        if (!cuerpo || enviando) return;
        setEnviando(true);
        setError(null);
        try {
            const r = await fetch('/widget/api/mensajes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ token, clave, cuerpo, nombre: token ? undefined : nombre.trim() || undefined }),
            });
            if (!r.ok) throw new Error();
            const datos = (await r.json()) as { token: string; mensaje: MensajeWidget };
            if (datos.token !== token) {
                localStorage.setItem(guardado, datos.token);
                setToken(datos.token);
            }
            setMensajes((lista) => agregar(lista, datos.mensaje));
            setTexto('');
            mensajeEnviado();
        } catch {
            setError('No se pudo enviar. Inténtalo de nuevo.');
        } finally {
            setEnviando(false);
        }
    };

    // Embebido en un iframe, la web de afuera ajusta su tamaño cuando se abre o se cierra.
    useEffect(() => alCambiar?.(abierto), [abierto, alCambiar]);

    const alternar = () => {
        setAbierto((a) => !a);
        setSinLeer(0);
    };

    return (
        <HanamiZona
            className={cn(pagina ? 'grid min-h-dvh place-items-center p-0 sm:p-6' : 'widget-chat fixed right-5 z-40 flex flex-col items-end gap-3')}
        >
            {token && <Escucha token={token} onMensaje={llego} />}

            {abierto && (
                <section
                    aria-label={`Chat con ${empresa}`}
                    className={cn(
                        'border-border bg-card motion-safe:animate-aparecer flex flex-col overflow-hidden border',
                        pagina
                            ? 'h-dvh w-full sm:h-[min(720px,calc(100dvh-48px))] sm:max-w-[480px] sm:rounded-3xl'
                            : 'h-[min(560px,calc(100dvh-140px))] w-[min(380px,calc(100vw-40px))] rounded-3xl shadow-2xl',
                    )}
                >
                    <header className="bg-primary text-primary-foreground flex items-center gap-3 px-4 py-3.5">
                        <img src={logo ?? '/logo.svg'} alt="" className={cn('size-9 shrink-0', logo && 'bg-card rounded-full object-cover')} />
                        <div className="min-w-0 flex-1">
                            <h2 className="truncate text-sm font-semibold">{empresa}</h2>
                            <p className="truncate text-xs opacity-75">Respondemos en minutos</p>
                        </div>
                        {!pagina && (
                            <Button
                                aria-label="Cerrar el chat"
                                onClick={alternar}
                                className="text-primary-foreground! hover:bg-primary-foreground/10! size-8! rounded-full! bg-transparent! p-0!"
                            >
                                <HugeiconsIcon icon={Cancel01Icon} size={16} className="size-4" aria-hidden />
                            </Button>
                        )}
                    </header>

                    <ol ref={caja} aria-label="Mensajes del chat" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
                        <Burbuja m={{ id: 0, autor: 'bot', cuerpo: BIENVENIDA, at: mensajes[0]?.at ?? new Date().toISOString(), nombre: null }} />
                        {mensajes.map((m) => (
                            <Burbuja key={m.id} m={m} />
                        ))}
                    </ol>

                    <div className="border-border grid gap-2 border-t p-3">
                        {!token && (
                            <Input
                                aria-label="Tu nombre"
                                placeholder="Tu nombre (opcional)"
                                value={nombre}
                                onChange={(e) => setNombre(e.target.value)}
                                maxLength={80}
                            />
                        )}
                        <div className="flex items-end gap-2">
                            <Textarea
                                aria-label="Tu mensaje"
                                placeholder="Escribe tu mensaje…"
                                rows={1}
                                value={texto}
                                onChange={(e) => setTexto(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        void enviar();
                                    }
                                }}
                                className="max-h-28 min-h-10 flex-1 resize-none"
                            />
                            <Button
                                aria-label="Enviar mensaje"
                                data-variant="solid"
                                onClick={() => void enviar()}
                                disabled={enviando || !texto.trim()}
                                className="size-10! shrink-0 rounded-full! p-0!"
                            >
                                {enviando ? (
                                    <LoaderCircle className="size-4 animate-spin" aria-hidden />
                                ) : (
                                    <HugeiconsIcon icon={SentIcon} size={16} className="size-4" aria-hidden />
                                )}
                            </Button>
                        </div>
                        {error && (
                            <p role="alert" className="text-danger text-xs">
                                {error}
                            </p>
                        )}
                    </div>
                </section>
            )}

            {!pagina && (
                <Button
                    aria-label={abierto ? 'Cerrar el chat' : 'Abrir el chat'}
                    aria-expanded={abierto}
                    onClick={alternar}
                    data-variant="solid"
                    className="relative size-14! rounded-full! p-0! shadow-xl transition-transform active:scale-95"
                >
                    <HugeiconsIcon icon={abierto ? Cancel01Icon : Message01Icon} size={24} className="size-6" aria-hidden />
                    {sinLeer > 0 && !abierto && (
                        <span className="bg-danger border-background text-background absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full border-2 text-[10px] font-semibold">
                            {sinLeer}
                        </span>
                    )}
                </Button>
            )}
        </HanamiZona>
    );
}
