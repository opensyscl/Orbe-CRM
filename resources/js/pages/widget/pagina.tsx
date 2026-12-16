import { ChatWidget } from '@/components/widget/chat-widget';
import { Head } from '@inertiajs/react';
import { useLayoutEffect } from 'react';

/** `/c/{slug}`: el link que la empresa comparte. El chat a pantalla completa, sobre un gris claro. */
export default function PaginaDelChat({ empresa, clave, logo }: { empresa: string; clave: string; logo: string | null }) {
    useLayoutEffect(() => {
        const raiz = document.documentElement;
        raiz.classList.remove('dark');
        raiz.style.colorScheme = 'light';
    }, []);

    return (
        <>
            <Head title={`Chat con ${empresa}`} />
            <main className="bg-muted/40 min-h-dvh">
                <ChatWidget empresa={empresa} clave={clave} logo={logo} pagina />
            </main>
        </>
    );
}
