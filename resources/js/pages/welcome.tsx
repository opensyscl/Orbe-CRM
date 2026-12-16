import { SeccionAgente } from '@/components/landing/agente';
import { Cierre, Pie } from '@/components/landing/cierre';
import { Hero } from '@/components/landing/hero';
import '@/components/landing/landing.css';
import { Banda, MARCA } from '@/components/landing/piezas';
import { SeccionPrecios, type Precios } from '@/components/landing/precios';
import { PruebaGratis } from '@/components/landing/prueba-gratis';
import { SeccionAgenda, SeccionCanales, SeccionVentas } from '@/components/landing/secciones';
import { MarcaOrbe } from '@/components/marca-orbe';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';

/** Los botones de la derecha del menú: pastillas de 40 px, como la referencia. */
const pildora =
    'inline-flex h-10 items-center rounded-full border px-5 text-[15px] font-semibold whitespace-nowrap transition-[background-color,transform] duration-150 active:scale-[0.97]';

const MENU = [
    { href: '#agente', nombre: 'Agente IA' },
    { href: '#canales', nombre: 'Canales' },
    { href: '#agenda', nombre: 'Agenda' },
    { href: '#ventas', nombre: 'Ventas' },
    { href: '#precios', nombre: 'Precios' },
];

/**
 * La landing, con el esqueleto de la de Chatwoot (section-grab/projects/chatwoot): hero con la app por pestañas,
 * secciones con etiqueta, pasos numerados y su ilustración, tarjetas de detalle y un cierre a todo color. Los textos,
 * las capturas y la marca son de Orbe CRM.
 */
export default function Welcome({ registro, precios }: { registro: boolean; precios: Precios }) {
    const { auth } = usePage<SharedData>().props;
    const conectado = Boolean(auth.user);

    return (
        <>
            <Head title="El CRM que atiende, vende y agenda contigo" />
            <div id="inicio" className="bg-background text-foreground min-h-dvh font-sans antialiased">
                <header className="border-border bg-background/80 sticky top-0 z-50 border-b backdrop-blur-lg backdrop-saturate-150">
                    <nav aria-label="Principal" className="mx-auto flex min-h-[64px] max-w-[1200px] items-center gap-8 px-6">
                        <a href="#inicio" aria-label={MARCA} className="flex items-center">
                            <MarcaOrbe className="text-[22px]" />
                        </a>
                        <ul className="hidden items-center gap-6 text-[15px] font-medium md:flex">
                            {MENU.map((m) => (
                                <li key={m.href}>
                                    <a href={m.href} className="text-foreground/75 hover:text-foreground transition-colors">
                                        {m.nombre}
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <div className="ml-auto flex items-center gap-2">
                            {conectado ? (
                                <Link
                                    href="/conversaciones"
                                    className={cn(pildora, 'border-success/30 bg-success/10 text-success hover:bg-success/15')}
                                >
                                    Ir a mi bandeja
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        className="text-foreground/80 hover:text-foreground mr-2 hidden text-[15px] font-semibold whitespace-nowrap transition-colors sm:block"
                                    >
                                        Iniciar sesión
                                    </Link>
                                    <a href="/widget/demo" className={cn(pildora, 'border-border bg-card hover:bg-muted hidden sm:inline-flex')}>
                                        Solicitar una demo
                                    </a>
                                    {registro && (
                                        <PruebaGratis className={cn(pildora, 'border-success/30 bg-success/10 text-success hover:bg-success/15')}>
                                            Prueba gratis
                                        </PruebaGratis>
                                    )}
                                </>
                            )}
                        </div>
                    </nav>
                </header>

                <main className="overflow-x-clip">
                    <Hero registro={registro} conectado={conectado} />
                    <div className="border-border border-t">
                        <SeccionAgente />
                    </div>
                    <div className="border-border border-t">
                        <Banda semilla={51} />
                    </div>
                    <div className="border-border border-t">
                        <SeccionCanales />
                    </div>
                    <div className="border-border border-t">
                        <Banda semilla={53} />
                    </div>
                    <div className="border-border border-t">
                        <SeccionAgenda />
                    </div>
                    <div className="border-border border-t">
                        <Banda semilla={55} />
                    </div>
                    <div className="border-border border-t">
                        <SeccionVentas />
                    </div>
                    <div className="border-border border-t">
                        <Banda semilla={57} />
                    </div>
                    <div className="border-border border-t">
                        <SeccionPrecios registro={registro} precios={precios} />
                    </div>
                    <Cierre registro={registro} conectado={conectado} />
                </main>
                <Pie registro={registro} />
            </div>
        </>
    );
}
