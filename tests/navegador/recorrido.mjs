/**
 * Recorre toda la app en un navegador de verdad, con el usuario del CRM y con el del panel: cada pantalla GET del
 * router (sin parámetros) más una ficha de cada detalle que se encuentre por los links. Falla si una pantalla da error
 * HTTP, tira un error de JavaScript o de consola, o se desborda a lo ancho, en escritorio y en celular.
 *
 * Uso: npm run test:navegador (con `docker compose up -d` y `npm run dev` corriendo).
 * Usa el Chrome del sistema; otro con CHROME=/ruta/al/chrome. Otra URL con APP_URL.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.APP_URL ?? 'http://localhost:8030';
const env = readFileSync(new URL('../../.env', import.meta.url), 'utf8');
const delEnv = (clave) => env.match(new RegExp(`^${clave}=(.*)$`, 'm'))?.[1]?.replace(/^["']|["']$/g, '');

// Lo que no es una pantalla, o depende de Google, o lleva a otro lado a propósito.
const SALTAR = /^(logout|google\.|agenda\.google\.|verification\.|password\.(confirm|request|reset)|login|register|home|widget\.|probador\.|buscar|conversaciones\.lista|ventas\.contactos|plan\.volver|superadmin\.facturas\.exportar|dashboard$)/;
// Fichas de detalle: se abre la primera que aparezca en un link.
const DETALLES = [/\/contactos\/\d+$/, /\/conversaciones\/\d+$/, /\/ventas\/\d+$/, /\/superadmin\/empresas\/\d+$/, /\/settings\/canales\/[a-z-]+$/];

const rutas = JSON.parse(execFileSync('docker', ['exec', 'nuevocrm_app', 'php', 'artisan', 'route:list', '--method=GET', '--except-vendor', '--json']).toString())
    .filter((r) => !r.uri.includes('{') && !SALTAR.test(r.name ?? ''));
const delCrm = rutas.filter((r) => r.middleware.includes('empresa')).map((r) => `/${r.uri}`);
const delPanel = rutas.filter((r) => r.middleware.includes('superadmin')).map((r) => `/${r.uri}`);

const usuarios = [
    { quien: 'CRM (ti@wasin.ai)', correo: 'ti@wasin.ai', clave: delEnv('NUEVO_CRM_PASSWORD'), paginas: delCrm },
    { quien: 'Panel (superadmin@nuevo-crm.test)', correo: 'superadmin@nuevo-crm.test', clave: delEnv('NUEVO_CRM_SUPERADMIN_PASSWORD'), paginas: delPanel },
];
const pantallas = [
    { nombre: 'escritorio', viewport: { width: 1440, height: 900 } },
    { nombre: 'celular', viewport: { width: 390, height: 844 }, isMobile: true },
];

// Ruido que no es de la app (extensiones, React DevTools, HMR de Vite).
const RUIDO = /Download the React DevTools|\[vite\]|favicon|ERR_BLOCKED_BY_CLIENT|WebSocket connection to 'ws:\/\/localhost:8084/;

const navegador = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' });
const fallas = [];
let revisadas = 0;

for (const u of usuarios) {
    if (!u.clave) {
        fallas.push(`${u.quien}: falta su contraseña en el .env`);
        continue;
    }
    for (const p of pantallas) {
        const contexto = await navegador.newContext({ viewport: p.viewport, isMobile: p.isMobile });
        const pagina = await contexto.newPage();
        let errores = [];
        pagina.on('pageerror', (e) => errores.push(`JS: ${e.message}`));
        pagina.on('console', (m) => m.type() === 'error' && !RUIDO.test(m.text()) && errores.push(`consola: ${m.text()}`));

        await pagina.goto(`${BASE}/login`);
        await pagina.getByLabel('Correo electrónico').fill(u.correo);
        await pagina.getByLabel('Contraseña', { exact: true }).fill(u.clave);
        await pagina.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
        await pagina.waitForURL((url) => !url.pathname.includes('login'), { timeout: 10000 }).catch(() => fallas.push(`${u.quien}: no pudo entrar`));

        const vistas = new Set();
        const cola = [...u.paginas];
        while (cola.length) {
            const ruta = cola.shift();
            if (vistas.has(ruta)) continue;
            vistas.add(ruta);
            errores = [];
            const respuesta = await pagina.goto(BASE + ruta, { waitUntil: 'networkidle' }).catch((e) => ({ status: () => 0, error: e }));
            await pagina.waitForTimeout(300);
            const estado = respuesta?.status() ?? 0;
            const ancho = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth).catch(() => 0);
            const donde = `${u.quien} · ${p.nombre} · ${ruta}`;
            revisadas++;

            if (estado >= 400 || estado === 0) fallas.push(`${donde}: HTTP ${estado}`);
            for (const e of errores) fallas.push(`${donde}: ${e}`);
            if (ancho > 1) fallas.push(`${donde}: se desborda ${ancho}px a lo ancho`);

            // Una ficha de cada tipo de detalle que aparezca en esta pantalla.
            const links = await pagina.$$eval('a[href]', (as) => as.map((a) => new URL(a.href).pathname)).catch(() => []);
            for (const patron of DETALLES) {
                const ficha = links.find((l) => patron.test(l));
                if (ficha && ![...vistas].some((v) => patron.test(v)) && !cola.some((c) => patron.test(c))) cola.push(ficha);
            }
            process.stdout.write('.');
        }
        await contexto.close();
    }
}
await navegador.close();

console.log(`\n${revisadas} pantallas revisadas.`);
if (fallas.length) {
    console.log(`\n${fallas.length} problema${fallas.length === 1 ? '' : 's'}:\n- ${fallas.join('\n- ')}`);
    process.exit(1);
}
console.log('Todo en orden.');
