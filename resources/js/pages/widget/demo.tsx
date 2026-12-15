import { Head } from '@inertiajs/react';
import { useEffect } from 'react';

// Una web de mentira de un cliente, para probar el widget como lo vería su visitante.
const SERVICIOS = [
    { titulo: 'Matrimonios', texto: 'Menús de tres tiempos, barra y coordinación del día completo.' },
    { titulo: 'Empresas', texto: 'Coffee break, almuerzos de directorio y cócteles de fin de año.' },
    { titulo: 'Cumpleaños', texto: 'Desde 20 personas, en tu casa o en el lugar que elijas.' },
];

export default function DemoWidget({ clave }: { clave: string | null }) {
    // El widget entra igual que en la web de un cliente: con el script de `public/widget.js`.
    useEffect(() => {
        const script = Object.assign(document.createElement('script'), { src: '/widget.js', async: true });
        script.dataset.empresa = 'Banquetería del Valle';
        if (clave) script.dataset.clave = clave;
        document.body.appendChild(script);
    }, [clave]);

    return (
        <>
            <Head title="Banquetería del Valle" />
            <div className="bg-background text-foreground min-h-dvh">
                <header className="border-border border-b">
                    <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
                        <span className="text-lg font-semibold tracking-tight">Banquetería del Valle</span>
                        <nav aria-label="Secciones" className="text-muted-foreground hidden gap-6 text-sm sm:flex">
                            <span>Servicios</span>
                            <span>Menús</span>
                            <span>Contacto</span>
                        </nav>
                    </div>
                </header>
                <main className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
                    <p className="text-muted-foreground mb-3 text-sm">Demo del widget · esta web no existe</p>
                    <h1 className="max-w-2xl text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
                        Eventos con buena comida, sin preocuparte de nada.
                    </h1>
                    <p className="text-muted-foreground mt-5 max-w-xl text-lg">
                        Cotiza tu evento por el chat de abajo a la derecha. Lo que escribas llega a la bandeja de nuevo-crm.
                    </p>
                    <ul className="mt-14 grid gap-4 sm:grid-cols-3">
                        {SERVICIOS.map((s) => (
                            <li key={s.titulo} className="border-border bg-card rounded-3xl border p-6">
                                <h2 className="font-semibold">{s.titulo}</h2>
                                <p className="text-muted-foreground mt-2 text-sm">{s.texto}</p>
                            </li>
                        ))}
                    </ul>
                </main>
            </div>
        </>
    );
}
