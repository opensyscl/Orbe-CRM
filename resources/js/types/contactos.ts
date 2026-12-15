import { type Canal, type Estado } from './bandeja';
import { type NegocioDelContacto } from './ventas';

export type ContactoFila = {
    id: number;
    nombre: string;
    empresa: string | null;
    correo: string | null;
    telefono: string | null;
    conversaciones: number;
    ultimaActividad: string | null;
};

export type ContactoDetalle = {
    id: number;
    nombre: string;
    cargo: string | null;
    empresa: string | null;
    correo: string | null;
    telefono: string | null;
    ubicacion: string | null;
    atributos: Record<string, string | number | boolean | null>;
    creado: string | null;
    totales: { conversaciones: number; negocios: number };
    conversaciones: { id: number; canal: Canal; estado: Estado; ultimoMensajeAt: string | null; ultimoMensaje: string | null }[];
    negocios: NegocioDelContacto[];
};

export type ContactosProps = {
    q: string;
    contactos: { datos: ContactoFila[]; total: number; siguiente: string | null; anterior: string | null };
    contacto: ContactoDetalle | null;
};
