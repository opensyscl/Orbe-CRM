import { ChatWidget } from '@/components/widget/chat-widget';
import { Head } from '@inertiajs/react';
import { useCallback, useLayoutEffect } from 'react';

/**
 * El widget dentro del iframe que crea `public/widget.js` en la web del cliente. El fondo va
 * transparente y le avisa a la web de afuera cuándo se abre, para que agrande el iframe.
 */
export default function MarcoWidget({ empresa, clave, logo }: { empresa: string; clave: string | null; logo?: string | null }) {
    useLayoutEffect(() => {
        const raiz = document.documentElement;
        raiz.classList.remove('dark');
        raiz.style.colorScheme = 'light';
        raiz.style.background = document.body.style.background = 'transparent';
    }, []);

    const alCambiar = useCallback((abierto: boolean) => window.parent.postMessage({ tipo: 'nuevo-crm:widget', abierto }, '*'), []);

    return (
        <>
            <Head title={`Chat con ${empresa}`} />
            <ChatWidget empresa={empresa} clave={clave} logo={logo} alCambiar={alCambiar} />
        </>
    );
}
