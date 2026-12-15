import { FilaActividad, NuevaActividad } from '@/components/agenda/actividades';
import { Avatar } from '@/components/bandeja/avatar';
import { CANALES, haceCuanto } from '@/components/bandeja/util';
import { Cancel01Icon, Delete02Icon } from '@/lib/iconos';
import { type Columna, type NegocioDetalle, type NegocioTarjeta, type Persona } from '@/types/ventas';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle } from '@hanami/ui/drawer';
import { Input } from '@hanami/ui/input';
import { Textarea } from '@hanami/ui/textarea';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, router } from '@inertiajs/react';
import { AnimatePresence } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Skeleton } from 'skullet/react';
import { dinero, escribirMonto, leerMonto, selectComoCampo } from './util';

const opciones = { preserveScroll: true, preserveState: true };

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
    return (
        <div className="grid gap-1.5">
            <span className="text-muted-foreground text-xs">{etiqueta}</span>
            {children}
        </div>
    );
}

/** Un campo de texto que guarda al salir de él, si cambió. */
function CampoQueGuarda({
    etiqueta,
    valor,
    guardar,
    multilinea,
    placeholder,
    numerico,
}: {
    etiqueta: string;
    valor: string;
    guardar: (v: string) => void;
    multilinea?: boolean;
    placeholder?: string;
    numerico?: boolean;
}) {
    const [texto, setTexto] = useState(valor);
    const [antes, setAntes] = useState(valor);
    // Si cambia afuera (otro guardado, otro negocio), se toma el valor nuevo.
    if (valor !== antes) {
        setAntes(valor);
        setTexto(valor);
    }
    const salir = () => texto !== valor && guardar(texto);
    const comun = {
        'aria-label': etiqueta,
        value: texto,
        placeholder,
        onBlur: salir,
        className: 'w-full',
    };

    return (
        <Fila etiqueta={etiqueta}>
            {multilinea ? (
                <Textarea {...comun} rows={4} onChange={(e) => setTexto(e.target.value)} className="min-h-24 w-full resize-y" />
            ) : (
                <Input
                    {...comun}
                    inputMode={numerico ? 'numeric' : undefined}
                    onChange={(e) => setTexto(numerico ? escribirMonto(e.target.value) : e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
            )}
        </Fila>
    );
}

/** Lo que se sabe del negocio por su tarjeta, con relleno para el resto: la forma del esqueleto mientras carga. */
function muestraDe(t: NegocioTarjeta, etapas: Columna[]): NegocioDetalle {
    return {
        ...t,
        etapaId: etapas[0]?.id ?? 0,
        desenlace: 'normal',
        notas: 'Notas del negocio, con lo que se habló hasta ahora',
        motivoPerdida: null,
        cerrado: null,
        creado: t.actualizado,
        conversacion: null,
        contactoDetalle: { correo: 'correo@empresa.cl', telefono: '+56 9 0000 0000' },
        actividades: [],
        historial: [
            { id: -1, de: 'Nuevo', a: 'Contactado', quien: 'Equipo', cuando: t.actualizado },
            { id: -2, de: null, a: 'Nuevo', quien: 'Equipo', cuando: t.actualizado },
        ],
    };
}

/**
 * El panel se abre al tiro con la tarjeta que se tocó (`abriendo`) y el esqueleto de Skullet encima; al llegar el
 * negocio del servidor se revela. Desde la segunda vez, el esqueleto tiene la forma del último que se mostró.
 */
export function PanelNegocio({
    negocio,
    abriendo = null,
    etapas,
    equipo,
    onCerrar,
}: {
    negocio: NegocioDetalle | null;
    abriendo?: NegocioTarjeta | null;
    etapas: Columna[];
    equipo: Persona[];
    onCerrar: () => void;
}) {
    const muestra = abriendo ?? negocio;
    return (
        <Drawer side="end" open={negocio !== null || abriendo !== null} onOpenChange={(o) => !o && onCerrar()}>
            <DrawerBackdrop className="bg-foreground/20 fixed inset-0" />
            <DrawerContent className="bg-background border-border fixed! inset-y-0! top-0! right-0! left-auto! h-dvh! w-[440px]! max-w-[92vw] gap-0! overflow-y-auto rounded-none! border-l p-0!">
                {muestra && (
                    <Skeleton
                        id="panel-negocio"
                        data={negocio && (!abriendo || abriendo.id === negocio.id) ? negocio : null}
                        sample={muestraDe(muestra, etapas)}
                        label="Cargando el negocio"
                    >
                        {(n) => <Contenido key={n.id} negocio={n} etapas={etapas} equipo={equipo} onCerrar={onCerrar} />}
                    </Skeleton>
                )}
            </DrawerContent>
        </Drawer>
    );
}

function Contenido({ negocio, etapas, equipo, onCerrar }: { negocio: NegocioDetalle; etapas: Columna[]; equipo: Persona[]; onCerrar: () => void }) {
    const patch = (datos: Record<string, string | number | null>) => router.patch(`/ventas/${negocio.id}`, datos, opciones);
    const mover = (etapaId: number) => router.patch(`/ventas/${negocio.id}/etapa`, { etapa_id: etapaId }, opciones);
    const eliminar = () =>
        window.confirm(`¿Eliminar el negocio «${negocio.titulo}»? No se puede deshacer.`) &&
        router.delete(`/ventas/${negocio.id}`, { preserveScroll: true });

    return (
        <div className="flex min-h-full flex-col">
            <header className="border-border flex items-start gap-3 border-b px-5 py-4">
                <div className="min-w-0 flex-1">
                    <DrawerTitle className="text-base leading-snug font-semibold">{negocio.titulo}</DrawerTitle>
                    <p className="text-muted-foreground mt-0.5 text-sm tabular-nums">{dinero(negocio.monto)}</p>
                </div>
                <Button
                    aria-label="Cerrar el negocio"
                    onClick={onCerrar}
                    className="text-muted-foreground hover:bg-accent grid size-8! shrink-0 place-items-center rounded-lg! border-0 bg-transparent p-0!"
                >
                    <HugeiconsIcon icon={Cancel01Icon} size={16} className="size-4" aria-hidden />
                </Button>
            </header>

            <div className="grid gap-5 px-5 py-5">
                <Select
                    label="Etapa"
                    className={selectComoCampo}
                    value={String(negocio.etapaId)}
                    onValueChange={(v) => v && Number(v) !== negocio.etapaId && mover(Number(v))}
                    items={etapas.map((e) => ({ value: String(e.id), label: e.nombre }))}
                />
                {negocio.desenlace === 'perdido' && (
                    <CampoQueGuarda
                        etiqueta="Por qué se perdió"
                        valor={negocio.motivoPerdida ?? ''}
                        placeholder="Eligió otra opción por precio"
                        guardar={(v) => patch({ motivo_perdida: v.trim() || null })}
                    />
                )}
                <CampoQueGuarda etiqueta="Título" valor={negocio.titulo} guardar={(v) => v.trim() && patch({ titulo: v.trim() })} />
                <CampoQueGuarda
                    etiqueta="Monto (CLP)"
                    numerico
                    valor={negocio.monto ? negocio.monto.toLocaleString('es-CL') : ''}
                    placeholder="0"
                    guardar={(v) => patch({ monto: leerMonto(v) })}
                />
                <Select
                    label="Responsable"
                    className={selectComoCampo}
                    value={negocio.responsable ? String(negocio.responsable.id) : 'nadie'}
                    onValueChange={(v) => v && patch({ user_id: v === 'nadie' ? null : Number(v) })}
                    items={[{ value: 'nadie', label: 'Sin responsable' }, ...equipo.map((p) => ({ value: String(p.id), label: p.nombre }))]}
                />

                <Fila etiqueta="Contacto">
                    <Link
                        href={`/contactos/${negocio.contacto.id}`}
                        className="hover:bg-accent -mx-2 flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-1.5"
                    >
                        <Avatar nombre={negocio.contacto.nombre} semilla={negocio.contacto.id} />
                        <span className="grid min-w-0">
                            <span className="truncate text-sm font-medium">{negocio.contacto.nombre}</span>
                            <span className="text-muted-foreground truncate text-xs" data-agent-hidden>
                                {[negocio.contacto.empresa, negocio.contactoDetalle.correo ?? negocio.contactoDetalle.telefono]
                                    .filter(Boolean)
                                    .join(' · ') || 'Sin datos'}
                            </span>
                        </span>
                    </Link>
                    {negocio.conversacion && (
                        <Link
                            href={`/conversaciones/${negocio.conversacion.id}?pestana=todas&estado=${negocio.conversacion.estado}`}
                            className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-[13px]"
                        >
                            <HugeiconsIcon icon={CANALES[negocio.conversacion.canal].icono} size={14} className="size-3.5" aria-hidden />
                            Ver la conversación
                        </Link>
                    )}
                </Fila>

                <CampoQueGuarda
                    etiqueta="Notas"
                    multilinea
                    valor={negocio.notas ?? ''}
                    placeholder="Fecha del evento, lugar, lo que pidió…"
                    guardar={(v) => patch({ notas: v.trim() || null })}
                />

                <Fila etiqueta="Agenda">
                    {negocio.actividades.length > 0 && (
                        <ul className="divide-border -mt-1 divide-y">
                            <AnimatePresence initial={false}>
                                {negocio.actividades.map((a) => (
                                    <FilaActividad key={a.id} actividad={a} mostrarNegocio={false} />
                                ))}
                            </AnimatePresence>
                        </ul>
                    )}
                    <NuevaActividad negocioId={negocio.id} />
                </Fila>

                <Fila etiqueta="Historial">
                    <ol className="grid gap-2 text-[13px]">
                        {negocio.historial.map((h) => (
                            <li key={h.id} className="flex items-baseline justify-between gap-3">
                                <span className="min-w-0">
                                    {h.de ? (
                                        <>
                                            {h.de} → <span className="font-medium">{h.a}</span>
                                        </>
                                    ) : (
                                        <>
                                            Se creó en <span className="font-medium">{h.a}</span>
                                        </>
                                    )}
                                    {h.quien && <span className="text-muted-foreground"> · {h.quien}</span>}
                                </span>
                                <span className="text-muted-foreground shrink-0 text-xs">{haceCuanto(h.cuando)}</span>
                            </li>
                        ))}
                    </ol>
                </Fila>
            </div>

            <footer className="border-border mt-auto flex justify-end border-t px-5 py-3">
                <Button
                    onClick={eliminar}
                    data-agent-confirm={`¿Eliminar el negocio «${negocio.titulo}»?`}
                    className="text-danger hover:bg-danger/10 h-8! gap-1.5! border-0 bg-transparent px-3! text-[13px]"
                >
                    <HugeiconsIcon icon={Delete02Icon} size={14} className="size-3.5" aria-hidden />
                    Eliminar negocio
                </Button>
            </footer>
        </div>
    );
}
