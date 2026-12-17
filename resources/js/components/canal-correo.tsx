import { Subrayado } from '@/components/subrayado';
import { Add01Icon, Delete02Icon, Mail01Icon } from '@/lib/iconos';
import { ENTRA, SE_VA } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from '@hanami/ui/dialog';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@hanami/ui/tabs';
import { HugeiconsIcon } from '@hugeicons/react';
import { router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';

export type DireccionCorreo = { id: number; direccion: string; nombre: string | null; entrada: string; recibido: string | null };
type Aviso = 'asignacion' | 'mencion' | 'citas';
export type DatosCorreo = {
    direcciones: DireccionCorreo[];
    remitente: { nombre: string; responder_a: string | null };
    avisos: Record<Aviso, boolean>;
    puedeEditar: boolean;
};

const pestana =
    'text-muted-foreground hover:text-foreground aria-selected:text-foreground flex h-10! items-center rounded-none! border-0! bg-transparent! px-0! text-sm font-medium shadow-none!';
const boton = 'h-9! px-4! text-[13px]';
const tarjeta = 'border-border bg-card rounded-3xl border p-5';

/** Ajustes > Canales > Correo electrónico: direcciones, remitente y avisos, en tres pestañas. */
export function CanalCorreo({ datos }: { datos: DatosCorreo }) {
    const [vista, setVista] = useState('direcciones');

    return (
        <Tabs value={vista} onValueChange={(v) => v && setVista(String(v))} className="grid gap-6">
            <TabsList
                aria-label="Ajustes del correo"
                className="border-border relative flex! h-10 gap-6! rounded-none! border-b bg-transparent! p-0!"
            >
                <TabsTab value="direcciones" className={pestana}>
                    Dominios y direcciones
                </TabsTab>
                <TabsTab value="ajustes" className={pestana}>
                    Ajustes de correo electrónico
                </TabsTab>
                <TabsTab value="avisos" className={pestana}>
                    Notificaciones por correo electrónico
                </TabsTab>
                <Subrayado />
            </TabsList>

            <TabsPanel value="direcciones" className="grid gap-6 p-0!">
                <Portada />
                <Direcciones direcciones={datos.direcciones} puedeEditar={datos.puedeEditar} />
            </TabsPanel>
            <TabsPanel value="ajustes" className="p-0!">
                <RemitenteForm remitente={datos.remitente} puedeEditar={datos.puedeEditar} />
            </TabsPanel>
            <TabsPanel value="avisos" className="p-0!">
                <Avisos avisos={datos.avisos} />
            </TabsPanel>
        </Tabs>
    );
}

function Portada() {
    return (
        <header className="flex flex-col gap-6 md:flex-row md:items-center">
            <div className="grid flex-1 gap-2">
                <h2 className="text-xl leading-snug font-semibold tracking-tight text-balance">
                    Atiende a tus clientes por correo, directamente desde la bandeja
                </h2>
                <p className="text-muted-foreground text-sm text-pretty">
                    Los correos que llegan a tu dirección de soporte entran como conversaciones, junto a WhatsApp y el chat en vivo. Respondes desde
                    Orbe CRM con la misma ficha y el mismo historial.
                </p>
            </div>
            <img
                src="/image/canal-correo.webp"
                alt="Una bandeja de correo con conversaciones de clientes y un correo nuevo abierto"
                width={1200}
                height={750}
                className="border-border bg-muted aspect-[8/5] w-full shrink-0 rounded-2xl border object-cover md:w-80"
            />
        </header>
    );
}

function Direcciones({ direcciones, puedeEditar }: { direcciones: DireccionCorreo[]; puedeEditar: boolean }) {
    const [nueva, setNueva] = useState(false);

    return (
        <section aria-label="Direcciones de correo" className={cn(tarjeta, 'grid gap-4')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid max-w-2xl gap-1">
                    <h3 className="text-base font-semibold">
                        {direcciones.length ? 'Tus direcciones de soporte' : 'Comenzar la configuración del correo electrónico'}
                    </h3>
                    <p className="text-muted-foreground text-[13px] text-pretty">
                        {direcciones.length
                            ? 'Reenvía los correos de cada dirección a su dirección de entrada. Desde tu proveedor (Gmail, Outlook…) se configura como reenvío automático.'
                            : 'Agrega la dirección con la que te escriben tus clientes, por ejemplo hola@tuempresa.cl. Después te mostramos a dónde reenviar sus correos.'}
                    </p>
                </div>
                {puedeEditar && direcciones.length > 0 && (
                    <Button onClick={() => setNueva(true)} className={cn(boton, 'gap-1.5!')}>
                        <HugeiconsIcon icon={Add01Icon} size={16} aria-hidden className="size-4" />
                        Agregar dirección
                    </Button>
                )}
            </div>

            {direcciones.length > 0 && (
                <ul aria-label="Direcciones" className="border-border divide-border divide-y overflow-hidden rounded-2xl border">
                    <AnimatePresence initial={false}>
                        {direcciones.map((d) => (
                            <motion.li
                                key={d.id}
                                layout="position"
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0, transition: ENTRA }}
                                exit={{ opacity: 0, transition: SE_VA }}
                                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                            >
                                <span className="bg-danger/10 text-danger grid size-8 shrink-0 place-items-center rounded-xl">
                                    <HugeiconsIcon icon={Mail01Icon} size={16} aria-hidden className="size-4" />
                                </span>
                                <span className="grid min-w-0 flex-1 gap-0.5">
                                    <span className="truncate text-sm font-medium">
                                        {d.nombre ? `${d.nombre} · ` : ''}
                                        {d.direccion}
                                    </span>
                                    <span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs">
                                        Reenviar a
                                        <Copiable texto={d.entrada} />
                                    </span>
                                </span>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-xs font-medium',
                                        d.recibido ? 'bg-success/12 text-success' : 'bg-warning/12 text-warning',
                                    )}
                                >
                                    {d.recibido ? 'Recibiendo' : 'Esperando el primer correo'}
                                </span>
                                {puedeEditar && <BorrarDireccion direccion={d} />}
                            </motion.li>
                        ))}
                    </AnimatePresence>
                </ul>
            )}

            {puedeEditar && direcciones.length === 0 && (
                <div>
                    <Button data-variant="solid" onClick={() => setNueva(true)} className={cn(boton, 'gap-1.5!')}>
                        <HugeiconsIcon icon={Add01Icon} size={16} aria-hidden className="size-4" />
                        Nueva dirección de correo electrónico
                    </Button>
                </div>
            )}
            {!puedeEditar && <p className="text-muted-foreground text-xs">Las direcciones las agrega un administrador.</p>}

            {nueva && <NuevaDireccion onCerrar={() => setNueva(false)} />}
        </section>
    );
}

/** La dirección de entrada, con un botón para copiarla. */
function Copiable({ texto }: { texto: string }) {
    const [copiado, setCopiado] = useState(false);
    const copiar = async () => {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2000);
    };
    return (
        <button
            type="button"
            onClick={() => void copiar()}
            aria-label={`Copiar ${texto}`}
            className="bg-muted hover:bg-muted/70 text-foreground max-w-full truncate rounded-md px-1.5 py-0.5 font-mono text-[11px] transition-colors"
        >
            {copiado ? 'Copiado' : texto}
        </button>
    );
}

function NuevaDireccion({ onCerrar }: { onCerrar: () => void }) {
    const form = useForm({ direccion: '', nombre: '' });
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.post('/settings/canales/correo/direcciones', { preserveScroll: true, onSuccess: onCerrar });
    };

    return (
        <Dialog open onOpenChange={(o) => !o && onCerrar()}>
            <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
            <DialogContent className="w-[min(460px,calc(100vw-32px))] gap-0! p-0!">
                <form onSubmit={guardar} noValidate aria-label="Nueva dirección de correo" className="grid gap-4 p-5">
                    <div className="grid gap-1">
                        <DialogTitle className="text-base font-semibold">Nueva dirección de correo</DialogTitle>
                        <DialogDescription className="text-muted-foreground text-[13px] text-pretty">
                            La dirección con la que te escriben tus clientes. Al guardarla te damos la dirección de entrada para el reenvío.
                        </DialogDescription>
                    </div>
                    <Field name="direccion" invalid={form.errors.direccion ? true : undefined} className="flex flex-col gap-1.5">
                        <FieldLabel className="text-muted-foreground text-xs">Dirección</FieldLabel>
                        <Input
                            type="email"
                            autoFocus
                            placeholder="hola@tuempresa.cl"
                            value={form.data.direccion}
                            onChange={(e) => form.setData('direccion', e.target.value)}
                            className="w-full"
                        />
                        {form.errors.direccion && (
                            <FieldError match className="text-danger text-xs">
                                {form.errors.direccion}
                            </FieldError>
                        )}
                    </Field>
                    <Field name="nombre" className="flex flex-col gap-1.5">
                        <FieldLabel className="text-muted-foreground text-xs">Nombre que ven tus clientes (opcional)</FieldLabel>
                        <Input
                            placeholder="Soporte"
                            value={form.data.nombre}
                            onChange={(e) => form.setData('nombre', e.target.value)}
                            className="w-full"
                        />
                    </Field>
                    <div className="flex justify-end gap-2 pt-1">
                        <Button type="button" onClick={onCerrar} className={boton}>
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            data-variant="solid"
                            disabled={form.processing || !form.data.direccion.trim()}
                            className={cn(boton, 'gap-1.5!')}
                        >
                            {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                            Agregar dirección
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function BorrarDireccion({ direccion }: { direccion: DireccionCorreo }) {
    const [abierto, setAbierto] = useState(false);
    const [borrando, setBorrando] = useState(false);
    const pregunta = `¿Quitar ${direccion.direccion}?`;
    const borrar = () =>
        router.delete(`/settings/canales/correo/direcciones/${direccion.id}`, {
            preserveScroll: true,
            onStart: () => setBorrando(true),
            onFinish: () => setBorrando(false),
        });

    return (
        <>
            <Button
                aria-label={`Quitar ${direccion.direccion}`}
                data-agent-confirm={pregunta}
                onClick={() => setAbierto(true)}
                className="text-muted-foreground hover:text-danger hover:bg-danger/10 grid size-8! place-items-center rounded-lg! border-0 bg-transparent p-0!"
            >
                <HugeiconsIcon icon={Delete02Icon} size={16} aria-hidden className="size-4" />
            </Button>
            <Dialog open={abierto} onOpenChange={setAbierto}>
                <DialogBackdrop className="bg-foreground/20 fixed inset-0" />
                <DialogContent className="grid w-[min(420px,calc(100vw-32px))] gap-4">
                    <div className="grid gap-1.5">
                        <DialogTitle className="text-base font-semibold">{pregunta}</DialogTitle>
                        <DialogDescription className="text-muted-foreground text-sm text-pretty">
                            Los correos que se reenvíen a su dirección de entrada dejan de llegar. Las conversaciones que ya entraron se quedan.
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
                            Quitar dirección
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function RemitenteForm({ remitente, puedeEditar }: { remitente: DatosCorreo['remitente']; puedeEditar: boolean }) {
    const form = useForm({ nombre: remitente.nombre, responder_a: remitente.responder_a ?? '' });
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.patch('/settings/canales/correo/remitente', { preserveScroll: true });
    };

    return (
        <form onSubmit={guardar} noValidate aria-label="Remitente de los correos" className={cn(tarjeta, 'grid max-w-xl gap-4')}>
            <div className="grid gap-1">
                <h3 className="text-base font-semibold">Remitente</h3>
                <p className="text-muted-foreground text-[13px] text-pretty">
                    Cómo firman los correos que manda Orbe CRM (los avisos al equipo, por ahora). Si alguien responde, la respuesta va a la dirección
                    que pongas aquí.
                </p>
            </div>
            <Field name="nombre" invalid={form.errors.nombre ? true : undefined} className="flex flex-col gap-1.5">
                <FieldLabel className="text-muted-foreground text-xs">Nombre del remitente</FieldLabel>
                <Input disabled={!puedeEditar} value={form.data.nombre} onChange={(e) => form.setData('nombre', e.target.value)} className="w-full" />
                {form.errors.nombre && (
                    <FieldError match className="text-danger text-xs">
                        {form.errors.nombre}
                    </FieldError>
                )}
            </Field>
            <Field name="responder_a" invalid={form.errors.responder_a ? true : undefined} className="flex flex-col gap-1.5">
                <FieldLabel className="text-muted-foreground text-xs">Responder a (opcional)</FieldLabel>
                <Input
                    type="email"
                    disabled={!puedeEditar}
                    placeholder="hola@tuempresa.cl"
                    value={form.data.responder_a}
                    onChange={(e) => form.setData('responder_a', e.target.value)}
                    className="w-full"
                />
                {form.errors.responder_a && (
                    <FieldError match className="text-danger text-xs">
                        {form.errors.responder_a}
                    </FieldError>
                )}
            </Field>
            {puedeEditar ? (
                <div className="flex items-center justify-end gap-3">
                    {form.recentlySuccessful && (
                        <span role="status" className="text-success text-xs">
                            Guardado
                        </span>
                    )}
                    <Button type="submit" data-variant="solid" disabled={form.processing || !form.isDirty} className={cn(boton, 'gap-1.5!')}>
                        {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                        Guardar remitente
                    </Button>
                </div>
            ) : (
                <p className="text-muted-foreground text-xs">El remitente lo cambia un administrador.</p>
            )}
        </form>
    );
}

const AVISOS: { clave: Aviso; titulo: string; detalle: string }[] = [
    { clave: 'asignacion', titulo: 'Cuando te asignan una conversación', detalle: 'Te llega un correo con el contacto y un enlace para abrirla.' },
    { clave: 'mencion', titulo: 'Cuando te mencionan en una nota', detalle: 'Te llega la nota con quién te mencionó y en qué conversación.' },
    {
        clave: 'citas',
        titulo: 'Cuando el agente IA agenda, cancela o cambia una cita tuya',
        detalle: 'Te llega el cliente, el servicio y la hora, con un enlace a la agenda. En pantalla te avisa igual.',
    },
];

/** Los avisos de cada persona: se guardan al tiro, sin botón. */
function Avisos({ avisos }: { avisos: DatosCorreo['avisos'] }) {
    const [valores, setValores] = useState(avisos);
    const cambiar = (clave: Aviso, valor: boolean) => {
        const nuevos = { ...valores, [clave]: valor };
        setValores(nuevos);
        router.patch('/settings/canales/correo/avisos', nuevos, { preserveScroll: true, onError: () => setValores(valores) });
    };

    return (
        <section aria-label="Tus avisos por correo" className={cn(tarjeta, 'grid max-w-xl gap-1')}>
            <h3 className="text-base font-semibold">Tus avisos por correo</h3>
            <p className="text-muted-foreground mb-2 text-[13px] text-pretty">Sólo para ti: cada persona del equipo elige los suyos.</p>
            {AVISOS.map((a) => (
                <label key={a.clave} className="border-border flex cursor-pointer items-center gap-4 border-t py-3">
                    <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="text-sm font-medium">{a.titulo}</span>
                        <span className="text-muted-foreground text-xs text-pretty">{a.detalle}</span>
                    </span>
                    <Switch aria-label={a.titulo} checked={valores[a.clave]} onCheckedChange={(v) => cambiar(a.clave, v === true)}>
                        <SwitchThumb />
                    </Switch>
                </label>
            ))}
        </section>
    );
}
