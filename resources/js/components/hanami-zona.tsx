import { useSyncExternalStore, type HTMLAttributes } from 'react';

// Hanami tiene su propio tema oscuro (data-tema); éste lo sigue de la clase .dark que pone use-appearance.
const esOscuro = () => document.documentElement.classList.contains('dark');
const suscribir = (avisar: () => void) => {
    const observador = new MutationObserver(avisar);
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observador.disconnect();
};

/** Zona con el estilo de Hanami UI (clean): los componentes de @hanami/ui toman su look adentro. */
export function HanamiZona(props: HTMLAttributes<HTMLDivElement>) {
    const oscuro = useSyncExternalStore(suscribir, esOscuro, () => false);
    return <div data-estilo="clean/v2" data-tema={oscuro ? 'oscuro' : 'claro'} {...props} />;
}
