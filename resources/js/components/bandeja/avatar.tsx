import { cn } from '@/lib/utils';
import { iniciales, tonoDe } from './util';

// Los dibujos de `public/image/avatars` (los mismos de wasin lite), para el contacto sin foto.
export const DIBUJOS = 15;

export function dibujoDeContacto(id: number): string {
    return `/image/avatars/persona-${(Math.abs(id) % DIBUJOS) + 1}.png`;
}

/**
 * Con `semilla` (el id del contacto) muestra siempre el mismo dibujo; sin ella (el equipo), la foto que subió
 * en su perfil o, si no tiene, las iniciales en un círculo con el tono que sale del nombre.
 */
export function Avatar({ nombre, semilla, foto, className }: { nombre: string; semilla?: number; foto?: string | null; className?: string }) {
    if (foto) {
        return <img src={foto} alt="" aria-hidden className={cn('bg-muted size-8 shrink-0 rounded-full object-cover', className)} />;
    }
    if (semilla !== undefined) {
        return (
            <img src={dibujoDeContacto(semilla)} alt="" aria-hidden className={cn('bg-muted size-8 shrink-0 rounded-full object-cover', className)} />
        );
    }

    return (
        <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold', tonoDe(nombre), className)}>
            {iniciales(nombre)}
        </span>
    );
}
