export type TipoActividad = 'llamada' | 'reunion' | 'seguimiento' | 'tarea';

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
};
