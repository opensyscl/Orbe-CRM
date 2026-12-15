import { ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Textarea } from '@hanami/ui/textarea';
import { router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';

const boton = 'h-10! rounded-full! px-5! text-sm font-semibold';

/** Paso 1: el sitio web del negocio, o lo que hace contado a mano. */
export function PasoSitio({ alSeguir }: { alSeguir: (sitio: string | null) => void }) {
    const [manual, setManual] = useState(false);
    const [omitiendo, setOmitiendo] = useState(false);
    const form = useForm({ sitio: '', descripcion: '' });

    const seguir = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => (manual ? { descripcion: d.descripcion } : { sitio: d.sitio }));
        form.post('/bienvenida', { preserveScroll: true, preserveState: true, onSuccess: () => alSeguir(manual ? null : form.data.sitio.trim()) });
    };

    const omitir = () =>
        router.post('/bienvenida/omitir', {}, { preserveScroll: true, onStart: () => setOmitiendo(true), onFinish: () => setOmitiendo(false) });

    const cambiar = () => {
        form.clearErrors();
        setManual((m) => !m);
    };

    const error = manual ? form.errors.descripcion : form.errors.sitio;

    return (
        <div className="grid md:min-h-[540px] md:grid-cols-2">
            <form onSubmit={seguir} noValidate aria-label="Prepara tu espacio" className="flex min-w-0 flex-col">
                <div className="grid flex-1 content-center gap-7 px-8 py-10 md:px-10">
                    <img src="/logo.svg" alt="nuevo-crm" width={32} height={32} className="size-8 rounded-lg" />
                    <div className="grid gap-2">
                        <DialogTitle className="text-[22px] leading-tight font-semibold tracking-tight text-balance">
                            Preparemos tu nuevo-crm
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground text-sm text-pretty">
                            Agrega el sitio web de tu negocio y armamos tu espacio con respuestas y datos que calcen con lo que haces.
                        </DialogDescription>
                    </div>

                    <div className="grid gap-3">
                        <AnimatePresence mode="popLayout" initial={false}>
                            {manual ? (
                                <motion.div
                                    key="descripcion"
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                    exit={{ opacity: 0, y: -6, transition: SE_VA }}
                                >
                                    <Field name="descripcion" invalid={error ? true : undefined} className="flex flex-col gap-2">
                                        <FieldLabel className="text-sm font-semibold">¿Qué hace tu negocio?</FieldLabel>
                                        <Textarea
                                            autoFocus
                                            rows={4}
                                            placeholder="Por ejemplo: banquetería en Santiago para matrimonios y eventos de empresa."
                                            value={form.data.descripcion}
                                            onChange={(e) => form.setData('descripcion', e.target.value)}
                                            className="w-full resize-none"
                                        />
                                        {error && (
                                            <FieldError match className="text-danger text-xs">
                                                {error}
                                            </FieldError>
                                        )}
                                    </Field>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="sitio"
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                    exit={{ opacity: 0, y: -6, transition: SE_VA }}
                                >
                                    <Field name="sitio" invalid={error ? true : undefined} className="flex flex-col gap-2">
                                        <FieldLabel className="text-sm font-semibold">Sitio web</FieldLabel>
                                        <Input
                                            autoFocus
                                            type="url"
                                            inputMode="url"
                                            autoComplete="url"
                                            placeholder="tunegocio.cl"
                                            value={form.data.sitio}
                                            onChange={(e) => form.setData('sitio', e.target.value)}
                                            className="h-11! w-full"
                                        />
                                        {error && (
                                            <FieldError match className="text-danger text-xs">
                                                {error}
                                            </FieldError>
                                        )}
                                    </Field>
                                </motion.div>
                            )}
                        </AnimatePresence>
                        <button
                            type="button"
                            onClick={cambiar}
                            className="text-primary h-auto! w-fit rounded-none! border-0! bg-transparent! p-0! text-[13px] font-semibold underline-offset-4 shadow-none! hover:underline"
                        >
                            {manual ? 'Mejor uso mi sitio web' : 'Prefiero contarlo yo'}
                        </button>
                    </div>
                </div>

                <div className="border-border flex items-center justify-end gap-2 border-t px-6 py-4">
                    <Button type="button" data-variant="ghost" onClick={omitir} disabled={omitiendo || form.processing} className={boton}>
                        Omitir
                    </Button>
                    <Button type="submit" data-variant="solid" disabled={form.processing || omitiendo} className={cn(boton, 'gap-1.5!')}>
                        {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                        Siguiente
                    </Button>
                </div>
            </form>

            {/* La imagen: por ahora la ilustración de los canales; cuando esté la foto, va en /image/bienvenida.webp. */}
            <div aria-hidden className="bg-crema hidden p-6 md:grid md:place-items-center">
                <img src="/image/canales-portada.webp" alt="" width={1200} height={751} className="w-full rounded-3xl object-contain" />
            </div>
        </div>
    );
}
