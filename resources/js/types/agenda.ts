export type TipoActividad = 'llamada' | 'reunion' | 'seguimiento' | 'tarea' | 'cita';
export type EstadoCita = 'reservada' | 'confirmada' | 'cancelada' | 'no_vino';

/** Lo propio de una cita de Reservas. */
export type DatosCita = {
    servicio: { id: number; nombre: string; sesiones: number | null } | null;
    profesional: { id: number; nombre: string; foto: string | null } | null;
    paquete: string | null;
    precio: number | null;
    sesion: number | null;
    estado: EstadoCita;
};

/** Igual que Actividad::paraLaVista(). */
export type Actividad = {
    id: number;
    titulo: string;
    tipo: TipoActividad;
    notas: string | null;
    vence: string;
    termina: string;
    hecha: string | null;
    negocio: { id: number; titulo: string } | null;
    contacto: { id: number; nombre: string } | null;
    responsable: { id: number; nombre: string } | null;
    /** Sólo en las citas de Reservas. */
    cita?: DatosCita | null;
    /** Sólo en los eventos de Google Calendar: su enlace. No se editan aquí. */
    google?: string | null;
};

export type EventoGoogle = { id: string; titulo: string; vence: string; termina: string; todoElDia: boolean; enlace: string | null };

export type Horario = { dias: number[]; desde: string; hasta: string; duracion: number };

export type VistaAgenda = 'dia' | 'semana' | 'mes' | 'lista';

export type AgendaProps = {
    todos: boolean;
    vista: VistaAgenda;
    fecha: string;
    calendario: Actividad[];
    pendientes: Actividad[];
    hechas: Actividad[];
    tipos: { value: TipoActividad; label: string }[];
    google: { disponible: boolean; conectado: boolean; correo: string | null; eventos: EventoGoogle[] };
    horario: Horario;
    reservas: ReservasAgenda | null;
};

export type ServicioAgenda = {
    id: number;
    nombre: string;
    tipo: 'servicio' | 'sesiones' | 'clase' | 'paquete';
    precio: number;
    duracion: number;
    capacidad: number | null;
    sesiones: number | null;
    profesionales: number[];
};
export type ProfesionalAgenda = { id: number; nombre: string; foto: string | null };
export type ReservasAgenda = { servicios: ServicioAgenda[]; profesionales: ProfesionalAgenda[] };
