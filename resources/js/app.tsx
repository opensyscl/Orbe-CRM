import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { configureEcho } from '@laravel/echo-react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { MotionConfig } from 'motion/react';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';
import { Avisos } from './components/avisos';
import { initializeTheme } from './hooks/use-appearance';
import { conBarra } from './layouts/app-layout';

configureEcho({
    broadcaster: 'reverb',
});

declare global {
    const route: typeof routeFn;
}

/** Las pantallas que no van con la barra lateral. */
const SIN_BARRA = /^(auth\/|superadmin\/|widget\/|welcome$|probador$)/;

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: async (name) => {
        const pagina = (await resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx'))) as { default: { layout?: unknown } };
        // Las pantallas de la app comparten el armazón y no lo vuelven a montar al navegar.
        if (!SIN_BARRA.test(name)) pagina.default.layout ??= conBarra;
        return pagina;
    },
    setup({ el, App, props }) {
        const root = createRoot(el);
        // Con «reducir movimiento» del sistema, motion deja los fundidos y quita los desplazamientos.
        const app = (
            <MotionConfig reducedMotion="user">
                <App {...props} />
                <Avisos />
            </MotionConfig>
        );

        // Fuera de desarrollo, o dentro del iframe del widget, la app sola.
        if (!import.meta.env.DEV || window.self !== window.top) return root.render(app);
        // En desarrollo, el puente del agente (window.agent) y su barra.
        document.documentElement.classList.add('con-barras-dev');
        import('./lib/agente').then(
            ({ AgenteDevtools, agent }) =>
                root.render(
                    <>
                        {app}
                        <AgenteDevtools agent={agent} compartir={import.meta.hot} />
                    </>,
                ),
            () => root.render(app),
        );
    },
    // Sólo si la visita tarda: una navegación rápida no muestra la barra.
    progress: {
        color: 'var(--primary)',
        delay: 200,
    },
});

// This will set light / dark mode on load...
initializeTheme();
