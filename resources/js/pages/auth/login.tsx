import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import { BotonEnviar, CampoClave, CampoTexto, enlace } from '@/components/auth-campos';
import { BotonGoogle } from '@/components/boton-google';
import { HanamiZona } from '@/components/hanami-zona';
import AuthLayout from '@/layouts/auth-layout';
import { Tick02Icon } from '@/lib/iconos';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { HugeiconsIcon } from '@hugeicons/react';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
    /** Solo en local: usuario de prueba para no escribirlo cada vez. */
    prueba?: { email: string; password: string } | null;
}

export default function Login({ status, canResetPassword, prueba }: LoginProps) {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm<LoginForm>({
        email: prueba?.email ?? '',
        password: prueba?.password ?? '',
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout
            title="Inicia sesión"
            description={
                <>
                    O{' '}
                    <Link href={route('register')} className="text-primary font-medium underline-offset-4 hover:underline">
                        crea una cuenta nueva
                    </Link>
                </>
            }
        >
            <Head title="Iniciar sesión" />

            {status && <p className="text-success mb-6 text-center text-sm font-medium">{status}</p>}

            <HanamiZona>
                <BotonGoogle texto="Iniciar sesión con Google" />

                <form className="flex flex-col gap-6" onSubmit={submit} noValidate>
                    <CampoTexto
                        name="email"
                        etiqueta="Correo electrónico"
                        error={errors.email}
                        type="email"
                        required
                        autoFocus
                        autoComplete="email"
                        placeholder="ejemplo@tuempresa.com"
                        value={data.email}
                        onValueChange={(valor) => {
                            setData('email', valor);
                            clearErrors('email');
                        }}
                    />

                    <CampoClave
                        name="password"
                        etiqueta="Contraseña"
                        error={errors.password}
                        autoComplete="current-password"
                        placeholder="Tu contraseña"
                        value={data.password}
                        onValueChange={(valor) => {
                            setData('password', valor);
                            clearErrors('password');
                        }}
                        extra={
                            canResetPassword && (
                                <Button render={<Link href={route('password.request')} />} className={enlace}>
                                    ¿Olvidaste tu contraseña?
                                </Button>
                            )
                        }
                    />

                    <label className="text-muted-foreground flex w-fit cursor-pointer items-center gap-2.5 text-sm">
                        <Checkbox
                            checked={data.remember}
                            onCheckedChange={(marcado) => setData('remember', marcado === true)}
                            className="border-input data-checked:border-primary data-checked:bg-primary text-primary-foreground grid size-[18px] place-items-center rounded-[5px] border"
                        >
                            <CheckboxIndicator>
                                <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                            </CheckboxIndicator>
                        </Checkbox>
                        Recordarme
                    </label>

                    <BotonEnviar cargando={processing}>Iniciar sesión</BotonEnviar>
                </form>
            </HanamiZona>
        </AuthLayout>
    );
}
