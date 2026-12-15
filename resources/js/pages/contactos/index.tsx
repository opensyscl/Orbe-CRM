import { Avatar } from '@/components/bandeja/avatar';
import { CANALES, ESTADOS, haceCuanto } from '@/components/bandeja/util';
import { HanamiZona } from '@/components/hanami-zona';
import { NegociosDelContacto } from '@/components/ventas/negocios-del-contacto';
import { ZonaScroll } from '@/components/zona-scroll';
import { useNavegando } from '@/hooks/use-navegando';
import AppLayout from '@/layouts/app-layout';
import { Add01Icon, ArrowLeft01Icon, ContactBookIcon, Delete02Icon, Search01Icon } from '@/lib/iconos';
import { FILA, REACOMODA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type ContactoDetalle, type ContactosProps } from '@/types/contactos';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon } from '@hugeicons/react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { Skeleton } from 'skullet/react';

const CAMPOS = [
    { clave: 'nombre', etiqueta: 'Nombre', tipo: 'text' },
    { clave: 'cargo', etiqueta: 'Cargo', tipo: 'text' },
    { clave: 'empresa', etiqueta: 'Empresa', tipo: 'text' },
    { clave: 'correo', etiqueta: 'Correo', tipo: 'email' },
    { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
    { clave: 'ubicacion', etiqueta: 'Ubicación', tipo: 'text' },
] as const;

type Clave = (typeof CAMPOS)[number]['clave'];

function Buscador({ q }: { q: string }) {
    const [texto, setTexto] = useState(q);

    // Busca un momento después de dejar de escribir, sin perder el contacto abierto.
    useEffect(() => {
        if (texto === q) return;
        const espera = window.setTimeout(
            () => router.get(window.location.pathname, texto ? { q: texto } : {}, { preserveState: true, preserveScroll: true, replace: true }),
            250,
        );
        return () => window.clearTimeout(espera);
    }, [texto, q]);

    return (
        <div className="relative px-4 pb-3">
            <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                className="text-muted-foreground pointer-events-none absolute top-[18px] left-7 size-4 -translate-y-1/2"
                aria-hidden
            />
            <Input
                aria-label="Buscar contactos"
                placeholder="Nombre, correo, teléfono o empresa"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                className="h-9! w-full pl-9!"
            />
        </div>
    );
}

const vacio = () => Object.fromEntries(CAMPOS.map((c) => [c.clave, ''])) as Record<Clave, string>;

function CampoContacto({ clave, form, autoFocus }: { clave: Clave; form: ReturnType<typeof useForm<Record<Clave, string>>>; autoFocus?: boolean }) {
    const c = CAMPOS.find((x) => x.clave === clave)!;
    return (
        <Field name={c.clave} invalid={form.errors[c.clave] ? true : undefined} className="flex min-w-0 flex-col gap-1.5">
            <FieldLabel className="text-muted-foreground text-xs">{c.etiqueta}</FieldLabel>
            <Input
                type={c.tipo}
                value={form.data[c.clave]}
                onChange={(e) => form.setData(c.clave, e.target.value)}
                autoFocus={autoFocus}
                className="w-full"
            />
            {form.errors[c.clave] && (
                <FieldError match className="text-danger text-xs">
                    {form.errors[c.clave]}
                </FieldError>
            )}
        </Field>
    );
}

/** Se monta al abrir: `nombre` viene de la búsqueda cuando no hubo resultados. */
function NuevoContacto({ nombre, onCerrar }: { nombre: string; onCerrar: () => void }) {
    const form = useForm<Record<Clave, string>>({ ...vacio(), nombre });
    const cerrar = () => {
        form.reset();
        form.clearErrors();
        onCerrar();
    };
    const crear = (e: FormEvent) => {
        e.preventDefault();
        form.post('/contactos', { onSuccess: cerrar });
    };

    return (
        <Dialog open onOpenChange={(o) => !o && cerrar()}>
            <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
            <DialogContent className="w-[min(520px,calc(100vw-32px))] gap-0! p-0!">
                <form onSubmit={crear} noValidate aria-label="Nuevo contacto" className="grid gap-4 p-5">
                    <DialogTitle className="text-base font-semibold">Nuevo contacto</DialogTitle>
                    <CampoContacto clave="nombre" form={form} autoFocus />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <CampoContacto clave="correo" form={form} />
                        <CampoContacto clave="telefono" form={form} />
                        <CampoContacto clave="empresa" form={form} />
                        <CampoContacto clave="cargo" form={form} />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                        <Button type="button" onClick={cerrar} className="h-9! px-4! text-[13px]">
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            data-variant="solid"
                            disabled={form.processing || !form.data.nombre.trim()}
                            className="h-9! gap-1.5! px-4! text-[13px]"
                        >
                            {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Crear contacto
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/** Qué se va con el contacto, para la confirmación: «sus 3 conversaciones y 1 negocio». */
function loQueSeBorra({ conversaciones, negocios }: ContactoDetalle['totales']) {
    const partes = [
        conversaciones && (conversaciones === 1 ? 'su conversación' : `sus ${conversaciones} conversaciones`),
        negocios && (negocios === 1 ? 'su negocio' : `sus ${negocios} negocios`),
    ].filter(Boolean);
    return partes.length ? ` junto con ${partes.join(' y ')}` : '';
}

function EliminarContacto({ contacto }: { contacto: ContactoDetalle }) {
    const [abierto, setAbierto] = useState(false);
    const [borrando, setBorrando] = useState(false);
    const pregunta = `¿Eliminar a ${contacto.nombre}?`;
    const borrar = () =>
        router.delete(`/contactos/${contacto.id}`, {
            onStart: () => setBorrando(true),
            onFinish: () => setBorrando(false),
        });

    return (
        <>
            <Button
                type="button"
                onClick={() => setAbierto(true)}
                aria-label={`Eliminar a ${contacto.nombre}`}
                data-agent-confirm={pregunta}
                className="text-muted-foreground hover:text-danger hover:bg-danger/10 ml-auto grid size-8! place-items-center rounded-lg! border-0 bg-transparent p-0!"
            >
                <HugeiconsIcon icon={Delete02Icon} size={16} className="size-4" aria-hidden />
            </Button>
            <Dialog open={abierto} onOpenChange={setAbierto}>
                <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
                <DialogContent className="grid w-[min(420px,calc(100vw-32px))] gap-4">
                    <div className="grid gap-1.5">
                        <DialogTitle className="text-base font-semibold">{pregunta}</DialogTitle>
                        <DialogDescription className="text-muted-foreground text-sm text-pretty">
                            Se borra su ficha{loQueSeBorra(contacto.totales)}. No se puede deshacer.
                        </DialogDescription>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" onClick={() => setAbierto(false)} className="h-9! border-0 bg-transparent px-3! text-[13px]">
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            onClick={borrar}
                            disabled={borrando}
                            data-agent-confirm={pregunta}
                            className="bg-danger! border-danger! h-9! gap-1.5! px-4! text-[13px] text-white!"
                        >
                            {borrando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Eliminar contacto
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function Ficha({ contacto }: { contacto: ContactoDetalle }) {
    const form = useForm<Record<Clave, string>>(Object.fromEntries(CAMPOS.map((c) => [c.clave, contacto[c.clave] ?? ''])) as Record<Clave, string>);
    const [guardado, setGuardado] = useState(false);
    const atributos = Object.entries(contacto.atributos);

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.patch(`/contactos/${contacto.id}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                form.setDefaults();
                setGuardado(true);
                window.setTimeout(() => setGuardado(false), 2000);
            },
        });
    };

    return (
        <section aria-label={`Ficha de ${contacto.nombre}`} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
            <header className="border-border flex h-14 shrink-0 items-center gap-2 border-b px-2 md:px-6">
                <Button
                    render={<Link href="/contactos" preserveScroll />}
                    aria-label="Volver a la lista de contactos"
                    className="text-muted-foreground hover:bg-accent grid size-8 shrink-0 place-items-center rounded-lg md:hidden"
                >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={18} className="size-[18px]" aria-hidden />
                </Button>
                <Avatar nombre={contacto.nombre} semilla={contacto.id} />
                <h2 className="truncate text-sm font-semibold">{contacto.nombre}</h2>
                <EliminarContacto contacto={contacto} />
            </header>

            <div className="grid gap-6 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
                <form
                    onSubmit={guardar}
                    noValidate
                    aria-label="Datos del contacto"
                    className="border-border bg-card grid content-start gap-4 rounded-3xl border p-5"
                >
                    <h3 className="text-sm font-semibold">Datos</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {CAMPOS.map((c) => (
                            <CampoContacto key={c.clave} clave={c.clave} form={form} />
                        ))}
                    </div>
                    <div className="flex items-center justify-end gap-3">
                        {guardado && (
                            <span role="status" className="text-success text-xs">
                                Guardado
                            </span>
                        )}
                        <Button
                            type="submit"
                            data-variant="solid"
                            disabled={form.processing || !form.isDirty}
                            className="rounded-control h-9! gap-1.5! px-4! text-[13px]"
                        >
                            {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Guardar cambios
                        </Button>
                    </div>
                </form>

                <div className="grid content-start gap-6">
                    <section aria-label="Conversaciones del contacto" className="border-border bg-card rounded-3xl border p-5">
                        <h3 className="mb-3 text-sm font-semibold">Conversaciones</h3>
                        {contacto.conversaciones.length === 0 ? (
                            <p className="text-muted-foreground text-[13px]">Todavía no ha escrito.</p>
                        ) : (
                            <ul className="-mx-2 grid gap-0.5">
                                {contacto.conversaciones.map((v) => (
                                    <li key={v.id}>
                                        <Link
                                            href={`/conversaciones/${v.id}?pestana=todas&estado=${v.estado}`}
                                            className="hover:bg-accent flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-2"
                                        >
                                            <HugeiconsIcon
                                                icon={CANALES[v.canal].icono}
                                                size={16}
                                                className="text-muted-foreground size-4 shrink-0"
                                                aria-hidden
                                            />
                                            <span className="grid min-w-0 flex-1">
                                                <span className="truncate text-[13px]">{v.ultimoMensaje ?? 'Sin mensajes'}</span>
                                                <span className="text-muted-foreground text-xs">
                                                    {ESTADOS[v.estado].singular} · {haceCuanto(v.ultimoMensajeAt)}
                                                </span>
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                    <section aria-label="Negocios del contacto" className="border-border bg-card rounded-3xl border p-5">
                        <h3 className="mb-3 text-sm font-semibold">Negocios</h3>
                        <NegociosDelContacto negocios={contacto.negocios} nuevo={`/ventas?nuevo=1&contacto=${contacto.id}`} />
                    </section>
                    {atributos.length > 0 && (
                        <section aria-label="Atributos" className="border-border bg-card rounded-3xl border p-5">
                            <h3 className="mb-3 text-sm font-semibold">Atributos</h3>
                            <dl className="grid gap-2 text-[13px]">
                                {atributos.map(([k, v]) => (
                                    <div key={k} className="flex justify-between gap-3">
                                        <dt className="text-muted-foreground">{k}</dt>
                                        <dd className="truncate">{String(v)}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}
                </div>
            </div>
        </section>
    );
}

export default function Contactos({ q, contactos, contacto }: ContactosProps) {
    const sufijo = q ? `?q=${encodeURIComponent(q)}` : '';
    const { flash } = usePage<SharedData>().props;
    const [nuevo, setNuevo] = useState<string | null>(null);
    const cambiando = useNavegando((ruta) => ruta.startsWith('/contactos/'));

    return (
        <AppLayout>
            <Head title={contacto ? contacto.nombre : 'Contactos'} />
            <HanamiZona className="flex h-full min-h-0">
                <section
                    aria-label="Lista de contactos"
                    className={cn('border-border flex min-h-0 w-full shrink-0 flex-col md:w-[360px] md:border-r', contacto && 'hidden md:flex')}
                >
                    <header className="flex h-14 shrink-0 items-center gap-2 px-4">
                        <h1 className="text-base font-semibold">Contactos</h1>
                        <span className="text-muted-foreground text-xs">{contactos.total}</span>
                        <Button type="button" onClick={() => setNuevo('')} className="ml-auto h-8! gap-1.5! px-3! text-[13px]">
                            <HugeiconsIcon icon={Add01Icon} size={15} className="size-[15px]" aria-hidden />
                            Nuevo contacto
                        </Button>
                    </header>
                    {flash.estado && !contacto && (
                        <p role="status" className="bg-success/10 text-success mx-4 mb-3 rounded-2xl px-4 py-2 text-[13px]">
                            {flash.estado}
                        </p>
                    )}
                    <Buscador q={q} />
                    {contactos.datos.length === 0 ? (
                        <div className="grid justify-items-center gap-3 px-4 py-10 text-center">
                            <p className="text-muted-foreground text-sm">{q ? `No hay contactos con «${q}».` : 'Todavía no hay contactos.'}</p>
                            <Button type="button" onClick={() => setNuevo(q)} className="h-8! px-3! text-[13px]">
                                {q ? `Crear «${q}»` : 'Crear el primero'}
                            </Button>
                        </div>
                    ) : (
                        <ZonaScroll etiqueta="Lista desplazable de contactos">
                            {/* Otra búsqueda u otra página: lista nueva sin animar; un contacto que se crea o se borra, sí. */}
                            <ul key={`${q}|${contactos.anterior ?? ''}`} aria-label="Contactos">
                                <AnimatePresence initial={false} mode="popLayout">
                                    {contactos.datos.map((c) => (
                                        <motion.li key={c.id} layout="position" {...FILA}>
                                            <Link
                                                href={`/contactos/${c.id}${sufijo}`}
                                                preserveScroll
                                                preserveState
                                                prefetch
                                                aria-current={contacto?.id === c.id ? 'page' : undefined}
                                                className="hover:bg-accent/60 aria-[current=page]:bg-accent border-border relative flex min-w-0 items-center gap-3 border-b px-4 py-3 transition-colors"
                                            >
                                                {contacto?.id === c.id && (
                                                    <motion.span
                                                        layoutId="contacto-activo"
                                                        transition={REACOMODA}
                                                        aria-hidden
                                                        className="bg-primary absolute inset-y-0 left-0 w-0.5"
                                                    />
                                                )}
                                                <Avatar nombre={c.nombre} semilla={c.id} />
                                                <span className="grid min-w-0 flex-1">
                                                    <span className="truncate text-sm font-medium">{c.nombre}</span>
                                                    <span className="text-muted-foreground truncate text-xs">
                                                        {[c.empresa, c.correo ?? c.telefono].filter(Boolean).join(' · ') || 'Sin datos'}
                                                    </span>
                                                </span>
                                                {c.ultimaActividad && (
                                                    <span className="text-muted-foreground shrink-0 text-xs">{haceCuanto(c.ultimaActividad)}</span>
                                                )}
                                            </Link>
                                        </motion.li>
                                    ))}
                                </AnimatePresence>
                            </ul>
                        </ZonaScroll>
                    )}
                    {(contactos.anterior || contactos.siguiente) && (
                        <nav aria-label="Páginas de contactos" className="border-border flex justify-between border-t px-4 py-2 text-[13px]">
                            {contactos.anterior ? <Link href={contactos.anterior}>Anteriores</Link> : <span />}
                            {contactos.siguiente && <Link href={contactos.siguiente}>Siguientes</Link>}
                        </nav>
                    )}
                </section>
                {contacto ? (
                    // Mientras llega otro contacto, el esqueleto con la forma de esta ficha.
                    <Skeleton loading={cambiando} label="Cargando el contacto" className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <Ficha key={contacto.id} contacto={contacto} />
                    </Skeleton>
                ) : (
                    <div className="hidden min-w-0 flex-1 flex-col items-center justify-center gap-3 p-8 text-center md:flex">
                        <span className="bg-muted grid size-16 place-items-center rounded-3xl">
                            <HugeiconsIcon icon={ContactBookIcon} size={28} className="text-muted-foreground size-7" aria-hidden />
                        </span>
                        <h2 className="text-base font-semibold">Elige un contacto</h2>
                        <p className="text-muted-foreground text-sm">Ábrelo para ver sus datos y conversaciones.</p>
                    </div>
                )}
                {nuevo !== null && <NuevoContacto nombre={nuevo} onCerrar={() => setNuevo(null)} />}
            </HanamiZona>
        </AppLayout>
    );
}
