import { File01Icon } from '@/lib/iconos';
import { type Adjunto } from '@/types/bandeja';
import { HugeiconsIcon } from '@hugeicons/react';
import { Reproductor } from './audio';

/** «15 KB», «2,4 MB». */
export const peso = (bytes: number) =>
    bytes > 1e6 ? `${(bytes / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;

/** Los emojis del compositor, con su nombre para el lector de pantalla. */
export const EMOJI: [string, string][] = [
    ['😊', 'sonrisa'],
    ['🙌', 'manos arriba'],
    ['👍', 'pulgar arriba'],
    ['🙏', 'gracias'],
    ['😄', 'feliz'],
    ['😉', 'guiño'],
    ['😅', 'risa nerviosa'],
    ['😂', 'carcajada'],
    ['🙂', 'sonrisa leve'],
    ['😍', 'encantada'],
    ['🤔', 'pensando'],
    ['👀', 'ojos'],
    ['👋', 'saludo'],
    ['🤝', 'trato hecho'],
    ['❤️', 'corazón'],
    ['💚', 'corazón verde'],
    ['✨', 'brillos'],
    ['🎉', 'celebración'],
    ['✅', 'listo'],
    ['📅', 'calendario'],
    ['📍', 'ubicación'],
    ['📞', 'teléfono'],
    ['💬', 'mensaje'],
    ['📎', 'clip'],
];

/** Lo que va con un mensaje en la burbuja: fotos en grilla, la nota de voz con su onda y los archivos para bajar. */
export function AdjuntosDelMensaje({ adjuntos }: { adjuntos: Adjunto[] }) {
    const fotos = adjuntos.filter((a) => a.tipo === 'imagen');
    const audios = adjuntos.filter((a) => a.tipo === 'audio');
    const archivos = adjuntos.filter((a) => a.tipo === 'archivo');

    return (
        <div className="grid w-full min-w-0 gap-1.5">
            {fotos.length > 0 && (
                <div className={fotos.length > 1 ? 'grid grid-cols-2 gap-1' : 'grid'}>
                    {fotos.map((f) => (
                        <a
                            key={f.url}
                            href={f.url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Abrir ${f.nombre}`}
                            className="block overflow-hidden rounded-xl"
                        >
                            <img
                                src={f.url}
                                alt={f.nombre}
                                loading="lazy"
                                className={fotos.length > 1 ? 'aspect-square w-full object-cover' : 'max-h-72 w-full max-w-[280px] object-cover'}
                            />
                        </a>
                    ))}
                </div>
            )}
            {audios.map((a) => (
                <Reproductor key={a.url} url={a.url} segundos={a.segundos} muestras={a.muestras} />
            ))}
            {archivos.map((a) => (
                <a
                    key={a.url}
                    href={a.url}
                    download={a.nombre}
                    className="border-border bg-background/70 hover:bg-background flex max-w-[280px] items-center gap-2.5 rounded-xl border px-2.5 py-2 no-underline transition-colors"
                >
                    <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg">
                        <HugeiconsIcon icon={File01Icon} size={16} className="size-4" aria-hidden />
                    </span>
                    <span className="grid min-w-0 leading-tight">
                        <span className="truncate text-[13px] font-medium">{a.nombre}</span>
                        <span className="text-muted-foreground text-[11px] tabular-nums">{peso(a.bytes)}</span>
                    </span>
                </a>
            ))}
        </div>
    );
}
