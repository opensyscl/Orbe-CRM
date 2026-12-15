import { SeccionAgente } from '@/components/landing/agente';
import { Cierre, Pie } from '@/components/landing/cierre';
import { Hero } from '@/components/landing/hero';
import '@/components/landing/landing.css';
import { Banda, MARCA } from '@/components/landing/piezas';
import { SeccionPrecios, type Precios } from '@/components/landing/precios';
import { SeccionAgenda, SeccionCanales, SeccionVentas } from '@/components/landing/secciones';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';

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
 * las capturas y la marca son de nuevo-crm.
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
                        <a href="#inicio" className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.01em] whitespace-nowrap">
                            <img src="/logo.svg" alt="" className="size-6 rounded" />
                            {MARCA}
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
                                    className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-[15px] font-bold whitespace-nowrap"
                                >
                                    Ir a mi bandeja
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        className="hover:bg-muted hidden rounded-lg px-3 py-2 text-[15px] font-semibold whitespace-nowrap sm:block"
                                    >
                                        Iniciar sesión
                                    </Link>
                                    {registro && (
                                        <Link
                                            href="/register"
                                            className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-[15px] font-bold whitespace-nowrap"
                                        >
                                            Crear cuenta
                                        </Link>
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
