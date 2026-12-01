import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// 部署脚本的故障注入（#342 ChatGPT 审计）：照原样跑 deploy/jingshan-deploy.sh，只把 /opt/jingshan 换成临时目录，
// sudo / systemctl / curl / npm 换成模拟的（照一个状态档模拟「服务在跑哪一版」）。要 bash、flock、python3、GNU 工具：Linux CI 上跑，缺了就跳过
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const has = (c) => spawnSync('bash', ['-c', `command -v ${c} >/dev/null && ${c} --version >/dev/null 2>&1`]).status === 0;
const ok = process.platform === 'linux' && has('flock') && has('python3');
const script = fs.readFileSync(fileURLToPath(new URL('../deploy/jingshan-deploy.sh', import.meta.url)), 'utf8');

function world() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'js-deployfault-'));
  const base = path.join(root, 'opt'), bin = path.join(root, 'bin'), st = path.join(root, 'state');
  for (const d of [base + '/releases', bin, st]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(root, 'deploy.sh'), script.replaceAll('/opt/jingshan', base));
  const w = (f, s) => { fs.writeFileSync(path.join(bin, f), '#!/bin/bash\n' + s); fs.chmodSync(path.join(bin, f), 0o755); };
  // 服务：state/running = 在跑的发布目录名（空 = 没在跑）。restart：照 state/mode 决定成败
  w('systemctl', `S=${st}
case "$1" in
  restart) mode=$(cat $S/mode 2>/dev/null)
    cur=$(basename "$(readlink -e ${base}/current)")
    if [ "$mode" = fail-once ]; then echo stop > $S/mode; : > $S/running; exit 1; fi   # 第一次：停掉旧的、新的起不来
    if [ "$mode" = wrong ]; then echo 20990101-000000-WRONGx > $S/running; exit 0; fi  # 起来了，却是别的版本
    echo "$cur" > $S/running; echo restart >> $S/log; exit 0;;
  is-active) [ -s $S/running ];;
esac`);
  w('sudo', `[ "$1" = -n ] && shift; shift; exec systemctl "$@"`); // sudo -n /usr/bin/systemctl … → 模拟的 systemctl
  w('curl', `[ -s ${st}/running ] || exit 7; printf '{"ok":true,"release":"%s"}' "$(cat ${st}/running)"`);
  w('npm', 'exit 0');
  w('sleep', 'exit 0'); // 健康检查的等待不用真的等
  return { root, base, bin, st };
}
function pack(root, name, files) {
  const d = path.join(root, 'src-' + name);
  for (const [f, b] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), b); }
  const out = path.join(root, name + '.tgz');
  execFileSync('tar', ['-czf', out, '-C', d, '.']);
  return out;
}
function deploy(W, tgz) {
  const r = spawnSync('bash', [path.join(W.root, 'deploy.sh')], { input: fs.readFileSync(tgz), env: { ...process.env, PATH: `${W.bin}:${process.env.PATH}` }, encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}
const running = (W) => fs.readFileSync(path.join(W.st, 'running'), 'utf8').trim();
const current = (W) => path.basename(fs.realpathSync(path.join(W.base, 'current')));
// #347 起部署会跑 scripts/build-static.mjs：这里放一个只产生 static/PREFIX 和空目录的替身（这个测试只管重启和回滚）
const fakeBuild = "import fs from 'node:fs'; const d = process.argv[2], p = '0123456789abcdef';"
  + " for (const x of ['static/r/' + p, 'static/live']) fs.mkdirSync(d + '/' + x, { recursive: true });"
  + " fs.writeFileSync(d + '/static/PREFIX', p);";
const base = { 'server/main.js': 'v1', 'shared/rules.js': 'r', 'public/app.js': 'a', 'package.json': '{}', 'scripts/build-static.mjs': fakeBuild };

function first(W) { // 先成功部署一版、服务在跑它
  const r = deploy(W, pack(W.root, 'v1', base));
  assert.equal(r.code, 0, r.out);
  assert.equal(running(W), current(W));
  return current(W);
}

test('#342 重启失败（旧进程已经停了）：回滚要重启回旧版，不能只换 current', { skip: !ok && '要 Linux、flock、python3' }, () => {
  const W = world();
  try {
    const v1 = first(W);
    fs.writeFileSync(path.join(W.st, 'mode'), 'fail-once');
    const r = deploy(W, pack(W.root, 'v2', { ...base, 'server/main.js': 'v2' }));
    assert.notEqual(r.code, 0, '部署要判失败');
    assert.equal(current(W), v1, 'current 换回旧版');
    assert.equal(running(W), v1, '旧服务要重新起来（原来的程序只换 current，服务停着）');
    assert.match(r.out, /旧版本已恢复/);
  } finally { fs.rmSync(W.root, { recursive: true, force: true }); }
});

test('#342 重启后健康的却是别的版本：不算成功、回滚', { skip: !ok && '要 Linux、flock、python3' }, () => {
  const W = world();
  try {
    const v1 = first(W);
    fs.writeFileSync(path.join(W.st, 'mode'), 'wrong');
    const r = deploy(W, pack(W.root, 'v2', { ...base, 'server/main.js': 'v2' }));
    assert.notEqual(r.code, 0, r.out);
    assert.match(r.out, /不是 \d{8}-\d{6}-/);
    assert.equal(current(W), v1);
  } finally { fs.rmSync(W.root, { recursive: true, force: true }); }
});

test('#342 只改了脚本、测试：不重启，进程还是原来那一版；它的目录清理时留着', { skip: !ok && '要 Linux、flock、python3' }, () => {
  const W = world();
  try {
    const v1 = first(W);
    const restarts = () => fs.readFileSync(path.join(W.st, 'log'), 'utf8').split('\n').filter(Boolean).length;
    const n0 = restarts();
    for (let i = 0; i < 4; i++) { // 连续几次只改脚本的部署：一次都不重启，进程那一版一直留着
      const r = deploy(W, pack(W.root, 's' + i, { ...base, 'scripts/x.sh': String(i) }));
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /不重启/);
    }
    assert.equal(restarts(), n0);
    assert.equal(running(W), v1);
    assert.ok(fs.existsSync(path.join(W.base, 'releases', v1)), '进程在跑的那一版没有被清掉');
    assert.notEqual(current(W), v1);
  } finally { fs.rmSync(W.root, { recursive: true, force: true }); }
});
