import { CampoClave, CampoTexto } from '@/components/auth-campos';
import { HanamiZona } from '@/components/hanami-zona';
import { MarcaOrbe, SimboloOrbe } from '@/components/marca-orbe';
import { ArrowRight01Icon, Cancel01Icon, Tick02Icon } from '@/lib/iconos';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@hanami/ui/dialog';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEventHandler, type ReactNode } from 'react';

const CANALES = [
    { nombre: 'WhatsApp', src: '/image/canales/whatsapp.svg' },
    { nombre: 'Instagram', src: '/image/canales/instagram.svg' },
    { nombre: 'Facebook', src: '/image/canales/facebook.svg' },
    { nombre: 'Telegram', src: '/image/canales/telegram.svg' },
];

/** El lado de la marca: el agente respondiendo, en un chat que se arma solo al abrir. */
function PanelMarca() {
    return (
        <aside className="bg-success/8 relative hidden flex-col overflow-hidden rounded-2xl px-10 pt-11 pb-9 md:flex">
            <SimboloOrbe className="text-success/10 pointer-events-none absolute -right-16 -bottom-20 size-80" />
            <MarcaOrbe className="relative text-xl" />
            <p className="text-foreground relative mt-10 max-w-[15ch] text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance">
                Tu agente responde <span className="text-success">mientras tú vendes.</span>
            </p>

            <div aria-hidden className="relative mt-8 grid max-w-[380px] gap-2.5 text-sm leading-snug">
                <div className="pg-sube flex items-end gap-2.5 [--pg-espera:350ms]">
                    <span className="bg-info/15 text-info grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold">CT</span>
                    <p className="bg-card border-border max-w-[86%] rounded-2xl rounded-bl-md border px-3.5 py-2.5">
                        ¡Hola! ¿Tienen hora para el sábado en la mañana?
                    </p>
                </div>
                <span className="pg-escribe bg-card border-border flex gap-1 justify-self-end rounded-2xl border px-3.5 py-3">
                    <i className="pg-punto bg-success/60 size-1.5 rounded-full" />
                    <i className="pg-punto bg-success/60 size-1.5 rounded-full [animation-delay:150ms]" />
                    <i className="pg-punto bg-success/60 size-1.5 rounded-full [animation-delay:300ms]" />
                </span>
                <p className="pg-sube bg-success max-w-[86%] justify-self-end rounded-2xl rounded-br-md px-3.5 py-2.5 text-white [--pg-espera:1300ms]">
                    ¡Hola Catalina! Sí, tengo <b>10:00</b> y <b>11:30</b>. ¿Te reservo una?
                </p>
                <p className="pg-sube text-muted-foreground flex items-center gap-2 justify-self-end text-xs [--pg-espera:2000ms]">
                    <span className="bg-success ring-success/20 size-1.5 rounded-full ring-3" />
                    Negocio movido a Agendando
                </p>
            </div>

            <div className="relative mt-auto pt-10">
                <p className="text-muted-foreground text-xs">Funciona en</p>
                <ul className="mt-3 flex gap-2.5">
                    {CANALES.map((c) => (
                        <li key={c.nombre} className="bg-card border-border grid size-9 place-items-center rounded-[10px] border">
                            <img src={c.src} alt={c.nombre} className="size-5" />
                        </li>
                    ))}
                </ul>
            </div>
        </aside>
    );
}

type Registro = { empresa: string; name: string; email: string; password: string; password_confirmation: string };

function Formulario() {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm<Registro>({
        empresa: '',
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });
    const cambiar = (campo: keyof Registro) => (valor: string) => {
        setData(campo, valor);
        clearErrors(campo);
    };
    // Una sola contraseña a la vista: la confirmación va igual (se puede ver con el ojo).
    const cambiarClave = (valor: string) => {
        setData((d) => ({ ...d, password: valor, password_confirmation: valor }));
        clearErrors('password');
    };
    const enviar: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), { onFinish: () => reset('password', 'password_confirmation') });
    };

    return (
        <section className="relative flex flex-col px-5 pt-16 pb-6 md:px-10 md:pt-9 md:pb-7">
            <DialogClose
                aria-label="Cerrar"
                className="text-muted-foreground hover:bg-muted hover:text-foreground absolute top-4 right-4 grid size-9 place-items-center rounded-[10px] border-0 bg-transparent p-0 transition-colors"
            >
                <HugeiconsIcon icon={Cancel01Icon} size={18} className="size-[18px]" aria-hidden />
            </DialogClose>
            <DialogTitle className="text-[28px] font-semibold tracking-[-0.03em]">Prueba Orbe CRM gratis</DialogTitle>
            <ul className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
                {['Plan Gratis sin vencimiento', 'Sin tarjeta'].map((t) => (
                    <li key={t} className="flex items-center gap-1.5">
                        <HugeiconsIcon icon={Tick02Icon} size={16} className="text-success size-4" aria-hidden />
                        {t}
                    </li>
                ))}
            </ul>

            <form onSubmit={enviar} noValidate className="mt-7 grid gap-x-3.5 gap-y-5 md:grid-cols-2">
                <div className="md:col-span-2">
                    <CampoTexto
                        name="email"
                        etiqueta="Correo de trabajo"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="tu@empresa.cl"
                        error={errors.email}
                        value={data.email}
                        onValueChange={cambiar('email')}
                    />
                </div>
                <CampoTexto
                    name="name"
                    etiqueta="Nombre"
                    required
                    autoComplete="name"
                    placeholder="Camila Rojas"
                    error={errors.name}
                    value={data.name}
                    onValueChange={cambiar('name')}
                />
                <CampoTexto
                    name="empresa"
                    etiqueta="Empresa"
                    required
                    autoComplete="organization"
                    placeholder="Tu empresa"
                    error={errors.empresa}
                    value={data.empresa}
                    onValueChange={cambiar('empresa')}
                />
                <div className="md:col-span-2">
                    <CampoClave
                        name="password"
                        etiqueta="Contraseña"
                        autoComplete="new-password"
                        placeholder="Mínimo 8 caracteres"
                        error={errors.password}
                        value={data.password}
                        onValueChange={cambiarClave}
                    />
                </div>
                <Button
                    type="submit"
                    disabled={processing}
                    focusableWhenDisabled
                    className="group bg-success hover:bg-success/90 focus-visible:outline-ring mt-1 flex h-12 w-full items-center justify-center gap-2.5 rounded-[14px] border-0 text-[15px] font-semibold text-white transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.985] aria-disabled:opacity-80 md:col-span-2"
                >
                    {processing && <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />}
                    Crear mi cuenta
                    <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={18}
                        aria-hidden
                        className="size-[18px] transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                </Button>
                <p className="text-muted-foreground text-center text-xs leading-relaxed md:col-span-2">
                    Al crear tu cuenta aceptas los Términos y la Política de privacidad.
                </p>
            </form>
            <p className="text-muted-foreground mt-auto pt-6 text-center text-sm">
                ¿Ya tienes cuenta?{' '}
                <Link href="/login" className="text-success font-semibold underline-offset-4 hover:underline">
                    Ingresar
                </Link>
            </p>
        </section>
    );
}

/** «Prueba gratis»: el registro en un modal, con el producto andando al lado. `children` es el texto del botón. */
export function PruebaGratis({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <Dialog>
            <DialogTrigger className={className}>{children}</DialogTrigger>
            <DialogBackdrop className="pg-velo bg-foreground/25 fixed inset-0 z-50 backdrop-blur-[6px]" />
            <DialogContent
                initialFocus='input[type="email"]'
                className="pg-modal bg-card fixed inset-0 z-50 overflow-y-auto p-0 md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[calc(100dvh-48px)] md:w-[min(1040px,calc(100vw-32px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[22px] md:p-2 md:shadow-[0_40px_80px_-24px_rgb(0_0_0/0.25),0_12px_24px_-12px_rgb(0_0_0/0.15)]"
            >
                <HanamiZona className="grid md:grid-cols-[1fr_1.05fr]">
                    <PanelMarca />
                    <Formulario />
                </HanamiZona>
            </DialogContent>
        </Dialog>
    );
}
