import { Globe02Icon, RoboticIcon, WhatsappIcon } from '@/lib/iconos';
import { type Canal, type Estado, type Filtros, type Prioridad, type Vista } from '@/types/bandeja';

export const CANALES: Record<Canal, { nombre: string; icono: typeof WhatsappIcon }> = {
    whatsapp: { nombre: 'WhatsApp', icono: WhatsappIcon },
    web: { nombre: 'Web', icono: Globe02Icon },
    prueba: { nombre: 'Prueba', icono: RoboticIcon },
};

/** Cómo se llama cada estado en el filtro (en plural) y en la conversación. */
export const ESTADOS: Record<Estado, { plural: string; singular: string }> = {
    abierta: { plural: 'Abiertas', singular: 'Abierta' },
    pendiente: { plural: 'Pendientes', singular: 'Pendiente' },
    resuelta: { plural: 'Resueltas', singular: 'Resuelta' },
    pospuesta: { plural: 'Pospuestas', singular: 'Pospuesta' },
};

export const PRIORIDADES: Record<Prioridad, { nombre: string; clase: string }> = {
    baja: { nombre: 'Baja', clase: 'text-muted-foreground' },
    media: { nombre: 'Media', clase: 'text-primary' },
    alta: { nombre: 'Alta', clase: 'text-warning' },
    urgente: { nombre: 'Urgente', clase: 'text-danger' },
};

/** La query de la lista, sin los valores por defecto, para que la URL quede corta. */
export function queryDe(filtros: Filtros, cambios: Partial<Filtros> = {}) {
    const f = { ...filtros, ...cambios };
    const query: Record<string, string> = {};
    if (f.pestana !== 'mias') query.pestana = f.pestana;
    if (f.estado !== 'abierta') query.estado = f.estado;
    if (f.canal) query.canal = f.canal;
    if (f.orden !== 'recientes') query.orden = f.orden;
    if (f.vista) query.vista = f.vista;
    if (f.archivadas) query.archivadas = '1';
    return query;
}

export function conQuery(ruta: string, query: Record<string, string>) {
    const texto = new URLSearchParams(query).toString();
    return texto ? `${ruta}?${texto}` : ruta;
}

export function iniciales(nombre: string) {
    const partes = nombre.trim().split(/\s+/);
    return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? (partes[partes.length - 1][0] ?? '') : '')).toUpperCase();
}

const TONOS = [
    'bg-primary/10 text-primary',
    'bg-success/10 text-success',
    'bg-warning/10 text-warning',
    'bg-purple/10 text-purple',
    'bg-muted text-foreground/70',
];

function hash(texto: string) {
    let h = 0;
    for (const letra of texto) h = (h * 31 + letra.charCodeAt(0)) | 0;
    return Math.abs(h);
}

/** Cada etiqueta (y cada avatar) cae siempre en el mismo tono semántico. */
export const tonoDe = (texto: string) => TONOS[hash(texto) % TONOS.length];

/** «ahora», «5 min», «3 h», «2 d» o la fecha corta. */
export function haceCuanto(iso: string | null, ahora = Date.now()) {
    if (!iso) return '';
    const segundos = Math.max(0, (ahora - new Date(iso).getTime()) / 1000);
    if (segundos < 60) return 'ahora';
    if (segundos < 3600) return `${Math.floor(segundos / 60)} min`;
    if (segundos < 86400) return `${Math.floor(segundos / 3600)} h`;
    if (segundos < 86400 * 7) return `${Math.floor(segundos / 86400)} d`;
    const fecha = new Date(iso);
    const otroAno = fecha.getFullYear() !== new Date(ahora).getFullYear();
    return fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', ...(otroAno && { year: 'numeric' }) });
}

export const horaCorta = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });

/** «Hoy», «Ayer» o «lunes 8 de diciembre», para separar los mensajes por día. */
export function diaDe(iso: string, hoy = new Date()) {
    const fecha = new Date(iso);
    const inicio = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const dias = Math.round((inicio(hoy) - inicio(fecha)) / 86400000);
    if (dias === 0) return 'Hoy';
    if (dias === 1) return 'Ayer';
    const texto = fecha.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** El día en corto, para el separador del chat: «Hoy», «Ayer», «Sáb, 24 oct» (con año si no es este). */
export function diaCorto(iso: string, hoy = new Date()) {
    const relativo = diaDe(iso, hoy);
    if (relativo === 'Hoy' || relativo === 'Ayer') return relativo;
    const fecha = new Date(iso);
    const dia = fecha.toLocaleDateString('es-CL', { weekday: 'short' }).replace('.', '');
    const resto = fecha
        .toLocaleDateString('es-CL', { day: 'numeric', month: 'short', ...(fecha.getFullYear() !== hoy.getFullYear() && { year: 'numeric' }) })
        .replaceAll('-', ' ')
        .replace('.', '');
    return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${resto}`;
}

export const VISTAS: Record<Vista, string> = {
    'sin-atender': 'Sin atender',
    menciones: 'Menciones',
};
