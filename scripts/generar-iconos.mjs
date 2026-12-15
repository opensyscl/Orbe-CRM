// Regenera resources/js/lib/iconos.ts con los íconos que importa la app desde '@/lib/iconos'.
// Uso: node scripts/generar-iconos.mjs (lee los SVG two-tone de Hugeicons en hugeicons-viewer).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const H = '/home/jos/root/josbert.dev/hugeicons-viewer/hugeicons';
const nombres = execSync(`grep -rhoz "import {[^}]*} from '@/lib/iconos'" resources/js | tr '\\0' '\\n' | grep -o "[A-Z][A-Za-z0-9]*Icon" | sort -u`)
    .toString()
    .trim()
    .split('\n');
const todos = execSync(`find ${H} -path "*twotone-rounded/*" -name "*.svg"`).toString().trim().split('\n');
const porSlug = new Map(todos.map((p) => [p.split('/').pop().replace('-twotone-rounded.svg', ''), p]));
const slugDe = (n) =>
    n
        .replace(/Icon$/, '')
        .replace(/([a-z])([A-Z0-9])/g, '$1-$2')
        .replace(/([0-9])([A-Z])/g, '$1-$2')
        .toLowerCase();
const camel = (a) => a.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const faltan = [];
let salida = `// Generado por scripts/generar-iconos.mjs desde los SVG twotone-rounded de Hugeicons (uso local).
// Mismos nombres que @hugeicons/core-free-icons: se usan igual, con <HugeiconsIcon icon={…} />.
// El segundo tono es la capa con opacity 0.4; el color sale de currentColor.
import { type IconSvgElement } from '@hugeicons/react';

`;
for (const n of nombres) {
    const p = porSlug.get(slugDe(n));
    if (!p) {
        faltan.push(n + ' -> ' + slugDe(n));
        continue;
    }
    const svg = readFileSync(p, 'utf8');
    const els = [...svg.matchAll(/<(path|circle|rect|ellipse|line|polyline|polygon)\b([^>]*?)\/?>/g)].map(([, tag, attrs], i) => {
        const o = {};
        for (const [, k, v] of attrs.matchAll(/([a-zA-Z-:]+)="([^"]*)"/g)) o[camel(k)] = /^#141B34$/i.test(v) ? 'currentColor' : v;
        o.key = String(i);
        return [tag, o];
    });
    salida += `export const ${n}: IconSvgElement = ${JSON.stringify(els)};\n`;
}
writeFileSync('resources/js/lib/iconos.ts', salida);
console.log('generados:', nombres.length - faltan.length, 'faltan:', faltan);
