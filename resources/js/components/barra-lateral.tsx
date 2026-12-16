import { IconoKubai, type NombreKubai } from '@/components/icono-kubai';
import { MenuCuenta } from '@/components/menu-cuenta';
import {
    Analytics01Icon,
    ArrowDown01Icon,
    BookOpen01Icon,
    BubbleChatIcon,
    Calendar03Icon,
    ContactBookIcon,
    Globe02Icon,
    Home01Icon,
    InboxIcon,
    PencilEdit02Icon,
    Search01Icon,
    Settings01Icon,
    Target02Icon,
    WhatsappIcon,
} from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Button } from '@hanami/ui/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@hanami/ui/collapsible';
import { Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from '@hanami/ui/command';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle, DialogTrigger } from '@hanami/ui/dialog';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@hanami/ui/menu';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';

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
    { valor: 'conocimiento', texto: 'Conocimiento', href: '/conocimiento', icono: BookOpen01Icon, kubai: 'book' },
    { valor: 'contactos', texto: 'Contactos', href: '/contactos', icono: ContactBookIcon, kubai: 'contactBook' },
    { valor: 'ventas', texto: 'Ventas', href: '/ventas', icono: Target02Icon, kubai: 'chartLine' },
    { valor: 'agenda', texto: 'Agenda', href: '/agenda', icono: Calendar03Icon, kubai: 'calendar' },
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
    if (ruta.startsWith('/conocimiento')) return 'conocimiento';
    if (ruta.startsWith('/informes')) return 'informes';
    if (ruta.startsWith('/ventas')) return 'ventas';
    if (ruta.startsWith('/agenda')) return 'agenda';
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
}: {
    destino: Destino;
    texto?: string;
    activo: boolean;
    nombre?: string;
    icono?: boolean;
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
        </Button>
    );
}

/** Lo que todavía no existe: se ve, pero no lleva a una página rota. */
function ItemPronto({ texto, kubai }: { texto: string; kubai?: NombreKubai }) {
    // Envuelto: Kubai no anima dentro de un botón deshabilitado, y el aviso «Pronto» igual se puede recorrer.
    return (
        <span data-kubai-trigger className="contents">
            <Button
                disabled
                focusableWhenDisabled
                title="Pronto"
                aria-label={`${texto} (pronto)`}
                className={cn(item, 'cursor-default opacity-100 hover:bg-transparent')}
            >
                {kubai && <IconoKubai icono={kubai} />}
                <span className="truncate opacity-60">{texto}</span>
                <span className="text-muted-foreground ml-auto text-[11px]">Pronto</span>
            </Button>
        </span>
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
function Buscador() {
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
            <DialogTrigger
                shortcut="mod+k"
                className="border-sidebar-border text-muted-foreground hover:bg-background bg-background h-8 min-w-0 flex-1 justify-start gap-2 rounded-lg border px-2 text-sm font-normal"
            >
                <HugeiconsIcon icon={Search01Icon} size={16} className="size-4 shrink-0" aria-hidden />
                <span className="truncate">Buscar...</span>
                <kbd className="border-sidebar-border ml-auto rounded border px-1 font-sans text-[10px] leading-4">Ctrl K</kbd>
            </DialogTrigger>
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
export function BarraLateral({ onAtajos }: { onAtajos: () => void }) {
    const { name, auth } = usePage<SharedData>().props;
    const url = usePage().url;
    const lugar = lugarActual(url);
    const d = Object.fromEntries(DESTINOS.map((x) => [x.valor, x])) as Record<string, Destino>;

    return (
        <nav aria-label="Navegación principal" className="text-sidebar-foreground flex h-full min-h-0 flex-col gap-3 px-2 pt-3 pb-2 text-sm">
            <Menu onAction={(valor) => router.visit(valor === 'ajustes' ? '/settings/profile' : '/settings/appearance')}>
                <MenuTrigger aria-label={`Cuenta ${name}`} className={cn(item, 'font-medium')}>
                    <img src="/logo.svg" alt="" className="size-5 shrink-0 rounded" />
                    <span className="truncate">{name}</span>
                    <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                </MenuTrigger>
                <MenuContent align="start" className="min-w-[200px]!">
                    <MenuItem value="ajustes">Ajustes de la cuenta</MenuItem>
                    <MenuItem value="apariencia">Apariencia</MenuItem>
                </MenuContent>
            </Menu>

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
                <ItemNav destino={d.mias} activo={lugar === 'mias'} />
                <Grupo texto="Conversaciones" kubai="message" nombre="Grupo Conversaciones">
                    <ItemNav destino={d.todas} texto="Todas" icono={false} nombre="Todas las conversaciones" activo={lugar === 'todas'} />
                    <ItemNav destino={d['menciones']} texto="Menciones" icono={false} activo={lugar === 'menciones'} />
                    <ItemNav destino={d['sin-atender']} texto="Sin atender" icono={false} activo={lugar === 'sin-atender'} />
                    <Grupo texto="Canales" nombre="Grupo Canales">
                        <ItemNav destino={d.whatsapp} texto="WhatsApp" nombre="Canal WhatsApp" activo={lugar === 'whatsapp'} />
                        <ItemNav destino={d.web} texto="Web" nombre="Canal Web" activo={lugar === 'web'} />
                    </Grupo>
                </Grupo>
                <ItemPronto texto="Agente" kubai="bot" />
                {auth.puede?.gestionarEquipo && <ItemNav destino={d.conocimiento} activo={lugar === 'conocimiento'} />}
                <ItemNav destino={d.contactos} activo={lugar === 'contactos'} />
                <ItemNav destino={d.ventas} activo={lugar === 'ventas'} />
                <ItemNav destino={d.agenda} activo={lugar === 'agenda'} />
                <ItemNav destino={d.informes} activo={lugar === 'informes'} />
                <ItemNav destino={d.ajustes} activo={lugar === 'ajustes'} />
            </div>

            <div className="border-sidebar-border -mx-2 border-t px-2 pt-2">
                <MenuCuenta onAtajos={onAtajos} />
            </div>
        </nav>
    );
}
