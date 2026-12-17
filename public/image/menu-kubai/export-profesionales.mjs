import {writeFileSync} from 'node:fs';import {toSvg} from './packages/core/src/api.js';import icon from './packages/core/src/icons/user-check.js';
writeFileSync(new URL('./svg/profesionales.svg',import.meta.url),toSvg(icon,{size:96,color:'#6B7280',title:'Profesionales'})+'\n');
