import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// scripts/loadgen-ec2.sh（#182 评审）：用假的 aws / ssh 跑，记下它们被怎么叫，不碰真的机器
const SCRIPT = fileURLToPath(new URL('../scripts/loadgen-ec2.sh', import.meta.url)).replace(/\\/g, '/'); // 不用 .pathname（Windows 上是 /C:/…）；bash 吃正斜线
const hasFlock = spawnSync('sh', ['-c', 'command -v flock']).status === 0;
const ID = 'i-01a7b05dbca858755';

function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loadgen-')), bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  // 假的 aws：状态放在 state 文件；每次被叫都记进 log
  fs.writeFileSync(path.join(bin, 'aws'), `#!/bin/bash
echo "aws $*" >> "$MOCK/log"
st=$(cat "$MOCK/state")
case "$*" in
  *describe-instances*State.Name*) echo "$st" ;;
  *describe-instances*PublicIpAddress*) echo 1.2.3.4 ;;
  *describe-instances*InstanceType*) echo c6a.xlarge ;;
  *start-instances*) echo running > "$MOCK/state" ;;
  *stop-instances*) [ -f "$MOCK/stopfail" ] && exit 1; echo stopped > "$MOCK/state"; rm -f "$MOCK/remoteheld" ;; # 停机：整批锁（背景的 sleep）跟着没了
  *wait*instance-stopped*) if [ -f "$MOCK/waitfail" ]; then exit 255; fi ;;
esac
`, { mode: 0o755 });
  // 假的 ssh：sshfail 就连不上（255）；问 pgrep 就回 n=几个
  fs.writeFileSync(path.join(bin, 'ssh'), `#!/bin/bash
echo "ssh $*" >> "$MOCK/log"
[ -f "$MOCK/sshfail" ] && exit 255
# lockfail：拿整批锁的那条 SSH 先失败几次（开机后 SSH 通了一下又断一阵）
if [[ "$*" == *remote-lock=ok* ]] && [ -s "$MOCK/lockfail" ] && [ "$(cat "$MOCK/lockfail")" -gt 0 ]; then echo $(( $(cat "$MOCK/lockfail") - 1 )) > "$MOCK/lockfail"; exit 255; fi
case "$*" in
  *pgrep*) echo "n=$(cat "$MOCK/n" 2>/dev/null || echo 0)" ;;
  *remote-lock=ok*) if [ -f "$MOCK/remotebusy" ]; then echo "remote-lock=busy other"; else echo remote-lock=ok; echo "$*" | grep -oE '[0-9a-f]{40}' | head -1 > "$MOCK/remoteheld"; fi ;;
  *remote-state*) if [ -f "$MOCK/remotebusy" ]; then echo "remote-state=held other"; elif [ -f "$MOCK/remoteheld" ]; then echo "remote-state=held $(cat "$MOCK/remoteheld")"; else echo remote-state=free; fi ;;
esac
exit 0
`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'state'), 'stopped\n');
  // GitHub 上的压测锁用本机的 bare 仓库代替（真的 git、真的 --force-with-lease 语义）
  const remote = path.join(dir, 'remote.git');
  spawnSync('git', ['init', '-q', '--bare', remote]);
  const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, MOCK: dir, LOADGEN_LOCK: path.join(dir, 'lock'), LOADGEN_KEY: path.join(dir, 'key'), LOADGEN_SSH_TRIES: '2', LOADGEN_SSH_GAP: '0',
    LOADGEN_LOCK_REMOTE: remote, LOADGEN_HELD: path.join(dir, 'held'), LOADGEN_OWNER: 'test' };
  const run = (args, extra = {}) => spawnSync('bash', [SCRIPT, ...args], { env: { ...env, ...extra }, encoding: 'utf8' });
  const log = () => (fs.existsSync(path.join(dir, 'log')) ? fs.readFileSync(path.join(dir, 'log'), 'utf8') : '');
  const set = (k, v) => (v === null ? fs.rmSync(path.join(dir, k), { force: true }) : fs.writeFileSync(path.join(dir, k), v));
  const lock = () => spawnSync('git', ['--git-dir', remote, 'rev-parse', '-q', '--verify', 'refs/heads/locks/loadtest'], { encoding: 'utf8' }).stdout.trim();
  // 别人拿着锁：在远端建一个别的提交
  const foreign = () => {
    const tree = spawnSync('git', ['--git-dir', remote, 'mktree'], { input: '', encoding: 'utf8' }).stdout.trim();
    const sha = spawnSync('git', ['--git-dir', remote, 'commit-tree', tree, '-m', 'other'], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'o', GIT_AUTHOR_EMAIL: 'o@x', GIT_COMMITTER_NAME: 'o', GIT_COMMITTER_EMAIL: 'o@x' } }).stdout.trim();
    spawnSync('git', ['--git-dir', remote, 'update-ref', 'refs/heads/locks/loadtest', sha]);
    return sha;
  };
  return { dir, env, run, log, set, lock, foreign, state: () => fs.readFileSync(path.join(dir, 'state'), 'utf8').trim() };
}

test('压测机开关：实例 ID 和区域写死，环境变量改不了（#182 评审 1）', { skip: !hasFlock }, () => {
  const s = sandbox(); s.set('state', 'running\n');
  assert.equal(s.run(['status'], { LOADGEN_ID: 'i-0000other', LOADGEN_REGION: 'us-east-1' }).status, 0);
  s.run(['down', '--force'], { LOADGEN_ID: 'i-0000other', LOADGEN_REGION: 'us-east-1' });
  const calls = s.log().split('\n').filter((l) => l.startsWith('aws '));
  assert.ok(calls.length >= 3);
  for (const l of calls) { assert.ok(l.includes(`--instance-ids ${ID}`) || l.includes(`--instance-id ${ID}`), l); assert.ok(l.includes('--region ap-southeast-1'), l); assert.ok(!l.includes('other') && !l.includes('us-east-1'), l); }
});

test('压测机开关：查不清楚有没有压测就不停；有压测不停；没有才停；--force 不管（#182 评审 2）', { skip: !hasFlock }, () => {
  const s = sandbox(); s.set('state', 'running\n');
  s.set('sshfail', ''); let r = s.run(['down']);
  assert.equal(r.status, 1); assert.match(r.stderr, /查不清楚/); assert.equal(s.state(), 'running', 'SSH 不通：不当成没有压测');
  s.set('sshfail', null); s.set('n', '3'); r = s.run(['down']);
  assert.equal(r.status, 1); assert.match(r.stderr, /3 个压测程序/); assert.equal(s.state(), 'running');
  s.set('n', '0'); r = s.run(['down']);
  assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'stopped');
  assert.ok(s.log().includes('[s]cripts/loadtest'), '检查用 [s]cripts 当样式，不会算到执行检查的 shell 自己');
  s.set('state', 'running\n'); s.set('sshfail', ''); r = s.run(['down', '--force']);
  assert.equal(r.status, 0); assert.equal(s.state(), 'stopped', '--force：照停');
  s.set('stopfail', ''); s.set('state', 'running\n'); r = s.run(['down', '--force']);
  assert.equal(r.status, 1, '停不下来如实报告'); assert.match(r.stderr, /stop-instances 失败/);
});

test('压测机开关：run 开机、跑、不论成功失败都停；停不下来退出码不是 0（#182 评审 4）', { skip: !hasFlock }, () => {
  const s = sandbox();
  let r = s.run(['run', 'bash', '-c', 'echo "ip=$GEN_IP" > "$MOCK/ran"']);
  assert.equal(r.status, 0, r.stderr); assert.equal(fs.readFileSync(path.join(s.dir, 'ran'), 'utf8').trim(), 'ip=1.2.3.4');
  assert.equal(s.state(), 'stopped'); assert.match(s.log(), /start-instances[\s\S]*stop-instances/);
  r = s.run(['run', 'bash', '-c', 'exit 3']);
  assert.equal(r.status, 3, '照命令的退出码'); assert.equal(s.state(), 'stopped');
  s.set('sshfail', ''); r = s.run(['run', 'true']);
  assert.equal(r.status, 1); assert.match(r.stderr, /没开起来/); assert.equal(s.state(), 'stopped', '开了机但 SSH 不通：也停');
  s.set('sshfail', null); s.set('stopfail', ''); r = s.run(['run', 'true']);
  assert.notEqual(r.status, 0, '命令成功但停不下来：不能回传 0'); assert.match(r.stderr, /没有停下来/);
});

test('压测机开关：run 被 TERM 打断也停机', { skip: !hasFlock }, async () => {
  const s = sandbox();
  const p = spawn('bash', [SCRIPT, 'run', 'bash', '-c', 'touch "$MOCK/started"; sleep 30'], { env: s.env });
  for (let i = 0; i < 100 && !fs.existsSync(path.join(s.dir, 'started')); i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(fs.existsSync(path.join(s.dir, 'started')));
  p.kill('SIGTERM');
  const t0 = Date.now(), code = await new Promise((r) => p.on('exit', (c) => r(c)));
  assert.equal(code, 130); assert.equal(s.state(), 'stopped');
  assert.ok(Date.now() - t0 < 5000, `马上停（${Date.now() - t0} ms），不等命令跑完`);
  spawnSync('pkill', ['-f', `${s.dir}/started`]);
});

test('压测机开关：同一时间只能有一批；手动 down 看到锁被拿着就不停（#182 评审 3）', { skip: !hasFlock }, async () => {
  const s = sandbox(); s.set('state', 'running\n');
  const holder = spawn('flock', [path.join(s.dir, 'lock'), 'sleep', '1.5']); // sleep 会继承锁：等它自己结束
  await new Promise((r) => setTimeout(r, 200));
  let r = s.run(['run', 'true']);
  assert.equal(r.status, 1); assert.match(r.stderr, /另一批/); assert.ok(!s.log().includes('start-instances') && !s.log().includes('stop-instances'), '没有开也没有关');
  r = s.run(['down']);
  assert.equal(r.status, 1); assert.match(r.stderr, /拿着锁/); assert.equal(s.state(), 'running');
  await new Promise((res) => holder.on('exit', res));
  r = s.run(['down']); assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'stopped', '锁放开以后照常');
});

test('压测机开关：已经开着、上面有别人的压测（没拿锁）：run 不接管、不跑、不停；查不清楚也一样（#182 复审）', { skip: !hasFlock }, () => {
  const s = sandbox(); s.set('state', 'running\n'); s.set('n', '2');
  let r = s.run(['run', 'bash', '-c', 'touch "$MOCK/ran"']);
  assert.equal(r.status, 1); assert.match(r.stderr, /2 个压测程序/);
  assert.ok(!fs.existsSync(path.join(s.dir, 'ran')), '命令没跑'); assert.ok(!s.log().includes('stop-instances'), '没有停'); assert.equal(s.state(), 'running');
  s.set('n', null); s.set('sshfail', ''); r = s.run(['run', 'true']);
  assert.equal(r.status, 1); assert.match(r.stderr, /查不清楚/); assert.ok(!s.log().includes('stop-instances')); assert.equal(s.state(), 'running');
  s.set('sshfail', null); s.set('state', 'pending\n'); r = s.run(['run', 'true']);
  assert.equal(r.status, 1); assert.match(r.stderr, /pending/); assert.ok(!s.log().includes('stop-instances') && !s.log().includes('start-instances'));
  s.set('state', 'running\n'); s.set('n', '0'); r = s.run(['run', 'bash', '-c', 'touch "$MOCK/ran"']);
  assert.equal(r.status, 0, r.stderr); assert.ok(fs.existsSync(path.join(s.dir, 'ran'))); assert.equal(s.state(), 'stopped', '开着但没人用：接管，跑完照样停');
});

test('压测机开关：单独 up 也用同一把锁（#182 复审）', { skip: !hasFlock }, async () => {
  const s = sandbox();
  const holder = spawn('flock', [path.join(s.dir, 'lock'), 'sleep', '1.5']);
  await new Promise((r) => setTimeout(r, 200));
  let r = s.run(['up']);
  assert.equal(r.status, 1); assert.match(r.stderr, /拿着锁/); assert.ok(!s.log().includes('start-instances'), '没有开机');
  await new Promise((res) => holder.on('exit', res));
  r = s.run(['up']); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), '1.2.3.4'); assert.equal(s.state(), 'running');
});

// ---------- 压测锁（#168，维护者批准的双锁方案） ----------
const W = (ms) => new Promise((r) => setTimeout(r, ms));

test('压测锁：run 跑的时候锁在远端、内容是这批的（不含密钥）；停了机才放；GEN_IP 和锁的 SHA 交给命令', { skip: !hasFlock }, () => {
  const s = sandbox();
  const r = s.run(['run', 'bash', '-c', 'echo "$LOADGEN_LOCK_SHA" > "$MOCK/sha"; git --git-dir="$LOADGEN_LOCK_REMOTE" show "$LOADGEN_LOCK_SHA:lock.json" > "$MOCK/json"; test -f "$MOCK/remoteheld" && touch "$MOCK/rh"'], { LOADGEN_PURPOSE: '第二十次' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(s.dir, 'sha'), 'utf8'), /^[0-9a-f]{40}\n$/);
  const j = JSON.parse(fs.readFileSync(path.join(s.dir, 'json'), 'utf8'));
  assert.equal(j.owner, 'test'); assert.equal(j.purpose, '第二十次'); assert.equal(j.instance, ID); assert.ok(j.batch && j.start);
  assert.ok(fs.existsSync(path.join(s.dir, 'rh')), '命令跑的时候压测机上的整批锁拿着');
  assert.equal(s.lock(), '', '跑完、停机以后放掉'); assert.equal(s.state(), 'stopped');
  assert.ok(!fs.existsSync(path.join(s.dir, 'remoteheld')), '压测机上的整批锁随停机没了');
});

test('压测锁：别人拿着就不开机、不跑、不停，也不动别人的锁', { skip: !hasFlock }, () => {
  const s = sandbox(); const other = s.foreign();
  let r = s.run(['run', 'bash', '-c', 'touch "$MOCK/ran"']);
  assert.equal(r.status, 1); assert.match(r.stderr, /已经有人拿着/);
  assert.ok(!fs.existsSync(path.join(s.dir, 'ran'))); assert.ok(!s.log().includes('start-instances') && !s.log().includes('stop-instances'));
  assert.equal(s.lock(), other);
  s.set('state', 'running\n');
  r = s.run(['down', '--force']); assert.equal(r.status, 1, '--force 也要锁'); assert.equal(s.state(), 'running'); assert.equal(s.lock(), other);
  r = s.run(['up']); assert.equal(r.status, 1); assert.ok(!s.log().includes('start-instances'));
});

test('压测锁：两边同时 run（不同的工作机锁），只有一批开机', { skip: !hasFlock }, async () => {
  const s = sandbox();
  const go = (n) => new Promise((res) => {
    const p = spawn('bash', [SCRIPT, 'run', 'bash', '-c', `touch "$MOCK/ran${n}"; sleep 1`], { env: { ...s.env, LOADGEN_LOCK: path.join(s.dir, `lock${n}`) } });
    let err = ''; p.stderr.on('data', (d) => (err += d)); p.on('exit', (c) => res({ c, err }));
  });
  const rs = await Promise.all([go(1), go(2), go(3)]);
  assert.equal(rs.filter((x) => x.c === 0).length, 1, rs.map((x) => x.err).join('\n'));
  assert.equal(['ran1', 'ran2', 'ran3'].filter((f) => fs.existsSync(path.join(s.dir, f))).length, 1);
  assert.equal(s.log().split('\n').filter((l) => l.includes('start-instances')).length, 1);
  assert.equal(s.lock(), ''); assert.equal(s.state(), 'stopped');
});

test('压测锁：停不下来就留着锁；unlock 要 SHA 对、机器真的停了', { skip: !hasFlock }, () => {
  const s = sandbox(); s.set('stopfail', '');
  let r = s.run(['run', 'true']);
  assert.notEqual(r.status, 0); assert.match(r.stderr, /压测锁留着/);
  const sha = s.lock(); assert.match(sha, /^[0-9a-f]{40}$/); assert.equal(s.state(), 'running');
  r = s.run(['run', 'true']); assert.equal(r.status, 1, '留着的锁挡住下一批'); assert.match(r.stderr, /已经有人拿着/);
  r = s.run(['unlock', sha]); assert.equal(r.status, 1); assert.match(r.stderr, /不是 stopped/); assert.equal(s.lock(), sha);
  s.set('stopfail', null); s.set('state', 'stopped\n');
  r = s.run(['unlock', 'f'.repeat(40)]); assert.equal(r.status, 1, 'SHA 不对不放'); assert.equal(s.lock(), sha);
  r = s.run(['unlock', 'nope']); assert.equal(r.status, 2);
  r = s.run(['unlock', sha]); assert.equal(r.status, 0, r.stderr); assert.equal(s.lock(), '');
  r = s.run(['run', 'true']); assert.equal(r.status, 0, r.stderr);
});

test('压测锁：远端连不上（结果不确定）就不开机', { skip: !hasFlock }, () => {
  const s = sandbox();
  const r = s.run(['run', 'bash', '-c', 'touch "$MOCK/ran"'], { LOADGEN_LOCK_REMOTE: path.join(s.dir, 'no-such.git') });
  assert.equal(r.status, 1); assert.match(r.stderr, /不确定|拿不到/);
  assert.ok(!fs.existsSync(path.join(s.dir, 'ran'))); assert.ok(!s.log().includes('aws ec2 start-instances') && !s.log().includes('stop-instances'));
});

test('压测锁：ref 只能是 locks/loadtest 或测试用的 locks/loadtest-test…', () => {
  const s = sandbox();
  for (const ref of ['refs/heads/main', 'refs/heads/locks/other', 'refs/tags/x']) assert.equal(s.run(['status'], { LOADGEN_LOCK_REF: ref }).status, 2, ref);
  assert.equal(s.run(['status'], { LOADGEN_LOCK_REF: 'refs/heads/locks/loadtest-test-1' }).status, 0);
});

test('压测锁：up 拿着锁不放，down 停机后才放；没拿锁的 down 照样要先拿到锁', { skip: !hasFlock }, () => {
  const s = sandbox();
  let r = s.run(['up']); assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'running');
  const sha = s.lock(); assert.match(sha, /^[0-9a-f]{40}$/, 'up 之后锁还拿着');
  r = s.run(['run', 'true'], { LOADGEN_LOCK: path.join(s.dir, 'lock-b'), LOADGEN_HELD: path.join(s.dir, 'held-b') });
  assert.equal(r.status, 1, '别的机器这时候不能跑'); assert.equal(s.state(), 'running');
  r = s.run(['down']); assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'stopped'); assert.equal(s.lock(), '');
  s.set('state', 'running\n'); s.set('n', '2');
  r = s.run(['down']); assert.equal(r.status, 1); assert.equal(s.lock(), '', '没停：这次拿的锁放回去'); assert.equal(s.state(), 'running');
});

test('压测锁：接管开着的机器、上面有别的批次拿着整批锁：不跑、不停，放回压测锁', { skip: !hasFlock }, () => {
  const s = sandbox(); s.set('state', 'running\n'); s.set('remotebusy', '');
  const r = s.run(['run', 'bash', '-c', 'touch "$MOCK/ran"']);
  assert.equal(r.status, 1); assert.match(r.stderr, /别的批次/);
  assert.ok(!fs.existsSync(path.join(s.dir, 'ran'))); assert.ok(!s.log().includes('stop-instances')); assert.equal(s.state(), 'running'); assert.equal(s.lock(), '');
});

test('压测锁：两个回合之间（没有压测程序）、整批锁被别的批次拿着：down、down --force 都不停（#224 评审 P1）', { skip: !hasFlock }, () => {
  const s = sandbox(); s.set('state', 'running\n'); s.set('remotebusy', ''); s.set('n', '0');
  for (const args of [['down'], ['down', '--force']]) {
    const r = s.run(args);
    assert.equal(r.status, 1, args.join(' ')); assert.match(r.stderr, /别的批次/);
    assert.equal(s.state(), 'running'); assert.ok(!s.log().includes('stop-instances')); assert.equal(s.lock(), '', '这次才拿的锁、没有动手：放回去');
  }
  // 整批锁查不到（SSH 不通）：down 不停；--force 照停（run 的清理要能关自己开的机器）
  s.set('remotebusy', null); s.set('sshfail', '');
  let r = s.run(['down']); assert.equal(r.status, 1); assert.match(r.stderr, /查不清楚/); assert.equal(s.state(), 'running');
  r = s.run(['down', '--force']); assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'stopped');
});

test('压测锁：up 也拿压测机上的整批锁，自己的 down 认得；开着的机器上有别的批次就不接管、放回压测锁（#224 评审 P1）', { skip: !hasFlock }, () => {
  const s = sandbox();
  let r = s.run(['up']); assert.equal(r.status, 0, r.stderr);
  const sha = s.lock(); assert.equal(fs.readFileSync(path.join(s.dir, 'remoteheld'), 'utf8').trim(), sha, '整批锁的 owner 是这把压测锁');
  r = s.run(['down']); assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'stopped'); assert.equal(s.lock(), '');
  s.set('state', 'running\n'); s.set('remotebusy', '');
  r = s.run(['up']); assert.equal(r.status, 1); assert.match(r.stderr, /不接管/); assert.equal(s.lock(), ''); assert.equal(s.state(), 'running');
  assert.ok(!fs.existsSync(path.join(s.dir, 'held')), '没拿到就不记');
});

test('压测锁：down 发了停机却没确认（stop-instances 失败、等不到 stopped）：锁留着，下一次 down 接着用（#224 评审 P2）', { skip: !hasFlock }, () => {
  for (const fail of ['stopfail', 'waitfail']) {
    const s = sandbox(); s.set('state', 'running\n'); s.set(fail, '');
    let r = s.run(['down']);
    assert.equal(r.status, 1, fail); assert.match(r.stderr, /停机没有确认/);
    const sha = s.lock(); assert.match(sha, /^[0-9a-f]{40}$/, `${fail}：锁留着`);
    assert.equal(fs.readFileSync(path.join(s.dir, 'held'), 'utf8').trim(), sha, '记下来');
    r = s.run(['run', 'true'], { LOADGEN_LOCK: path.join(s.dir, 'lock-b'), LOADGEN_HELD: path.join(s.dir, 'held-b') });
    assert.equal(r.status, 1, '下一批不能接管'); assert.match(r.stderr, /已经有人拿着/);
    s.set(fail, null); if (fail === 'waitfail') s.set('state', 'running\n');
    r = s.run(['down']); assert.equal(r.status, 0, r.stderr); assert.equal(s.state(), 'stopped'); assert.equal(s.lock(), '', '用同一把锁停好、放掉');
  }
});

test('整批锁：开机后拿锁的 SSH 断一下就照 TRIES 再试；一直不通才不跑、照样停机（第三十五次）', { skip: !hasFlock }, () => {
  const s = sandbox();
  s.set('lockfail', '2');
  let r = s.run(['run', 'bash', '-c', 'touch "$MOCK/ran"'], { LOADGEN_SSH_TRIES: '3' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /SSH 第 1 次失败/); assert.match(r.stderr, /SSH 第 2 次失败/);
  assert.ok(fs.existsSync(`${s.dir}/ran`), '第三次拿到锁，这批照跑');
  assert.equal(s.state(), 'stopped');
  const s2 = sandbox(); s2.set('lockfail', '5');
  r = s2.run(['run', 'bash', '-c', 'touch "$MOCK/ran"'], { LOADGEN_SSH_TRIES: '3' });
  assert.equal(r.status, 1); assert.match(r.stderr, /整批锁：SSH 失败/); assert.match(r.stderr, /这批不跑/);
  assert.ok(!fs.existsSync(`${s2.dir}/ran`)); assert.equal(s2.state(), 'stopped', '这批开的机器照样停');
});
