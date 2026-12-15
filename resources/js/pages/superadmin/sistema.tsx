import { Insignia, type Tono } from '@/components/insignia';
import { fechaHora, Tarjeta, Vacio } from '@/components/superadmin/piezas';
import SuperAdminLayout from '@/layouts/superadmin-layout';
import { cn } from '@/lib/utils';
import { Button } from '@hanami/ui/button';
import { router } from '@inertiajs/react';

type Props = {
    salud: { nombre: string; estado: 'bien' | 'aviso' | 'mal'; detalle: string }[];
    errores: {
        id: number;
        clase: string;
        mensaje: string;
        lugar: string | null;
        url: string | null;
        empresa: string | null;
        veces: number;
        ultimo: string | null;
        resuelto: boolean;
    }[];
    cola: {
        pendientes: number;
        atrasados: number;
        porCola: { cola: string; total: number }[];
        fallidos: { uuid: string; cola: string; trabajo: string; error: string; fecha: string }[];
        totalFallidos: number;
    };
    programadas: string;
};

const SALUD: Record<string, { texto: string; tono: Tono; punto: string }> = {
    bien: { texto: 'Bien', tono: 'success', punto: 'bg-success' },
    aviso: { texto: 'Revisar', tono: 'warning', punto: 'bg-warning' },
    mal: { texto: 'Falla', tono: 'danger', punto: 'bg-danger' },
};

export default function Sistema({ salud, errores, cola, programadas }: Props) {
    const abiertos = errores.filter((e) => !e.resuelto).length;
    const sinProgramadas = programadas === '' || /no scheduled/i.test(programadas);

    return (
        <SuperAdminLayout titulo="Sistema" descripcion="Lo que la app necesita para funcionar y lo que está fallando por dentro.">
            <Tarjeta titulo="Servicios">
                <ul className="grid gap-px px-2 pb-2 sm:grid-cols-2 lg:grid-cols-3">
                    {salud.map((s) => (
                        <li key={s.nombre} className="flex items-start gap-3 rounded-2xl px-3 py-4">
                            <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', SALUD[s.estado].punto)} />
                            <span className="grid min-w-0 flex-1 gap-0.5">
                                <span className="flex items-center gap-2 font-medium">
                                    {s.nombre}
                                    <Insignia tono={SALUD[s.estado].tono}>{SALUD[s.estado].texto}</Insignia>
                                </span>
                                <span className="text-muted-foreground text-xs text-pretty">{s.detalle}</span>
                            </span>
                        </li>
                    ))}
                </ul>
            </Tarjeta>

            <Tarjeta titulo={`Errores (${abiertos} abiertos)`}>
                {errores.length === 0 ? (
                    <Vacio>Sin errores registrados. Cuando algo falle en la app, aparece aquí agrupado.</Vacio>
                ) : (
                    <ul className="divide-border divide-y">
                        {errores.map((e) => (
                            <li key={e.id} className={cn('grid gap-2 px-6 py-3', e.resuelto && 'opacity-60')}>
                                <div className="flex flex-wrap items-start gap-3">
                                    <span className="grid min-w-0 flex-1 basis-72 gap-0.5">
                                        <span className="flex flex-wrap items-center gap-2 font-medium">
                                            {e.clase}
                                            {e.resuelto ? (
                                                <Insignia tono="success">Resuelto</Insignia>
                                            ) : (
                                                <Insignia tono="danger">{`${e.veces} ${e.veces === 1 ? 'vez' : 'veces'}`}</Insignia>
                                            )}
                                        </span>
                                        <span className="text-sm text-pretty break-words">{e.mensaje}</span>
                                        <span className="text-muted-foreground font-mono text-[11px] break-all">
                                            {[e.lugar, e.url].filter(Boolean).join(' · ')}
                                        </span>
                                        <span className="text-muted-foreground text-xs tabular-nums">
                                            {e.empresa ?? 'Sin empresa'}
                                            {e.ultimo && ` · última vez ${fechaHora(e.ultimo)}`}
                                        </span>
                                    </span>
                                    <span className="flex gap-2">
                                        {!e.resuelto && (
                                            <Button onClick={() => router.patch(`/superadmin/sistema/errores/${e.id}`, {}, { preserveScroll: true })}>
                                                <span className="sr-only">Error {e.id}:</span> Marcar resuelto
                                            </Button>
                                        )}
                                        <Button
                                            data-agent-confirm="¿Borrar este error del registro?"
                                            onClick={() =>
                                                window.confirm('¿Borrar este error del registro?') &&
                                                router.delete(`/superadmin/sistema/errores/${e.id}`, { preserveScroll: true })
                                            }
                                            className="text-danger hover:bg-danger/10"
                                        >
                                            <span className="sr-only">Error {e.id}:</span> Borrar
                                        </Button>
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Tarjeta>

            <Tarjeta titulo="Cola de trabajos">
                <dl className="grid grid-cols-3 gap-3 px-6 pt-1 pb-6">
                    <div className="grid gap-0.5">
                        <dt className="text-muted-foreground text-xs">Esperando</dt>
                        <dd className="text-lg font-semibold tabular-nums">{cola.pendientes}</dd>
                    </div>
                    <div className="grid gap-0.5">
                        <dt className="text-muted-foreground text-xs">Atrasados (+5 min)</dt>
                        <dd className={cn('text-lg font-semibold tabular-nums', cola.atrasados > 0 && 'text-warning')}>{cola.atrasados}</dd>
                    </div>
                    <div className="grid gap-0.5">
                        <dt className="text-muted-foreground text-xs">Fallidos</dt>
                        <dd className={cn('text-lg font-semibold tabular-nums', cola.totalFallidos > 0 && 'text-danger')}>{cola.totalFallidos}</dd>
                    </div>
                </dl>
                {cola.porCola.length > 0 && (
                    <p className="text-muted-foreground border-border border-t px-6 py-3.5 text-xs">
                        {cola.porCola.map((c) => `${c.cola}: ${c.total}`).join(' · ')}
                    </p>
                )}
                {cola.fallidos.length > 0 && (
                    <ul className="divide-border border-border divide-y border-t">
                        {cola.fallidos.map((f) => (
                            <li key={f.uuid} className="flex flex-wrap items-start gap-3 px-6 py-4">
                                <span className="grid min-w-0 flex-1 basis-72 gap-0.5">
                                    <span className="font-medium">
                                        {f.trabajo} <span className="text-muted-foreground text-xs font-normal">en {f.cola}</span>
                                    </span>
                                    <span className="text-muted-foreground text-xs break-words">{f.error}</span>
                                    <span className="text-muted-foreground text-xs tabular-nums">{fechaHora(f.fecha)}</span>
                                </span>
                                <span className="flex gap-2">
                                    <Button onClick={() => router.post(`/superadmin/sistema/fallidos/${f.uuid}`, {}, { preserveScroll: true })}>
                                        <span className="sr-only">{f.trabajo}:</span> Reintentar
                                    </Button>
                                    <Button
                                        data-agent-confirm="¿Borrar este trabajo fallido? No se vuelve a correr."
                                        onClick={() =>
                                            window.confirm('¿Borrar este trabajo fallido? No se vuelve a correr.') &&
                                            router.delete(`/superadmin/sistema/fallidos/${f.uuid}`, { preserveScroll: true })
                                        }
                                        className="text-danger hover:bg-danger/10"
                                    >
                                        <span className="sr-only">{f.trabajo}:</span> Borrar
                                    </Button>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </Tarjeta>

            <Tarjeta titulo="Tareas programadas">
                {sinProgramadas ? (
                    <Vacio>No hay tareas programadas. Se agregan en routes/console.php y las corre nuevocrm_scheduler.</Vacio>
                ) : (
                    <pre className="text-muted-foreground overflow-x-auto px-6 pb-4 font-mono text-[11px] leading-5">{programadas}</pre>
                )}
            </Tarjeta>
        </SuperAdminLayout>
    );
}
