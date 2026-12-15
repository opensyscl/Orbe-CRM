import { type Columna, type Persona, type VentasProps } from '@/types/ventas';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@hanami/ui/dialog';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { escribirMonto, leerMonto, selectComoCampo } from './util';

type Opcion = { id: number; nombre: string; detalle: string | null };

/** Busca contactos mientras escribes; si no está, lo crea con ese nombre. */
function ElegirContacto({
    elegido,
    onElegir,
    error,
}: {
    elegido: { id: number | null; nombre: string };
    onElegir: (c: { id: number | null; nombre: string }) => void;
    error?: string;
}) {
    const [texto, setTexto] = useState(elegido.nombre);
    const [opciones, setOpciones] = useState<Opcion[]>([]);
    const [abierta, setAbierta] = useState(false);

    useEffect(() => {
        if (!abierta) return;
        const control = new AbortController();
        const espera = window.setTimeout(() => {
            fetch(`/ventas/contactos?q=${encodeURIComponent(texto.trim())}`, { headers: { Accept: 'application/json' }, signal: control.signal })
                .then((r) => (r.ok ? (r.json() as Promise<Opcion[]>) : []))
                .then(setOpciones)
                .catch(() => undefined);
        }, 150);
        return () => {
            window.clearTimeout(espera);
            control.abort();
        };
    }, [texto, abierta]);

    const exacto = opciones.some((o) => o.nombre.toLowerCase() === texto.trim().toLowerCase());

    return (
        <Field name="contacto" invalid={error ? true : undefined} className="relative flex min-w-0 flex-col gap-1.5">
            <FieldLabel className="text-muted-foreground text-xs">Contacto</FieldLabel>
            <Input
                value={texto}
                placeholder="Busca o escribe un nombre nuevo"
                autoComplete="off"
                onFocus={() => setAbierta(true)}
                onBlur={() => window.setTimeout(() => setAbierta(false), 150)}
                onChange={(e) => {
                    setTexto(e.target.value);
                    setAbierta(true);
                    onElegir({ id: null, nombre: e.target.value });
                }}
                className="w-full"
            />
            {elegido.id !== null && <span className="text-success text-xs">Contacto existente</span>}
            {elegido.id === null && texto.trim() && !abierta && <span className="text-muted-foreground text-xs">Se crea como contacto nuevo</span>}
            {error && (
                <FieldError match className="text-danger text-xs">
                    {error}
                </FieldError>
            )}
            {abierta && (opciones.length > 0 || texto.trim()) && (
                <ul
                    role="listbox"
                    aria-label="Contactos encontrados"
                    className="border-border bg-card absolute top-[62px] right-0 left-0 z-10 max-h-60 overflow-y-auto rounded-2xl border p-1 shadow-lg"
                >
                    {opciones.map((o) => (
                        <li
                            key={o.id}
                            role="option"
                            aria-selected={elegido.id === o.id}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                setTexto(o.nombre);
                                onElegir({ id: o.id, nombre: o.nombre });
                                setAbierta(false);
                            }}
                            className="hover:bg-accent flex cursor-pointer items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-sm"
                        >
                            <span className="truncate">{o.nombre}</span>
                            {o.detalle && <span className="text-muted-foreground truncate text-xs">{o.detalle}</span>}
                        </li>
                    ))}
                    {texto.trim() && !exacto && (
                        <li
                            role="option"
                            aria-selected={false}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onElegir({ id: null, nombre: texto.trim() });
                                setAbierta(false);
                            }}
                            className="hover:bg-accent text-muted-foreground cursor-pointer rounded-xl px-3 py-2 text-sm"
                        >
                            Crear «{texto.trim()}» como contacto nuevo
                        </li>
                    )}
                </ul>
            )}
        </Field>
    );
}

type Datos = {
    titulo: string;
    monto: string;
    contacto_id: number | null;
    contacto_nuevo: string;
    etapa_id: string;
    user_id: string;
    conversacion_id: number | null;
};

export function NuevoNegocio({
    abierto,
    onCerrar,
    etapas,
    equipo,
    yo,
    borrador,
}: {
    abierto: boolean;
    onCerrar: () => void;
    etapas: Columna[];
    equipo: Persona[];
    yo: number;
    borrador: VentasProps['nuevo'];
}) {
    const inicial = (): Datos => ({
        titulo: '',
        monto: '',
        contacto_id: borrador?.contacto?.id ?? null,
        contacto_nuevo: '',
        etapa_id: String(etapas[0]?.id ?? ''),
        user_id: String(yo),
        conversacion_id: borrador?.conversacionId ?? null,
    });
    const form = useForm<Datos>(inicial());
    const [contacto, setContacto] = useState<{ id: number | null; nombre: string }>({
        id: borrador?.contacto?.id ?? null,
        nombre: borrador?.contacto?.nombre ?? '',
    });

    const crear = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            monto: leerMonto(d.monto),
            contacto_id: contacto.id,
            contacto_nuevo: contacto.id ? null : contacto.nombre.trim() || null,
            user_id: d.user_id === 'nadie' ? null : Number(d.user_id),
            etapa_id: Number(d.etapa_id),
        }));
        form.post('/ventas', { preserveScroll: true, onSuccess: () => form.reset() });
    };

    const abiertas = etapas.filter((e) => e.desenlace === 'normal');

    return (
        <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
            <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
            <DialogContent className="w-[min(520px,calc(100vw-32px))] gap-0! p-0!">
                <form onSubmit={crear} noValidate aria-label="Nuevo negocio" className="grid gap-4 p-5">
                    <DialogTitle className="text-base font-semibold">Nuevo negocio</DialogTitle>
                    <Field name="titulo" invalid={form.errors.titulo ? true : undefined} className="flex min-w-0 flex-col gap-1.5">
                        <FieldLabel className="text-muted-foreground text-xs">Título</FieldLabel>
                        <Input
                            value={form.data.titulo}
                            placeholder="Matrimonio 120 invitados"
                            onChange={(e) => form.setData('titulo', e.target.value)}
                            className="w-full"
                            autoFocus
                        />
                        {form.errors.titulo && (
                            <FieldError match className="text-danger text-xs">
                                {form.errors.titulo}
                            </FieldError>
                        )}
                    </Field>
                    <ElegirContacto elegido={contacto} onElegir={setContacto} error={form.errors.contacto_id ?? form.errors.contacto_nuevo} />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field name="monto" invalid={form.errors.monto ? true : undefined} className="flex min-w-0 flex-col gap-1.5">
                            <FieldLabel className="text-muted-foreground text-xs">Monto (CLP)</FieldLabel>
                            <Input
                                inputMode="numeric"
                                value={form.data.monto}
                                placeholder="0"
                                onChange={(e) => form.setData('monto', escribirMonto(e.target.value))}
                                className="w-full tabular-nums"
                            />
                            {form.errors.monto && (
                                <FieldError match className="text-danger text-xs">
                                    {form.errors.monto}
                                </FieldError>
                            )}
                        </Field>
                        <Select
                            label="Etapa"
                            className={selectComoCampo}
                            value={form.data.etapa_id}
                            onValueChange={(v) => v && form.setData('etapa_id', v)}
                            items={abiertas.map((e) => ({ value: String(e.id), label: e.nombre }))}
                        />
                    </div>
                    <Select
                        label="Responsable"
                        className={selectComoCampo}
                        value={form.data.user_id}
                        onValueChange={(v) => v && form.setData('user_id', v)}
                        items={[{ value: 'nadie', label: 'Sin responsable' }, ...equipo.map((p) => ({ value: String(p.id), label: p.nombre }))]}
                    />
                    <div className="flex justify-end gap-2 pt-1">
                        <Button type="button" onClick={onCerrar} className="h-9! px-4! text-[13px]">
                            Cancelar
                        </Button>
                        <Button type="submit" data-variant="solid" disabled={form.processing} className="h-9! gap-1.5! px-4! text-[13px]">
                            {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Crear negocio
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
