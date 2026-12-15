import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import { BotonEnviar, CampoClave, CampoTexto } from '@/components/auth-campos';
import { BotonGoogle } from '@/components/boton-google';
import { HanamiZona } from '@/components/hanami-zona';
import AuthLayout from '@/layouts/auth-layout';

type RegisterForm = {
    empresa: string;
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
};

export default function Register() {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm<RegisterForm>({
        empresa: '',
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const cambiar = (campo: keyof RegisterForm) => (valor: string) => {
        setData(campo, valor);
        clearErrors(campo);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout
            title="Crea tu cuenta"
            description={
                <>
                    ¿Ya tienes cuenta?{' '}
                    <Link href={route('login')} className="text-primary font-medium underline-offset-4 hover:underline">
                        Inicia sesión
                    </Link>
                </>
            }
        >
            <Head title="Crear cuenta" />

            <HanamiZona>
                <BotonGoogle texto="Registrarte con Google" />

                <form className="flex flex-col gap-6" onSubmit={submit} noValidate>
                    <CampoTexto
                        name="empresa"
                        etiqueta="Nombre de tu empresa"
                        error={errors.empresa}
                        required
                        autoFocus
                        autoComplete="organization"
                        value={data.empresa}
                        onValueChange={cambiar('empresa')}
                    />
                    <CampoTexto
                        name="name"
                        etiqueta="Tu nombre"
                        error={errors.name}
                        required
                        autoComplete="name"
                        placeholder="Tu nombre y apellido"
                        value={data.name}
                        onValueChange={cambiar('name')}
                    />
                    <CampoTexto
                        name="email"
                        etiqueta="Correo electrónico"
                        error={errors.email}
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="ejemplo@tuempresa.com"
                        value={data.email}
                        onValueChange={cambiar('email')}
                    />
                    <CampoClave
                        name="password"
                        etiqueta="Contraseña"
                        error={errors.password}
                        autoComplete="new-password"
                        placeholder="Al menos 8 caracteres"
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

                    <BotonEnviar cargando={processing}>Crear cuenta</BotonEnviar>
                </form>
            </HanamiZona>
        </AuthLayout>
    );
}
