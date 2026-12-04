import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// 只有服务器用的 shared/ 档（scripts/shared-private.txt）：push 同步不推它、也不因为公开侧没有它就整批停下（2026-12-01 shared/waitlist.js 卡住同步）。
// 跑真的 front-sync.sh push：git 是真的（github.com 的网址用 url.insteadOf 换成本机的 bare 仓库），GitHub API（curl）和 jq 是假的
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const script = path.join(repo, 'scripts/front-sync.sh').replace(/\\/g, '/');
const list = (txt) => txt.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
const privateOnly = list(fs.readFileSync(path.join(repo, 'scripts/shared-private.txt'), 'utf8'));

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') walk(p, out); } else if (/\.(m?js|html|json)$/.test(e.name)) out.push(p);
  }
  return out;
}

test('不公开清单里的档都在 shared/，而且画面（public/）和对外路由都没有用到它', () => {
  assert.ok(privateOnly.length > 0);
  const routes = fs.readFileSync(path.join(repo, 'server/static-routes.js'), 'utf8');
  const pub = walk(path.join(repo, 'public')).map((f) => [f, fs.readFileSync(f, 'utf8')]);
  for (const p of privateOnly) {
    assert.match(p, /^shared\/[\w.-]+\.js$/, p);
    assert.ok(fs.existsSync(path.join(repo, p)), `${p} 不存在`);
    const base = path.basename(p);
    assert.ok(!routes.includes(base), `${p} 有对外路由，不能当成不公开`);
    const used = pub.filter(([, s]) => s.includes(base)).map(([f]) => path.relative(repo, f));
    assert.deepEqual(used, [], `${p} 被画面用到`);
  }
});

function fixture(t, { priv }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'js-sync-private-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const P = (...a) => path.join(root, ...a).replace(/\\/g, '/');
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' } }).trim();
  const make = (name, files) => {
    const w = P(name + '-w'); fs.mkdirSync(w);
    git(w, 'init', '-q', '-b', 'main'); git(w, 'config', 'user.name', 't'); git(w, 'config', 'user.email', 't@example.com');
    for (const [f, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(w, f)), { recursive: true }); fs.writeFileSync(path.join(w, f), v); }
    git(w, 'add', '-A'); git(w, 'commit', '-qm', name);
    git(root, 'clone', '-q', '--bare', w, P(name + '.git'));
  };
  make('front', { 'shared/rules.js': 'old\n', 'shared/world.js': 'w\n', 'public/app.js': 'a\n' });
  make('priv', priv);
  const work = P('work'); fs.mkdirSync(work); git(work, 'init', '-q');
  const bin = P('bin'); fs.mkdirSync(bin);
  const sh = (n, body) => { fs.writeFileSync(path.join(bin, n), `#!/usr/bin/env bash\n${body}\n`); fs.chmodSync(path.join(bin, n), 0o755); };
  sh('curl', `printf '%s\\n' "$*" >> '${P('api.log')}'; cat > /dev/null 2>&1 || true; echo '[]'`);
  sh('jq', `printf '%s\\n' "$*" >> '${P('jq.log')}'; cat > /dev/null; case "$*" in *开了*) echo '开了 fake';; *) ;; esac`);
  const env = {
    ...process.env, GH_TOKEN: 'fake', GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1',
    PATH: `${bin}${path.delimiter}${process.env.PATH}`,
    GIT_CONFIG_COUNT: '2',
    GIT_CONFIG_KEY_0: `url.${P('front.git')}.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/amzzoo/temple-front.git',
    GIT_CONFIG_KEY_1: `url.${P('priv.git')}.insteadOf`, GIT_CONFIG_VALUE_1: 'https://github.com/amzzoo/temple.git',
  };
  const run = (mode = 'push') => spawnSync('bash', [script, mode], { cwd: work, env, encoding: 'utf8' });
  const pushed = () => {
    try { return git(root, '--git-dir', P('front.git'), 'ls-tree', '-r', '--name-only', 'shared-sync', '--', 'shared').split('\n'); } catch { return null; }
  };
  const show = (f) => git(root, '--git-dir', P('front.git'), 'show', `shared-sync:${f}`);
  const pulled = () => { try { return fs.readFileSync(P('jq.log'), 'utf8').split('\n').find((l) => l.includes('公开侧的')) ?? null; } catch { return null; } }; // 同步 PR 说明里「shared/ 和私有 main」那一行
  return { run, pushed, show, pulled };
}

const LIST = '# 注释\nshared/waitlist.js\n';

test('私有多了一个不公开的档：照样推别的改动，不推那一个', (t) => {
  const f = fixture(t, { priv: { 'shared/rules.js': 'new\n', 'shared/world.js': 'w\n', 'shared/waitlist.js': 'secret\n', 'scripts/shared-private.txt': LIST } });
  const r = f.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(f.pushed(), ['shared/rules.js', 'shared/world.js']);
  assert.equal(f.show('shared/rules.js'), 'new');
});

test('只有不公开的档变了：说「一样」，不推', (t) => {
  const f = fixture(t, { priv: { 'shared/rules.js': 'old\n', 'shared/world.js': 'w\n', 'shared/waitlist.js': 'secret\n', 'scripts/shared-private.txt': LIST } });
  const r = f.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /shared\/ 一样/);
  assert.equal(f.pushed(), null);
});

test('多了一个不在清单上的档：照旧整批停下、要人审', (t) => {
  const f = fixture(t, { priv: { 'shared/rules.js': 'new\n', 'shared/world.js': 'w\n', 'shared/waitlist.js': 's\n', 'shared/new.js': 'n\n', 'scripts/shared-private.txt': LIST } });
  const r = f.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /档案清单和公开仓库不一样/);
  assert.match(r.stdout, /shared\/new\.js/);
  assert.equal(f.pushed(), null);
});

test('没有清单（旧的提交）：多了档照旧整批停下', (t) => {
  const f = fixture(t, { priv: { 'shared/rules.js': 'new\n', 'shared/world.js': 'w\n', 'shared/waitlist.js': 's\n' } });
  const r = f.run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /档案清单和公开仓库不一样/);
});

test('pull：shared/ 只差不公开的档时，同步说明写「一样」，不当成分歧（#579 Fable 7414595932 第 4 点）', (t) => {
  const f = fixture(t, { priv: { 'public/app.js': 'old-a\n', 'shared/rules.js': 'old\n', 'shared/world.js': 'w\n', 'shared/waitlist.js': 's\n', 'scripts/shared-private.txt': LIST } });
  const r = f.run('pull');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const msg = f.pulled();
  assert.ok(msg, '推了同步分支：' + r.stdout + r.stderr);
  assert.doesNotMatch(msg, /不一样/);
  assert.match(msg, /一样/);
});

test('pull：公开侧真的改了 shared/，照样报「不一样」', (t) => {
  const f = fixture(t, { priv: { 'public/app.js': 'old-a\n', 'shared/rules.js': 'new\n', 'shared/world.js': 'w\n', 'shared/waitlist.js': 's\n', 'scripts/shared-private.txt': LIST } });
  const r = f.run('pull');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(f.pulled() || '', /不一样/);
});
