import { writeFileSync } from 'node:fs';
import { toSvg } from './packages/core/src/api.js';
import bot from './packages/core/src/icons/bot.js';
writeFileSync(new URL('./svg/agente-ia-violeta.svg', import.meta.url), toSvg(bot,{size:96,color:'#8652B6',title:'Agente IA'})+'\n');
