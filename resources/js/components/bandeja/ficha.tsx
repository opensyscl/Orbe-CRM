import { NegociosDelContacto } from '@/components/ventas/negocios-del-contacto';
import { ArrowDown01Icon, Briefcase01Icon, Call02Icon, Location01Icon, Mail01Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type ConversacionDetalle, type Persona } from '@/types/bandeja';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@hanami/ui/collapsible';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';
import { type ReactNode } from 'react';
import { Avatar } from './avatar';
import { EditorEtiquetas } from './editor-etiquetas';
import { CANALES, ESTADOS, PRIORIDADES, haceCuanto } from './util';

function Dato({ icono, children, etiqueta }: { icono: IconSvgElement; children: ReactNode; etiqueta: string }) {
    return (
        <div className="flex min-w-0 items-center gap-2 text-[13px]">
            <HugeiconsIcon icon={icono} size={14} className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
            <span className="sr-only">{etiqueta}: </span>
            <span className="min-w-0 truncate" title={typeof children === 'string' ? children : undefined}>
                {children}
            </span>
        </div>
    );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
    return (
        <Collapsible defaultOpen className="border-border border-t">
            <CollapsibleTrigger className="group hover:bg-accent/60 flex h-11! w-full justify-between! rounded-none! border-0! bg-transparent! px-4! text-[13px] font-semibold">
                {titulo}
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    className="text-muted-foreground size-3.5 transition-transform group-data-[closed]:-rotate-90"
                    aria-hidden
                />
            </CollapsibleTrigger>
            <CollapsiblePanel className="px-4 pb-4">{children}</CollapsiblePanel>
        </Collapsible>
    );
}

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
    return (
        <div className="grid gap-1">
            <span className="text-muted-foreground text-xs">{etiqueta}</span>
            <div className="text-[13px]">{children}</div>
        </div>
    );
}

/** La ficha del contacto y lo que se puede hacer con la conversación. */
export function FichaContacto({ conversacion, agentes, className }: { conversacion: ConversacionDetalle; agentes: Persona[]; className?: string }) {
    const { contacto } = conversacion;
    const atributos = Object.entries(contacto.atributos);
    const asignar = (valor: string | null) =>
        router.patch(
            `/conversaciones/${conversacion.id}/asignacion`,
            { user_id: valor && valor !== 'nadie' ? Number(valor) : null },
            { preserveScroll: true, preserveState: true },
        );

    return (
        <aside aria-label={`Ficha de ${contacto.nombre}`} className={cn('flex min-h-0 flex-col overflow-y-auto', className)}>
            <div className="flex flex-col gap-3 p-4">
                <Avatar nombre={contacto.nombre} semilla={contacto.id} className="size-12 text-base" />
                <div className="min-w-0">
                    <h2 className="line-clamp-2 text-base font-semibold break-words">{contacto.nombre}</h2>
                    {(contacto.cargo || contacto.empresa) && (
                        <p className="text-muted-foreground line-clamp-2 text-[13px] break-words">
                            {[contacto.cargo, contacto.empresa].filter(Boolean).join(' · ')}
                        </p>
                    )}
                </div>
                <div className="grid gap-1.5">
                    {contacto.correo && (
                        <Dato icono={Mail01Icon} etiqueta="Correo">
                            {contacto.correo}
                        </Dato>
                    )}
                    {contacto.telefono && (
                        <Dato icono={Call02Icon} etiqueta="Teléfono">
                            {contacto.telefono}
                        </Dato>
                    )}
                    {contacto.empresa && (
                        <Dato icono={Briefcase01Icon} etiqueta="Empresa">
                            {contacto.empresa}
                        </Dato>
                    )}
                    {contacto.ubicacion && (
                        <Dato icono={Location01Icon} etiqueta="Ubicación">
                            {contacto.ubicacion}
                        </Dato>
                    )}
                </div>
            </div>

            <Seccion titulo="Acciones de la conversación">
                <div className="grid gap-4">
                    <Select
                        label="Agente asignado"
                        className="[&_[role=combobox]]:w-full [&_[role=combobox]]:min-w-0!"
                        value={conversacion.agente ? String(conversacion.agente.id) : 'nadie'}
                        onValueChange={asignar}
                        items={[
                            { value: 'nadie', label: 'Sin asignar' },
                            ...agentes.map((a) => ({ value: String(a.id), label: a.ausente ? `${a.nombre} (ausente)` : a.nombre })),
                        ]}
                    />
                    <Fila etiqueta="Equipo">{conversacion.equipo ?? 'Sin equipo'}</Fila>
                    <Select
                        label="Prioridad"
                        className="[&_[role=combobox]]:w-full [&_[role=combobox]]:min-w-0!"
                        value={conversacion.prioridad ?? 'ninguna'}
                        onValueChange={(v) =>
                            router.patch(
                                `/conversaciones/${conversacion.id}/datos`,
                                { prioridad: v && v !== 'ninguna' ? v : null },
                                { preserveScroll: true, preserveState: true },
                            )
                        }
                        items={[
                            { value: 'ninguna', label: 'Sin prioridad' },
                            ...Object.entries(PRIORIDADES).map(([value, p]) => ({ value, label: p.nombre })),
                        ]}
                    />
                    <Fila etiqueta="Etiquetas">
                        <EditorEtiquetas key={conversacion.id} conversacionId={conversacion.id} etiquetas={conversacion.etiquetas} />
                    </Fila>
                </div>
            </Seccion>

            <Seccion titulo="Negocios">
                <NegociosDelContacto negocios={conversacion.negocios} nuevo={`/ventas?nuevo=1&conversacion=${conversacion.id}`} />
            </Seccion>

            <Seccion titulo="Atributos">
                {atributos.length === 0 ? (
                    <p className="text-muted-foreground text-[13px]">Este contacto no tiene atributos.</p>
                ) : (
                    <dl className="grid gap-2 text-[13px]">
                        {atributos.map(([clave, valor]) => (
                            <div key={clave} className="grid gap-0.5">
                                <dt className="text-muted-foreground text-xs break-words">{clave}</dt>
                                <dd className="min-w-0 break-words">{String(valor ?? '—')}</dd>
                            </div>
                        ))}
                    </dl>
                )}
            </Seccion>

            <Seccion titulo="Conversaciones anteriores">
                {conversacion.anteriores.length === 0 ? (
                    <p className="text-muted-foreground text-[13px]">No hay otras conversaciones con este contacto.</p>
                ) : (
                    <ul className="-mx-2 grid gap-1">
                        {conversacion.anteriores.map((a) => (
                            <li key={a.id}>
                                <Button
                                    render={<Link href={`/conversaciones/${a.id}`} />}
                                    aria-label={`Conversación anterior #${a.id}`}
                                    className="hover:bg-accent flex w-full flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left no-underline"
                                >
                                    <span className="text-muted-foreground flex w-full gap-2 text-xs">
                                        #{a.id} · {CANALES[a.canal].nombre} · {ESTADOS[a.estado].singular}
                                        <span className="ml-auto">{haceCuanto(a.ultimoMensajeAt)}</span>
                                    </span>
                                    <span className="w-full truncate text-[13px]">{a.ultimoMensaje ?? 'Sin mensajes'}</span>
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </Seccion>
        </aside>
    );
}
