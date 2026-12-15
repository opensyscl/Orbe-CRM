import { CanalCorreo, type DatosCorreo } from '@/components/canal-correo';
import { canalAjuste, type EstadoCanal } from '@/components/canales';
import { HanamiZona } from '@/components/hanami-zona';
import { IconoCanal } from '@/components/icono-canal';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { cn } from '@/lib/utils';
import { EstadoDelCanal } from '@/pages/settings/canales';
import { type BreadcrumbItem } from '@/types';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { Head } from '@inertiajs/react';
import { useState } from 'react';

const escapar = (texto: string) => texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** El código del chat en vivo para pegar en la web, con el nombre que ve el visitante. */
function CodigoDelWidget({ script, empresa: inicial, clave }: { script: string; empresa: string; clave: string }) {
    const [empresa, setEmpresa] = useState(inicial);
    const [copiado, setCopiado] = useState(false);
    const codigo = `<script src="${script}" data-clave="${clave}" data-empresa="${escapar(empresa.trim())}" async></script>`;

    const copiar = async () => {
        await navigator.clipboard.writeText(codigo);
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2000);
    };

    return (
        <section aria-label="Instalar en tu web" className="border-border bg-card grid gap-4 rounded-3xl border p-5">
            <div className="grid gap-1">
                <h3 className="text-sm font-semibold">Instalar en tu web</h3>
                <p className="text-muted-foreground text-[13px]">Pega este código antes de &lt;/body&gt; en cada página donde quieras el chat.</p>
            </div>
            <label className="grid gap-1.5">
                <span className="text-muted-foreground text-xs">Nombre que ve el visitante</span>
                <Input aria-label="Nombre que ve el visitante" value={empresa} maxLength={60} onChange={(e) => setEmpresa(e.target.value)} />
            </label>
            <pre aria-label="Código para pegar" className="bg-muted rounded-2xl p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                {codigo}
            </pre>
            <div className="flex items-center justify-end gap-3">
                {copiado && (
                    <span role="status" className="text-success text-xs">
                        Copiado
                    </span>
                )}
                <Button render={<a href={`/widget/demo?clave=${clave}`} target="_blank" rel="noreferrer" />} className="h-9! px-4! text-[13px]">
                    Ver la demo
                </Button>
                <Button data-variant="solid" onClick={() => void copiar()} className="h-9! px-4! text-[13px]">
                    Copiar código
                </Button>
            </div>
        </section>
    );
}

/** Ajustes > Canales > uno: qué hace y, si ya funciona, cómo instalarlo; si no, qué hace falta para conectarlo. */
export default function Canal({
    canal: estado,
    widget,
    correo,
}: {
    canal: EstadoCanal;
    widget: { script: string; empresa: string; clave: string } | null;
    correo: DatosCorreo | null;
}) {
    const canal = canalAjuste(estado.slug)!;
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Canales', href: '/settings/canales' },
        { title: canal.nombre, href: `/settings/canales/${canal.slug}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={canal.nombre} />
            <SettingsLayout completo={correo !== null}>
                <HanamiZona className={cn('space-y-6', correo && 'max-w-5xl')}>
                    <header className="flex items-start gap-4">
                        <IconoCanal canal={canal} tamano="cabecera" />
                        <div className="grid min-w-0 gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-base font-semibold">{canal.nombre}</h2>
                                <EstadoDelCanal estado={estado} />
                            </div>
                            <p className="text-muted-foreground text-sm text-pretty">{canal.descripcion}</p>
                            {estado.activo && (
                                <p className="text-muted-foreground text-xs tabular-nums">
                                    {estado.conversaciones === 1 ? '1 conversación' : `${estado.conversaciones} conversaciones`} en los últimos 30
                                    días
                                </p>
                            )}
                        </div>
                    </header>

                    {correo && <CanalCorreo datos={correo} />}

                    {widget && <CodigoDelWidget script={widget.script} empresa={widget.empresa} clave={widget.clave} />}

                    {!estado.activo && !correo && (
                        <section aria-label="Qué necesitas para conectarlo" className="border-border bg-card grid gap-4 rounded-3xl border p-5">
                            <div className="grid gap-1">
                                <h3 className="text-sm font-semibold">Qué necesitas para conectarlo</h3>
                                <p className="text-muted-foreground text-[13px]">
                                    La conexión con {canal.nombre} todavía no está hecha en nuevo-crm. Cuando lo esté, se conecta desde aquí con esto:
                                </p>
                            </div>
                            <ol className="grid gap-2.5">
                                {canal.requisitos.map((r, i) => (
                                    <li key={r} className="flex items-start gap-3 text-sm">
                                        <span className="bg-muted text-muted-foreground grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums">
                                            {i + 1}
                                        </span>
                                        <span className="pt-0.5 text-pretty">{r}</span>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    )}
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
