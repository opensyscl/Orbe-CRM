import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

/**
 * Si hay una visita en curso hacia una ruta que cumple `hacia` (por ejemplo, otra conversación). Sirve para poner el
 * esqueleto sobre el panel mientras llega: Skullet no lo muestra si la visita tarda menos de 150 ms.
 */
export function useNavegando(hacia: (ruta: string) => boolean): boolean {
    const [navegando, setNavegando] = useState(false);

    useEffect(() => {
        const fuera = [
            router.on('start', (e) => {
                const visita = e.detail.visit;
                if (visita.method === 'get' && !visita.only.length && hacia(visita.url.pathname) && visita.url.pathname !== location.pathname) {
                    setNavegando(true);
                }
            }),
            router.on('finish', () => setNavegando(false)),
        ];
        return () => fuera.forEach((f) => f());
        // `hacia` suele ser una función en línea: se lee la de la primera vez.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return navegando;
}
