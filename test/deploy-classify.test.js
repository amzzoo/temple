import './_static-cache.js'; // 起服务器的共用压好的静态档
import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// 部署先分类（#328，#144 D1 / D5）：服务器用得到的档和在跑的那一版一样就不重启；/health 报自己跑的是哪一版
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { start } from '../server/main.js';

const script = fs.readFileSync(fileURLToPath(new URL('../deploy/jingshan-deploy.sh', import.meta.url)), 'utf8');
const fn = (name) => { const m = new RegExp(`^${name}\\(\\) \\{[\\s\\S]*?^\\}`, 'm').exec(script); assert.ok(m, name); return m[0]; };

function release(dir, files) {
  for (const [f, body] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); }
}
const same = (a, b) => { try { execFileSync('bash', ['-c', `${fn('same_runtime')}\nsame_runtime "$1" "$2"`, 'x', a, b]); return true; } catch { return false; } };

test('#328 只改了 .github / scripts / test / deploy / docs：不重启；服务器用得到的档有变：重启', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'js-deploy-'));
  try {
    const base = { 'server/main.js': 'a', 'shared/rules.js': 'b', 'public/app.js': 'c', 'public/lecture-media/x.json': 'd', 'package.json': '{}', 'package-lock.json': '{}' };
    const A = path.join(root, 'a'), B = path.join(root, 'b');
    release(A, { ...base, 'scripts/x.sh': '1', 'test/t.js': '1', '.github/w.yml': '1', 'deploy/jingshan-deploy.sh': '1', 'docs/d.md': '1' });
    release(B, { ...base, 'scripts/x.sh': '2', 'test/t.js': '2', '.github/w.yml': '2', 'deploy/jingshan-deploy.sh': '2', 'docs/d.md': '2' });
    assert.equal(same(A, B), true);
    for (const [f, body] of [['server/main.js', 'z'], ['shared/rules.js', 'z'], ['public/app.js', 'z'], ['public/lecture-media/x.json', 'z'], ['package-lock.json', 'z'], ['public/new.js', 'new']]) {
      const C = path.join(root, 'c' + f.replace(/\W/g, '_'));
      release(C, { ...base, [f]: body });
      assert.equal(same(A, C), false, f);
    }
    const D = path.join(root, 'd'); release(D, base); fs.rmSync(path.join(D, 'package-lock.json'));
    assert.equal(same(A, D), false, '少了一个档也算不一样');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('#328 清理旧版本时留着进程在跑的那一版；回滚时没重启过就不重启', () => {
  assert.match(script, /\[ "\$dir" = "\$RUNDIR" \]/);
  assert.match(script, /switch "\$PREV" && \{ \[ "\$restarted" = 0 \] \|\| restart; \}/);
  assert.match(fn('healthy'), /systemctl is-active --quiet jingshan/, 'D5：进程死了马上判失败');
});

test('#328 /health 报这个进程从哪一版的目录跑起来', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-rel-'));
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir });
  await new Promise((r) => app.server.once('listening', r));
  try {
    const h = await (await fetch(`http://127.0.0.1:${app.server.address().port}/health`)).json();
    assert.equal(h.release, path.basename(fs.realpathSync(fileURLToPath(new URL('..', import.meta.url)))));
  } finally { await app.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});
