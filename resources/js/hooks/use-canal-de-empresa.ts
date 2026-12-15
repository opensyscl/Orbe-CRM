import { type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';

/** El canal en vivo de la empresa de quien está conectado: `empresa.{id}.bandeja`, `empresa.{id}.agenda`. */
export function useCanalDeEmpresa(canal: 'bandeja' | 'agenda') {
    const { empresa } = usePage<SharedData>().props;
    return `empresa.${empresa?.id ?? 0}.${canal}`;
}
