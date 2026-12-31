import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// #342 审计：部署包是 git archive 做的，server/version.txt 会被 export-subst 换成提交的 SHA。
// 真的走一次 git archive：只差 docs/、test/ 的两个提交要判成「一样」（不用重启）；server/ 里别的档、别处的同名档有变要判「不一样」
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { staticRoutes } from '../server/static-routes.js';

const script = fs.readFileSync(fileURLToPath(new URL('../deploy/jingshan-deploy.sh', import.meta.url)), 'utf8');
const fn = (name) => { const m = new RegExp(`^${name}\\(\\) \\{[\\s\\S]*?^\\}`, 'm').exec(script); assert.ok(m, name); return m[0]; };
const same = (a, b) => spawnSync('bash', ['-c', `${fn('same_runtime')}\nsame_runtime "$1" "$2"`, 'x', a, b]).status === 0;

test('#342 真的走 git archive：version.txt 每版不一样也不算；只改 docs / test 不重启，server 里别的档、别处的 version.txt 有变要重启', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'js-archive-'));
  const repo = path.join(root, 'repo');
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' }).trim();
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), s); };
  try {
    fs.mkdirSync(repo, { recursive: true }); git('init', '-q');
    // 和真的仓库一样的设定（.gitattributes 照抄，不要自己编）
    write('.gitattributes', fs.readFileSync(fileURLToPath(new URL('../.gitattributes', import.meta.url)), 'utf8'));
    write('server/version.txt', fs.readFileSync(fileURLToPath(new URL('../server/version.txt', import.meta.url)), 'utf8'));
    for (const [f, s] of Object.entries({ 'server/main.js': 'm', 'shared/rules.js': 'r', 'public/app.js': 'a', 'public/version.txt': '1', 'package.json': '{}', 'package-lock.json': '{}', 'docs/d.md': '1', 'docs/a/b.txt': '1', 'art/a.blend': '1', 'experiments/x/model.js': '1', 'public/lecture-media/docs/l.txt': '1', 'test/t.js': '1' })) write(f, s);
    const commit = (msg) => { git('add', '-A'); git('commit', '-q', '-m', msg); return git('rev-parse', 'HEAD'); };
    // 和 deploy.yml 一样用 git archive 做部署包；tar 在目标目录里解开（不给路径：Windows 上 GNU tar 会把 C: 当成远端主机）
    const out = (sha) => { const d = path.join(root, sha.slice(0, 8)); fs.mkdirSync(d); execFileSync('tar', ['-xf', '-'], { cwd: d, input: execFileSync('git', ['-C', repo, 'archive', '--format=tar', sha]) }); return d; };
    const c1 = commit('1');
    write('docs/d.md', '2'); const c2 = commit('docs');
    write('test/t.js', '2'); const c3 = commit('test');
    write('server/main.js', 'm2'); const c4 = commit('server');
    write('public/version.txt', '2'); const c5 = commit('public version');
    const [d1, d2, d3, d4, d5] = [c1, c2, c3, c4, c5].map(out);
    // #722：docs/、art/、experiments/ 不进部署包；只认最上层的，别处同名的文件夹照样带
    assert.deepEqual(fs.readdirSync(d1).sort(), ['.gitattributes', 'package-lock.json', 'package.json', 'public', 'server', 'shared', 'test']);
    assert.equal(fs.existsSync(path.join(d1, 'public/lecture-media/docs/l.txt')), true);
    const v = (d) => fs.readFileSync(path.join(d, 'server/version.txt'), 'utf8').trim();
    assert.equal(v(d1), c1, 'git archive 把 version.txt 换成提交的 SHA（不然这个测试没有意义）');
    assert.notEqual(v(d1), v(d2));
    assert.equal(same(d1, d2), true, '只改 docs/：不重启');
    assert.equal(same(d2, d3), true, '只改 test/：不重启');
    assert.equal(same(d3, d4), false, 'server/ 里别的档改了：要重启');
    assert.equal(same(d4, d5), false, 'public/version.txt 不是 server/version.txt：不能被排除');
    // #347：Nginx 直接给静态档时，纯前端的改动不用重启；Node 自己给的讲经节目单有变照样重启
    const sameStatic = (x, y) => spawnSync('bash', ['-c', `${fn('same_runtime')}\nsame_runtime "$1" "$2" static`, 'x', x, y]).status === 0;
    write('public/app.js', 'a2'); const c6 = commit('front');
    write('public/lectures.json', '[]'); const c7 = commit('lectures');
    const [d6, d7] = [c6, c7].map(out);
    assert.equal(sameStatic(d5, d6), true, 'Nginx 直接给静态档：只改 public/app.js 不重启');
    assert.equal(same(d5, d6), false, '还没有 Nginx 直接给的机器：public/ 改了照旧重启');
    assert.equal(sameStatic(d6, d7), false, 'public/lectures.json 是 Node 给的：要重启');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('#722 对外给的档没有一个在部署包不带的文件夹里（docs/、art/、experiments/）', () => {
  const root = fileURLToPath(new URL('..', import.meta.url)), attr = fs.readFileSync(path.join(root, '.gitattributes'), 'utf8');
  const left = [...attr.matchAll(/^\/(\S+) export-ignore$/gm)].map((m) => m[1]); assert.deepEqual(left, ['docs', 'art', 'experiments']);
  for (const [url, file] of Object.entries(staticRoutes(root))) assert.ok(!left.includes(file.split('/')[0]), `${url} → ${file}`);
});

// #434：真的走部署脚本自己的解包（那一段 Python 不留档案的修改时间，#436 审计），不是系统的 tar
const PY = process.env.PYTHON3 || 'python3';
const hasPy = spawnSync(PY, ['--version']).status === 0;
const unpackCode = () => { const m = /python3 -c '(import gzip[\s\S]*?)' "\$NEW"/.exec(script); assert.ok(m, '找得到解包那一段'); return m[1].replace(/'\\''/g, "'"); };
const older = (a, b) => spawnSync('bash', ['-c', `${fn('older_than_live')}\nolder_than_live "$1" "$2"`, 'x', a, b]).status === 0;

test('#434 部署脚本自己解包：照包里的提交时间写下 .commit-time；比线上那一版旧的不部署，同一版、新的、线上没有记号档的照样部署', { skip: !hasPy && '没有 python3（设 PYTHON3 指到 Python 也可以）' }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'js-older-'));
  const repo = path.join(root, 'repo');
  const git = (env, ...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
  try {
    fs.mkdirSync(path.join(repo, 'server'), { recursive: true }); git({}, 'init', '-q');
    const commit = (body, when) => {
      fs.writeFileSync(path.join(repo, 'server/main.js'), body);
      const env = { GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when };
      git(env, 'add', '-A'); git(env, 'commit', '-q', '-m', body); return git({}, 'rev-parse', 'HEAD');
    };
    const code = unpackCode();
    const unpack = (sha) => {
      const d = path.join(root, 'rel-' + sha.slice(0, 8)); fs.mkdirSync(d);
      const gz = zlib.gzipSync(execFileSync('git', ['-C', repo, 'archive', '--format=tar', sha]));
      const r = spawnSync(PY, ['-c', code, d], { input: gz });
      assert.equal(r.status, 0, String(r.stderr));
      return d;
    };
    const oldC = commit('old', '2026-12-01T10:00:00Z'), newC = commit('new', '2026-12-01T11:00:00Z');
    const dOld = unpack(oldC), dNew = unpack(newC);
    assert.equal(fs.readFileSync(path.join(dOld, '.commit-time'), 'utf8').trim(), String(Date.parse('2026-12-01T10:00:00Z') / 1000), '记下的就是提交的时间');
    assert.equal(older(dOld, dNew), true, '旧的包比线上旧：不部署');
    assert.equal(older(dNew, dOld), false, '新的包：照样部署');
    assert.equal(older(dNew, dNew), false, '同一版重新部署：照样部署');
    const legacy = path.join(root, 'legacy'); fs.mkdirSync(path.join(legacy, 'server'), { recursive: true }); fs.writeFileSync(path.join(legacy, 'server/main.js'), 'x');
    assert.equal(older(dOld, legacy), false, '线上那一版没有 .commit-time（这个改动以前部署的）：不算旧');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
