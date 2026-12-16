import { writeFileSync } from 'node:fs';
import { toSvg } from './packages/core/src/api.js';
import { icons } from './icons-data.js';
for (const [icon,label] of icons) writeFileSync(new URL(`./svg/${icon.name}.svg`, import.meta.url), toSvg(icon,{size:96,color:'#6B7280',title:label})+'\n');
console.log(`${icons.length} iconos exportados`);
