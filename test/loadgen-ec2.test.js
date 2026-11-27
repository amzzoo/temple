import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';

// scripts/loadgen-ec2.sh（#182 评审）：用假的 aws / ssh 跑，记下它们被怎么叫，不碰真的机器
const SCRIPT = new URL('../scripts/loadgen-ec2.sh', import.meta.url).pathname;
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
  *stop-instances*) [ -f "$MOCK/stopfail" ] && exit 1; echo stopped > "$MOCK/state" ;;
  *wait*) ;;
esac
`, { mode: 0o755 });
  // 假的 ssh：sshfail 就连不上（255）；问 pgrep 就回 n=几个
  fs.writeFileSync(path.join(bin, 'ssh'), `#!/bin/bash
echo "ssh $*" >> "$MOCK/log"
[ -f "$MOCK/sshfail" ] && exit 255
case "$*" in *pgrep*) echo "n=$(cat "$MOCK/n" 2>/dev/null || echo 0)" ;; esac
exit 0
`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'state'), 'stopped\n');
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, MOCK: dir, LOADGEN_LOCK: path.join(dir, 'lock'), LOADGEN_KEY: path.join(dir, 'key'), LOADGEN_SSH_TRIES: '2', LOADGEN_SSH_GAP: '0' };
  const run = (args, extra = {}) => spawnSync('bash', [SCRIPT, ...args], { env: { ...env, ...extra }, encoding: 'utf8' });
  const log = () => (fs.existsSync(path.join(dir, 'log')) ? fs.readFileSync(path.join(dir, 'log'), 'utf8') : '');
  const set = (k, v) => (v === null ? fs.rmSync(path.join(dir, k), { force: true }) : fs.writeFileSync(path.join(dir, k), v));
  return { dir, env, run, log, set, state: () => fs.readFileSync(path.join(dir, 'state'), 'utf8').trim() };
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
