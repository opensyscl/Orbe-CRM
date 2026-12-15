import { type NegocioDelContacto } from './ventas';

export type Canal = 'whatsapp' | 'web';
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
    ultimoMensaje: { cuerpo: string; autor: Autor } | null;
};

export type Mensaje = {
    id: number;
    autor: Autor;
    cuerpo: string;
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
};

export type Vista = 'sin-atender' | 'menciones';
export type Filtros = { pestana: Pestana; estado: Estado; canal: Canal | null; orden: Orden; vista: Vista | null };

export type BandejaProps = {
    filtros: Filtros;
    conteos: { mias: number; sinAsignar: number; todas: number };
    conversaciones: ConversacionResumen[];
    /** La página que sigue de la lista (de a 100), o null si no hay más. */
    siguiente: number | null;
    conversacion: ConversacionDetalle | null;
    agentes: Persona[];
    etiquetasUsadas: string[];
    respuestasRapidas: RespuestaRapida[];
};

export type RespuestaRapida = { id: number; atajo: string; texto: string };
