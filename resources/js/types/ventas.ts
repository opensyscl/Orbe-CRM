import { type Actividad } from './agenda';
import { type Canal, type Estado } from './bandeja';

export type Desenlace = 'normal' | 'ganado' | 'perdido';

export type NegocioTarjeta = {
    id: number;
    titulo: string;
    monto: number;
    contacto: { id: number; nombre: string; empresa: string | null };
    responsable: { id: number; nombre: string } | null;
    actualizado: string | null;
};

export type Columna = { id: number; nombre: string; desenlace: Desenlace; suma: number; negocios: NegocioTarjeta[] };

export type NegocioDetalle = NegocioTarjeta & {
    etapaId: number;
    desenlace: Desenlace;
    notas: string | null;
    motivoPerdida: string | null;
    cerrado: string | null;
    creado: string | null;
    conversacion: { id: number; canal: Canal; estado: Estado } | null;
    contactoDetalle: { correo: string | null; telefono: string | null };
    actividades: Actividad[];
    historial: { id: number; de: string | null; a: string | null; quien: string | null; cuando: string | null }[];
};

export type Persona = { id: number; nombre: string };

export type VentasProps = {
    filtros: { q: string; mios: boolean };
    etapas: Columna[];
    equipo: Persona[];
    negocio: NegocioDetalle | null;
    diasCerrados: number;
    nuevo: { contacto: { id: number; nombre: string } | null; conversacionId: number | null } | null;
};

/** Un negocio en la ficha del contacto o de su conversación. */
export type NegocioDelContacto = { id: number; titulo: string; monto: number; etapa: string; desenlace: Desenlace };
