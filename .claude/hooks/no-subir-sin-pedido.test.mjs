// Un agente ya subió sin que se lo pidieran. Este test fija que el hook pregunte ante cualquier forma
// de subir y que siga enganchado en .claude/settings.json. Si falla, arregla el hook o el enganche:
// subir sólo cuando el usuario lo pide en ese mensaje.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { motivoParaPreguntar } from './no-subir-sin-pedido.mjs';

const suben = [
    'git push',
    'git push origin main',
    'git push --force-with-lease',
    '/usr/bin/git push',
    'git -C /home/jos/root/personal/nuevo-crm push',
    'git -c user.name=x push',
    'git --no-pager push',
    'GIT_SSH_COMMAND=ssh git push',
    'sudo git push',
    'git add . && git commit -m "x" && git push',
    'npx tsc --noEmit; git push',
    'echo $(git push)',
    'echo `git push`',
    'bash -c "git push"',
    "sh -c 'git commit -m x && git push'",
    'eval git push',
    'eval "git push origin main"',
    'xargs git push',
    'xargs -n1 git push',
    'git push&',
    'if git push; then echo ok; fi',
    '{ git push; }',
    '! git push',
    'for r in a b; do git push $r; done',
    'while true; do git push; done',
    'timeout 60 git push',
    'timeout -s KILL 60 git push',
    'nice git push',
    'nice -n 10 git push',
    'time -p git push',
    'git --git-dir .git push',
    'git subtree push --prefix x origin main',
    'git lfs push origin main',
    'git send-pack origin main',
    'gh pr create --fill',
    'gh pr merge 3 --squash',
    'gh -R opensyscl/Orbe-CRM pr merge 3',
    'gh release create v1',
    'gh repo sync',
    'gh workflow run deploy.yml',
    'bash deploy-vps.sh',
    './deploy-vps.sh',
    'sh scripts/levantar.sh',
    'ssh root@173.249.23.120 ls',
    'scp archivo root@173.249.23.120:/tmp',
    'rsync -a . root@173.249.23.120:/srv/app',
];

const noSuben = [
    'git status',
    'git commit -m "push el botón"',
    'git log --oneline',
    'git stash push',
    'echo git push',
    'grep -r "git push" .',
    'npm run lint --silent',
    'bash -c "git status"',
    'ssh otro-servidor ls',
    'docker compose up -d',
    'docker compose logs 2>&1 | tail',
    'git subtree split --prefix x',
    'gh pr view 3',
    'gh pr list',
    'gh run list',
    'timeout 60 npm test',
];

for (const comando of suben) {
    test(`pregunta antes de: ${comando}`, () => {
        assert.notEqual(motivoParaPreguntar(comando), null);
    });
}

for (const comando of noSuben) {
    test(`deja pasar: ${comando}`, () => {
        assert.equal(motivoParaPreguntar(comando), null);
    });
}

test('el hook está enganchado a Bash en .claude/settings.json', () => {
    const settings = JSON.parse(readFileSync(new URL('../settings.json', import.meta.url), 'utf8'));
    const enganchado = (settings.hooks?.PreToolUse ?? []).some(
        (h) => h.matcher === 'Bash' && h.hooks?.some((x) => x.type === 'command' && x.command.includes('no-subir-sin-pedido.mjs')),
    );
    assert.ok(enganchado, 'Falta el hook PreToolUse de Bash que corre .claude/hooks/no-subir-sin-pedido.mjs');
});
