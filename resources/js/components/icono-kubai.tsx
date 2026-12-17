import { createIcon } from '@/lib/kubai/api.js';
import book from '@/lib/kubai/icons/book-open.js';
import bot from '@/lib/kubai/icons/bot.js';
import briefcase from '@/lib/kubai/icons/briefcase.js';
import calendar from '@/lib/kubai/icons/calendar.js';
import chartBar from '@/lib/kubai/icons/chart-bar.js';
import chartLine from '@/lib/kubai/icons/chart-line.js';
import contactBook from '@/lib/kubai/icons/contact-book.js';
import globe from '@/lib/kubai/icons/globe.js';
import home from '@/lib/kubai/icons/home.js';
import inbox from '@/lib/kubai/icons/inbox.js';
import mail from '@/lib/kubai/icons/mail.js';
import resuelta from '@/lib/kubai/icons/message-circle-check.js';
import message from '@/lib/kubai/icons/message-circle.js';
import notebook from '@/lib/kubai/icons/notebook.js';
import phone from '@/lib/kubai/icons/phone.js';
import settings from '@/lib/kubai/icons/settings.js';
import userCheck from '@/lib/kubai/icons/user-check.js';
import userStar from '@/lib/kubai/icons/user-star.js';
import { cn } from '@/lib/utils';
import { useEffect, useRef } from 'react';

/** Los iconos animados de Kubai (en capas, MIT) que usan el menú lateral y los menús de la conversación. */
export const KUBAI = {
    home,
    inbox,
    message,
    phone,
    globe,
    bot,
    book,
    contactBook,
    chartLine,
    calendar,
    chartBar,
    settings,
    mail,
    userCheck,
    userStar,
    resuelta,
    briefcase,
    notebook,
};
export type NombreKubai = keyof typeof KUBAI;

/**
 * Icono de Kubai que se anima cuando el cursor pasa o el teclado enfoca el elemento con `data-kubai-trigger` que lo
 * contiene. El motor ya respeta `prefers-reduced-motion`: con movimiento reducido salta al estado final sin animar.
 */
export function IconoKubai({ icono, size = 20, className }: { icono: NombreKubai; size?: number; className?: string }) {
    const lugar = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const svg = createIcon(KUBAI[icono], { size, trigger: 'parent' }) as SVGSVGElement & { kubai?: { destroy(): void } };
        lugar.current?.append(svg);
        return () => {
            svg.kubai?.destroy();
            svg.remove();
        };
    }, [icono, size]);

    return (
        <span
            ref={lugar}
            aria-hidden
            className={cn('text-muted-foreground inline-grid shrink-0 place-items-center [&>svg]:block [&>svg]:size-full!', className)}
            style={{ width: size, height: size }}
        />
    );
}
