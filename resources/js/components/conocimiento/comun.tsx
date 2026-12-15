import { useMemo, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, FileIcon, GlobeIcon, LoaderCircleIcon, NotebookPenIcon } from './iconos';

/**
 * Lo que comparten las vistas de Conocimiento (`pages/conocimiento.tsx`): los tipos de lo que manda
 * `ConocimientoController`, el ícono de cada formato, fechas cortas, el estado
 * de lectura y la paginación de las tablas.
 */
export type Formato = 'escrito' | 'pdf' | 'word' | 'excel' | 'texto' | 'web';
export type EstadoFuente = 'pendiente' | 'procesada' | 'fallida';

export interface Carpeta {
    id: number;
    padre_id: number | null;
    nombre: string;
    documentos: number;
    datos: number;
    fallidas: number;
    leyendo: number;
    creada_at: string | null;
    actualizada_at: string | null;
}

export interface Documento {
    id: number;
    nombre: string;
    formato: Formato;
    url: string | null;
    archivo: string | null;
    bytes: number | null;
    estado: EstadoFuente;
    error: string | null;
    datos: number;
    autor: string | null;
    carpeta_id: number | null;
    actualizado_at: string | null;
}

export interface Campo {
    id: number;
    clave: string;
    etiqueta: string;
    valor: string | null;
    confianza: 'alta' | 'media' | 'baja' | null;
    confirmado: boolean;
    fuente: { id: number; nombre: string; formato: Formato; url: string | null } | null;
}

export interface DocumentoAbierto extends Documento {
    contenido: string | null;
    descartados: { etiqueta: string; valor: string; motivo: string }[];
    creada_at: string | null;
    campos: Campo[];
}

const ICONOS: Partial<Record<Formato, typeof FileIcon>> = {
    escrito: NotebookPenIcon,
    web: GlobeIcon,
};

// Los archivos llevan la hoja con la etiqueta de su formato, en el color con que se reconoce cada uno.
const ARCHIVOS: Partial<Record<Formato, { etiqueta: string; color: string }>> = {
    pdf: { etiqueta: 'PDF', color: 'fill-danger' },
    word: { etiqueta: 'DOC', color: 'fill-info' },
    excel: { etiqueta: 'XLS', color: 'fill-success' },
    texto: { etiqueta: 'TXT', color: 'fill-muted-foreground' },
};

function IconoDeArchivo({ etiqueta, color, size }: { etiqueta: string; color: string; size: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
            <path
                d="M6 2.75h8.2L19.25 7.8V20A1.25 1.25 0 0 1 18 21.25H6A1.25 1.25 0 0 1 4.75 20V4A1.25 1.25 0 0 1 6 2.75Z"
                className="fill-card stroke-border"
                strokeWidth={1.5}
            />
            <path d="M14 2.75V7a1 1 0 0 0 1 1h4.25" fill="none" className="stroke-border" strokeWidth={1.5} />
            <rect x="1.5" y="11.5" width="17" height="8" rx="2" className={color} />
            <text x="10" y="17.6" textAnchor="middle" fontSize="6" fontWeight={700} fill="white" style={{ letterSpacing: '0.02em' }}>
                {etiqueta}
            </text>
        </svg>
    );
}

// Un link muestra el favicon de su sitio; si no hay o no carga, el ícono del formato.
export function IconoDeFormato({ formato, url, size = 18 }: { formato: Formato; url?: string | null; size?: number }) {
    const [sinFavicon, setSinFavicon] = useState(false);
    const dominio = formato === 'web' && url ? dominioDe(url) : null;
    if (dominio && !sinFavicon) {
        return (
            <img
                src={`https://www.google.com/s2/favicons?domain=${dominio}&sz=64`}
                alt=""
                width={size}
                height={size}
                className="rounded-[4px]"
                onError={() => setSinFavicon(true)}
            />
        );
    }
    const archivo = ARCHIVOS[formato];
    if (archivo) return <IconoDeArchivo {...archivo} size={size} />;
    const Icono = ICONOS[formato] ?? FileIcon;
    return <Icono size={size} strokeWidth={1.8} />;
}

function dominioDe(url: string): string | null {
    try {
        return new URL(url).hostname;
    } catch {
        return null;
    }
}

export const NOMBRE_DEL_FORMATO: Record<Formato, string> = {
    escrito: 'Escrito',
    pdf: 'PDF',
    word: 'Word',
    excel: 'Excel',
    texto: 'Texto',
    web: 'Página web',
};

export function peso(bytes: number | null): string | null {
    if (!bytes) return null;
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / 1024 / 1024).toLocaleString('es-CL', { maximumFractionDigits: 1 })} MB`;
}

// «hoy, 12:05», «ayer», «28 nov» o «30 sept 2025».
export function cuando(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    const hoy = new Date();
    const dias = Math.round((new Date(hoy.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000);
    if (dias === 0) return `hoy, ${d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`;
    if (dias === 1) return 'ayer';
    return d
        .toLocaleDateString('es-CL', { day: 'numeric', month: 'short', ...(d.getFullYear() !== hoy.getFullYear() ? { year: 'numeric' } : {}) })
        .replace('.', '');
}

export function EstadoDeLectura({ estado }: { estado: EstadoFuente }) {
    if (estado === 'pendiente') {
        return (
            <span className="con-punto text-muted-foreground">
                <span className="gira">
                    <LoaderCircleIcon size={14} strokeWidth={2} />
                </span>
                Leyendo…
            </span>
        );
    }
    return (
        <span className="con-punto">
            <i className={estado === 'fallida' ? 'pt alerta' : 'pt ok'} />
            {estado === 'fallida' ? 'No se pudo leer' : 'Listo'}
        </span>
    );
}

// Hasta 3 niveles de carpetas (`CarpetaDeConocimiento::TOPE`).
export const TOPE = 3;

/**
 * El árbol de carpetas: las hijas de cada una (null = las de arriba, en orden de nombre), la ruta desde arriba y
 * los conteos que suman lo de sus subcarpetas. `enOrden` es el árbol aplanado, para listas y selectores.
 */
export function useArbol(carpetas: Carpeta[]) {
    return useMemo(() => {
        const porId = new Map(carpetas.map((c) => [c.id, c]));
        const hijas = (id: number | null) => carpetas.filter((c) => c.padre_id === id);
        const ruta = (id: number): Carpeta[] => {
            const r: Carpeta[] = [];
            for (let c = porId.get(id); c; c = c.padre_id ? porId.get(c.padre_id) : undefined) r.unshift(c);
            return r;
        };
        const adentro = (id: number): Carpeta[] => hijas(id).flatMap((h) => [h, ...adentro(h.id)]);
        const suma = (id: number, campo: 'documentos' | 'datos' | 'fallidas' | 'leyendo') =>
            [porId.get(id)!, ...adentro(id)].reduce((t, c) => t + c[campo], 0);
        const alto = (id: number): number => 1 + Math.max(0, ...hijas(id).map((h) => alto(h.id)));
        const enOrden = hijas(null).flatMap((c) => [c, ...adentro(c.id)]);
        return { porId, hijas, ruta, adentro, suma, alto, enOrden, nivel: (id: number) => ruta(id).length };
    }, [carpetas]);
}

export type Arbol = ReturnType<typeof useArbol>;

export function RutaDeCarpeta({ arbol, id }: { arbol: Arbol; id: number }) {
    const r = arbol.ruta(id);
    return (
        <span className="ruta">
            {r.length > 1 && <span className="padres">{r.slice(0, -1).map((c) => `${c.nombre} › `)}</span>}
            <b>{r[r.length - 1]?.nombre}</b>
        </span>
    );
}

export const POR_PAGINA = 10;

// Página local de una lista: todas las tablas paginan, aunque hoy quepan en una.
export function usePagina<T>(lista: T[]) {
    const [pagina, setPagina] = useState(0);
    const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    const actual = Math.min(pagina, paginas - 1);
    return {
        filas: lista.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA),
        desde: lista.length ? actual * POR_PAGINA + 1 : 0,
        hasta: Math.min(lista.length, (actual + 1) * POR_PAGINA),
        total: lista.length,
        anterior: actual > 0 ? () => setPagina(actual - 1) : undefined,
        siguiente: actual < paginas - 1 ? () => setPagina(actual + 1) : undefined,
    };
}

export function Paginacion({ p, que }: { p: ReturnType<typeof usePagina>; que: [string, string] }) {
    return (
        <div className="pag">
            <span>
                {p.desde}–{p.hasta} de {p.total} {p.total === 1 ? que[0] : que[1]}
            </span>
            <button type="button" disabled={!p.anterior} onClick={p.anterior} aria-label="Anterior">
                <ChevronLeftIcon size={14} />
            </button>
            <button type="button" disabled={!p.siguiente} onClick={p.siguiente} aria-label="Siguiente">
                <ChevronRightIcon size={14} />
            </button>
        </div>
    );
}

// Sin tildes ni mayúsculas, para buscar.
export function plano(texto: string): string {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
