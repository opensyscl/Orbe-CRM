import { type Canal } from '@/types/bandeja';
import { type Actividad } from './agenda';

export type Rango = '7' | '30';

export type MetricaId = 'conversaciones' | 'respuesta' | 'sin-equipo' | 'resueltas' | 'ganados';

export type Metrica = {
    id: MetricaId;
    titulo: string;
    modo: 'conteo' | 'porcentaje' | 'tiempo' | 'dinero';
    valor: string;
    sub: string | null;
    previo: string | null;
    /** Un valor por tramo (un día en 7 días, tres en 30), de 0 a 1; null es un tramo sin datos. */
    barras: (number | null)[];
};

/** Una etapa del embudo con cuántos negocios tiene (los cerrados, de los últimos 30 días). */
export type EtapaVenta = {
    id: number;
    nombre: string;
    desenlace: 'normal' | 'ganado' | 'perdido';
    cantidad: number;
    suma: number;
};

/** La última respuesta del bot y lo que le habían escrito. */
export type UltimaAccionAgente = {
    conversacion: number;
    contacto: string;
    semilla: number;
    canal: Canal;
    mensaje: string | null;
    respuesta: string;
    hora: string | null;
};

/** Una conversación tuya donde lo último lo escribió el contacto. */
export type Pendiente = { id: number; titulo: string; detalle: string | null; canal: Canal; desde: string | null };

/** Un paso de «Pon en marcha Orbe»: cuál es y si ya pasó. */
export type PasoPuestaEnMarcha = { id: 'conocimiento' | 'probar' | 'widget' | 'equipo' | 'responder' | 'negocio' | 'agenda'; hecho: boolean };

export type InicioProps = {
    metricas: Record<Rango, Metrica[]>;
    pendientes: Pendiente[];
    agente: UltimaAccionAgente | null;
    ventas: EtapaVenta[];
    agenda: Actividad[];
    puestaEnMarcha: PasoPuestaEnMarcha[] | null;
};
