import { type SinRespuesta } from '@/components/aviso-sin-respuesta';
import { type NegocioDelContacto } from './ventas';

export type Canal = 'whatsapp' | 'web' | 'prueba';
export type Estado = 'abierta' | 'pendiente' | 'resuelta' | 'pospuesta';
export type Prioridad = 'baja' | 'media' | 'alta' | 'urgente';
export type Pestana = 'mias' | 'sin-asignar' | 'todas';
export type Orden = 'recientes' | 'antiguas';
export type Autor = 'contacto' | 'agente' | 'bot';

/** Contacto o persona del equipo; las del equipo traen su foto y si están ausentes. */
export type Persona = { id: number; nombre: string; foto?: string | null; ausente?: boolean };

export type ConversacionResumen = {
    id: number;
    contacto: Persona;
    canal: Canal;
    estado: Estado;
    prioridad: Prioridad | null;
    agente: Persona | null;
    etiquetas: string[];
    noLeidos: number;
    ultimoMensajeAt: string | null;
    resueltaAt: string | null;
    /** El agente IA está armando la respuesta (el cliente escribió hace menos de un minuto). */
    piensa: boolean;
    /** Fuera de la bandeja hasta que el cliente vuelva a escribir. */
    archivada: boolean;
    ultimoMensaje: { cuerpo: string; autor: Autor } | null;
};

/** Un archivo, foto o nota de voz que va con un mensaje. */
export type Adjunto = {
    tipo: 'imagen' | 'audio' | 'archivo';
    nombre: string;
    mime: string;
    bytes: number;
    url: string;
    segundos: number | null;
    muestras: number[] | null;
};

export type Mensaje = {
    id: number;
    autor: Autor;
    cuerpo: string;
    adjuntos?: Adjunto[];
    privado: boolean;
    leido: boolean;
    at: string;
    usuario: Persona | null;
};

export type Contacto = Persona & {
    cargo: string | null;
    empresa: string | null;
    correo: string | null;
    telefono: string | null;
    ubicacion: string | null;
    atributos: Record<string, string | number | boolean | null>;
};

export type ConversacionAnterior = {
    id: number;
    estado: Estado;
    canal: Canal;
    ultimoMensajeAt: string | null;
    ultimoMensaje: string | null;
};

export type ConversacionDetalle = Omit<ConversacionResumen, 'contacto'> & {
    contacto: Contacto;
    equipo: string | null;
    mensajes: Mensaje[];
    anteriores: ConversacionAnterior[];
    negocios: NegocioDelContacto[];
    /** El agente IA: el elegido (null = el de su canal), el publicado en el canal y si el bot está en pausa. */
    ia: {
        agenteId: number | null;
        delCanal: { id: number; nombre: string } | null;
        pausado: boolean;
        piensa: boolean;
        contesta: string | null;
        sinRespuesta: SinRespuesta | null;
    };
};

export type AgenteIaOpcion = { id: number; nombre: string; plantilla: string | null; publicado: boolean };

export type Vista = 'sin-atender' | 'menciones';
export type Filtros = { pestana: Pestana; estado: Estado; canal: Canal | null; orden: Orden; vista: Vista | null; archivadas: boolean };

export type BandejaProps = {
    filtros: Filtros;
    conteos: { mias: number; sinAsignar: number; todas: number };
    /** Cuántas hay en cada estado, con la pestaña, el canal y la vista de ahora. */
    porEstado: Record<Estado, number>;
    /** Cuántas hay en Archivadas, la entrada del final de la lista. */
    cuantasArchivadas: number;
    conversaciones: ConversacionResumen[];
    /** La página que sigue de la lista (de a 100), o null si no hay más. */
    siguiente: number | null;
    conversacion: ConversacionDetalle | null;
    agentes: Persona[];
    agentesIa?: AgenteIaOpcion[];
    etiquetasUsadas: string[];
    respuestasRapidas: RespuestaRapida[];
};

export type RespuestaRapida = { id: number; atajo: string; texto: string };
