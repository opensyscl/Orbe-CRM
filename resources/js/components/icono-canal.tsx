import { type CanalAjuste } from '@/components/canales';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import type { CSSProperties } from 'react';

const TAMANOS = {
    menu: { caja: '', icono: 'size-4' },
    tarjeta: { caja: 'size-10 rounded-xl', icono: 'size-5' },
    cabecera: { caja: 'size-12 rounded-2xl', icono: 'size-6' },
} as const;

/** El color del canal, sacado de su `tono` (`bg-danger/10 text-danger` → `danger`). */
export const colorDe = (c: Pick<CanalAjuste, 'tono'>) => c.tono.match(/text-([a-z]+)/)?.[1] ?? 'primary';

/**
 * El ícono de un canal. Las marcas (WhatsApp, Slack…) van con su logo oficial sobre una tesela blanca;
 * los genéricos (chat, correo, teléfono, SMS), con su ícono sobre una tesela del color del canal.
 * En `menu` va sin tesela, sólo el ícono.
 */
export function IconoCanal({ canal, tamano }: { canal: Pick<CanalAjuste, 'icono' | 'logo'> & { tono?: string }; tamano: keyof typeof TAMANOS }) {
    const t = TAMANOS[tamano];
    const glifo = canal.logo ? (
        <img src={canal.logo} alt="" aria-hidden width={24} height={24} draggable={false} className={cn(t.icono, 'object-contain')} />
    ) : (
        <HugeiconsIcon icon={canal.icono} size={24} aria-hidden className={cn(t.icono, 'shrink-0')} />
    );
    if (tamano === 'menu') return <span className="grid size-4 shrink-0 place-items-center">{glifo}</span>;

    return canal.logo ? (
        <span className={cn('border-border bg-card grid shrink-0 place-items-center border shadow-xs', t.caja)}>{glifo}</span>
    ) : (
        <span
            style={{ '--tono': `var(--color-${canal.tono ? colorDe({ tono: canal.tono }) : 'primary'})` } as CSSProperties}
            className={cn('tesela-tono grid shrink-0 place-items-center text-(--tono)', t.caja)}
        >
            {glifo}
        </span>
    );
}
