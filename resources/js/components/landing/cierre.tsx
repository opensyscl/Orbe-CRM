import { Calendar03Icon, InboxIcon, RoboticIcon, Rocket01Icon, Target02Icon } from '@/lib/iconos';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@inertiajs/react';
import { Etiqueta, MARCA, Marco, Pixeles } from './piezas';

const PIEZAS = [
    { icono: InboxIcon, nombre: 'Bandeja compartida' },
    { icono: RoboticIcon, nombre: 'Agente IA' },
    { icono: Target02Icon, nombre: 'Pipeline de ventas' },
    { icono: Calendar03Icon, nombre: 'Agenda con Google' },
];

/** El cierre: la invitación a partir, sobre el verde de la marca. */
export function Cierre({ registro, conectado }: { registro: boolean; conectado: boolean }) {
    return (
        <section className="bg-primary text-primary-foreground relative overflow-hidden">
            <Pixeles
                columnas={6}
                filas={40}
                hacia="izquierda"
                semilla={41}
                className="text-primary-foreground absolute inset-y-0 left-0 h-full w-14 opacity-50"
            />
            <Pixeles
                columnas={6}
                filas={40}
                hacia="derecha"
                semilla={43}
                className="text-primary-foreground absolute inset-y-0 right-0 h-full w-14 opacity-50"
            />
            <Marco className="border-primary-foreground/15 grid gap-10 px-6 py-16 md:grid-cols-2 md:px-10 md:py-20">
                <div>
                    <span className="text-foreground">
                        <Etiqueta icono={Rocket01Icon}>Empieza hoy</Etiqueta>
                    </span>
                    <h2 className="mt-6 text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance md:text-[48px]">
                        Tu agente listo para contestar en minutos
                    </h2>
                    <p className="text-primary-foreground/80 mt-4 max-w-[460px] text-[17px] leading-relaxed text-pretty">
                        Crea tu cuenta, cuéntale de tu negocio en la bienvenida y prueba cómo atiende a un cliente antes de conectar tus canales.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        {conectado ? (
                            <Link
                                href="/conversaciones"
                                className="bg-crema text-primary rounded-xl px-6 py-3.5 text-base font-bold hover:opacity-90"
                            >
                                Ir a mi bandeja
                            </Link>
                        ) : (
                            <>
                                {registro && (
                                    <Link
                                        href="/register"
                                        className="bg-crema text-primary rounded-xl px-6 py-3.5 text-base font-bold hover:opacity-90"
                                    >
                                        Crear mi cuenta
                                    </Link>
                                )}
                                <Link
                                    href="/login"
                                    className="border-primary-foreground/30 hover:bg-primary-foreground/10 rounded-xl border px-6 py-3.5 text-base font-bold transition-colors"
                                >
                                    Iniciar sesión
                                </Link>
                            </>
                        )}
                    </div>
                </div>
                <div className="border-primary-foreground/20 grid grid-cols-2 self-center rounded-3xl border">
                    {PIEZAS.map((p, i) => (
                        <div
                            key={p.nombre}
                            className={[
                                'border-primary-foreground/20 flex flex-col gap-3 px-6 py-7',
                                i % 2 === 0 ? 'border-r' : '',
                                i < 2 ? 'border-b' : '',
                            ].join(' ')}
                        >
                            <HugeiconsIcon icon={p.icono} size={26} aria-hidden />
                            <b className="text-lg leading-tight">{p.nombre}</b>
                        </div>
                    ))}
                </div>
            </Marco>
        </section>
    );
}

export function Pie({ registro }: { registro: boolean }) {
    return (
        <footer className="border-border border-t">
            <Marco className="grid gap-10 px-6 py-12 md:grid-cols-[2fr_1fr_1fr] md:px-10">
                <div>
                    <p className="flex items-center gap-2 text-lg font-extrabold">
                        <img src="/logo.svg" alt="" className="size-6 rounded" />
                        {MARCA}
                    </p>
                    <p className="text-muted-foreground mt-3 max-w-[320px] text-[15px] leading-relaxed">
                        El CRM con agente IA para atender, vender y agendar desde un solo lugar.
                    </p>
                </div>
                <nav aria-label="Producto">
                    <p className="text-muted-foreground text-xs font-bold tracking-[0.08em] uppercase">Producto</p>
                    <ul className="mt-4 grid gap-2.5 text-[15px]">
                        <li>
                            <a href="#agente" className="hover:text-primary">
                                Agente IA
                            </a>
                        </li>
                        <li>
                            <a href="#canales" className="hover:text-primary">
                                Canales
                            </a>
                        </li>
                        <li>
                            <a href="#agenda" className="hover:text-primary">
                                Agenda
                            </a>
                        </li>
                        <li>
                            <a href="#ventas" className="hover:text-primary">
                                Ventas
                            </a>
                        </li>
                        <li>
                            <a href="#precios" className="hover:text-primary">
                                Precios
                            </a>
                        </li>
                    </ul>
                </nav>
                <nav aria-label="Cuenta">
                    <p className="text-muted-foreground text-xs font-bold tracking-[0.08em] uppercase">Cuenta</p>
                    <ul className="mt-4 grid gap-2.5 text-[15px]">
                        <li>
                            <Link href="/login" className="hover:text-primary">
                                Iniciar sesión
                            </Link>
                        </li>
                        {registro && (
                            <li>
                                <Link href="/register" className="hover:text-primary">
                                    Crear cuenta
                                </Link>
                            </li>
                        )}
                    </ul>
                </nav>
            </Marco>
            <Marco className="border-border text-muted-foreground flex items-center justify-between border-t px-6 py-5 text-xs md:px-10">
                <span>© 2026 {MARCA}. Todos los derechos reservados.</span>
                <a href="#inicio" className="hover:text-foreground">
                    Volver arriba
                </a>
            </Marco>
        </footer>
    );
}
