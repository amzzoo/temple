// #444 实验的 hook（scripts/wake/）：待办怎么算、额度恢复时间、Stop 拦截、新旧 idle-rewake 去重
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';

delete process.env.CLAUDE_JOB_DIR; // 在后台会话里跑测试时，别让子程序读到这个会话自己的 job 状态
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'wake');
const load = () => import(pathToFileURL(path.join(W, 'todo.mjs')).href);

test('待办：空行、# 注解、"等：" 开头的不算', async () => {
  const { actionable } = await load();
  assert.deepStrictEqual(actionable('a\n\n  # 卡住：x\n等：CI #12\n等:作者改\nb\r\n'), ['a', 'b']);
  assert.deepStrictEqual(actionable(''), []);
  assert.deepStrictEqual(actionable('等待 CI 不是"等："开头，算'), ['等待 CI 不是"等："开头，算']);
  // Issue 编号开头的是任务（#444 踩到的坑），# 后面不是数字的才是注解
  assert.deepStrictEqual(actionable('#444 实测验收\n#注解\n# 444 也是注解\n等：#12 CI'), ['#444 实测验收']);
});

test('额度恢复时间：照提示里的时区找下一个那一刻；读不到回 null', async () => {
  const { resetAt } = await load();
  const now = Date.parse('2026-12-01T12:33:46Z'); // 新加坡 20:33
  assert.strictEqual(new Date(resetAt("You've hit your 5-hour limit · resets 10:40pm (Asia/Singapore)", now)).toISOString(), '2026-12-01T14:40:00.000Z');
  assert.strictEqual(new Date(resetAt('resets 2am (Asia/Singapore)', now)).toISOString(), '2026-12-01T18:00:00.000Z');
  assert.strictEqual(new Date(resetAt('resets 12:05am (UTC)', now)).toISOString(), '2026-12-02T00:05:00.000Z');
  assert.strictEqual(resetAt('server error', now), null);
  assert.strictEqual(resetAt('resets 10pm (Not/AZone)', now), null);
});

// 等记录里出现 re。机器忙时一个子进程光启动就要几秒：只要记录还在往下写就接着等，15 秒没有动静才算卡住，最多 60 秒
async function waitLog(logf, re) {
  const t0 = Date.now(); let seen = '', moved = t0;
  for (;;) {
    const text = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '', now = Date.now();
    if (re.test(text)) return text;
    if (text !== seen) { seen = text; moved = now; }
    if (now - moved > 15000 || now - t0 > 60000) assert.fail(`等不到 ${re}：\n${text || '(没有 log)'}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const exited = (p) => new Promise((r) => (p.exitCode !== null ? r(p.exitCode) : p.on('exit', r)));
// 分离出去的程序（不是我们的子进程）自己退出了没有
async function gone(pid) { for (let i = 0; i < 600; i++) { try { process.kill(pid, 0); } catch { return; } await new Promise((r) => setTimeout(r, 50)); } assert.fail(`${pid} 一直没有退出`); }

function tmpTodo(text) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wake-'));
  const f = path.join(d, 'todo.txt');
  fs.writeFileSync(f, text);
  return { d, f };
}
const guard = (f, input = {}) => spawnSync(process.execPath, [path.join(W, 'stop-guard.mjs'), f], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, GUARD_MAX: '2' } });

test('Stop 拦截：有能做的待办就 block；只有在等的就放行；同一份拦满就放行', () => {
  const { d, f } = tmpTodo('等：CI\n');
  assert.strictEqual(guard(f).stdout, '');
  fs.writeFileSync(f, '做 A\n等：CI\n');
  const r = JSON.parse(guard(f).stdout);
  assert.strictEqual(r.decision, 'block');
  assert.match(r.reason, /1 件/);
  assert.match(r.reason, /等：/);
  assert.strictEqual(JSON.parse(guard(f).stdout).decision, 'block');
  assert.strictEqual(guard(f).stdout, ''); // 第 3 次：同一份已拦 2 次，放行
  assert.match(fs.readFileSync(path.join(d, 'guard.log'), 'utf8'), /allow stop/);
  fs.writeFileSync(f, '做 B\n'); // 待办变了，重新算
  assert.strictEqual(JSON.parse(guard(f).stdout).decision, 'block');
});

test('idle-rewake：新挂上的一个接手，旧的自己退出；没有待办不叫', async () => {
  const { d, f } = tmpTodo('');
  const run = () => {
    const p = spawn(process.execPath, [path.join(W, 'idle-rewake.mjs'), f], { env: { ...process.env, IDLE_MS: '1000', TICK_MS: '100' } });
    p.stdin.end(JSON.stringify({ hook_event_name: 'Stop' }));
    return new Promise((res) => p.on('exit', (code) => res(code)));
  };
  const first = run();
  await waitLog(path.join(d, 'rewake.log'), /armed/); // 第一个真的挂上了才挂第二个，不然谁新谁旧说不准
  const second = run();
  assert.strictEqual(await first, 0); // 被接手
  fs.writeFileSync(f, '做 A\n');
  assert.strictEqual(await second, 2); // 有待办、闲满 1 秒：叫醒
  const logText = fs.readFileSync(path.join(d, 'rewake.log'), 'utf8');
  assert.match(logText, /superseded/);
  assert.match(logText, /rewake .*1 件/);
});

// ---- 用户级安装、按 job ID 隔离（#444：维护者 03:42 UTC 要求）
const loadR = () => import(pathToFileURL(path.join(W, 'resolve.mjs')).href);
const loadI = () => import(pathToFileURL(path.join(W, 'install.mjs')).href);

function fakeHome(jobs = {}) {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'wakehome-'));
  const todo = path.join(h, 'todo.txt');
  fs.writeFileSync(todo, '');
  fs.mkdirSync(path.join(h, 'wake'), { recursive: true });
  fs.writeFileSync(path.join(h, 'wake', 'config.json'), JSON.stringify({ jobs: Object.fromEntries(Object.entries(jobs).map(([j, o]) => [j, { todo, ...o }])) }));
  fs.mkdirSync(path.join(h, 'jobs'), { recursive: true });
  return { h, todo, env: { ...process.env, WAKE_HOME: path.join(h, 'wake'), WAKE_JOBS_DIR: path.join(h, 'jobs') } };
}
const setJob = (h, job, state) => { fs.mkdirSync(path.join(h, 'jobs', job), { recursive: true }); fs.writeFileSync(path.join(h, 'jobs', job, 'state.json'), JSON.stringify(state)); };

test('resolve：照 job ID 找登记的待办档；没登记、暂停的不管；没有 CLAUDE_JOB_DIR 就照 sessionId 反查', async () => {
  const { resolve, jobId } = await loadR();
  const { h, todo, env } = fakeHome({ c57b1269: {} });
  const saved = process.env.WAKE_HOME; process.env.WAKE_HOME = env.WAKE_HOME;
  try {
    const r = resolve({}, undefined, { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', 'c57b1269') });
    assert.strictEqual(r.job, 'c57b1269');
    assert.strictEqual(r.todo, todo);
    assert.strictEqual(resolve({}, undefined, { ...env, CLAUDE_JOB_DIR: '/x/aa8ed493' }), null);
    fs.writeFileSync(path.join(r.dir, 'pause'), '');
    assert.strictEqual(resolve({}, undefined, { ...env, CLAUDE_JOB_DIR: '/x/c57b1269' }), null);
    setJob(h, 'c57b1269', { sessionId: 'new-after-clear' });
    const noJobDir = { ...env }; delete noJobDir.CLAUDE_JOB_DIR;
    assert.strictEqual(jobId({ session_id: 'new-after-clear' }, noJobDir), 'c57b1269');
  } finally { if (saved === undefined) delete process.env.WAKE_HOME; else process.env.WAKE_HOME = saved; }
});

test('wakeBlock：在做事、压缩震荡不叫；done、停下来问人、额度挡住可以叫', async () => {
  const { wakeBlock } = await load();
  assert.strictEqual(wakeBlock(null), null);
  assert.strictEqual(wakeBlock({ state: 'working', tempo: 'active' }), 'busy');
  assert.strictEqual(wakeBlock({ state: 'blocked', tempo: 'active', detail: 'Autocompact is thrashing: the context refilled' }), 'thrashing');
  assert.strictEqual(wakeBlock({ state: 'done', tempo: 'idle' }), null);
  assert.strictEqual(wakeBlock({ state: 'blocked', tempo: 'idle', detail: '颜色选红还是蓝？' }), null);
});

test('安装：合并进 settings、别人的 hook 不动、装两次不重复；撤销只拿掉自己的', async () => {
  const { merge, strip } = await loadI();
  const other = { type: 'command', command: 'echo mine' };
  const s0 = { theme: 'dark', hooks: { Stop: [{ hooks: [other] }] } };
  const s1 = merge(merge(s0, 'C:/Users/U/.claude/wake/bin'), 'C:/Users/U/.claude/wake/bin');
  assert.strictEqual(s1.theme, 'dark');
  assert.strictEqual(s1.hooks.Stop.length, 3); // 别人的、叫醒、自动清（#446）
  assert.deepStrictEqual(s1.hooks.Stop[0].hooks, [other]);
  assert.strictEqual(s1.hooks.Stop[1].hooks.filter((h) => h.asyncRewake).length, 1);
  assert.match(s1.hooks.Stop[2].hooks[0].command, /auto-clear\.mjs/);
  assert.strictEqual(s1.hooks.StopFailure[0].hooks[0].asyncRewake, true);
  assert.deepStrictEqual(s1.hooks.SessionStart.map((g) => g.matcher), ['clear']); // 只在清空后叫，开机、resume 不叫
  assert.strictEqual(s1.hooks.SessionStart[0].hooks[0].asyncRewake, true);
  assert.deepStrictEqual(strip(s1), s0);
  assert.deepStrictEqual(strip({ theme: 'x' }), { theme: 'x' });
});

test('端到端：没登记的窗口 Stop hook 什么都不做；登记了、有待办就拦', () => {
  const { h, todo, env } = fakeHome({ c57b1269: {} });
  fs.writeFileSync(todo, '做 A\n');
  const run = (job) => spawnSync(process.execPath, [path.join(W, 'stop-guard.mjs')], { input: '{}', encoding: 'utf8', env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', job) } });
  assert.strictEqual(run('aa8ed493').stdout, '');
  assert.strictEqual(JSON.parse(run('c57b1269').stdout).decision, 'block');
});

test('端到端：压缩震荡时不叫醒，状态恢复后才叫', async () => {
  const { h, todo, env } = fakeHome({ c57b1269: { idleMs: 300 } });
  fs.writeFileSync(todo, '做 A\n');
  setJob(h, 'c57b1269', { state: 'blocked', tempo: 'active', detail: 'Autocompact is thrashing: x' });
  const p = spawn(process.execPath, [path.join(W, 'idle-rewake.mjs')], { env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', 'c57b1269'), TICK_MS: '100', WAKE_ASSUME_ALIVE: '1' } });
  p.stdin.end(JSON.stringify({ hook_event_name: 'Stop' }));
  const logf = path.join(h, 'wake', 'state', 'c57b1269', 'rewake.log');
  await waitLog(logf, /hold .*thrashing/); // 看到震荡了，才开始算「没叫」
  await new Promise((r) => setTimeout(r, 1200)); // 证明没发生只能真的等：闲满要的 300 ms 的四倍
  assert.strictEqual(p.exitCode, null); // 还在等，没叫
  setJob(h, 'c57b1269', { state: 'done', tempo: 'idle' });
  assert.strictEqual(await exited(p), 2);
  assert.match(fs.readFileSync(logf, 'utf8'), /hold .*thrashing[\s\S]*rewake/);
});

test('端到端：会话进程被收回（闲满 60 分钟）就用 claude --resume <会话 ID> --bg 在原 ID 上叫回来', async () => {
  const { h, todo, env } = fakeHome({ c57b1269: { idleMs: 200 } });
  fs.writeFileSync(todo, '做 A\n');
  setJob(h, 'c57b1269', { state: 'done', tempo: 'idle', sessionId: 'sess-after-clear' });
  const calls = path.join(h, 'calls.txt');
  const fake = path.join(h, 'fake-claude.mjs');
  fs.writeFileSync(fake, `import fs from 'node:fs';
const a = process.argv.slice(2);
if (a[0] === 'agents') process.stdout.write(JSON.stringify([{ id: 'c57b1269', state: 'done' }])); // 列得到、没有 pid = 进程不在
else fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(a) + '\\n');`);
  const p = spawn(process.execPath, [path.join(W, 'idle-rewake.mjs')], {
    env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', 'c57b1269'), TICK_MS: '100', WAKE_CLAUDE_CMD: JSON.stringify([process.execPath, fake]) },
  });
  p.stdin.end(JSON.stringify({ hook_event_name: 'Stop', session_id: 'sess-old', cwd: h }));
  const code = await new Promise((r) => p.on('exit', r));
  assert.strictEqual(code, 0); // 不是 exit 2：会话已经不在，改用 resume
  const a = JSON.parse((await waitLog(calls, /\n/)).trim()); // 假 claude 是分离的，忙时比 hook 晚写完
  assert.deepStrictEqual(a.slice(0, 3), ['--resume', 'sess-after-clear', '--bg']); // 用 job 现在的会话 ID（清空后会变）
  assert.match(a[3], /还有 1 件任务/);
  assert.match(fs.readFileSync(path.join(h, 'wake', 'state', 'c57b1269', 'rewake.log'), 'utf8'), /resume .*process gone/);
});

// #444 7343090743：等满 MAX_MS（正式是 23 小时）不能就此没人管。这里缩短成 400 ms 做确定性回归；真的 23 小时长测另记
for (const alive of [false, true]) {
  test(`端到端：等满 MAX_MS 交给接班的；之后进来待办，${alive ? '会话进程还在就不 resume，pause 后接班的退出' : '进程不在了由接班的 resume'}`, async () => {
    const { h, todo, env } = fakeHome({ c57b1269: { idleMs: 200 } });
    setJob(h, 'c57b1269', { state: 'done', tempo: 'idle', sessionId: 'sess-1' });
    const calls = path.join(h, 'calls.txt');
    const fake = path.join(h, 'fake-claude.mjs');
    fs.writeFileSync(fake, `import fs from 'node:fs';
const a = process.argv.slice(2);
if (a[0] === 'agents') process.stdout.write(JSON.stringify([{ id: 'c57b1269', state: 'done'${alive ? `, pid: ${process.pid}` : ''} }]));
else fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(a) + '\\n');`);
    const p = spawn(process.execPath, [path.join(W, 'idle-rewake.mjs')], {
      env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', 'c57b1269'), TICK_MS: '100', MAX_MS: '400', RECHECK_MS: '100', WAKE_CLAUDE_CMD: JSON.stringify([process.execPath, fake]) },
    });
    p.stdin.end(JSON.stringify({ hook_event_name: 'Stop', session_id: 'sess-1', cwd: h }));
    const logf = path.join(h, 'wake', 'state', 'c57b1269', 'rewake.log');
    assert.strictEqual(await new Promise((r) => p.on('exit', r)), 0); // 待办空着：到期交班、自己退出
    await waitLog(logf, /max wait, handoff[\s\S]*armed \S+ relay/);
    fs.writeFileSync(todo, '做 A\n'); // 23 小时以后才进来的待办
    if (!alive) {
      const relay = /resume (\d+)-.*process gone/.exec(await waitLog(logf, /resume .*process gone/))[1];
      const a = JSON.parse((await waitLog(calls, /\n/)).trim()); // log 先写，假 claude 稍后才记下参数
      assert.deepStrictEqual(a.slice(0, 3), ['--resume', 'sess-1', '--bg']);
      assert.match(a[3], /还有 1 件任务/);
      await gone(Number(relay)); // resume 之后接班的自己退出
      assert.strictEqual(fs.readFileSync(calls, 'utf8').trim().split('\n').length, 1, '只叫回来一次');
    } else {
      await waitLog(logf, /relay \S+: session process alive/);
      assert.ok(!fs.existsSync(calls), '进程还在：不能 resume，免得叫出副本');
      fs.writeFileSync(path.join(h, 'wake', 'state', 'c57b1269', 'pause'), ''); // 接班的看到 pause 就退出；正好在两个接班的中间放，也要记一笔
      const end = /paused\/removed.* (\d+)(-\d+)?\n/.exec(await waitLog(logf, /paused\/removed.*\n/));
      await gone(Number(end[1])); assert.ok(!fs.existsSync(calls), '停了以后也不能 resume');
    }
  });
}

for (const how of ['pause', 'remove']) test(`接班的还没挂上就${how === 'pause' ? '放了 pause' : '取消登记'}：不挂、不叫，记录里看得出是停了`, () => {
  const { h, todo, env } = fakeHome({ c57b1269: { idleMs: 0 } }), dir = path.join(h, 'wake', 'state', 'c57b1269'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(todo, '做 A\n'); const input = path.join(dir, 'rewake.input.json'); fs.writeFileSync(input, JSON.stringify({ hook_event_name: 'Stop', session_id: 's' }));
  if (how === 'pause') fs.writeFileSync(path.join(dir, 'pause'), ''); else fs.writeFileSync(path.join(h, 'wake', 'config.json'), '{"jobs":{}}');
  const r = spawnSync(process.execPath, [path.join(W, 'idle-rewake.mjs')], { env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', 'c57b1269'), WAKE_HANDOFF_INPUT: input, TICK_MS: '10' }, encoding: 'utf8' });
  assert.strictEqual(r.status, 0); assert.match(fs.readFileSync(path.join(dir, 'rewake.log'), 'utf8'), /^\S+ paused\/removed before relay armed, exit \d+\n$/); assert.ok(!fs.existsSync(path.join(dir, 'rewake.lock')));
});

for (const how of ['pause', 'remove']) {
  test(`端到端：挂上以后维护者${how === 'pause' ? '放了 pause 档' : '取消登记（--remove）'}，就不叫、也不 resume（#462 Fable：人工停止后不复活）`, async () => {
    const { h, todo, env } = fakeHome({ c57b1269: { idleMs: 5000 } }); // 看到 pause 下一轮就退出，idleMs 大一点不会拖慢测试
    fs.writeFileSync(todo, '做 A\n');
    setJob(h, 'c57b1269', { state: 'done', tempo: 'idle', sessionId: 'sess-1' });
    const calls = path.join(h, 'calls.txt');
    const fake = path.join(h, 'fake-claude.mjs');
    fs.writeFileSync(fake, `import fs from 'node:fs';
const a = process.argv.slice(2);
if (a[0] === 'agents') process.stdout.write(JSON.stringify([{ id: 'c57b1269', state: 'done' }])); // 进程不在：没改的话会 resume
else fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(a) + '\\n');`);
    const p = spawn(process.execPath, [path.join(W, 'idle-rewake.mjs')], {
      env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', 'c57b1269'), TICK_MS: '100', WAKE_CLAUDE_CMD: JSON.stringify([process.execPath, fake]) },
    });
    p.stdin.end(JSON.stringify({ hook_event_name: 'Stop', session_id: 'sess-1', cwd: h }));
    const logf = path.join(h, 'wake', 'state', 'c57b1269', 'rewake.log');
    await waitLog(logf, /armed/); // 等它真的挂上（机器忙时启动慢，固定等会偶发失败）
    if (how === 'pause') fs.writeFileSync(path.join(h, 'wake', 'state', 'c57b1269', 'pause'), '');
    else fs.writeFileSync(path.join(h, 'wake', 'config.json'), JSON.stringify({ jobs: {} }));
    const code = await new Promise((r) => p.on('exit', r));
    assert.strictEqual(code, 0);
    assert.ok(!fs.existsSync(calls), '不能 resume');
    assert.match(fs.readFileSync(path.join(h, 'wake', 'state', 'c57b1269', 'rewake.log'), 'utf8'), /paused\/removed/);
  });
}

// #446 自动清：什么时候清（纯函数），端到端用假的 claude 看它照顺序 stop、再用 job 原来的 session id resume "/clear"
const loadC = () => import(pathToFileURL(path.join(W, 'auto-clear.mjs')).href);
test('自动清：闲满、只剩「等：」、上下文够大、交接档新、30 分钟内没清过，全都满足才清', async () => {
  const { decide } = await loadC();
  const now = 10_000_000;
  const base = { now, quietSince: now - 700_000, block: null, todoItems: 0, tokens: 150_000, handoffMtime: now - 900_000, transcriptMtime: now - 700_000, lastClear: 0, cfg: { handoff: 'h.md' } };
  assert.strictEqual(decide(base).ok, true);
  assert.deepStrictEqual(decide({ ...base, block: 'busy' }), { ok: false, why: 'job busy' }); // 在做事：接着等
  assert.strictEqual(decide({ ...base, quietSince: now - 60_000 }).final, undefined); // 闲不够：接着等
  assert.match(decide({ ...base, todoItems: 2 }).why, /actionable/); // 有能做的事：交给叫醒，不清
  assert.strictEqual(decide({ ...base, tokens: 60_000 }).final, true); // 上下文小：这次不清
  assert.strictEqual(decide({ ...base, cfg: {} }).final, true); // 没登记交接档：不清
  assert.match(decide({ ...base, handoffMtime: now - 3 * 3_600_000 }).why, /handoff/); // 交接档旧：不清
  assert.match(decide({ ...base, lastClear: now - 600_000 }).why, /recently/);
  assert.strictEqual(decide({ ...base, tokens: 50_000, cfg: { handoff: 'h.md', minTokens: 40_000 } }).ok, true); // 门槛可调
});

test('自动清：上下文大小照对话记录档最后一次请求的 usage 算', async () => {
  const { contextTokens } = await loadC();
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-')), 't.jsonl');
  fs.writeFileSync(f, [{ type: 'assistant', message: { usage: { input_tokens: 1, cache_read_input_tokens: 5 } } },
    { type: 'user', message: { content: 'x' } },
    { type: 'assistant', message: { usage: { input_tokens: 3, cache_read_input_tokens: 100_000, cache_creation_input_tokens: 2_000 } } }, { type: 'system' }]
    .map((x) => JSON.stringify(x)).join('\n') + '\n');
  assert.strictEqual(contextTokens(f), 102_003);
  assert.strictEqual(contextTokens(path.join(path.dirname(f), 'none.jsonl')), 0);
});

function fakeClaude(h) {
  const calls = path.join(h, 'calls.txt');
  const fake = path.join(h, 'fake-claude.mjs');
  fs.writeFileSync(fake, `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(process.argv.slice(2)) + '\\n');`);
  return { calls, cmd: JSON.stringify([process.execPath, fake]) };
}
const usageLine = (n) => JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 1, cache_read_input_tokens: n } } }) + '\n';
function clearHome(todoText, clearCfg) {
  const f = fakeHome({ c57b1269: {}, aa8ed493: {} });
  fs.writeFileSync(f.todo, todoText);
  const handoff = path.join(f.h, 'handoff.md'); fs.writeFileSync(handoff, '交接');
  const cfgf = path.join(f.h, 'wake', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgf, 'utf8')); cfg.jobs.c57b1269.clear = { handoff, ...clearCfg }; fs.writeFileSync(cfgf, JSON.stringify(cfg));
  setJob(f.h, 'c57b1269', { state: 'done', tempo: 'idle', sessionId: 'sess-original' });
  const tr = path.join(f.h, 't.jsonl'); fs.writeFileSync(tr, usageLine(200_000));
  const { calls, cmd } = fakeClaude(f.h);
  const run = (job) => spawnSync(process.execPath, [path.join(W, 'auto-clear.mjs')], {
    input: JSON.stringify({ hook_event_name: 'Stop', session_id: 'sess-after-clear', transcript_path: tr, cwd: f.h }), encoding: 'utf8',
    env: { ...f.env, CLAUDE_JOB_DIR: path.join(f.h, 'jobs', job), TICK_MS: '100', WAKE_CLAUDE_CMD: cmd } });
  return { ...f, handoff, calls, run, logf: path.join(f.h, 'wake', 'state', 'c57b1269', 'clear.log') };
}

test('端到端自动清：安全断点先 claude stop <job>，再用 job 原来的 session id resume "/clear"；没开 clear 的 job 什么都不做', async () => {
  const { h, todo, calls, run, logf } = clearHome('做 A\n', { idleMs: 300 });
  assert.strictEqual(run('aa8ed493').status, 0);
  assert.strictEqual(fs.existsSync(path.join(h, 'wake', 'state', 'aa8ed493', 'clear.log')), false); // 没开 clear：连记录都没有
  assert.strictEqual(run('c57b1269').status, 0); // hook 本身马上结束，不挡会话：还有能做的事，看门的不会清完，hook 要是等它就回不来
  await waitLog(logf, /armed/); assert.strictEqual(fs.existsSync(calls), false);
  fs.writeFileSync(todo, '等：CI\n');
  await waitLog(logf, /resumed/);
  const a = fs.readFileSync(calls, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepStrictEqual(a, [['stop', 'c57b1269'], ['--resume', 'sess-original', '--bg', '/clear']]); // 用 job 原来的 id：新 id 会另开 job
});

test('端到端自动清：交接档旧就不清；有能做的事一直等、不清', async () => {
  const o = clearHome('等：CI\n', { idleMs: 200 });
  const old = (Date.now() - 4 * 3_600_000) / 1000; fs.utimesSync(o.handoff, old, old);
  o.run('c57b1269');
  await waitLog(o.logf, /skip .*handoff/);
  assert.strictEqual(fs.existsSync(o.calls), false);

  const b = clearHome('做 A\n', { idleMs: 200 });
  b.run('c57b1269');
  await waitLog(b.logf, /armed/);
  await new Promise((r) => setTimeout(r, 1200));
  assert.doesNotMatch(fs.readFileSync(b.logf, 'utf8'), /clear \d|skip/);
  assert.strictEqual(fs.existsSync(b.calls), false);
  fs.writeFileSync(path.join(b.h, 'wake', 'state', 'c57b1269', 'pause'), ''); // 让看门程序退出
  await waitLog(b.logf, /paused/);
});

test('端到端 boot：清空后（SessionStart clear）exit 2 送接续的话，提到交接档和待办档；没开 clear 的不叫', () => {
  const { h, todo, env } = fakeHome({ c57b1269: { clear: { handoff: 'C:/x/handoff.md' } }, aa8ed493: {} });
  const run = (job) => spawnSync(process.execPath, [path.join(W, 'boot.mjs')], { input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'clear', session_id: 'n' }),
    encoding: 'utf8', env: { ...env, CLAUDE_JOB_DIR: path.join(h, 'jobs', job), BOOT_DELAY_MS: '10' } });
  const b = run('c57b1269');
  assert.strictEqual(b.status, 2);
  assert.match(b.stderr, /handoff\.md/);
  assert.ok(b.stderr.includes(todo));
  assert.strictEqual(run('aa8ed493').status, 0);
});
