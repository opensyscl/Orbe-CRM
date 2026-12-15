import { CargandoConversacion, VistaConversacion } from '@/components/bandeja/conversacion';
import { FichaContacto } from '@/components/bandeja/ficha';
import { ListaConversaciones } from '@/components/bandeja/lista';
import { conQuery, queryDe } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { useBandejaEnVivo } from '@/hooks/use-bandeja-en-vivo';
import { useNavegando } from '@/hooks/use-navegando';
import AppLayout from '@/layouts/app-layout';
import { BubbleChatIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type BandejaProps } from '@/types/bandeja';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, usePage } from '@inertiajs/react';
import { useState, useSyncExternalStore } from 'react';

const ANCHO = '(min-width: 1280px)';
const suscribir = (avisar: () => void) => {
    const mq = window.matchMedia(ANCHO);
    mq.addEventListener('change', avisar);
    return () => mq.removeEventListener('change', avisar);
};

/** Si cabe la tercera columna (la ficha al lado de la conversación). */
const useHayEspacio = () =>
    useSyncExternalStore(
        suscribir,
        () => window.matchMedia(ANCHO).matches,
        () => false,
    );

function Atajo({ teclas, texto }: { teclas: string; texto: string }) {
    return (
        <div className="flex items-center justify-between gap-6 text-sm">
            <span className="text-muted-foreground">{texto}</span>
            <kbd className="border-border bg-card rounded-md border px-1.5 py-0.5 font-sans text-xs">{teclas}</kbd>
        </div>
    );
}

function SinElegir({ className }: { className?: string }) {
    return (
        <div className={cn('flex min-w-0 flex-1 flex-col items-center justify-center gap-6 p-8 text-center', className)}>
            <div aria-hidden className="relative">
                <span className="bg-muted grid size-20 place-items-center rounded-3xl">
                    <HugeiconsIcon icon={BubbleChatIcon} size={36} strokeWidth={1.5} className="text-muted-foreground size-9" />
                </span>
                <span className="bg-primary/10 border-background absolute -right-2 -bottom-2 size-8 rounded-full border-4" />
            </div>
            <div className="grid gap-1">
                <h2 className="text-base font-semibold">Elige una conversación</h2>
                <p className="text-muted-foreground text-sm">Ábrela desde la lista para leerla y responder.</p>
            </div>
            <div className="grid w-full max-w-[280px] gap-2">
                <Atajo teclas="Ctrl K" texto="Buscar" />
                <Atajo teclas="Ctrl /" texto="Atajos de teclado" />
            </div>
        </div>
    );
}

export default function Conversaciones({ filtros, conteos, conversaciones, siguiente, conversacion, agentes }: BandejaProps) {
    const { auth } = usePage<SharedData>().props;
    useBandejaEnVivo(auth.user.id);
    const hayEspacio = useHayEspacio();
    // Abriendo una conversación desde «Elige una conversación»: el esqueleto al tiro, en vez del vacío.
    const abriendo = useNavegando((ruta) => ruta.startsWith('/conversaciones/'));
    const [fichaOculta, setFichaOculta] = useState(false);
    const [vista, setVista] = useState<'mensajes' | 'ficha'>('mensajes');
    const abierta = conversacion?.id ?? null;
    const fichaAlLado = hayEspacio && !fichaOculta && vista === 'mensajes';

    // Al cambiar de conversación se vuelve a los mensajes.
    const [ultima, setUltima] = useState(abierta);
    if (ultima !== abierta) {
        setUltima(abierta);
        setVista('mensajes');
    }

    return (
        <AppLayout>
            <Head title={conversacion ? conversacion.contacto.nombre : 'Conversaciones'} />
            <HanamiZona className="flex h-full min-h-0">
                <ListaConversaciones
                    filtros={filtros}
                    conteos={conteos}
                    conversaciones={conversaciones}
                    siguiente={siguiente}
                    abierta={abierta}
                    className={cn('border-border w-full shrink-0 md:w-[360px] md:border-r', (conversacion || abriendo) && 'hidden md:flex')}
                />
                {conversacion ? (
                    <>
                        <VistaConversacion
                            key={conversacion.id}
                            conversacion={conversacion}
                            agentes={agentes}
                            yo={auth.user.id}
                            volver={conQuery('/conversaciones', queryDe(filtros))}
                            vista={vista}
                            onVista={setVista}
                            fichaAlLado={hayEspacio ? !fichaOculta : null}
                            onAlternarFicha={() => setFichaOculta((o) => !o)}
                            className="flex-1"
                        />
                        {fichaAlLado && (
                            <FichaContacto conversacion={conversacion} agentes={agentes} className="border-border w-[320px] shrink-0 border-l" />
                        )}
                    </>
                ) : abriendo ? (
                    <CargandoConversacion className="flex-1" />
                ) : (
                    <SinElegir className="hidden md:flex" />
                )}
            </HanamiZona>
        </AppLayout>
    );
}
