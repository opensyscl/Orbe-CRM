import {writeFileSync} from 'node:fs';
import {toSvg} from './packages/core/src/api.js';
import mail from './packages/core/src/icons/mail.js';
import user from './packages/core/src/icons/user-check.js';
import resolved from './packages/core/src/icons/message-circle-check.js';
for(const [icon,title] of [[mail,'Marcar como no leída'],[user,'Asignarme la conversación'],[resolved,'Resolver']]) writeFileSync(new URL(`./svg/accion-${icon.name}.svg`,import.meta.url),toSvg(icon,{size:96,color:'#6B7280',title})+'\n');
