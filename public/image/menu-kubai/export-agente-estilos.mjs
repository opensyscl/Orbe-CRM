import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { toSvg } from './packages/core/src/api.js';
import bot from './packages/core/src/icons/bot.js';
const root='/home/jos/.codex/skills/kubai-icons/styles';
const colors=[['violeta','#8652B6'],['azul','#3979DE'],['verde','#3F7F62'],['coral','#D96761'],['gris','#6B7280'],['turquesa','#168B87']];
for(const [name,color] of colors){
  const dir=new URL(`./agente-estilos/${name}/`,import.meta.url);mkdirSync(dir,{recursive:true});
  writeFileSync(new URL('capas.svg',dir),toSvg(bot,{size:96,color,title:'Agente IA'})+'\n');
  for(const style of ['outline','line-duo','fill','solid-tint']){
    execFileSync(process.execPath,[`${root}/line/export.mjs`,'--only','bot','--variant',style,'--stroke','2','--size','96','--color',color,'--out',dir.pathname]);
    const {renameSync}=await import('node:fs');renameSync(new URL('bot.svg',dir),new URL(`${style}.svg`,dir));
  }
  execFileSync(process.execPath,[`${root}/duotone/export.mjs`,'--only','bot','--size','96','--primary',color,'--out',dir.pathname]);
  const {renameSync}=await import('node:fs');renameSync(new URL('bot.svg',dir),new URL('dos-tonos.svg',dir));
}
console.log('36 SVG exportados');
