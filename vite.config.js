import { hanamiDevtools } from '@hanami/devtools/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            ssr: 'resources/js/ssr.jsx',
            refresh: true,
        }),
        react(),
        tailwindcss(),
        hanamiDevtools(),
    ],
    // @hanami/* son enlaces (file:) al monorepo hanami-ui: sin dedupe, sus imports tomarían el React y el ui-sdk de
    // allá, y el puente del agente no vería los componentes.
    resolve: {
        dedupe: ['react', 'react-dom', '@ui-sdk/core', '@ui-sdk/react'],
    },
    // Vite corre en el host; 5182 para no chocar con wasin-lite (5181).
    server: {
        host: 'localhost',
        port: 5182,
        strictPort: true,
        fs: {
            allow: ['.', fileURLToPath(new URL('../hanami-ui/packages', import.meta.url))],
        },
    },
    esbuild: {
        jsx: 'automatic',
    },
});
