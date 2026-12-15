import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
    rol: 'admin' | 'agente' | null;
    puede: { gestionarEquipo: boolean };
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
    flash: { estado: string | null };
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
