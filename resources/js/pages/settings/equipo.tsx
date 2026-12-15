import { Avatar } from '@/components/bandeja/avatar';
import { HanamiZona } from '@/components/hanami-zona';
import HeadingSmall from '@/components/heading-small';
import { Insignia } from '@/components/insignia';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { FILA } from '@/lib/movimiento';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { Switch, SwitchThumb } from '@hanami/ui/switch';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';

type RolId = 'admin' | 'agente';

type Persona = {
    id: number;
    nombre: string;
    correo: string;
    rol: RolId;
    abiertas: number;
    yo: boolean;
    ausente: boolean;
    foto: string | null;
    superAdmin: boolean;
};

type Props = { personas: Persona[]; roles: { value: RolId; label: string }[]; reparto: boolean };

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Equipo', href: '/settings/equipo' }];

function Sumar({ roles }: { roles: Props['roles'] }) {
    const form = useForm<{ nombre: string; correo: string; rol: RolId }>({ nombre: '', correo: '', rol: 'agente' });

    const sumar = (e: FormEvent) => {
        e.preventDefault();
        form.post('/settings/equipo', { preserveScroll: true, onSuccess: () => form.reset() });
    };

    const campo = (clave: 'nombre' | 'correo', etiqueta: string, tipo: string) => (
        <Field name={clave} invalid={form.errors[clave] ? true : undefined} className="flex min-w-0 flex-col gap-1.5">
            <FieldLabel className="text-muted-foreground text-xs">{etiqueta}</FieldLabel>
            <Input type={tipo} value={form.data[clave]} onChange={(e) => form.setData(clave, e.target.value)} className="w-full" />
            {form.errors[clave] && (
                <FieldError match className="text-danger text-xs">
                    {form.errors[clave]}
                </FieldError>
            )}
        </Field>
    );

    return (
        <form onSubmit={sumar} noValidate aria-label="Sumar a alguien" className="border-border bg-card grid gap-4 rounded-3xl border p-5">
            <h3 className="text-sm font-semibold">Sumar a alguien</h3>
            <div className="grid gap-4 sm:grid-cols-2">
                {campo('nombre', 'Nombre', 'text')}
                {campo('correo', 'Correo', 'email')}
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <Select
                    label="Rol de la persona nueva"
                    value={form.data.rol}
                    onValueChange={(v) => v && form.setData('rol', v as RolId)}
                    items={roles}
                />
                <Button type="submit" data-variant="solid" disabled={form.processing} className="rounded-control h-9! gap-1.5! px-4! text-[13px]">
                    {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Sumar al equipo
                </Button>
            </div>
            <p className="text-muted-foreground text-xs">Le llega un correo para elegir su contraseña.</p>
        </form>
    );
}

/** Reparto automático: optimista, como el modo ausente. Sólo lo cambia un administrador. */
function Reparto({ activo, puede, disponibles }: { activo: boolean; puede: boolean; disponibles: number }) {
    const [prendido, setPrendido] = useState(activo);
    const [antes, setAntes] = useState(activo);
    if (activo !== antes) {
        setAntes(activo);
        setPrendido(activo);
    }
    const cambiar = (valor: boolean) => {
        setPrendido(valor);
        router.patch('/settings/equipo/reparto', { activo: valor }, { preserveScroll: true, onError: () => setPrendido(!valor) });
    };

    return (
        <label className="border-border bg-card flex cursor-pointer items-center gap-4 rounded-3xl border px-5 py-4">
            <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-sm font-semibold">Repartir conversaciones nuevas</span>
                <span className="text-muted-foreground text-xs text-pretty">
                    {prendido
                        ? disponibles > 0
                            ? `Cada conversación nueva va a quien tenga menos abiertas, entre ${disponibles === 1 ? 'la persona disponible' : `las ${disponibles} personas disponibles`}. Los ausentes no reciben.`
                            : 'Están todos ausentes: las nuevas llegan sin asignar hasta que alguien vuelva.'
                        : 'Apagado: las conversaciones nuevas llegan sin asignar y se toman a mano.'}
                </span>
            </span>
            <Switch aria-label="Repartir conversaciones nuevas" checked={prendido} onCheckedChange={cambiar} disabled={!puede}>
                <SwitchThumb />
            </Switch>
        </label>
    );
}

export default function Equipo({ personas, roles, reparto }: Props) {
    const { auth } = usePage<SharedData>().props;
    const gestiona = auth.puede.gestionarEquipo;
    const soySuper = auth.superAdmin;
    const admins = personas.filter((p) => p.rol === 'admin' && !p.superAdmin).length;
    const nombreRol = (rol: RolId) => roles.find((r) => r.value === rol)?.label ?? rol;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Equipo" />
            <SettingsLayout>
                <HanamiZona className="space-y-6">
                    <HeadingSmall
                        title="Equipo"
                        description={
                            gestiona
                                ? 'Quién atiende la bandeja. Los administradores suman, cambian y sacan personas.'
                                : 'Quién atiende la bandeja. Para sumar a alguien, pídeselo a un administrador.'
                        }
                    />

                    <ul aria-label="Personas del equipo" className="border-border bg-card divide-border divide-y rounded-3xl border">
                        <AnimatePresence initial={false}>
                            {personas.map((p) => {
                                // Al super admin sólo lo cambia otro super admin; el cliente siempre conserva un admin propio.
                                const fijo = (p.superAdmin && !soySuper) || (!p.superAdmin && p.rol === 'admin' && admins === 1);
                                return (
                                    <motion.li key={p.id} layout="position" {...FILA} className="flex flex-wrap items-center gap-3 px-4 py-3">
                                        <Avatar nombre={p.nombre} foto={p.foto} />
                                        <span className="grid min-w-0 flex-1">
                                            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                                                <span className="truncate">{p.nombre}</span>
                                                {p.yo && <span className="text-muted-foreground text-xs font-normal">(tú)</span>}
                                                {p.superAdmin && <Insignia tono="warning">Super admin</Insignia>}
                                                {p.ausente && (
                                                    <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-[11px] font-normal">
                                                        Ausente
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-muted-foreground truncate text-xs" data-agent-hidden>
                                                {p.correo} · {p.abiertas === 1 ? '1 abierta' : `${p.abiertas} abiertas`}
                                            </span>
                                        </span>
                                        {gestiona && !fijo ? (
                                            <Select
                                                label={`Rol de ${p.nombre}`}
                                                className="[&_.hui-select-label]:sr-only"
                                                value={p.rol}
                                                onValueChange={(v) =>
                                                    v && v !== p.rol && router.patch(`/settings/equipo/${p.id}`, { rol: v }, { preserveScroll: true })
                                                }
                                                items={roles}
                                            />
                                        ) : (
                                            <Insignia tono={p.rol === 'admin' ? 'purple' : 'primary'}>{nombreRol(p.rol)}</Insignia>
                                        )}
                                        {gestiona && (p.yo || fijo) && <span aria-hidden className="w-[66px]" />}
                                        {gestiona && !p.yo && !fijo && (
                                            <Button
                                                onClick={() =>
                                                    window.confirm(`¿Sacar a ${p.nombre} del equipo? Sus conversaciones quedan sin asignar.`) &&
                                                    router.delete(`/settings/equipo/${p.id}`, { preserveScroll: true })
                                                }
                                                data-agent-confirm={`¿Sacar a ${p.nombre} del equipo? Sus conversaciones quedan sin asignar.`}
                                                aria-label={`Sacar a ${p.nombre} del equipo`}
                                                className="text-danger hover:bg-danger/10 h-8! px-3! text-[13px]"
                                            >
                                                Sacar
                                            </Button>
                                        )}
                                    </motion.li>
                                );
                            })}
                        </AnimatePresence>
                    </ul>

                    <Reparto activo={reparto} puede={gestiona} disponibles={personas.filter((p) => !p.ausente).length} />

                    {gestiona && <Sumar roles={roles} />}
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
