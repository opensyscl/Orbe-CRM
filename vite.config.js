import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import {
    defineConfig
} from 'vite';
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            ssr: 'resources/js/ssr.jsx',
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    // Vite corre en el host; 5182 para no chocar con wasin-lite (5181).
    server: {
        host: 'localhost',
        port: 5182,
        strictPort: true,
    },
    esbuild: {
        jsx: 'automatic',
    },
});