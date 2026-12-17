import { IconoKubai, type NombreKubai } from '@/components/icono-kubai';
import { SimboloOrbe } from '@/components/marca-orbe';
import { MenuCuenta } from '@/components/menu-cuenta';
import { useAvisosPersonales } from '@/hooks/use-avisos-personales';
import { useCanalDeEmpresa } from '@/hooks/use-canal-de-empresa';
import {
    Analytics01Icon,
    Archive02Icon,
    ArrowDown01Icon,
    BookOpen01Icon,
    Briefcase01Icon,
    BubbleChatIcon,
    Calendar03Icon,
    ContactBookIcon,
    Globe02Icon,
    GridViewIcon,
    Home01Icon,
    InboxIcon,
    PencilEdit02Icon,
    RoboticIcon,
    Search01Icon,
    Settings01Icon,
    SidebarLeft01Icon,
    Store01Icon,
    Target02Icon,
    UserGroupIcon,
    WhatsappIcon,
} from '@/lib/iconos';
import { EASE_SALIDA, ENTRA, NUMERO, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Button } from '@hanami/ui/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@hanami/ui/collapsible';
import { Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from '@hanami/ui/command';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle, DialogTrigger } from '@hanami/ui/dialog';
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from '@hanami/ui/menu';
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from '@hanami/ui/tooltip';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import NumberFlow from '@number-flow/react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';

type Destino = { valor: string; texto: string; href: string; icono: IconSvgElement; kubai?: NombreKubai };

/** Lo que la barra y el buscador (Ctrl K) llevan a alguna parte. */
export const DESTINOS: Destino[] = [
    { valor: 'inicio', texto: 'Inicio', href: '/inicio', icono: Home01Icon, kubai: 'home' },
    { valor: 'mias', texto: 'Mi bandeja', href: '/conversaciones', icono: InboxIcon, kubai: 'inbox' },
    { valor: 'todas', texto: 'Todas las conversaciones', href: '/conversaciones?pestana=todas', icono: BubbleChatIcon },
    { valor: 'menciones', texto: 'Menciones', href: '/conversaciones?pestana=todas&vista=menciones', icono: BubbleChatIcon },
    { valor: 'sin-atender', texto: 'Sin atender', href: '/conversaciones?pestana=todas&vista=sin-atender', icono: BubbleChatIcon },
    { valor: 'sin-asignar', texto: 'Sin asignar', href: '/conversaciones?pestana=sin-asignar', icono: BubbleChatIcon },
    { valor: 'whatsapp', texto: 'Canal WhatsApp', href: '/conversaciones?pestana=todas&canal=whatsapp', icono: WhatsappIcon, kubai: 'phone' },
    { valor: 'web', texto: 'Canal Web', href: '/conversaciones?pestana=todas&canal=web', icono: Globe02Icon, kubai: 'globe' },
    { valor: 'agentes', texto: 'Agentes', href: '/agentes', icono: RoboticIcon, kubai: 'bot' },
    { valor: 'conocimiento', texto: 'Conocimiento', href: '/conocimiento', icono: BookOpen01Icon, kubai: 'book' },
    { valor: 'contactos', texto: 'Contactos', href: '/contactos', icono: ContactBookIcon, kubai: 'contactBook' },
    { valor: 'ventas', texto: 'Ventas', href: '/ventas', icono: Target02Icon, kubai: 'chartLine' },
    { valor: 'agenda', texto: 'Agenda', href: '/agenda', icono: Calendar03Icon, kubai: 'calendar' },
    { valor: 'profesionales', texto: 'Profesionales', href: '/reservas/profesionales', icono: UserGroupIcon, kubai: 'userStar' },
    { valor: 'locales', texto: 'Locales', href: '/reservas/locales', icono: Store01Icon, kubai: 'home' },
    { valor: 'servicios', texto: 'Servicios', href: '/reservas/servicios', icono: Briefcase01Icon, kubai: 'briefcase' },
    { valor: 'recursos', texto: 'Recursos', href: '/reservas/recursos', icono: GridViewIcon },
    { valor: 'inventario', texto: 'Inventario', href: '/productos', icono: Archive02Icon },
    { valor: 'movimientos', texto: 'Movimiento de stock', href: '/productos/movimientos', icono: Archive02Icon },
    { valor: 'ventas-productos', texto: 'Venta de productos', href: '/productos/ventas', icono: Archive02Icon },
    { valor: 'informes', texto: 'Informes', href: '/informes', icono: Analytics01Icon, kubai: 'chartBar' },
    { valor: 'ajustes', texto: 'Ajustes', href: '/settings/profile', icono: Settings01Icon, kubai: 'settings' },
];

const item =
    'flex h-8 w-full min-w-0 items-center justify-start gap-2 rounded-lg border-0 bg-transparent px-2 text-left text-sm font-normal text-sidebar-foreground no-underline transition-colors hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring active:scale-100';

/** En qué lugar de la barra está la URL actual. */
function lugarActual(url: string) {
    const [ruta, texto = ''] = url.split('?');
    const query = new URLSearchParams(texto);
    if (ruta.startsWith('/inicio')) return 'inicio';
    if (ruta.startsWith('/settings')) return 'ajustes';
    if (ruta.startsWith('/contactos')) return 'contactos';
    if (ruta.startsWith('/agentes')) return 'agentes';
    if (ruta.startsWith('/conocimiento')) return 'conocimiento';
    if (ruta.startsWith('/informes')) return 'informes';
    if (ruta.startsWith('/ventas')) return 'ventas';
    if (ruta.startsWith('/agenda')) return 'agenda';
    if (ruta.startsWith('/reservas/profesionales')) return 'profesionales';
    if (ruta.startsWith('/reservas/locales')) return 'locales';
    if (ruta.startsWith('/reservas/servicios')) return 'servicios';
    if (ruta.startsWith('/reservas/recursos')) return 'recursos';
    if (ruta.startsWith('/productos/movimientos')) return 'movimientos';
    if (ruta.startsWith('/productos/ventas')) return 'ventas-productos';
    if (ruta.startsWith('/productos')) return 'inventario';
    if (!ruta.startsWith('/conversaciones')) return null;
    const vista = query.get('vista');
    if (vista) return vista;
    const canal = query.get('canal');
    if (canal) return canal;
    return query.get('pestana') ?? 'mias';
}

function Icono({ icono }: { icono: IconSvgElement }) {
    return <HugeiconsIcon icon={icono} size={16} strokeWidth={1.8} className="size-4 shrink-0 opacity-80" aria-hidden />;
}

function ItemNav({
    destino,
    texto,
    activo,
    nombre,
    icono = true,
    porLeer = 0,
    suave = false,
}: {
    destino: Destino;
    texto?: string;
    activo: boolean;
    nombre?: string;
    icono?: boolean;
    porLeer?: number;
    /** El número en gris: dentro de Conversaciones sólo «Todas» lleva el azul. */
    suave?: boolean;
}) {
    return (
        <Button
            render={<Link href={destino.href} prefetch />}
            data-kubai-trigger={icono && destino.kubai ? '' : undefined}
            aria-label={nombre}
            aria-current={activo ? 'page' : undefined}
            className={cn(item, activo && 'bg-sidebar-accent font-medium')}
        >
            {icono && (destino.kubai ? <IconoKubai icono={destino.kubai} /> : <Icono icono={destino.icono} />)}
            <span className="truncate">{texto ?? destino.texto}</span>
            <Contador n={porLeer} suave={suave} />
        </Button>
    );
}

/**
 * El número de mensajes por leer. Aparece y se va con un pop corto; cuando llega uno nuevo, los dígitos ruedan
 * (NumberFlow) y la pastilla da un saltito. Con movimiento reducido sólo cambia el número.
 */
function Contador({ n, className = '-mr-1 ml-auto shrink-0', suave = false }: { n: number; className?: string; suave?: boolean }) {
    const quieto = useReducedMotion();
    const [salto, animar] = useAnimate<HTMLSpanElement>();
    const antes = useRef(n);

    useEffect(() => {
        if (n > antes.current && antes.current > 0 && salto.current && !quieto) {
            void animar(salto.current, { scale: [1, 1.18, 1] }, { duration: 0.34, ease: EASE_SALIDA });
        }
        antes.current = n;
    }, [n, quieto, animar, salto]);

    return (
        <AnimatePresence initial={false}>
            {n > 0 && (
                <motion.span
                    key="contador"
                    initial={{ opacity: 0, scale: quieto ? 1 : 0.6 }}
                    animate={{ opacity: 1, scale: 1, transition: quieto ? ENTRA : { type: 'spring', duration: 0.35, bounce: 0.3 } }}
                    exit={{ opacity: 0, scale: quieto ? 1 : 0.6, transition: SE_VA }}
                    className={className}
                >
                    <span
                        ref={salto}
                        className={cn(
                            'grid h-[18px] min-w-[18px] place-items-center rounded-[6px] px-1 pb-px text-[11px] leading-none font-semibold tabular-nums',
                            suave ? 'bg-muted-foreground/12 text-muted-foreground' : 'contador-kubai',
                        )}
                    >
                        <NumberFlow value={Math.min(n, 99)} suffix={n > 99 ? '+' : undefined} {...NUMERO} />
                        <span className="sr-only"> sin leer</span>
                    </span>
                </motion.span>
            )}
        </AnimatePresence>
    );
}

function Grupo({ texto, kubai, nombre, children }: { texto: string; kubai?: NombreKubai; nombre?: string; children: ReactNode }) {
    return (
        <Collapsible defaultOpen>
            <CollapsibleTrigger aria-label={nombre} data-kubai-trigger={kubai ? '' : undefined} className={cn(item, 'group')}>
                {kubai && <IconoKubai icono={kubai} />}
                <span className="truncate">{texto}</span>
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    className="text-muted-foreground ml-auto size-3.5 transition-transform group-data-[closed]:-rotate-90"
                    aria-hidden
                />
            </CollapsibleTrigger>
            <CollapsiblePanel className="border-sidebar-border ms-[15px] flex flex-col gap-px border-s ps-2 pt-px">{children}</CollapsiblePanel>
        </Collapsible>
    );
}

type Resultado = { id: number; contacto: string; canal: 'whatsapp' | 'web'; estado: string; fragmento: string | null };

/** Lo que se escribe en el buscador, consultado al servidor un momento después de dejar de escribir. */
function useBusqueda(abierto: boolean) {
    const [texto, setTexto] = useState('');
    const [resultados, setResultados] = useState<Resultado[]>([]);
    const [estado, setEstado] = useState<'idle' | 'loading' | 'error'>('idle');

    useEffect(() => {
        const q = texto.trim();
        if (!abierto || q.length < 2) {
            setResultados([]);
            setEstado('idle');
            return;
        }
        const control = new AbortController();
        setEstado('loading');
        const espera = window.setTimeout(() => {
            fetch(`/buscar?q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' }, signal: control.signal })
                .then((r) => (r.ok ? r.json() : Promise.reject(r)))
                .then((d: { resultados: Resultado[] }) => {
                    setResultados(d.resultados);
                    setEstado('idle');
                })
                .catch((e: unknown) => {
                    if (!(e instanceof DOMException && e.name === 'AbortError')) setEstado('error');
                });
        }, 200);
        return () => {
            window.clearTimeout(espera);
            control.abort();
        };
    }, [texto, abierto]);

    useEffect(() => {
        if (!abierto) setTexto('');
    }, [abierto]);

    return { texto, setTexto, resultados, estado };
}

/** Ctrl K: ir a cualquier parte de la app o a una conversación de la lista que se está viendo. */
function Buscador({ compacto = false }: { compacto?: boolean }) {
    const { conversaciones } = usePage<{ conversaciones?: { id: number; contacto: { nombre: string } }[] }>().props;
    const [abierto, setAbierto] = useState(false);
    const { texto, setTexto, resultados, estado } = useBusqueda(abierto);
    const buscando = texto.trim().length >= 2;
    const ir = (valor: string) => {
        setAbierto(false);
        const destino = DESTINOS.find((d) => d.valor === valor);
        if (destino) return router.visit(destino.href);
        const id = valor.replace(/^(conversacion|resultado)-/, '');
        // Desde la lista se queda en la misma pestaña; un resultado puede estar en cualquiera.
        router.visit(valor.startsWith('resultado-') ? `/conversaciones/${id}?pestana=todas` : `/conversaciones/${id}${window.location.search}`);
    };

    return (
        <Dialog open={abierto} onOpenChange={setAbierto}>
            {compacto ? (
                <DialogTrigger
                    shortcut="mod+k"
                    aria-label="Buscar"
                    title="Buscar (Ctrl K)"
                    className="border-sidebar-border text-muted-foreground hover:text-foreground bg-background size-9! rounded-xl border p-0!"
                >
                    <HugeiconsIcon icon={Search01Icon} size={17} className="size-[17px]" aria-hidden />
                </DialogTrigger>
            ) : (
                <DialogTrigger
                    shortcut="mod+k"
                    className="border-sidebar-border text-muted-foreground hover:bg-background bg-background h-8 min-w-0 flex-1 justify-start gap-2 rounded-lg border px-2 text-sm font-normal"
                >
                    <HugeiconsIcon icon={Search01Icon} size={16} className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">Buscar...</span>
                    <kbd className="border-sidebar-border ml-auto rounded border px-1 font-sans text-[10px] leading-4">Ctrl K</kbd>
                </DialogTrigger>
            )}
            <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
            <DialogContent className="top-[15vh]! w-[min(560px,calc(100vw-32px))] translate-y-0! gap-3! p-3!">
                <DialogTitle className="sr-only">Buscar</DialogTitle>
                <Command
                    onAction={ir}
                    query={texto}
                    onQueryChange={setTexto}
                    status={estado}
                    // Lo del servidor ya viene filtrado; las páginas se filtran acá.
                    filter={(item, q) => String(item.value).startsWith('resultado-') || item.label.toLowerCase().includes(q.toLowerCase())}
                >
                    <div className="border-border flex items-center gap-2 border-b px-2 pb-2">
                        <HugeiconsIcon icon={Search01Icon} size={16} className="text-muted-foreground size-4" aria-hidden />
                        <CommandInput
                            aria-label="Buscar en la app"
                            placeholder="Busca una página o una conversación"
                            className="h-9 flex-1 border-0 bg-transparent text-sm outline-none"
                        />
                    </div>
                    <CommandEmpty className="text-muted-foreground px-3 py-6 text-center text-sm">No encontramos nada con ese texto.</CommandEmpty>
                    <CommandList className="max-h-[50vh] min-w-0! overflow-auto border-0! p-0!">
                        <CommandGroup>
                            <CommandGroupLabel className="text-muted-foreground px-2 py-1 text-xs">Ir a</CommandGroupLabel>
                            {DESTINOS.map((d) => (
                                <CommandItem
                                    key={d.valor}
                                    value={d.valor}
                                    label={d.texto}
                                    className="data-[highlighted]:bg-accent flex h-9 items-center gap-2 rounded-lg px-2 text-sm"
                                >
                                    <Icono icono={d.icono} />
                                    {d.texto}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                        {buscando && resultados.length > 0 && (
                            <CommandGroup>
                                <CommandGroupLabel className="text-muted-foreground px-2 py-1 text-xs">Conversaciones</CommandGroupLabel>
                                {resultados.map((r) => (
                                    <CommandItem
                                        key={r.id}
                                        value={`resultado-${r.id}`}
                                        label={r.contacto}
                                        className="data-[highlighted]:bg-accent flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 text-sm"
                                    >
                                        <Icono icono={r.canal === 'whatsapp' ? WhatsappIcon : Globe02Icon} />
                                        <span className="grid min-w-0">
                                            <span className="truncate">{r.contacto}</span>
                                            {r.fragmento && <span className="text-muted-foreground truncate text-xs">{r.fragmento}</span>}
                                        </span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                        {!buscando && conversaciones && conversaciones.length > 0 && (
                            <CommandGroup>
                                <CommandGroupLabel className="text-muted-foreground px-2 py-1 text-xs">En esta lista</CommandGroupLabel>
                                {conversaciones.slice(0, 8).map((c) => (
                                    <CommandItem
                                        key={c.id}
                                        value={`conversacion-${c.id}`}
                                        label={c.contacto.nombre}
                                        className="data-[highlighted]:bg-accent flex h-9 items-center gap-2 rounded-lg px-2 text-sm"
                                    >
                                        <Icono icono={BubbleChatIcon} />
                                        <span className="truncate">{c.contacto.nombre}</span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                    </CommandList>
                </Command>
            </DialogContent>
        </Dialog>
    );
}

/** La barra de la izquierda, como la de Chatwoot: cuenta, buscador, navegación y usuario. */
export function BarraLateral({ onAtajos, plegada = false, onPlegar }: { onAtajos: () => void; plegada?: boolean; onPlegar?: () => void }) {
    const { name, auth, porLeer, modulos } = usePage<SharedData>().props;
    // Cuando llega o se lee un mensaje en la bandeja, se vuelve a pedir sólo el número de «Mi bandeja».
    useEcho(useCanalDeEmpresa('bandeja'), '.bandeja.cambio', () => router.reload({ only: ['porLeer'], async: true }), []);
    // Las citas que el agente IA reserva, cancela o mueve por chat le avisan a quien atiende.
    useAvisosPersonales(auth.user.id);
    const url = usePage().url;
    const lugar = lugarActual(url);
    const d = Object.fromEntries(DESTINOS.map((x) => [x.valor, x])) as Record<string, Destino>;

    if (plegada) return <Riel lugar={lugar} d={d} onAtajos={onAtajos} onExpandir={onPlegar} />;

    return (
        <nav aria-label="Navegación principal" className="text-sidebar-foreground flex h-full min-h-0 flex-col gap-3 px-2 pt-3 pb-2 text-sm">
            <div className="flex items-center gap-1">
                <Menu onAction={(valor) => router.visit(valor === 'ajustes' ? '/settings/profile' : '/settings/appearance')}>
                    <MenuTrigger aria-label={`Cuenta ${name}`} className={cn(item, 'min-w-0 flex-1 font-medium')}>
                        <SimboloOrbe className="size-5" />
                        <span className="truncate">{name}</span>
                        <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                    </MenuTrigger>
                    <MenuContent align="start" className="min-w-[200px]!">
                        <MenuItem value="ajustes">Ajustes de la cuenta</MenuItem>
                        <MenuItem value="apariencia">Apariencia</MenuItem>
                    </MenuContent>
                </Menu>
                {onPlegar && (
                    <Button
                        onClick={onPlegar}
                        aria-label="Plegar la barra"
                        title="Plegar la barra (Ctrl B)"
                        className="text-muted-foreground hover:text-foreground hover:bg-sidebar-accent size-8! shrink-0 rounded-lg border-0 bg-transparent p-0!"
                    >
                        <HugeiconsIcon icon={SidebarLeft01Icon} size={17} className="size-[17px]" aria-hidden />
                    </Button>
                )}
            </div>

            <div className="flex items-center gap-1.5">
                <Buscador />
                <Button
                    disabled
                    focusableWhenDisabled
                    title="Pronto"
                    aria-label="Nueva conversación (pronto)"
                    className="border-sidebar-border bg-background size-8! shrink-0 rounded-lg border p-0! opacity-60"
                >
                    <HugeiconsIcon icon={PencilEdit02Icon} size={16} className="size-4" aria-hidden />
                </Button>
            </div>

            <div className="-mx-2 flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2">
                <ItemNav destino={d.inicio} activo={lugar === 'inicio'} />
                <ItemNav destino={d.mias} activo={lugar === 'mias'} porLeer={porLeer?.mias} />
                <Grupo texto="Conversaciones" kubai="message" nombre="Grupo Conversaciones">
                    <ItemNav
                        destino={d.todas}
                        texto="Todas"
                        icono={false}
                        nombre="Todas las conversaciones"
                        activo={lugar === 'todas'}
                        porLeer={porLeer?.todas}
                    />
                    <ItemNav
                        destino={d['menciones']}
                        texto="Menciones"
                        icono={false}
                        activo={lugar === 'menciones'}
                        porLeer={porLeer?.menciones}
                        suave
                    />
                    <ItemNav
                        destino={d['sin-atender']}
                        texto="Sin atender"
                        icono={false}
                        activo={lugar === 'sin-atender'}
                        porLeer={porLeer?.sinAtender}
                        suave
                    />
                    <Grupo texto="Canales" nombre="Grupo Canales">
                        <ItemNav
                            destino={d.whatsapp}
                            texto="WhatsApp"
                            nombre="Canal WhatsApp"
                            activo={lugar === 'whatsapp'}
                            porLeer={porLeer?.whatsapp}
                            suave
                        />
                        <ItemNav destino={d.web} texto="Web" nombre="Canal Web" activo={lugar === 'web'} porLeer={porLeer?.web} suave />
                    </Grupo>
                </Grupo>
                {auth.puede?.gestionarEquipo && <ItemNav destino={d.agentes} activo={lugar === 'agentes'} />}
                {auth.puede?.gestionarEquipo && <ItemNav destino={d.conocimiento} activo={lugar === 'conocimiento'} />}
                <ItemNav destino={d.contactos} activo={lugar === 'contactos'} />
                <ItemNav destino={d.ventas} activo={lugar === 'ventas'} />
                <ItemNav destino={d.agenda} activo={lugar === 'agenda'} />
                {(modulos?.reservas || auth.puede?.gestionarEquipo) && (
                    <Grupo texto="Reservas" kubai="notebook" nombre="Grupo Reservas">
                        <ItemNav destino={d.locales} icono={false} activo={lugar === 'locales'} />
                        <ItemNav destino={d.profesionales} icono={false} activo={lugar === 'profesionales'} />
                        <ItemNav destino={d.servicios} icono={false} activo={lugar === 'servicios'} />
                        <ItemNav destino={d.recursos} icono={false} activo={lugar === 'recursos'} />
                    </Grupo>
                )}
                {(modulos?.reservas || auth.puede?.gestionarEquipo) && (
                    <Grupo texto="Productos" kubai="inbox" nombre="Grupo Productos">
                        <ItemNav destino={d.inventario} icono={false} activo={lugar === 'inventario'} />
                        <ItemNav destino={d.movimientos} icono={false} activo={lugar === 'movimientos'} />
                        <ItemNav destino={d['ventas-productos']} icono={false} activo={lugar === 'ventas-productos'} />
                    </Grupo>
                )}
                <ItemNav destino={d.informes} activo={lugar === 'informes'} />
                <ItemNav destino={d.ajustes} activo={lugar === 'ajustes'} />
            </div>

            <div className="border-sidebar-border -mx-2 border-t px-2 pt-2">
                <MenuCuenta onAtajos={onAtajos} />
            </div>
        </nav>
    );
}

/** Un botón del riel: sólo el ícono (el nombre corto va de tooltip), con la barrita del activo pegada al borde (como Wasin). */
const botonRiel = (activo: boolean) =>
    cn(
        'group text-sidebar-foreground/75 hover:text-sidebar-foreground relative flex h-auto! min-h-0! w-full flex-col items-center rounded-xl border-0 bg-transparent! px-0! py-1 text-[10px] leading-tight font-normal no-underline shadow-none! transition-colors outline-none! active:scale-100',
        activo && 'text-sidebar-foreground font-semibold',
    );

/**
 * Sólo el ícono lleva fondo, en una pastilla chica; el nombre queda abajo sin fondo. La página actual va en blanco con
 * borde (como la lupa y el logo); el hover y el menú abierto, en un gris suave que no se confunde con ella.
 */
function Pastilla({ activo, abierto = false, children }: { activo: boolean; abierto?: boolean; children: ReactNode }) {
    return (
        <span
            className={cn(
                'group-focus-visible:ring-ring relative grid size-9 place-items-center rounded-xl border border-transparent transition-[background-color,border-color] duration-150 group-focus-visible:ring-2',
                activo
                    ? 'bg-background border-sidebar-border shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_6%,transparent)]'
                    : abierto
                      ? 'bg-sidebar-accent'
                      : 'group-hover:bg-sidebar-accent',
            )}
        >
            {children}
        </span>
    );
}

// En el riel el contador va más chico, en la esquina del ícono y recortado contra el fondo de la barra.
const contadorRiel =
    'absolute -top-1 -right-1.5 [&>span]:h-4! [&>span]:min-w-4! [&>span]:rounded-[5px]! [&>span]:text-[10px]! [&>span]:outline-2 [&>span]:outline-sidebar';

function Barrita({ activo }: { activo: boolean }) {
    return (
        <span
            aria-hidden
            className={cn(
                'bg-primary absolute top-[14px] -left-1 h-4 w-[3px] origin-center rounded-r-full transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                activo ? 'scale-y-100' : 'scale-y-0',
            )}
        />
    );
}

/** El nombre de un botón del riel, a su derecha. Pasando de un ícono a otro, el siguiente abre al tiro. */
function Tip({ texto, atajo, children }: { texto: string; atajo?: string; children: ReactElement }) {
    return (
        <Tooltip delay={350} shortcut={atajo}>
            <TooltipTrigger render={children} />
            <TooltipContent side="right" sideOffset={14} className="tip-riel">
                {texto}
                {atajo && <TooltipShortcut className="tip-riel-atajo" />}
            </TooltipContent>
        </Tooltip>
    );
}

function ItemRiel({ destino, corto, activo, porLeer = 0 }: { destino: Destino; corto: string; activo: boolean; porLeer?: number }) {
    return (
        <Tip texto={corto}>
            <Link
                href={destino.href}
                prefetch
                data-kubai-trigger={destino.kubai ? '' : undefined}
                aria-label={destino.texto}
                aria-current={activo ? 'page' : undefined}
                className={botonRiel(activo)}
            >
                <Barrita activo={activo} />
                <Pastilla activo={activo}>
                    {destino.kubai ? (
                        <IconoKubai icono={destino.kubai} size={18} className={cn(activo && 'text-primary')} />
                    ) : (
                        <Icono icono={destino.icono} />
                    )}
                    <Contador n={porLeer} className={contadorRiel} />
                </Pastilla>
            </Link>
        </Tip>
    );
}

// Cuánto espera antes de cerrar el menú flotante al salir con el mouse: deja cruzar del botón al menú.
const GRACIA_MS = 180;

/** Conversaciones en el riel: abre al lado sus vistas y canales, al pasar el mouse o con un clic. */
function GrupoRiel({ lugar, d, porLeer }: { lugar: string | null; d: Record<string, Destino>; porLeer: SharedData['porLeer'] }) {
    const [abierto, setAbierto] = useState(false);
    const cierre = useRef<number>(undefined);
    const vistas: [string, string, number | undefined][] = [
        ['todas', 'Todas', porLeer?.todas],
        ['menciones', 'Menciones', porLeer?.menciones],
        ['sin-atender', 'Sin atender', porLeer?.sinAtender],
    ];
    const canales: [string, string, number | undefined][] = [
        ['whatsapp', 'WhatsApp', porLeer?.whatsapp],
        ['web', 'Web', porLeer?.web],
    ];
    const activo = [...vistas, ...canales].some(([v]) => v === lugar);
    const entrar = () => {
        window.clearTimeout(cierre.current);
        setAbierto(true);
    };
    const salir = () => {
        window.clearTimeout(cierre.current);
        cierre.current = window.setTimeout(() => setAbierto(false), GRACIA_MS);
    };
    useEffect(() => () => window.clearTimeout(cierre.current), []);

    const fila = ([valor, texto, n]: [string, string, number | undefined]) => (
        <MenuItem
            key={valor}
            value={valor}
            label={texto}
            className={cn('flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm', lugar === valor && 'bg-sidebar-accent font-semibold')}
        >
            {valor === 'whatsapp' || valor === 'web' ? <Icono icono={d[valor].icono} /> : null}
            <span className="flex-1">{texto}</span>
            {!!n && <span className="text-primary text-xs font-semibold tabular-nums">{n > 99 ? '99+' : n}</span>}
        </MenuItem>
    );

    return (
        <Menu open={abierto} onOpenChange={setAbierto} onAction={(v) => router.visit(d[String(v)].href)}>
            <MenuTrigger
                data-kubai-trigger=""
                aria-label="Grupo Conversaciones"
                onMouseEnter={entrar}
                onMouseLeave={salir}
                className={cn(botonRiel(activo), abierto && 'text-sidebar-foreground')}
            >
                <Barrita activo={activo} />
                <Pastilla activo={activo} abierto={abierto}>
                    <IconoKubai icono="message" size={18} className={cn(activo && 'text-primary')} />
                    <Contador n={porLeer?.todas ?? 0} className={contadorRiel} />
                </Pastilla>
            </MenuTrigger>
            <MenuContent
                side="right"
                align="start"
                sideOffset={10}
                onMouseEnter={entrar}
                onMouseLeave={salir}
                className="w-[220px]! rounded-2xl! p-1.5!"
            >
                <MenuGroup>
                    <MenuGroupLabel className="px-2.5 pt-1 pb-1.5 text-sm font-semibold">Conversaciones</MenuGroupLabel>
                    {vistas.map(fila)}
                </MenuGroup>
                <MenuSeparator className="my-1" />
                <MenuGroup>
                    <MenuGroupLabel className="text-muted-foreground px-2.5 pt-1.5 pb-1 text-xs">Canales</MenuGroupLabel>
                    {canales.map(fila)}
                </MenuGroup>
            </MenuContent>
        </Menu>
    );
}

/** La barra plegada: un riel de íconos solos, como el menú de Wasin. */
function Riel({
    lugar,
    d,
    onAtajos,
    onExpandir,
}: {
    lugar: string | null;
    d: Record<string, Destino>;
    onAtajos: () => void;
    onExpandir?: () => void;
}) {
    const { name, auth, porLeer, modulos } = usePage<SharedData>().props;

    return (
        <nav aria-label="Navegación principal" className="text-sidebar-foreground flex h-full min-h-0 flex-col items-center gap-2.5 pt-3 pb-2">
            <Link
                href="/inicio"
                aria-label={name}
                title={name}
                className="bg-background border-sidebar-border grid size-9 place-items-center rounded-xl border"
            >
                <SimboloOrbe className="size-5" />
            </Link>
            <Buscador compacto />

            <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto px-1 pt-1 [scrollbar-width:none]">
                <ItemRiel destino={d.inicio} corto="Inicio" activo={lugar === 'inicio'} />
                <ItemRiel destino={d.mias} corto="Bandeja" activo={lugar === 'mias'} porLeer={porLeer?.mias} />
                <GrupoRiel lugar={lugar} d={d} porLeer={porLeer} />
                {auth.puede?.gestionarEquipo && <ItemRiel destino={d.agentes} corto="Agentes" activo={lugar === 'agentes'} />}
                {auth.puede?.gestionarEquipo && <ItemRiel destino={d.conocimiento} corto="Conocimiento" activo={lugar === 'conocimiento'} />}
                <ItemRiel destino={d.contactos} corto="Contactos" activo={lugar === 'contactos'} />
                <ItemRiel destino={d.ventas} corto="Ventas" activo={lugar === 'ventas'} />
                <ItemRiel destino={d.agenda} corto="Agenda" activo={lugar === 'agenda'} />
                {(modulos?.reservas || auth.puede?.gestionarEquipo) && (
                    <ItemRiel
                        destino={d.profesionales}
                        corto="Reservas"
                        activo={lugar === 'profesionales' || lugar === 'locales' || lugar === 'servicios' || lugar === 'recursos'}
                    />
                )}
                {(modulos?.reservas || auth.puede?.gestionarEquipo) && (
                    <ItemRiel
                        destino={d.inventario}
                        corto="Productos"
                        activo={lugar === 'inventario' || lugar === 'movimientos' || lugar === 'ventas-productos'}
                    />
                )}
                <ItemRiel destino={d.informes} corto="Informes" activo={lugar === 'informes'} />
                <span className="flex-1" />
                <ItemRiel destino={d.ajustes} corto="Ajustes" activo={lugar === 'ajustes'} />
            </div>

            {onExpandir && (
                <Tip texto="Expandir la barra" atajo="mod+b">
                    <Button
                        onClick={onExpandir}
                        aria-label="Expandir la barra"
                        className="text-muted-foreground hover:text-foreground hover:bg-sidebar-accent size-8! shrink-0 rounded-lg border-0 bg-transparent p-0!"
                    >
                        <HugeiconsIcon icon={SidebarLeft01Icon} size={17} className="size-[17px] -scale-x-100" aria-hidden />
                    </Button>
                </Tip>
            )}
            <div className="border-sidebar-border w-[calc(100%-12px)] border-t pt-2">
                <MenuCuenta onAtajos={onAtajos} compacto />
            </div>
        </nav>
    );
}
