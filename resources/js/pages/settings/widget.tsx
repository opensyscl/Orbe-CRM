import { HanamiZona } from '@/components/hanami-zona';
import HeadingSmall from '@/components/heading-small';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem } from '@/types';
import { Button } from '@hanami/ui/button';
import { Input } from '@hanami/ui/input';
import { Head } from '@inertiajs/react';
import { useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Chat para tu web', href: '/settings/widget' }];

const escapar = (texto: string) => texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export default function AjustesWidget({ script, empresa: inicial }: { script: string; empresa: string }) {
    const [empresa, setEmpresa] = useState(inicial);
    const [copiado, setCopiado] = useState(false);
    const codigo = `<script src="${script}" data-empresa="${escapar(empresa.trim())}" async></script>`;

    const copiar = async () => {
        await navigator.clipboard.writeText(codigo);
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2000);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Chat para tu web" />
            <SettingsLayout>
                <HanamiZona className="space-y-6">
                    <HeadingSmall
                        title="Chat para tu web"
                        description="Pega este código antes de </body> en tu web. Lo que escriban tus visitantes llega a la bandeja como canal Web."
                    />
                    <label className="grid gap-1.5">
                        <span className="text-muted-foreground text-xs">Nombre que ve el visitante</span>
                        <Input aria-label="Nombre que ve el visitante" value={empresa} maxLength={60} onChange={(e) => setEmpresa(e.target.value)} />
                    </label>
                    <div className="border-border bg-card grid gap-3 rounded-3xl border p-4">
                        <pre
                            aria-label="Código para pegar"
                            className="bg-muted rounded-2xl p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap"
                        >
                            {codigo}
                        </pre>
                        <div className="flex items-center justify-end gap-3">
                            {copiado && (
                                <span role="status" className="text-success text-xs">
                                    Copiado
                                </span>
                            )}
                            <Button render={<a href="/widget/demo" target="_blank" rel="noreferrer" />} className="h-9! px-4! text-[13px]">
                                Ver la demo
                            </Button>
                            <Button data-variant="solid" onClick={() => void copiar()} className="h-9! px-4! text-[13px]">
                                Copiar código
                            </Button>
                        </div>
                    </div>
                </HanamiZona>
            </SettingsLayout>
        </AppLayout>
    );
}
