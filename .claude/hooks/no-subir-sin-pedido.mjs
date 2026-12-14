// Hook PreToolUse (Bash) de Claude Code: subir código (git push, deploy-vps.sh, levantar.sh o
// copiar al VPS) nunca corre solo; Claude Code le pregunta al usuario antes. Un agente ya subió
// sin que se lo pidieran: subir sólo cuando el usuario lo pide en ese mensaje, y lo aprueba él.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VPS = '173.249.23.120';

// Quita las asignaciones de variables y los envoltorios (sudo, env, command…) del comienzo.
function palabrasDelComando(tramo) {
    const palabras = tramo.trim().split(/\s+/).filter(Boolean);
    while (
        palabras.length &&
        (/^[A-Za-z_][A-Za-z0-9_]*=/.test(palabras[0]) || ['sudo', 'env', 'command', 'exec', 'nohup', 'time'].includes(palabras[0]))
    ) {
        palabras.shift();
    }
    return palabras.map((p) => p.replace(/^['"(]+|['")]+$/g, ''));
}

function esGitPush(palabras) {
    if (palabras[0]?.split('/').pop() !== 'git') return false;
    for (let i = 1; i < palabras.length; i++) {
        const p = palabras[i];
        if (p === '-C' || p === '-c') i++;
        else if (!p.startsWith('-')) return p === 'push';
    }
    return false;
}

function esScriptDeSubir(palabras) {
    const script = ['sh', 'bash', 'zsh', 'dash'].includes(palabras[0]) ? palabras.find((p, i) => i > 0 && !p.startsWith('-')) : palabras[0];
    return /(^|\/)(deploy-vps|levantar)\.sh$/.test(script ?? '');
}

function esCopiaAlVps(palabras) {
    return ['ssh', 'scp', 'rsync'].includes(palabras[0]) && palabras.some((p) => p.includes(VPS));
}

/** Devuelve por qué el comando sube algo, o null si no sube nada. */
export function motivoParaPreguntar(comando) {
    for (const tramo of comando.split(/&&|\|\||[;|\n]|\$\(|`/)) {
        const palabras = palabrasDelComando(tramo);
        if (esGitPush(palabras)) return 'git push sube commits a un remoto';
        if (esScriptDeSubir(palabras)) return 'el script sube el código al VPS';
        if (esCopiaAlVps(palabras)) return 'el comando toca el VPS';
    }
    return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const entrada = JSON.parse(readFileSync(0, 'utf8'));
    const motivo = motivoParaPreguntar(entrada.tool_input?.command ?? '');
    if (motivo) {
        process.stdout.write(
            JSON.stringify({
                hookSpecificOutput: {
                    hookEventName: 'PreToolUse',
                    permissionDecision: 'ask',
                    permissionDecisionReason: `Subir necesita el OK del usuario (${motivo}). Si no te pidió subir en este mensaje, no lo hagas: termina el trabajo local y pregúntale si quiere subirlo.`,
                },
            }),
        );
    }
}
