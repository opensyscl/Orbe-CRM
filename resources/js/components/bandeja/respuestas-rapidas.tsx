import { type BandejaProps, type RespuestaRapida } from '@/types/bandeja';
import { usePage } from '@inertiajs/react';
import { useState, type KeyboardEvent } from 'react';

/**
 * Escribir «/» al comienzo abre las respuestas rápidas; con las flechas se elige y con Enter o Tab
 * se inserta, cambiando `{nombre}` por el nombre de pila del contacto. Escape la cierra.
 */
export function useRespuestasRapidas(texto: string, contacto: string, insertar: (texto: string) => void) {
    const respuestas = usePage<BandejaProps>().props.respuestasRapidas ?? [];
    const [activa, setActiva] = useState(0);
    const [cerradaCon, setCerradaCon] = useState<string | null>(null);

    const consulta = texto.match(/^\/([\p{L}\d-]*)$/u)?.[1]?.toLowerCase();
    const opciones = consulta === undefined || cerradaCon === texto ? [] : respuestas.filter((r) => r.atajo.includes(consulta)).slice(0, 6);
    const indice = Math.min(activa, Math.max(opciones.length - 1, 0));

    const elegir = (r: RespuestaRapida) => {
        insertar(r.texto.replaceAll('{nombre}', contacto.split(' ')[0] ?? contacto));
        setActiva(0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if (opciones.length === 0) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const paso = e.key === 'ArrowDown' ? 1 : -1;
            setActiva((indice + paso + opciones.length) % opciones.length);
        } else if ((e.key === 'Enter' && !e.ctrlKey && !e.metaKey) || e.key === 'Tab') {
            e.preventDefault();
            elegir(opciones[indice]);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setCerradaCon(texto);
        }
    };

    return { opciones, indice, elegir, onKeyDown, abierta: opciones.length > 0 };
}

export function MenuRespuestas({ opciones, indice, elegir }: { opciones: RespuestaRapida[]; indice: number; elegir: (r: RespuestaRapida) => void }) {
    return (
        <ul role="listbox" aria-label="Respuestas rápidas" className="border-border grid max-h-56 gap-0.5 overflow-y-auto border-b p-1.5">
            {opciones.map((r, i) => (
                <li
                    key={r.id}
                    role="option"
                    aria-selected={i === indice}
                    data-highlighted={i === indice ? '' : undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(r)}
                    className="grid! min-h-0! gap-0.5! py-1.5!"
                >
                    <span className="text-[13px] font-semibold">/{r.atajo}</span>
                    <span className="text-muted-foreground truncate text-xs">{r.texto}</span>
                </li>
            ))}
        </ul>
    );
}
