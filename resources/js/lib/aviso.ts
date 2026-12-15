import { type ReactNode } from 'react';

/**
 * Avisos (toasts): se disparan desde cualquier parte con `aviso.exito({ titulo })` y los pinta
 * `<Avisos />` (components/avisos.tsx), montado una sola vez en app.tsx.
 */
export type EstadoAviso = 'exito' | 'error' | 'atencion' | 'info' | 'cargando' | 'accion';

export type OpcionesAviso = {
    titulo: string;
    descripcion?: ReactNode;
    /** Milisegundos antes de irse. `null` lo deja fijo hasta que lo cierren. */
    duracion?: number | null;
    accion?: { texto: string; alHacer: () => void };
};

export type Aviso = OpcionesAviso & { id: string; estado: EstadoAviso; creado: number; version: number };

export const DURACION = 6000;
/** Más de esto apilados y el más viejo se va. */
const MAXIMO = 3;

let avisos: Aviso[] = [];
const oyentes = new Set<() => void>();
let siguiente = 0;

function emitir() {
    oyentes.forEach((o) => o());
}

export function suscribir(oyente: () => void) {
    oyentes.add(oyente);
    return () => oyentes.delete(oyente);
}

export const leerAvisos = () => avisos;

function crear(estado: EstadoAviso, opciones: OpcionesAviso): string {
    const id = `aviso-${++siguiente}`;
    avisos = [...avisos, { ...opciones, id, estado, creado: Date.now(), version: 0 }].slice(-MAXIMO);
    emitir();
    return id;
}

/** Cambia un aviso en su lugar (lo usa `promesa` para pasar de «cargando» a «listo»). */
function actualizar(id: string, estado: EstadoAviso, opciones: OpcionesAviso) {
    avisos = avisos.map((a) => (a.id === id ? { ...opciones, id, estado, creado: Date.now(), version: a.version + 1 } : a));
    emitir();
}

function cerrar(id: string) {
    avisos = avisos.filter((a) => a.id !== id);
    emitir();
}

type OPromesa<T> = OpcionesAviso | ((dato: T) => OpcionesAviso);
const resolver = <T>(o: OPromesa<T>, dato: T) => (typeof o === 'function' ? o(dato) : o);

export const aviso = {
    exito: (o: OpcionesAviso) => crear('exito', o),
    error: (o: OpcionesAviso) => crear('error', o),
    atencion: (o: OpcionesAviso) => crear('atencion', o),
    info: (o: OpcionesAviso) => crear('info', o),
    accion: (o: OpcionesAviso & Required<Pick<OpcionesAviso, 'accion'>>) => crear('accion', o),
    cerrar,
    /** «Cargando…» mientras la promesa corre; después, éxito o error en el mismo aviso. */
    promesa<T>(promesa: Promise<T>, o: { cargando: OpcionesAviso; exito: OPromesa<T>; error: OPromesa<unknown> }): Promise<T> {
        const id = crear('cargando', { ...o.cargando, duracion: null });
        promesa.then(
            (dato) => actualizar(id, 'exito', resolver(o.exito, dato)),
            (falla) => actualizar(id, 'error', resolver(o.error, falla)),
        );
        return promesa;
    },
};
