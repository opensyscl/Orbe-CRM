import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import { BotonEnviar, CampoTexto, enlace } from '@/components/auth-campos';
import { HanamiZona } from '@/components/hanami-zona';
import AuthLayout from '@/layouts/auth-layout';
import { Button } from '@hanami/ui/button';

export default function ForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors, clearErrors } = useForm({
        email: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <AuthLayout title="Recupera tu contraseña" description="Escribe tu correo y te enviamos un enlace para elegir una nueva.">
            <Head title="Recuperar contraseña" />

            {status && (
                <p role="status" className="text-success mb-6 text-center text-sm font-medium">
                    {status}
                </p>
            )}

            <HanamiZona>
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

                    <BotonEnviar cargando={processing}>Enviarme el enlace</BotonEnviar>

                    <Button render={<Link href={route('login')} />} className={`${enlace} mx-auto text-sm`}>
                        Volver a iniciar sesión
                    </Button>
                </form>
            </HanamiZona>
        </AuthLayout>
    );
}
