import { BarraLateral } from '@/components/barra-lateral';
import { Bienvenida } from '@/components/bienvenida';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Franjas } from '@/components/franjas';
import { HanamiZona } from '@/components/hanami-zona';
import { Probador } from '@/components/probador';
import { useSonidoDeMensajes } from '@/hooks/use-sonido-de-mensajes';
import { useMigas } from '@/layouts/app-layout';
import { Menu01Icon } from '@/lib/iconos';
import { EASE_SALIDA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle, DrawerTrigger } from '@hanami/ui/drawer';
import { HugeiconsIcon } from '@hugeicons/react';
import { router, usePage } from '@inertiajs/react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export const ATAJOS = [
    { teclas: 'Ctrl K', texto: 'Buscar una página o conversación' },
    { teclas: 'Ctrl /', texto: 'Ver los atajos de teclado' },
    { teclas: 'Ctrl B', texto: 'Plegar o abrir la barra lateral' },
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

/** El armazón de la app: barra de 200px a la izquierda (riel de 80px si está plegada; cajón en móvil) y el contenido a la derecha. */
/** La última pantalla que se mostró: Inertia remonta la página aunque sea la misma (otra conversación, otro filtro). */
let paginaAnterior: string | null = null;

/** En la bandeja la barra entra plegada para dar espacio; lo que hagas ahí dura mientras sigas en la bandeja. */
const BANDEJA = 'conversaciones/index';
let plegadaEnBandeja = true;

export default function AppBarraLayout({ children }: { children: ReactNode }) {
    const breadcrumbs = useMigas();
    const { props, component } = usePage<SharedData>();
    const { name, probador, bienvenida } = props;
    const [atajos, setAtajos] = useState(false);
    const [menu, setMenu] = useState(false);
    const enBandeja = component === BANDEJA;
    const pagina = useRef(component);
    pagina.current = component;
    const [plegada, setPlegada] = useState(() => {
        if (enBandeja) return paginaAnterior === BANDEJA ? plegadaEnBandeja : true;
        return typeof window !== 'undefined' && localStorage.getItem('barra-plegada') === '1';
    });
    const plegar = () =>
        setPlegada((p) => {
            // En la bandeja no se toca la preferencia del resto de la app.
            if (pagina.current === BANDEJA) plegadaEnBandeja = !p;
            else localStorage.setItem('barra-plegada', p ? '0' : '1');
            return !p;
        });
    useSonidoDeMensajes();

    // Ctrl + /: los atajos, como en Chatwoot.
    useEffect(() => {
        const alPresionar = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === '/') {
                e.preventDefault();
                setAtajos((a) => !a);
            }
            // Ctrl + B: plegar o abrir la barra, como en VS Code.
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'b') {
                e.preventDefault();
                plegar();
            }
        };
        window.addEventListener('keydown', alPresionar);
        return () => window.removeEventListener('keydown', alPresionar);
    }, []);

    useEffect(() => {
        // Por si el layout no se remonta al cambiar de pantalla: entrar o salir de la bandeja también pliega o restaura.
        if (paginaAnterior !== null && (paginaAnterior === BANDEJA) !== (component === BANDEJA)) {
            setPlegada(component === BANDEJA ? true : localStorage.getItem('barra-plegada') === '1');
        }
        if (component === BANDEJA && paginaAnterior !== BANDEJA) plegadaEnBandeja = true;
        paginaAnterior = component;
    }, [component]);

    // Al navegar se cierra el cajón del móvil.
    useEffect(() => router.on('start', () => setMenu(false)), []);

    return (
        <div className="bg-background flex h-[calc(100dvh-var(--reserva-dev,0px))] overflow-hidden text-sm">
            <HanamiZona
                className={cn(
                    'bg-sidebar border-sidebar-border hidden shrink-0 overflow-hidden border-r md:block',
                    'transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
                    plegada ? 'w-14' : 'w-[200px]',
                )}
            >
                <BarraLateral onAtajos={() => setAtajos(true)} plegada={plegada} onPlegar={plegar} />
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
                    // La key: al cambiar de pantalla entra sólo el contenido; la barra queda montada.
                    key={component}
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
