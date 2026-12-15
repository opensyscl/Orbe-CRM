import { type Persona } from '@/types/bandeja';
import { useState, type KeyboardEvent } from 'react';
import { Avatar } from './avatar';

/**
 * En una nota, «@» seguido de letras propone a alguien del equipo; Enter o Tab lo deja como
 * «@Nombre Completo », que el servidor reconoce como mención. Escape cierra la lista.
 */
export function useMenciones(texto: string, equipo: Persona[], activo: boolean, insertar: (texto: string) => void) {
    const [activa, setActiva] = useState(0);
    const [cerradaCon, setCerradaCon] = useState<string | null>(null);

    const token = activo ? texto.match(/(^|\s)@([\p{L}]*)$/u) : null;
    const buscado = token?.[2]?.toLowerCase();
    const opciones = buscado === undefined || cerradaCon === texto ? [] : equipo.filter((p) => p.nombre.toLowerCase().includes(buscado)).slice(0, 6);
    const indice = Math.min(activa, Math.max(opciones.length - 1, 0));

    const elegir = (p: Persona) => {
        insertar(texto.replace(/@[\p{L}]*$/u, `@${p.nombre} `));
        setActiva(0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if (opciones.length === 0) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setActiva((indice + (e.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length);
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

export function MenuMenciones({ opciones, indice, elegir }: { opciones: Persona[]; indice: number; elegir: (p: Persona) => void }) {
    return (
        <ul role="listbox" aria-label="Mencionar a alguien del equipo" className="border-border grid max-h-56 gap-0.5 overflow-y-auto border-b p-1.5">
            {opciones.map((p, i) => (
                <li
                    key={p.id}
                    role="option"
                    aria-selected={i === indice}
                    data-highlighted={i === indice ? '' : undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(p)}
                    className="text-[13px]!"
                >
                    <Avatar nombre={p.nombre} foto={p.foto} className="size-6 text-[10px]" />
                    {p.nombre}
                </li>
            ))}
        </ul>
    );
}
