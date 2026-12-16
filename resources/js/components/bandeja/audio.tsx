import { PauseIcon, PlayIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

/** Lo grabado en el compositor, listo para enviar. */
export type AudioGrabado = { archivo: File; url: string; segundos: number; muestras: number[] };

/** «0:07». */
export function fmtDuracion(seg: number) {
    const s = Math.max(0, Math.floor(seg));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Junta los niveles en `n` barras: el más alto de cada tramo. */
export function muestrear(niveles: number[], n: number) {
    if (niveles.length === 0) return Array.from({ length: n }, () => 0.15);
    return Array.from({ length: n }, (_, i) => {
        const a = Math.floor((i * niveles.length) / n);
        const b = Math.max(a + 1, Math.floor(((i + 1) * niveles.length) / n));
        const tramo = niveles.slice(a, b);
        return tramo.length ? Math.max(...tramo) : 0.15;
    });
}

const TOPE_MS = 5 * 60 * 1000;
const PASO_MS = 140;
// El primero que el navegador sabe grabar: Chrome y Firefox, webm u ogg; Safari, mp4.
const FORMATOS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];

/**
 * Grabar con el micrófono (como en Wasin): `niveles` llena la onda mientras graba (de 0 a 1 cada 140 ms) y `ms` el
 * contador. «Listo» entrega el audio con su onda ya muestreada; «descartar» lo bota. A los 5 minutos se corta solo.
 */
export function useGrabadora(alTerminar: (audio: AudioGrabado) => void) {
    const [grabando, setGrabando] = useState(false);
    const [ms, setMs] = useState(0);
    const [niveles, setNiveles] = useState<number[]>([]);
    const [error, setError] = useState<string | null>(null);
    const r = useRef<{ recorder: MediaRecorder; reloj: number; trozos: Blob[]; niveles: number[]; ms: number; guardar: boolean } | null>(null);
    const alTerminarRef = useRef(alTerminar);
    useEffect(() => {
        alTerminarRef.current = alTerminar;
    });

    const cerrar = useCallback((guardar: boolean) => {
        const g = r.current;
        if (!g) return;
        g.guardar = guardar;
        window.clearInterval(g.reloj);
        if (g.recorder.state !== 'inactive') g.recorder.stop();
        setGrabando(false);
    }, []);

    const empezar = useCallback(async () => {
        if (r.current) return;
        setError(null);
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
            setError('Este navegador no puede grabar audio.');
            return;
        }
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            setError('No pudimos usar el micrófono. Revisa el permiso del navegador.');
            return;
        }
        const tipo = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
        const recorder = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
        const contexto = new AudioContext();
        const analizador = contexto.createAnalyser();
        analizador.fftSize = 512;
        contexto.createMediaStreamSource(stream).connect(analizador);
        const buffer = new Uint8Array(analizador.fftSize);

        const g = { recorder, reloj: 0, trozos: [] as Blob[], niveles: [] as number[], ms: 0, guardar: false };
        r.current = g;
        recorder.ondataavailable = (e) => e.data.size > 0 && g.trozos.push(e.data);
        recorder.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            void contexto.close();
            r.current = null;
            setMs(0);
            setNiveles([]);
            if (!g.guardar || g.trozos.length === 0) return;
            const mime = recorder.mimeType || tipo || 'audio/webm';
            const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
            const blob = new Blob(g.trozos, { type: mime.split(';')[0] });
            alTerminarRef.current({
                archivo: new File([blob], `nota-de-voz.${ext}`, { type: blob.type }),
                url: URL.createObjectURL(blob),
                segundos: Math.max(1, Math.round(g.ms / 1000)),
                muestras: muestrear(g.niveles, 36).map((v) => Math.round(v * 100) / 100),
            });
        };
        recorder.start(250);
        setGrabando(true);
        setMs(0);
        setNiveles([]);

        g.reloj = window.setInterval(() => {
            analizador.getByteTimeDomainData(buffer);
            let suma = 0;
            for (const v of buffer) suma += ((v - 128) / 128) ** 2;
            // La voz rara vez pasa de 0,3 de RMS: se agranda para que la onda se mueva.
            const nivel = Math.min(1, Math.max(0.12, Math.sqrt(suma / buffer.length) * 4));
            g.niveles.push(Math.round(nivel * 100) / 100);
            g.ms += PASO_MS;
            setMs(g.ms);
            setNiveles([...g.niveles]);
            if (g.ms >= TOPE_MS) cerrar(true);
        }, PASO_MS);
    }, [cerrar]);

    // Si se desmonta grabando, se suelta el micrófono.
    useEffect(() => () => cerrar(false), [cerrar]);

    return { grabando, ms, niveles, error, setError, empezar, listo: () => cerrar(true), descartar: () => cerrar(false) };
}

const barra = 'h-full w-[3px] shrink-0 origin-center rounded-full transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]';

/** La onda mientras se graba: las últimas barras, entrando por la derecha. */
export function OndaEnVivo({ niveles, barras = 48 }: { niveles: number[]; barras?: number }) {
    const vistas = niveles.slice(-barras);
    return (
        <span aria-hidden className="flex h-7 min-w-0 flex-1 items-center justify-between gap-0.5 overflow-hidden">
            {Array.from({ length: barras }, (_, i) => (
                <i
                    key={i}
                    className={cn(barra, i < vistas.length ? 'bg-primary' : 'bg-primary/20')}
                    style={{ transform: `scaleY(${i < vistas.length ? vistas[i] : 0.11})` } as CSSProperties}
                />
            ))}
        </span>
    );
}

/**
 * Una nota de voz con su onda: play o pausa, y las barras se pintan a medida que se oye. La duración sale de
 * `segundos` (lo grabado en webm no la trae) o, si no viene, del archivo.
 */
export function Reproductor({
    url,
    segundos,
    muestras,
    barras = 28,
    className,
}: {
    url: string;
    segundos?: number | null;
    muestras?: number[] | null;
    barras?: number;
    className?: string;
}) {
    const audio = useRef<HTMLAudioElement>(null);
    const [sonando, setSonando] = useState(false);
    const [vamos, setVamos] = useState(0);
    const [duracion, setDuracion] = useState(segundos ?? 0);
    const onda = muestrear(muestras?.length ? muestras : [], barras);
    const avance = duracion > 0 ? Math.min(1, vamos / duracion) : 0;

    return (
        <span className={cn('flex w-[260px] max-w-full min-w-0 items-center gap-2.5', className)}>
            <button
                type="button"
                aria-label={sonando ? 'Pausar la nota de voz' : 'Escuchar la nota de voz'}
                onClick={() => {
                    const a = audio.current;
                    if (!a) return;
                    if (a.paused) void a.play();
                    else a.pause();
                }}
                className="bg-primary text-primary-foreground grid size-8 shrink-0 place-items-center rounded-full transition-transform duration-100 active:scale-[0.92]"
            >
                <HugeiconsIcon icon={sonando ? PauseIcon : PlayIcon} size={15} className="size-[15px]" aria-hidden />
            </button>
            <span aria-hidden className="flex h-6 min-w-0 flex-1 items-center justify-between gap-0.5">
                {onda.map((s, i) => (
                    <i
                        key={i}
                        className={cn(barra, i / onda.length < avance ? 'bg-primary' : 'bg-primary/25')}
                        style={{ transform: `scaleY(${s})` }}
                    />
                ))}
            </span>
            <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{fmtDuracion(sonando || vamos > 0 ? vamos : duracion)}</span>
            <audio
                ref={audio}
                src={url}
                preload="metadata"
                onPlay={() => setSonando(true)}
                onPause={() => setSonando(false)}
                onEnded={() => {
                    setSonando(false);
                    setVamos(0);
                }}
                onTimeUpdate={(e) => setVamos(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => !segundos && Number.isFinite(e.currentTarget.duration) && setDuracion(e.currentTarget.duration)}
            />
        </span>
    );
}
