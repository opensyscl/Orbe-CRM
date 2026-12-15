import { PasoAgente } from '@/components/bienvenida/paso-agente';
import { PasoPreparando } from '@/components/bienvenida/paso-preparando';
import { PasoSitio } from '@/components/bienvenida/paso-sitio';
import { type Preparado } from '@/components/bienvenida/pedir';
import { aviso } from '@/lib/aviso';
import { ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Dialog, DialogBackdrop, DialogContent } from '@hanami/ui/dialog';
import { router } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useState } from 'react';

type Paso = { es: 'sitio' } | { es: 'preparando'; sitio: string | null } | { es: 'agente'; preparado: Preparado };

const ANCHO: Record<Paso['es'], string> = {
    sitio: 'w-[min(860px,calc(100vw-32px))]',
    preparando: 'w-[min(540px,calc(100vw-32px))]',
    agente: 'w-[min(560px,calc(100vw-32px))]',
};

/**
 * La bienvenida al crear la cuenta, en tres pasos: el sitio del negocio, la preparación (lee el sitio)
 * y la prueba del agente IA. No se cierra con Esc ni tocando afuera: se termina o se omite.
 */
export function Bienvenida() {
    const [paso, setPaso] = useState<Paso>({ es: 'sitio' });
    const [terminando, setTerminando] = useState(false);

    const preparar = useCallback((sitio: string | null) => setPaso({ es: 'preparando', sitio }), []);
    const probar = useCallback((preparado: Preparado) => setPaso({ es: 'agente', preparado }), []);

    const terminar = () =>
        router.post(
            '/bienvenida/terminar',
            {},
            {
                preserveScroll: true,
                onStart: () => setTerminando(true),
                onFinish: () => setTerminando(false),
                onSuccess: () => aviso.exito({ titulo: 'Todo listo para empezar', descripcion: 'Tu agente IA ya conoce tu negocio.' }),
            },
        );

    return (
        <Dialog open onOpenChange={() => {}}>
            <DialogBackdrop className="bg-foreground/30 fixed inset-0" />
            <DialogContent className={cn('max-h-[calc(100dvh-32px)]! gap-0! overflow-hidden rounded-3xl! p-0!', ANCHO[paso.es])}>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={paso.es}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0, transition: ENTRA }}
                        exit={{ opacity: 0, transition: SE_VA }}
                    >
                        {paso.es === 'sitio' && <PasoSitio alSeguir={preparar} />}
                        {paso.es === 'preparando' && <PasoPreparando sitio={paso.sitio} alTerminar={probar} />}
                        {paso.es === 'agente' && <PasoAgente preparado={paso.preparado} alTerminar={terminar} terminando={terminando} />}
                    </motion.div>
                </AnimatePresence>
            </DialogContent>
        </Dialog>
    );
}
