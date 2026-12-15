import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import { BotonEnviar, enlace } from '@/components/auth-campos';
import { HanamiZona } from '@/components/hanami-zona';
import AuthLayout from '@/layouts/auth-layout';
import { Button } from '@hanami/ui/button';

export default function VerifyEmail({ status }: { status?: string }) {
    const { post, processing } = useForm({});

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <AuthLayout title="Confirma tu correo" description="Te enviamos un enlace al correo con que te registraste. Ábrelo para seguir.">
            <Head title="Confirmar correo" />

            {status === 'verification-link-sent' && (
                <p role="status" className="text-success mb-6 text-center text-sm font-medium">
                    Te enviamos un enlace nuevo a tu correo.
                </p>
            )}

            <HanamiZona>
                <form className="flex flex-col gap-6" onSubmit={submit}>
                    <BotonEnviar cargando={processing}>Reenviar el correo</BotonEnviar>

                    <Button render={<Link href={route('logout')} method="post" as="button" />} className={`${enlace} mx-auto text-sm`}>
                        Cerrar sesión
                    </Button>
                </form>
            </HanamiZona>
        </AuthLayout>
    );
}
