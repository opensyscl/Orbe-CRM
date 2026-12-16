export type Plantilla = { valor: string; nombre: string; descripcion: string };

export type FilaAgente = {
    id: number;
    nombre: string;
    rol: string | null;
    plantilla: string;
    publicado: boolean;
    canales: string[];
    tono: 'cercano' | 'formal' | 'directo';
    puede_agendar: boolean;
    conversaciones: number;
    /** Lo último que contestó en una conversación real. */
    ultimo: string | null;
    editado: string | null;
};

export type FichaAgente = {
    id: number;
    nombre: string;
    plantilla: string;
    rol: string | null;
    tono: 'cercano' | 'formal' | 'directo';
    largo: 'corto' | 'medio' | 'largo';
    emojis: 'no' | 'poco' | 'varios';
    instrucciones: string | null;
    pasos: string[];
    nunca: string[];
    canales: string[];
    puede_agendar: boolean;
    publicado: boolean;
};

export type OpcionCanal = {
    valor: string;
    nombre: string;
    /** El agente publicado que ya lo atiende. */
    ocupado: string | null;
    detalle: string;
    /** Si ya recibe conversaciones. */
    conectado: boolean;
    ajustes: string | null;
};

export type FormularioAgente = Omit<FichaAgente, 'id' | 'plantilla'>;
