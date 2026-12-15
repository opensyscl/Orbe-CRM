import { Insignia, type Tono } from '@/components/insignia';
import { fecha, Tarjeta, Vacio } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { cn } from '@/lib/utils';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Field, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { Textarea } from '@hanami/ui/textarea';
import { router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent } from 'react';

type TonoAnuncio = 'info' | 'success' | 'warning' | 'danger';

type Anuncio = {
    id: number;
    titulo: string;
    cuerpo: string | null;
    tono: TonoAnuncio;
    link: string | null;
    activo: boolean;
    desde: string | null;
    hasta: string | null;
    visible: boolean;
};

const TONOS: { value: TonoAnuncio; label: string }[] = [
    { value: 'info', label: 'Novedad' },
    { value: 'success', label: 'Buena noticia' },
    { value: 'warning', label: 'Atención' },
    { value: 'danger', label: 'Problema' },
];

const PUNTO: Record<TonoAnuncio, string> = { info: 'bg-info', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' };

const ETIQUETA = 'text-muted-foreground text-xs';

function Nuevo() {
    const { data, setData, post, processing, errors, reset } = useForm({
        titulo: '',
        cuerpo: '',
        tono: 'info' as TonoAnuncio,
        link: '',
        desde: '',
        hasta: '',
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post('/superadmin/anuncios', { preserveScroll: true, onSuccess: () => reset() });
    };

    return (
        <Tarjeta titulo="Nuevo anuncio">
            <form onSubmit={enviar} className="grid gap-4 px-6 pt-1 pb-6">
                <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                    <Field name="titulo" className="flex flex-col gap-1.5">
                        <FieldLabel className={ETIQUETA}>Título</FieldLabel>
                        <Input
                            required
                            maxLength={120}
                            value={data.titulo}
                            onChange={(e) => setData('titulo', e.target.value)}
                            placeholder="Mantención el sábado de 2 a 4 AM"
                        />
                        {errors.titulo && <p className="text-danger text-xs">{errors.titulo}</p>}
                    </Field>
                    <Select label="Tipo de anuncio" value={data.tono} onValueChange={(v) => v && setData('tono', v as TonoAnuncio)} items={TONOS} />
                </div>
                <Field name="cuerpo" className="flex flex-col gap-1.5">
                    <FieldLabel className={ETIQUETA}>Detalle (opcional)</FieldLabel>
                    <Textarea rows={2} maxLength={500} value={data.cuerpo} onChange={(e) => setData('cuerpo', e.target.value)} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                    <Field name="link" className="flex flex-col gap-1.5">
                        <FieldLabel className={ETIQUETA}>Link (opcional)</FieldLabel>
                        <Input type="url" value={data.link} onChange={(e) => setData('link', e.target.value)} placeholder="https://" />
                        {errors.link && <p className="text-danger text-xs">{errors.link}</p>}
                    </Field>
                    <Field name="desde" className="flex flex-col gap-1.5">
                        <FieldLabel className={ETIQUETA}>Desde (opcional)</FieldLabel>
                        <Input type="date" value={data.desde} onChange={(e) => setData('desde', e.target.value)} />
                    </Field>
                    <Field name="hasta" className="flex flex-col gap-1.5">
                        <FieldLabel className={ETIQUETA}>Hasta (opcional)</FieldLabel>
                        <Input type="date" value={data.hasta} onChange={(e) => setData('hasta', e.target.value)} />
                        {errors.hasta && <p className="text-danger text-xs">{errors.hasta}</p>}
                    </Field>
                </div>
                <div>
                    <Button type="submit" data-variant="solid" disabled={processing}>
                        {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                        Publicar anuncio
                    </Button>
                </div>
            </form>
        </Tarjeta>
    );
}

export default function Anuncios({ anuncios }: { anuncios: Anuncio[] }) {
    return (
        <SuperAdminLayout titulo="Anuncios" descripcion="Avisos para todos tus clientes: salen como franja arriba de la app hasta que los cierren.">
            <Nuevo />

            <Tarjeta titulo="Publicados">
                {anuncios.length === 0 ? (
                    <Vacio>Todavía no publicas anuncios. Úsalos para mantenciones, novedades o problemas.</Vacio>
                ) : (
                    <ul className="divide-border divide-y">
                        {anuncios.map((a) => {
                            const tono = TONOS.find((t) => t.value === a.tono);
                            const aviso = `¿Borrar el anuncio «${a.titulo}»?`;
                            return (
                                <li key={a.id} className="flex flex-wrap items-start gap-3 px-6 py-4">
                                    <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', PUNTO[a.tono])} />
                                    <span className="grid min-w-0 flex-1 basis-64 gap-0.5">
                                        <span className="flex flex-wrap items-center gap-2 font-medium">
                                            {a.titulo}
                                            <Insignia tono={a.tono as Tono}>{tono?.label ?? a.tono}</Insignia>
                                            {a.visible ? (
                                                <Insignia tono="success">Se ve ahora</Insignia>
                                            ) : (
                                                <span className="text-muted-foreground text-xs">No se ve</span>
                                            )}
                                        </span>
                                        {a.cuerpo && <span className="text-muted-foreground text-sm text-pretty">{a.cuerpo}</span>}
                                        <span className="text-muted-foreground text-xs tabular-nums">
                                            {a.desde || a.hasta
                                                ? `${a.desde ? `Desde el ${fecha(a.desde)}` : 'Desde ya'}${a.hasta ? ` hasta el ${fecha(a.hasta)}` : ', sin fecha de término'}`
                                                : 'Sin fechas'}
                                            {a.link && ` · ${a.link}`}
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-3">
                                        <label className="text-muted-foreground flex items-center gap-2 text-xs">
                                            Mostrar
                                            <Switch
                                                aria-label={`Mostrar «${a.titulo}»`}
                                                checked={a.activo}
                                                onCheckedChange={(v) =>
                                                    router.patch(`/superadmin/anuncios/${a.id}`, { activo: v }, { preserveScroll: true })
                                                }
                                            >
                                                <SwitchThumb />
                                            </Switch>
                                        </label>
                                        <Button
                                            data-agent-confirm={aviso}
                                            onClick={() =>
                                                window.confirm(aviso) && router.delete(`/superadmin/anuncios/${a.id}`, { preserveScroll: true })
                                            }
                                            className="text-danger hover:bg-danger/10"
                                        >
                                            Borrar <span className="sr-only">«{a.titulo}»</span>
                                        </Button>
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Tarjeta>
        </SuperAdminLayout>
    );
}
