import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import { BotonEnviar, CampoClave } from '@/components/auth-campos';
import { HanamiZona } from '@/components/hanami-zona';
import AuthLayout from '@/layouts/auth-layout';

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm({
        password: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.confirm'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout title="Confirma tu contraseña" description="Es una zona protegida: escribe tu contraseña para seguir.">
            <Head title="Confirmar contraseña" />

            <HanamiZona>
                <form className="flex flex-col gap-6" onSubmit={submit} noValidate>
                    <CampoClave
                        name="password"
                        etiqueta="Contraseña"
                        error={errors.password}
                        autoComplete="current-password"
                        placeholder="Tu contraseña"
                        autoFocus
                        value={data.password}
                        onValueChange={(valor) => {
                            setData('password', valor);
                            clearErrors('password');
                        }}
                    />

                    <BotonEnviar cargando={processing}>Confirmar</BotonEnviar>
                </form>
            </HanamiZona>
        </AuthLayout>
    );
}
