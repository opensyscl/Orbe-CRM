import { type Dia } from '@/components/reservas/comun';

// Igual que ServicioController::index().
export type Pago = 'no' | 'abono' | 'total';
export type Tipo = 'servicio' | 'sesiones' | 'clase' | 'paquete';
export type Restriccion = 'ninguna' | 'rango' | 'horas';
export type HoraDeClase = { dia: number; hora: string; profesional_id: number | null };
export type Incluido = { servicio_id: number; precio: number };

export type Servicio = {
    id: number;
    categoria_id: number;
    tipo: Tipo;
    nombre: string;
    precio: number;
    duracion: number;
    sesiones: number | null;
    capacidad: number | null;
    activo: boolean;
    en_linea: boolean;
    mostrar_duracion: boolean;
    mostrar_precio: boolean;
    descripcion: string | null;
    pago: Pago;
    abono: number | null;
    videollamada: boolean;
    a_domicilio: boolean;
    simultaneos: number | null;
    con_iva: boolean;
    descanso: number;
    comision: number;
    comision_tipo: '%' | '$';
    paquete_modo: 'secuencial' | 'paralelo' | null;
    restriccion: Restriccion;
    restriccion_datos: { semana?: Dia[]; horas?: string[]; dias?: number[] };
    horario_clase: HoraDeClase[];
    /** [ruta, url] */
    imagenes: [string, string][];
    profesionales: number[];
    recursos: number[];
    incluidos: Incluido[];
};
export type Categoria = { id: number; nombre: string };
export type Profesional = { id: number; nombre: string; foto: string | null; activo: boolean };
export type Recurso = { id: number; nombre: string; local: string | null; activo: boolean };

/** Los cuatro tipos, como el menú «Nuevo» de AgendaPro. */
export const TIPOS: { tipo: Tipo; titulo: string; detalle: string; nuevo: string }[] = [
    { tipo: 'servicio', titulo: 'Servicio', detalle: 'Lo de siempre: un corte, una consulta, un masaje.', nuevo: 'Nuevo servicio' },
    {
        tipo: 'sesiones',
        titulo: 'Servicio con sesiones',
        detalle: 'Se vende por un número de sesiones, como 6 de kinesiología.',
        nuevo: 'Nuevo servicio con sesiones',
    },
    { tipo: 'clase', titulo: 'Clase', detalle: 'Horario fijo y varios cupos, como spinning o yoga.', nuevo: 'Nueva clase' },
    { tipo: 'paquete', titulo: 'Paquete', detalle: 'Varios servicios juntos, uno tras otro o a la vez.', nuevo: 'Nuevo paquete' },
];

export const pesos = (n: number) => `$${n.toLocaleString('es-CL')}`;
export const minutos = (n: number) => (n < 60 || n % 60 ? `${n} min` : n === 60 ? '1 hora' : `${n / 60} horas`);
export const soloDigitos = (v: string) => v.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
export const conPuntos = (v: string) => (v ? Number(v).toLocaleString('es-CL') : '');
