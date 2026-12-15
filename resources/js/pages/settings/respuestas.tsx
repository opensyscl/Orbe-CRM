import { HanamiZona } from '@/components/hanami-zona';
import HeadingSmall from '@/components/heading-small';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { Delete02Icon, PencilEdit02Icon } from '@/lib/iconos';
import { FILA } from '@/lib/movimiento';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type RespuestaRapida } from '@/types/bandeja';
import { Button } from '@hanami/ui/button';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Respuestas rápidas', href: '/settings/respuestas' }];

/** Formulario de una respuesta: sirve para crear (sin `respuesta`) y para editar. */
function Formulario({ respuesta, onListo }: { respuesta?: RespuestaRapida; onListo?: () => void }) {
    const form = useForm({ atajo: respuesta?.atajo ?? '', texto: respuesta?.texto ?? '' });
    const nombre = respuesta ? `Editar /${respuesta.atajo}` : 'Nueva respuesta';

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        const fin = {
            preserveScroll: true,
            onSuccess: () => {
                if (!respuesta) form.reset();
                onListo?.();
            },
        };
        if (respuesta) form.patch(`/settings/respuestas/${respuesta.id}`, fin);
        else form.post('/settings/respuestas', fin);
    };

    return (
        <form onSubmit={guardar} noValidate aria-label={nombre} className="grid gap-4">
            <Field name="atajo" invalid={form.errors.atajo ? true : undefined} className="flex min-w-0 flex-col gap-1.5">
                <FieldLabel className="text-muted-foreground text-xs">Atajo</FieldLabel>
                <div className="relative">
                    <span aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
                        /
                    </span>
                    <Input
                        value={form.data.atajo}
                        onChange={(e) => form.setData('atajo', e.target.value.replace(/\s/g, '-').toLowerCase())}
                        placeholder="saludo"
                        autoFocus={!!respuesta}
                        className="w-full pl-6! font-mono text-[13px] sm:w-64"
                    />
                </div>
                {form.errors.atajo && (
                    <FieldError match className="text-danger text-xs">
                        {form.errors.atajo}
                    </FieldError>
                )}
            </Field>
            <Field name="texto" invalid={form.errors.texto ? true : undefined} className="flex min-w-0 flex-col gap-1.5">
                <FieldLabel className="text-muted-foreground text-xs">Texto</FieldLabel>
                <Textarea
                    value={form.data.texto}
                    onChange={(e) => form.setData('texto', e.target.value)}
                    placeholder="¡Hola {nombre}! Gracias por escribirnos."
                    rows={3}
                    className="min-h-20 w-full resize-y"
                />
                {form.errors.texto ? (
                    <FieldError match className="text-danger text-xs">
                        {form.errors.texto}
                    </FieldError>
                ) : (
                    <p className="text-muted-foreground text-xs">
                        <code className="bg-muted rounded px-1 py-0.5">{'{nombre}'}</code> se cambia por el nombre de pila del contacto.
                    </p>
                )}
            </Field>
            <div className="flex justify-end gap-2">
                {onListo && respuesta && (
                    <Button type="button" onClick={onListo} className="h-9! border-0 bg-transparent px-3! text-[13px]">
                        Cancelar
                    </Button>
                )}
                <Button
                    type="submit"
                    data-variant="solid"
                    disabled={form.processing || !form.data.atajo.trim() || !form.data.texto.trim() || (!!respuesta && !form.isDirty)}
                    className="h-9! gap-1.5! px-4! text-[13px]"
                >
                    {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    {respuesta ? 'Guardar' : 'Crear respuesta'}
                </Button>
            </div>
        </form>
    );
}

function Fila({ respuesta }: { respuesta: RespuestaRapida }) {
    const [editando, setEditando] = useState(false);
    const pregunta = `¿Eliminar la respuesta /${respuesta.atajo}?`;

    if (editando) {
        return (
            <motion.li layout="position" {...FILA} className="bg-muted/40 px-5 py-4">
                <Formulario respuesta={respuesta} onListo={() => setEditando(false)} />
            </motion.li>
        );
    }

    return (
        <motion.li layout="position" {...FILA} className="group flex items-start gap-3 px-5 py-3.5">
            <span className="grid min-w-0 flex-1 gap-1">
                <code className="text-primary text-[13px] font-semibold">/{respuesta.atajo}</code>
                <span className="text-muted-foreground line-clamp-2 text-[13px] text-pretty whitespace-pre-line">{respuesta.texto}</span>
            </span>
            <Button
                type="button"
                onClick={() => setEditando(true)}
                aria-label={`Editar /${respuesta.atajo}`}
                className="text-muted-foreground hover:bg-accent grid size-8! shrink-0 place-items-center rounded-lg! border-0 bg-transparent p-0!"
            >
                <HugeiconsIcon icon={PencilEdit02Icon} size={16} className="size-4" aria-hidden />
            </Button>
            <Button
                type="button"
                aria-label={`Eliminar /${respuesta.atajo}`}
                data-agent-confirm={pregunta}
                onClick={() => window.confirm(pregunta) && router.delete(`/settings/respuestas/${respuesta.id}`, { preserveScroll: true })}
                className="text-muted-foreground hover:text-danger hover:bg-danger/10 grid size-8! shrink-0 place-items-center rounded-lg! border-0 bg-transparent p-0!"
            >
                <HugeiconsIcon icon={Delete02Icon} size={16} className="size-4" aria-hidden />
            </Button>
        </motion.li>
    );
}

export default function Respuestas({ respuestas }: { respuestas: RespuestaRapida[] }) {
    const { flash } = usePage<SharedData>().props;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Respuestas rápidas" />

            <SettingsLayout>
                <HanamiZona className="space-y-6">
                    <HeadingSmall title="Respuestas rápidas" description="Textos que insertas en la bandeja escribiendo / y el atajo" />

                    {flash.estado && (
                        <p role="status" className="bg-success/10 text-success rounded-2xl px-4 py-2.5 text-sm">
                            {flash.estado}
                        </p>
                    )}

                    {respuestas.length === 0 ? (
                        <p className="border-border text-muted-foreground rounded-3xl border border-dashed px-5 py-8 text-center text-sm">
                            Todavía no hay respuestas. Crea la primera abajo, por ejemplo un saludo.
                        </p>
                    ) : (
                        <ul
                            aria-label="Respuestas rápidas"
                            className="border-border bg-card divide-border divide-y overflow-hidden rounded-3xl border"
                        >
                            <AnimatePresence initial={false}>
                                {respuestas.map((r) => (
                                    <Fila key={r.id} respuesta={r} />
                                ))}
                            </AnimatePresence>
                        </ul>
                    )}

                    <section aria-label="Nueva respuesta" className="border-border bg-card grid gap-4 rounded-3xl border p-5">
                        <h3 className="text-sm font-semibold">Nueva respuesta</h3>
                        <Formulario />
                    </section>
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
