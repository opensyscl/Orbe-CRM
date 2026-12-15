import { type Actividad, type TipoActividad } from '@/types/agenda';

/** Color de cada tipo: fondo suave, raya y punto del filtro. Todo con tokens. */
export const COLOR_TIPO: Record<TipoActividad, { fondo: string; punto: string; borde: string; marcado: string }> = {
    llamada: {
        fondo: 'bg-info/12 hover:bg-info/18',
        punto: 'bg-info',
        borde: 'border-info!',
        marcado: 'data-checked:border-info data-checked:bg-info',
    },
    reunion: {
        fondo: 'bg-purple/12 hover:bg-purple/18',
        punto: 'bg-purple',
        borde: 'border-purple!',
        marcado: 'data-checked:border-purple data-checked:bg-purple',
    },
    seguimiento: {
        fondo: 'bg-success/14 hover:bg-success/20',
        punto: 'bg-success',
        borde: 'border-success!',
        marcado: 'data-checked:border-success data-checked:bg-success',
    },
    tarea: {
        fondo: 'bg-warning/12 hover:bg-warning/18',
        punto: 'bg-warning',
        borde: 'border-warning!',
        marcado: 'data-checked:border-warning data-checked:bg-warning',
    },
};

/** Los eventos de Google Calendar: neutros, para que se lean como «ocupado» y no como algo propio. */
export const FONDO_GOOGLE = 'bg-muted hover:bg-muted/70 border-l-2 border-foreground/25';
/** El fondo de un bloque según sea actividad o evento de Google. */
export const fondoDe = (a: Actividad) => (a.google !== undefined ? FONDO_GOOGLE : COLOR_TIPO[a.tipo].fondo);

export const ALTO_HORA = 64;
export const PASO = 15;

const dos = (n: number) => String(n).padStart(2, '0');

/** «2026-12-15» en la hora del navegador. */
export const claveDia = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
/** «10:00» en la hora del navegador. */
export const claveHora = (d: Date) => `${dos(d.getHours())}:${dos(d.getMinutes())}`;

export const desdeClave = (dia: string) => {
    const [a, m, d] = dia.split('-').map(Number);
    return new Date(a, m - 1, d);
};

export const sumarDias = (dia: string, n: number) => {
    const d = desdeClave(dia);
    return claveDia(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

export const lunesDe = (dia: string) => {
    const d = desdeClave(dia);
    return sumarDias(dia, -((d.getDay() + 6) % 7));
};

/** Las semanas completas (lunes a domingo) que tocan el mes del día dado. */
export function diasDelMes(dia: string) {
    const d = desdeClave(dia);
    const primero = claveDia(new Date(d.getFullYear(), d.getMonth(), 1));
    const offset = (desdeClave(primero).getDay() + 6) % 7;
    const semanas = Math.ceil((offset + new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) / 7);
    const inicio = sumarDias(primero, -offset);
    return Array.from({ length: semanas * 7 }, (_, i) => sumarDias(inicio, i));
}

export const minutosDelDia = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** «2026-12-15T10:30» para el backend (hora local, sin zona). */
export const fechaHora = (dia: string, minutos: number) => `${dia}T${dos(Math.floor(minutos / 60))}:${dos(minutos % 60)}`;

export const horaLegible = (minutos: number) => `${dos(Math.floor(minutos / 60) % 24)}:${dos(minutos % 60)}`;

export const titulo = (dia: string, opciones: Intl.DateTimeFormatOptions) => desdeClave(dia).toLocaleDateString('es-CL', opciones);

/** Reparte las actividades de un día en carriles para que las que se cruzan queden lado a lado. */
export function enCarriles(actividades: Actividad[]) {
    const orden = [...actividades].sort((a, b) => a.vence.localeCompare(b.vence) || b.termina.localeCompare(a.termina));
    const salida: { actividad: Actividad; carril: number; carriles: number }[] = [];
    let grupo: typeof salida = [];
    let finGrupo = 0;
    const cerrar = () => {
        const total = Math.max(1, ...grupo.map((g) => g.carril + 1));
        grupo.forEach((g) => salida.push({ ...g, carriles: total }));
        grupo = [];
    };
    for (const a of orden) {
        const ini = new Date(a.vence).getTime();
        const fin = Math.max(new Date(a.termina).getTime(), ini + PASO * 60000);
        if (grupo.length && ini >= finGrupo) cerrar();
        const ocupados = grupo.filter((g) => new Date(g.actividad.termina).getTime() > ini).map((g) => g.carril);
        let carril = 0;
        while (ocupados.includes(carril)) carril++;
        grupo.push({ actividad: a, carril, carriles: 1 });
        finGrupo = Math.max(finGrupo, fin);
    }
    cerrar();
    return salida;
}
