import { useEffect, useRef } from 'react';

const CELDA = 8;
const HUECO = 2;
const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
];

function azar(x: number, y: number, semilla: number) {
    const s = Math.sin(x * 127.1 + y * 311.7 + semilla * 74.7) * 43758.5453;
    return s - Math.floor(s);
}

function suave(t: number) {
    return t * t * (3 - 2 * t);
}

function ruido(x: number, y: number, semilla: number) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = suave(x - x0);
    const fy = suave(y - y0);
    const a = azar(x0, y0, semilla);
    const b = azar(x0 + 1, y0, semilla);
    const c = azar(x0, y0 + 1, semilla);
    const d = azar(x0 + 1, y0 + 1, semilla);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function rampa(desde: number, hasta: number, v: number) {
    return suave(Math.min(Math.max((v - desde) / (hasta - desde), 0), 1));
}

function dibujar(lienzo: HTMLCanvasElement) {
    const ancho = lienzo.clientWidth;
    const alto = lienzo.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    lienzo.width = ancho * dpr;
    lienzo.height = alto * dpr;
    const ctx = lienzo.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = getComputedStyle(lienzo).getPropertyValue('--primary').trim() || 'currentColor';

    const intensidad = document.documentElement.classList.contains('dark') ? 0.55 : 1;
    const paso = CELDA + HUECO;
    const columnas = Math.ceil(ancho / paso);
    const filas = Math.ceil(alto / paso);
    const centro = ancho / 2;

    for (let fila = 0; fila < filas; fila++) {
        for (let col = 0; col < columnas; col++) {
            const x = col * paso;
            const y = fila * paso;
            const lado = (x - centro) / centro;
            const manchas = 0.6 * ruido(col / 18, fila / 18, 1) + 0.3 * ruido(col / 7, fila / 7, 2) + 0.1 * ruido(col / 2.5, fila / 2.5, 3);
            const orilla = 0.22 + 0.3 * ruido(fila / 10, 0, 4);
            const borde = rampa(orilla, 1, Math.abs(lado)) * (lado > 0 ? 1 : 0.7);
            const valor = borde * (manchas * 2.2 - 0.2) - 0.05;
            if (valor <= 0) continue;
            const umbral = (BAYER[fila % 4][col % 4] + 0.5) / 16;
            const nivel = Math.min(valor * 4, 3.99);
            const tono = Math.floor(nivel) + (nivel % 1 > umbral ? 1 : 0);
            if (tono === 0) continue;
            ctx.globalAlpha = [0, 0.12, 0.3, 0.55, 0.85][tono] * intensidad;
            ctx.fillRect(x, y, CELDA, CELDA);
        }
    }
}

export default function FondoMosaico() {
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const lienzo = ref.current;
        if (!lienzo) return;
        const observador = new ResizeObserver(() => dibujar(lienzo));
        observador.observe(lienzo);
        const tema = new MutationObserver(() => dibujar(lienzo));
        tema.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => {
            observador.disconnect();
            tema.disconnect();
        };
    }, []);

    return (
        <canvas
            ref={ref}
            aria-hidden="true"
            className="motion-safe:animate-aparecer pointer-events-none absolute inset-0 hidden size-full sm:block"
        />
    );
}
