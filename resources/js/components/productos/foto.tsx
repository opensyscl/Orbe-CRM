import { Icono } from '@/components/reservas/comun';
import { Button } from '@/components/ui-hanami/button';
import { FileInput, FileInputDropzone, FileInputTrigger } from '@/components/ui-hanami/file-input';
import { Delete02Icon, Image01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { useEffect, useMemo, useState } from 'react';

/** La foto del producto en una lista; sin foto, un cuadro gris con el ícono de imagen. */
export function Miniatura({ foto, className }: { foto: string | null | undefined; className?: string }) {
    return foto ? (
        <img src={foto} alt="" loading="lazy" className={cn('bg-muted size-11 shrink-0 rounded-xl object-cover', className)} />
    ) : (
        <span className={cn('bg-muted text-muted-foreground grid size-11 shrink-0 place-items-center rounded-xl', className)} aria-hidden>
            <Icono icono={Image01Icon} className="size-5" />
        </span>
    );
}

/** Elegir, cambiar o quitar la foto del producto. `actual` es la que ya tiene; `nueva`, la que se va a subir. */
export function ElegirFoto({
    actual,
    nueva,
    error,
    onNueva,
    onQuitar,
}: {
    actual: string | null;
    nueva: File | null;
    error?: string;
    onNueva: (f: File | null) => void;
    onQuitar: () => void;
}) {
    const [rechazo, setRechazo] = useState<string | null>(null);
    const previa = useMemo(() => (nueva ? URL.createObjectURL(nueva) : null), [nueva]);
    useEffect(() => () => void (previa && URL.revokeObjectURL(previa)), [previa]);
    const url = previa ?? actual;

    return (
        <div className="grid gap-1.5">
            {url ? (
                <figure className="relative size-28">
                    <img src={url} alt="Foto del producto" className="bg-muted size-28 rounded-2xl object-cover" />
                    <Button
                        type="button"
                        size="sm"
                        className="absolute top-1.5 right-1.5"
                        aria-label="Quitar la foto"
                        onClick={() => (nueva ? onNueva(null) : onQuitar())}
                    >
                        <Icono icono={Delete02Icon} />
                    </Button>
                </figure>
            ) : (
                <FileInput
                    accept="image/png,image/jpeg,image/webp"
                    maxFiles={1}
                    maxSize={3 * 1024 * 1024}
                    value={[]}
                    onValueChange={(files: File[]) => {
                        setRechazo(null);
                        onNueva(files[0] ?? null);
                    }}
                    onReject={() => setRechazo('Sube un JPG, PNG o WebP de hasta 3 MB.')}
                    className="size-28"
                >
                    <FileInputDropzone className="h-full gap-1.5 p-2 text-center">
                        <Icono icono={Image01Icon} className="text-muted-foreground size-6" />
                        <FileInputTrigger aria-label="Elegir la foto del producto">Foto</FileInputTrigger>
                    </FileInputDropzone>
                </FileInput>
            )}
            {(rechazo || error) && <span className="text-danger max-w-28 text-xs">{rechazo ?? error}</span>}
        </div>
    );
}
