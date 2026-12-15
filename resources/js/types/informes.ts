import { type Canal } from './bandeja';
import { type Metrica } from './inicio';

export type RangoInforme = 7 | 30 | 90;

/** Lo que entró, lo que se resolvió y la mediana de la primera respuesta, en segundos. */
type Fila = { conversaciones: number; resueltas: number; respuesta: number | null };

export type InformesProps = {
    rango: RangoInforme;
    tarjetas: Metrica[];
    dias: { fecha: string; entraron: number; resueltas: number }[];
    canales: (Fila & { canal: Canal })[];
    personas: (Fila & { id: number | null; nombre: string })[];
    etiquetas: { etiqueta: string; conversaciones: number }[];
};
