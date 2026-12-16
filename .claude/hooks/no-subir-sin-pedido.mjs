// Hook PreToolUse (Bash) de Claude Code: subir código (git push, gh pr create/merge, deploy-vps.sh,
// levantar.sh o copiar al VPS) nunca corre solo; Claude Code le pregunta al usuario antes. Un agente ya subió
// sin que se lo pidieran: subir sólo cuando el usuario lo pide en ese mensaje, y lo aprueba él.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VPS = '173.249.23.120';

const ENVOLTORIOS = ['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'eval', 'nice', 'ionice', 'chronic'];
// Palabras de bash que van antes de un comando: `if git push; then`, `do git push`, `{ git push; }`.
const PALABRAS_DE_BASH = ['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '}'];
const SHELLS = ['sh', 'bash', 'zsh', 'dash'];
const OPCIONES_DE_XARGS_CON_VALOR = ['-n', '-I', '-L', '-P', '-d', '-E', '-s', '-a'];

// Quita las asignaciones de variables y los envoltorios (sudo, env, eval, xargs, bash -c…) del comienzo.
function palabrasDelComando(tramo) {
    const palabras = tramo
        .trim()
        .split(/\s+/)
        .map((p) => p.replace(/^['"(]+|['")]+$/g, ''))
        .filter(Boolean);
    for (;;) {
        const primera = palabras[0];
        if (primera === undefined) break;
        if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(primera) || ENVOLTORIOS.includes(primera) || PALABRAS_DE_BASH.includes(primera)) {
            palabras.shift();
            while (ENVOLTORIOS.includes(primera) && palabras[0]?.startsWith('-')) palabras.shift();
            if (primera === 'nice' && /^-?\d+$/.test(palabras[0] ?? '')) palabras.shift();
        } else if (primera === 'timeout') {
            // `timeout [-s KILL] 60 git push`: se salta todo hasta la duración.
            const duracion = palabras.findIndex((p) => /^\d+(\.\d+)?[smhd]?$/.test(p));
            palabras.splice(0, duracion === -1 ? 1 : duracion + 1);
        } else if (primera === 'xargs') {
            palabras.shift();
            while (palabras[0]?.startsWith('-')) {
                if (OPCIONES_DE_XARGS_CON_VALOR.includes(palabras.shift())) palabras.shift();
            }
        } else if (SHELLS.includes(primera) && palabras.slice(1).some((p) => /^-[a-z]*c[a-z]*$/.test(p))) {
            palabras.shift();
            while (palabras[0]?.startsWith('-')) palabras.shift();
        } else {
            break;
        }
    }
    return palabras;
}

const OPCIONES_DE_GIT_CON_VALOR = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path'];

// Las palabras que no son opciones, en orden: `git -C x subtree push` → ['subtree', 'push'].
function subcomandos(palabras, opcionesConValor) {
    const resto = [];
    for (let i = 1; i < palabras.length; i++) {
        const p = palabras[i];
        if (opcionesConValor.includes(p)) i++;
        else if (!p.startsWith('-')) resto.push(p);
    }
    return resto;
}

function esGitPush(palabras) {
    if (palabras[0]?.split('/').pop() !== 'git') return false;
    const [sub, segundo] = subcomandos(palabras, OPCIONES_DE_GIT_CON_VALOR);
    return sub === 'push' || sub === 'send-pack' || (['subtree', 'lfs'].includes(sub) && segundo === 'push');
}

const GH_QUE_PUBLICA = ['pr create', 'pr merge', 'release create', 'release upload', 'repo sync', 'workflow run'];

function esGhQuePublica(palabras) {
    if (palabras[0]?.split('/').pop() !== 'gh') return false;
    const [grupo, accion] = subcomandos(palabras, ['-R', '--repo']);
    return GH_QUE_PUBLICA.includes(`${grupo} ${accion}`);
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
    for (const tramo of comando.split(/&&|\|\||[;|&\n]|\$\(|`/)) {
        const palabras = palabrasDelComando(tramo);
        if (esGitPush(palabras)) return 'git push sube commits a un remoto';
        if (esGhQuePublica(palabras)) return 'gh publica en GitHub';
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
