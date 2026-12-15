import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Field, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';

const ETIQUETA = 'text-muted-foreground text-xs';

function Campo({ nombre, etiqueta, error, children }: { nombre: string; etiqueta: string; error?: string; children: ReactNode }) {
    return (
        <Field name={nombre} className="flex min-w-0 flex-col gap-1.5 [&_input]:w-full [&_input]:min-w-0">
            <FieldLabel className={ETIQUETA}>{etiqueta}</FieldLabel>
            {children}
            {error && <p className="text-danger text-xs">{error}</p>}
        </Field>
    );
}

/** Dar de alta a un cliente a mano: la empresa, quién la administra y con qué plan parte. */
export function NuevaEmpresa({ planes }: { planes: { id: string; nombre: string }[] }) {
    const [abierto, setAbierto] = useState(false);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        nombre: '',
        admin_nombre: '',
        admin_correo: '',
        plan: planes[0]?.id ?? 'gratis',
        hasta: '',
    });

    const cambiar = (v: boolean) => {
        setAbierto(v);
        if (!v) {
            reset();
            clearErrors();
        }
    };

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post('/superadmin/empresas', { onSuccess: () => cambiar(false) });
    };

    return (
        <>
            <Button data-variant="solid" onClick={() => setAbierto(true)}>
                Nueva empresa
            </Button>
            <Dialog open={abierto} onOpenChange={cambiar}>
                <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
                <DialogContent className="w-[min(32rem,calc(100vw-2rem))]!">
                    <DialogTitle className="text-base font-semibold">Nueva empresa</DialogTitle>
                    <DialogDescription className="text-muted-foreground text-sm text-pretty">
                        A quien la administre le llega un correo con el link para poner su contraseña.
                    </DialogDescription>
                    <form onSubmit={enviar} className="grid gap-4 pt-2">
                        <Campo nombre="nombre" etiqueta="Nombre de la empresa" error={errors.nombre}>
                            <Input
                                required
                                autoFocus
                                value={data.nombre}
                                onChange={(e) => setData('nombre', e.target.value)}
                                placeholder="Ferretería Sur"
                            />
                        </Campo>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Campo nombre="admin_nombre" etiqueta="Quién la administra" error={errors.admin_nombre}>
                                <Input
                                    required
                                    value={data.admin_nombre}
                                    onChange={(e) => setData('admin_nombre', e.target.value)}
                                    placeholder="Rosa Pérez"
                                />
                            </Campo>
                            <Campo nombre="admin_correo" etiqueta="Su correo" error={errors.admin_correo}>
                                <Input
                                    required
                                    type="email"
                                    value={data.admin_correo}
                                    onChange={(e) => setData('admin_correo', e.target.value)}
                                    placeholder="rosa@ferreteriasur.cl"
                                />
                            </Campo>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Select
                                label="Plan con que parte"
                                value={data.plan}
                                onValueChange={(v) => v && setData('plan', v)}
                                items={planes.map((p) => ({ value: p.id, label: p.nombre }))}
                            />
                            <Campo nombre="hasta" etiqueta="Plan hasta (opcional)" error={errors.hasta}>
                                <Input type="date" value={data.hasta} onChange={(e) => setData('hasta', e.target.value)} />
                            </Campo>
                        </div>
                        <div data-slot="row" className="flex justify-end gap-2 pt-2">
                            <DialogClose>Cancelar</DialogClose>
                            <Button type="submit" data-variant="solid" disabled={processing} className="gap-1.5!">
                                {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                                Crear empresa
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
