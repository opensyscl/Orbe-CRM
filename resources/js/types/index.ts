import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
    rol: 'admin' | 'agente' | null;
    puede: { gestionarEquipo: boolean };
    /** El dueño del producto: pasa todos los permisos y cambia el plan sin pagar. */
    superAdmin: boolean;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface SharedData {
    name: string;
    /** El probador flotante (fuera de producción). */
    probador: boolean;
    quote: { message: string; author: string };
    auth: Auth;
    flash: { estado: string | null; aviso: { estado: 'exito' | 'error' | 'atencion' | 'info'; titulo: string; descripcion?: string } | null };
    /** Si a quien entra le toca la bienvenida (components/bienvenida.tsx). */
    bienvenida: boolean;
    /** El plan de la instalación (config/planes.php). Sin sesión, null. `prueba`: activado sin pago y con fecha de término. */
    plan: { id: string; nombre: string; funciones: string[]; prueba: { hasta: string; dias: number; desde: number; terminada: boolean } | null } | null;
    /** Los módulos que la empresa prendió (Ajustes › Empresa). */
    modulos: { reservas: boolean } | null;
    /** La empresa de quien está conectado (null en el panel del super admin sin empresa). */
    empresa: { id: number; nombre: string } | null;
    /** El super admin entró como esta persona. */
    suplantando: { nombre: string } | null;
    porLeer: { mias: number; todas: number; menciones: number; sinAtender: number; whatsapp: number; web: number } | null;
    deuda: { cantidad: number; total: number; vencidas: number; vence: string | null; suspendeEn: number | null } | null;
    /** Avisos del super admin para todas las empresas. */
    anuncios: { id: number; titulo: string; cuerpo: string | null; tono: 'info' | 'success' | 'warning' | 'danger'; link: string | null }[];
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string | null;
    ausente: boolean;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}
