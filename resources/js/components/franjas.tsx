import { Cancel01Icon, Clock01Icon, InformationCircleIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

const CERRADOS = 'anuncios-cerrados';

const TONO: Record<SharedData['anuncios'][number]['tono'], string> = {
    info: 'bg-info/10 text-info border-info/20',
    success: 'bg-success/10 text-success border-success/20',
    warning: 'bg-warning/10 text-warning border-warning/25',
    danger: 'bg-danger/10 text-danger border-danger/20',
};

const leerCerrados = (): number[] => {
    try {
        return JSON.parse(localStorage.getItem(CERRADOS) ?? '[]');
    } catch {
        return [];
    }
};

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;

/** Facturas del plan por pagar: avisa antes de que venzan y, vencidas, en rojo. No se cierra: se va al pagar. */
function FranjaDeuda({ deuda }: { deuda: NonNullable<SharedData['deuda']> }) {
    const vencida = deuda.vencidas > 0;
    const facturas = deuda.cantidad === 1 ? 'una factura' : `${deuda.cantidad} facturas`;
    const cuando = deuda.vence ? new Date(deuda.vence).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' }) : '';
    return (
        <div
            role="status"
            className={cn(
                'text-foreground flex items-center justify-center gap-3 border-b px-4 py-1.5 text-[13px]',
                vencida ? 'bg-danger/10 border-danger/20' : 'bg-warning/10 border-warning/25',
            )}
        >
            <span className="truncate">
                {vencida ? (
                    <>
                        Tienes {facturas} del plan <strong className="font-semibold">vencida{deuda.cantidad === 1 ? '' : 's'}</strong> por{' '}
                        {pesos(deuda.total)}.{deuda.suspendeEn ? ` Si pasan ${deuda.suspendeEn} días sin pago, la cuenta se suspende.` : ''}
                    </>
                ) : (
                    <>
                        Tienes {facturas} del plan por {pesos(deuda.total)} que vence el {cuando}.
                    </>
                )}
            </span>
            <Link
                href="/settings/plan"
                className={cn(
                    'text-primary-foreground shrink-0 rounded-full px-3 py-0.5 text-xs font-medium',
                    vencida ? 'bg-danger hover:bg-danger/90' : 'bg-warning hover:bg-warning/90',
                )}
            >
                Ver cómo pagar
            </Link>
        </div>
    );
}

/** La prueba: cuántos días quedan (o que terminó) y el link para contratar. No se cierra: se va al contratar. */
function FranjaPrueba({ prueba }: { prueba: NonNullable<NonNullable<SharedData['plan']>['prueba']> }) {
    const dias = prueba.terminada
        ? 'Tu prueba venció'
        : prueba.dias === 0
          ? 'Hoy es tu último día de prueba'
          : prueba.dias === 1
            ? 'Te queda 1 día de prueba'
            : `Te quedan ${prueba.dias} días de prueba`;
    return (
        <div role="status" className="franja-prueba border-border flex items-center justify-center gap-2 border-b px-4 py-1.5 text-[13px]">
            <HugeiconsIcon icon={Clock01Icon} size={15} aria-hidden className="text-info size-[15px] shrink-0" />
            <span className="truncate">
                {dias},{' '}
                <Link href="/settings/plan" className="font-semibold underline underline-offset-2">
                    contrata tu plan aquí
                </Link>{' '}
                desde {pesos(prueba.desde)} por persona al mes. Sin plazo forzoso.
            </span>
        </div>
    );
}

/**
 * Las franjas de arriba de la app: el super admin viendo la app como alguien (con el botón para volver) y los
 * anuncios del panel, que cada uno cierra (se recuerda en este navegador).
 */
export function Franjas() {
    const { props, url } = usePage<SharedData>();
    const { suplantando, anuncios, deuda, plan, auth } = props;
    // Sólo quien puede contratar ve la prueba; en Ajustes › Plan sobra.
    const prueba = auth.puede.gestionarEquipo && !url.startsWith('/settings/plan') ? (plan?.prueba ?? null) : null;
    const [cerrados, setCerrados] = useState(leerCerrados);
    const visibles = anuncios.filter((a) => !cerrados.includes(a.id));

    const cerrar = (id: number) => {
        const nuevos = [...cerrados, id];
        localStorage.setItem(CERRADOS, JSON.stringify(nuevos));
        setCerrados(nuevos);
    };

    if (!suplantando && !deuda && !prueba && visibles.length === 0) return null;

    return (
        <div className="shrink-0">
            {deuda && <FranjaDeuda deuda={deuda} />}
            {prueba && <FranjaPrueba prueba={prueba} />}
            {suplantando && (
                <div
                    role="status"
                    className="bg-warning/15 border-warning/30 text-foreground flex items-center justify-center gap-3 border-b px-4 py-1.5 text-[13px]"
                >
                    <span className="truncate">
                        Estás viendo la app como <strong className="font-semibold">{suplantando.nombre}</strong>. Lo que hagas queda a tu nombre.
                    </span>
                    <button
                        type="button"
                        onClick={() => router.post('/soporte/volver')}
                        className="bg-warning text-primary-foreground hover:bg-warning/90 shrink-0 rounded-full px-3 py-0.5 text-xs font-medium"
                    >
                        Volver al panel
                    </button>
                </div>
            )}
            {visibles.map((a) => (
                <div key={a.id} role="status" className={cn('flex items-center gap-3 border-b px-4 py-2 text-[13px]', TONO[a.tono])}>
                    <HugeiconsIcon icon={InformationCircleIcon} size={16} aria-hidden className="size-4 shrink-0" />
                    <p className="text-foreground min-w-0 flex-1 text-pretty">
                        <strong className="font-semibold">{a.titulo}</strong>
                        {a.cuerpo && <span className="text-muted-foreground"> · {a.cuerpo}</span>}
                        {a.link && (
                            <a href={a.link} target="_blank" rel="noreferrer" className="ml-2 font-medium underline underline-offset-2">
                                Ver más
                            </a>
                        )}
                    </p>
                    <button
                        type="button"
                        aria-label={`Cerrar el anuncio «${a.titulo}»`}
                        onClick={() => cerrar(a.id)}
                        className="hover:bg-foreground/5 text-muted-foreground grid size-7 shrink-0 place-items-center rounded-full"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={14} aria-hidden className="size-3.5" />
                    </button>
                </div>
            ))}
        </div>
    );
}
