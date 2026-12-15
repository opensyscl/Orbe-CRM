import { pedir, type Preparado } from '@/components/bienvenida/pedir';
import { aviso } from '@/lib/aviso';
import { TickDouble02Icon } from '@/lib/iconos';
import { ENTRA } from '@/lib/movimiento';
import { DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { HugeiconsIcon } from '@hugeicons/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

const RESPALDO: Preparado = {
    nombre: null,
    sugerencias: ['¿Cuál es su horario de atención?', '¿Cómo puedo hacer una reserva?'],
    tono: 'cercano',
    leido: false,
    ia: false,
};

const espera = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Paso 2: mientras el servidor lee el sitio, una lista que se va tachando. Cada línea aparece cuando
 * termina la anterior; la del sitio espera de verdad a la respuesta.
 */
export function PasoPreparando({ sitio, alTerminar }: { sitio: string | null; alTerminar: (p: Preparado) => void }) {
    const [hechos, setHechos] = useState(0);
    const partio = useRef(false);

    const dominio = sitio ? sitio.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : null;
    const lineas = [
        'Preparando los canales de atención para tus clientes',
        dominio ? `Buscando lo mejor de ${dominio}` : 'Leyendo lo que nos contaste de tu negocio',
        'Enseñándole a tu agente IA',
    ];

    useEffect(() => {
        // En desarrollo React monta dos veces: se prepara una sola.
        if (partio.current) return;
        partio.current = true;

        const preparado = pedir<Preparado>('/bienvenida/preparar').catch((e: Error) => {
            aviso.error({ titulo: 'No pudimos leer tu sitio', descripcion: e.message });
            return RESPALDO;
        });

        void (async () => {
            await espera(1100);
            setHechos(1);
            const [datos] = await Promise.all([preparado, espera(1200)]);
            setHechos(2);
            await espera(900);
            setHechos(3);
            await espera(600);
            alTerminar(datos);
        })();
    }, [alTerminar]);

    return (
        <div className="grid gap-6 px-8 py-8">
            <div className="grid gap-1">
                <DialogTitle className="text-[22px] leading-tight font-semibold tracking-tight text-balance">Preparando tu nuevo-crm</DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm text-pretty">
                    Toma unos segundos. No cierres esta ventana.
                </DialogDescription>
            </div>
            <ul aria-live="polite" className="grid gap-4">
                <AnimatePresence initial={false}>
                    {lineas.slice(0, hechos + 1).map((texto, i) => (
                        <motion.li
                            key={i}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0, transition: ENTRA }}
                            className="flex items-center gap-3 text-[15px]"
                        >
                            <span className="grid size-5 shrink-0 place-items-center">
                                {i < hechos ? (
                                    <motion.span
                                        initial={{ opacity: 0, scale: 0.6 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ type: 'spring', duration: 0.4, bounce: 0.3 }}
                                        className="text-success grid place-items-center"
                                    >
                                        <HugeiconsIcon icon={TickDouble02Icon} size={20} strokeWidth={2} className="size-5" aria-hidden />
                                    </motion.span>
                                ) : (
                                    <LoaderCircle className="text-muted-foreground size-4 animate-spin" aria-hidden />
                                )}
                            </span>
                            <span className={i < hechos ? 'text-foreground' : 'text-muted-foreground'}>
                                {texto}
                                <span className="sr-only">{i < hechos ? ' (listo)' : ' (en curso)'}</span>
                            </span>
                        </motion.li>
                    ))}
                </AnimatePresence>
            </ul>
        </div>
    );
}
