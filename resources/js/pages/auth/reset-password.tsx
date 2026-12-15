import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import { BotonEnviar, CampoClave, CampoTexto } from '@/components/auth-campos';
import { HanamiZona } from '@/components/hanami-zona';
import AuthLayout from '@/layouts/auth-layout';

interface ResetPasswordProps {
    token: string;
    email: string;
}

type ResetPasswordForm = {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
};

export default function ResetPassword({ token, email }: ResetPasswordProps) {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm<ResetPasswordForm>({
        token: token,
        email: email,
        password: '',
        password_confirmation: '',
    });

    const cambiar = (campo: 'password' | 'password_confirmation') => (valor: string) => {
        setData(campo, valor);
        clearErrors(campo);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.store'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout title="Elige una contraseña nueva" description="La usarás desde ahora para entrar.">
            <Head title="Contraseña nueva" />

            <HanamiZona>
                <form className="flex flex-col gap-6" onSubmit={submit} noValidate>
                    <CampoTexto
                        name="email"
                        etiqueta="Correo electrónico"
                        error={errors.email}
                        type="email"
                        readOnly
                        autoComplete="email"
                        value={data.email}
                        onValueChange={() => {}}
                    />
                    <CampoClave
                        name="password"
                        etiqueta="Contraseña"
                        error={errors.password}
                        autoComplete="new-password"
                        placeholder="Al menos 8 caracteres"
                        autoFocus
                        value={data.password}
                        onValueChange={cambiar('password')}
                    />
                    <CampoClave
                        name="password_confirmation"
                        etiqueta="Confirmar contraseña"
                        error={errors.password_confirmation}
                        autoComplete="new-password"
                        placeholder="Repite la contraseña"
                        value={data.password_confirmation}
                        onValueChange={cambiar('password_confirmation')}
                    />

                    <BotonEnviar cargando={processing}>Guardar contraseña</BotonEnviar>
                </form>
            </HanamiZona>
        </AuthLayout>
    );
}
