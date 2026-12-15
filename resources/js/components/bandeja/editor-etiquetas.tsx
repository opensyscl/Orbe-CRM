import { Insignia, tonoDeTexto } from '@/components/insignia';
import { Cancel01Icon } from '@/lib/iconos';
import { type BandejaProps } from '@/types/bandeja';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon } from '@hugeicons/react';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

const MAXIMO = 10;

/** Las etiquetas de la conversación: se quitan con la × y se agregan escribiendo + Enter. */
export function EditorEtiquetas({ conversacionId, etiquetas }: { conversacionId: number; etiquetas: string[] }) {
    const usadas = usePage<BandejaProps>().props.etiquetasUsadas ?? [];
    const [texto, setTexto] = useState('');
    const [error, setError] = useState<string | null>(null);

    const guardar = (nuevas: string[]) =>
        router.patch(
            `/conversaciones/${conversacionId}/datos`,
            { etiquetas: nuevas },
            {
                preserveScroll: true,
                preserveState: true,
                onError: (e) => setError(Object.values(e)[0] ?? 'No se pudo guardar.'),
                onSuccess: () => setError(null),
            },
        );

    const agregar = () => {
        const nueva = texto.trim().toLowerCase().replace(/\s+/g, ' ');
        if (!nueva) return;
        setTexto('');
        if (etiquetas.includes(nueva)) return;
        guardar([...etiquetas, nueva]);
    };

    const sugeridas = usadas.filter((e) => !etiquetas.includes(e));
    const lista = `etiquetas-${conversacionId}`;

    return (
        <div className="grid gap-2">
            {etiquetas.length > 0 && (
                <ul aria-label="Etiquetas de la conversación" className="flex flex-wrap gap-1">
                    {etiquetas.map((e) => (
                        <li key={e}>
                            <Insignia tono={tonoDeTexto(e)} className="pr-0.5">
                                <span className="flex items-center gap-0.5">
                                    {e}
                                    <button
                                        type="button"
                                        aria-label={`Quitar la etiqueta ${e}`}
                                        onClick={() => guardar(etiquetas.filter((x) => x !== e))}
                                        className="grid size-4 place-items-center rounded-full opacity-60 hover:opacity-100"
                                    >
                                        <HugeiconsIcon icon={Cancel01Icon} size={10} className="size-2.5" aria-hidden />
                                    </button>
                                </span>
                            </Insignia>
                        </li>
                    ))}
                </ul>
            )}
            {etiquetas.length < MAXIMO && (
                <>
                    <Input
                        aria-label="Agregar etiqueta"
                        placeholder="Agregar etiqueta y Enter"
                        list={lista}
                        maxLength={30}
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                agregar();
                            }
                        }}
                        className="h-8! text-[13px]!"
                    />
                    <datalist id={lista}>
                        {sugeridas.map((e) => (
                            <option key={e} value={e} />
                        ))}
                    </datalist>
                </>
            )}
            {error && (
                <p role="alert" className="text-danger text-xs">
                    {error}
                </p>
            )}
        </div>
    );
}
