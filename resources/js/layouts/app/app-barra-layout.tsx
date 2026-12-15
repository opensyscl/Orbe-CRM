import { BarraLateral } from '@/components/barra-lateral';
import { Bienvenida } from '@/components/bienvenida';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Franjas } from '@/components/franjas';
import { HanamiZona } from '@/components/hanami-zona';
import { Probador } from '@/components/probador';
import { useSonidoDeMensajes } from '@/hooks/use-sonido-de-mensajes';
import { Menu01Icon } from '@/lib/iconos';
import { EASE_SALIDA } from '@/lib/movimiento';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle, DrawerTrigger } from '@hanami/ui/drawer';
import { HugeiconsIcon } from '@hugeicons/react';
import { router, usePage } from '@inertiajs/react';
import { motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';

export const ATAJOS = [
    { teclas: 'Ctrl K', texto: 'Buscar una página o conversación' },
    { teclas: 'Ctrl /', texto: 'Ver los atajos de teclado' },
    { teclas: 'Ctrl Enter', texto: 'Enviar la respuesta o la nota' },
];

function DialogoAtajos({ abierto, onCambio }: { abierto: boolean; onCambio: (abierto: boolean) => void }) {
    return (
        <Dialog open={abierto} onOpenChange={onCambio}>
            <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
            <DialogContent>
                <DialogTitle className="text-base font-semibold">Atajos de teclado</DialogTitle>
                <DialogDescription className="sr-only">Las teclas que sirven en toda la app.</DialogDescription>
                <dl className="grid gap-2 text-sm">
                    {ATAJOS.map((a) => (
                        <div key={a.teclas} className="flex items-center justify-between gap-4">
                            <dt className="text-muted-foreground">{a.texto}</dt>
                            <dd>
                                <kbd className="border-border bg-muted rounded-md border px-1.5 py-0.5 font-sans text-xs">{a.teclas}</kbd>
                            </dd>
                        </div>
                    ))}
                </dl>
                <div data-slot="row">
                    <DialogClose>Cerrar</DialogClose>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** El armazón de la app: barra de 200px a la izquierda (cajón en móvil) y el contenido a la derecha. */
/** La última pantalla que se mostró: Inertia remonta la página aunque sea la misma (otra conversación, otro filtro). */
let paginaAnterior: string | null = null;

export default function AppBarraLayout({ children, breadcrumbs = [] }: { children: ReactNode; breadcrumbs?: BreadcrumbItem[] }) {
    const { props, component } = usePage<SharedData>();
    const { name, probador, bienvenida } = props;
    const [atajos, setAtajos] = useState(false);
    const [menu, setMenu] = useState(false);
    useSonidoDeMensajes();

    // Ctrl + /: los atajos, como en Chatwoot.
    useEffect(() => {
        const alPresionar = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === '/') {
                e.preventDefault();
                setAtajos((a) => !a);
            }
        };
        window.addEventListener('keydown', alPresionar);
        return () => window.removeEventListener('keydown', alPresionar);
    }, []);

    useEffect(() => {
        paginaAnterior = component;
    }, [component]);

    // Al navegar se cierra el cajón del móvil.
    useEffect(() => router.on('start', () => setMenu(false)), []);

    return (
        <div className="bg-background flex h-[calc(100dvh-var(--reserva-dev,0px))] overflow-hidden text-sm">
            <HanamiZona className="bg-sidebar border-sidebar-border hidden w-[200px] shrink-0 border-r md:block">
                <BarraLateral onAtajos={() => setAtajos(true)} />
            </HanamiZona>

            <div className="flex min-w-0 flex-1 flex-col">
                <HanamiZona className="border-sidebar-border bg-sidebar flex h-12 shrink-0 items-center gap-2 border-b px-2 md:hidden">
                    <Drawer side="start" open={menu} onOpenChange={setMenu}>
                        <DrawerTrigger aria-label="Abrir menú" className="size-9! border-0 bg-transparent p-0!">
                            <HugeiconsIcon icon={Menu01Icon} size={18} className="size-[18px]" aria-hidden />
                        </DrawerTrigger>
                        <DrawerBackdrop className="bg-foreground/20 fixed inset-0" />
                        <DrawerContent className="bg-sidebar border-sidebar-border fixed! inset-y-0! top-0! left-0! h-dvh! w-[260px]! max-w-[85vw] gap-0! rounded-none! border-r p-0!">
                            <DrawerTitle className="sr-only">Menú</DrawerTitle>
                            <BarraLateral onAtajos={() => setAtajos(true)} />
                        </DrawerContent>
                    </Drawer>
                    <img src="/logo.svg" alt="" className="size-5 rounded" />
                    <span className="truncate font-medium">{name}</span>
                </HanamiZona>

                <Franjas />

                {breadcrumbs.length > 0 && (
                    <header className="border-sidebar-border flex h-12 shrink-0 items-center border-b px-6">
                        <Breadcrumbs breadcrumbs={breadcrumbs} />
                    </header>
                )}
                {/* Al llegar a otra página el contenido aparece suave (sólo opacidad: un transform rompería los `fixed` de adentro).
                    Navegar pasa decenas de veces al día: corto y sin desplazamiento. */}
                <motion.main
                    // Dentro de Ajustes el menú se queda quieto y sólo entra el contenido (lo anima SettingsLayout).
                    initial={
                        component === paginaAnterior || (component.startsWith('settings/') && paginaAnterior?.startsWith('settings/'))
                            ? false
                            : { opacity: 0 }
                    }
                    animate={{ opacity: 1, transition: { duration: 0.16, ease: EASE_SALIDA } }}
                    className="min-h-0 flex-1 overflow-y-auto"
                >
                    {children}
                </motion.main>
            </div>

            <HanamiZona>
                <DialogoAtajos abierto={atajos} onCambio={setAtajos} />
                {bienvenida && <Bienvenida />}
            </HanamiZona>
            {probador && <Probador />}
        </div>
    );
}
