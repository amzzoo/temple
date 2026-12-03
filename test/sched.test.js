// #444 Mod 调度（scripts/sched/）：交不交、清不清的纯函数，待办规则和叫醒 hook 一致，两套登记互斥（Fable 7358748435 A1–A3）。
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { decideSubmit, decideClear, actionable, limitedBy, nextDone, backoffFor, owedAfterTurn, DEFAULTS } from '../scripts/sched/mod/hooks/decide.mjs';
import { actionable as wakeActionable } from '../scripts/wake/todo.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = Date.parse('2026-12-03T00:00:00Z');
const base = { now: T, paused: false, todoText: '做一件事\n', status: 'idle', outstanding: null, rateLimits: [], lastDone: null };

test('待办规则和叫醒 hook 的 todo.mjs 一样（规则只有一份意思）', () => {
  const text = ['', '  ', '# 注解', '# 卡住：等 CI', '#444 实测', '等：审批', '等: CI', '等 ：x', '做 A', '  做 B  ', '#x'].join('\n');
  assert.deepStrictEqual(actionable(text), wakeActionable(text));
  assert.deepStrictEqual(actionable(text), ['#444 实测', '做 A', '做 B']);
});

test('有能做的、闲着、有额度：交', () => {
  const d = decideSubmit(base);
  assert.strictEqual(d.submit, true);
  assert.strictEqual(d.items, 1);
});

test('A2 这些情况都不交', () => {
  const cases = {
    pause: { paused: true },
    'only-waiting': { todoText: '等：CI\n# 注解\n' },
    'todo-empty': { todoText: '' },
    'turn-running': { outstanding: { at: T - 1000, snap: '做一件事', sawBusy: true } },
    'not-consumed': { outstanding: { at: T - 50, snap: '做一件事', sawBusy: false } },
    'session-busy': { status: 'busy' },
    'session-waiting(permission)': { status: 'waiting', waitingFor: 'permission' },
    'quota-five_hour-until-2026-12-03T01:00:00Z': { rateLimits: [{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-12-03T01:00:00Z' }] },
    'same-items-backoff': { lastDone: { snap: '做一件事', at: T - 60_000 } },
  };
  for (const [why, over] of Object.entries(cases)) {
    const d = decideSubmit({ ...base, ...over });
    assert.strictEqual(d.submit, false, why);
    assert.strictEqual(d.why, why);
  }
});

test('交了但一直没变 busy：超时前不交，超时后丢掉那一次、可以再交', () => {
  const before = decideSubmit({ ...base, outstanding: { at: T - DEFAULTS.consumeMs + 1, snap: 'x', sawBusy: false } });
  assert.deepStrictEqual([before.submit, before.drop], [false, false]);
  const after = decideSubmit({ ...base, outstanding: { at: T - DEFAULTS.consumeMs, snap: 'x', sawBusy: false } });
  assert.deepStrictEqual([after.submit, after.drop], [true, true]);
});

test('额度：没到恢复时间不交，过了恢复时间照交；没给恢复时间当作还没恢复', () => {
  const past = [{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-12-02T23:00:00Z' }];
  assert.strictEqual(decideSubmit({ ...base, rateLimits: past }).submit, true);
  assert.ok(limitedBy([{ kind: 'weekly', percentUsed: 100 }], T));
  assert.strictEqual(limitedBy([{ kind: 'weekly', percentUsed: 99 }], T), null);
});

test('退避过了、或待办变了：再交', () => {
  assert.strictEqual(decideSubmit({ ...base, lastDone: { snap: '做一件事', at: T - DEFAULTS.backoffMs } }).submit, true);
  assert.strictEqual(decideSubmit({ ...base, lastDone: { snap: '别的事', at: T - 1000 } }).submit, true);
});

test('一连串的 tick：同一件事只交一次', () => {
  let outstanding = null, lastDone = null, n = 0;
  const run = (now, status) => {
    if (outstanding?.sawBusy && status === 'idle') { lastDone = { snap: outstanding.snap, at: now }; outstanding = null; }
    const d = decideSubmit({ ...base, now, status, outstanding, lastDone });
    if (d.drop) outstanding = null;
    if (d.submit) { n++; outstanding = { at: now, snap: d.snap, sawBusy: false }; }
    if (status === 'busy' && outstanding) outstanding.sawBusy = true;
  };
  run(T, 'idle');            // 交
  run(T + 44, 'idle');       // 还没变 busy：不交
  run(T + 5000, 'busy');     // 在跑
  run(T + 10_000, 'busy');
  run(T + 15_000, 'idle');   // 做完了，但待办没变（会话没删那一行）：退避
  run(T + 20_000, 'idle');
  assert.strictEqual(n, 1);
});

const clearBase = { now: T, paused: false, tokens: 160_000, status: 'idle', idleSince: T - DEFAULTS.clearIdleMs, todoText: '等：CI\n', handoffMtime: T - 60_000, lastClear: null };

test('A3 清空：门槛、闲着、只剩等、交接档新、最近没清过，都满足才清', () => {
  assert.deepStrictEqual(decideClear(clearBase), { clear: true, why: 'clear' });
  const cases = {
    pause: { paused: true },
    'below-threshold': { tokens: 149_999 },
    'session-busy': { status: 'busy' },
    'not-idle-long-enough': { idleSince: T - DEFAULTS.clearIdleMs + 1 },
    'has-work': { todoText: '做 A\n' },
    'no-handoff': { handoffMtime: undefined },
    'handoff-stale': { handoffMtime: T - DEFAULTS.handoffFreshMs - 1 },
    'cleared-recently': { lastClear: T - 1000 },
  };
  for (const [why, over] of Object.entries(cases)) assert.strictEqual(decideClear({ ...clearBase, ...over }).why, why, why);
  assert.strictEqual(DEFAULTS.clearTokens, 150_000); // CLAUDE.md「额度第一」的门槛
});

function homes() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sched-'));
  return { d, env: { ...process.env, WAKE_HOME: path.join(d, 'wake'), SCHED_HOME: path.join(d, 'sched'), WAKE_CLAUDE_DIR: path.join(d, 'claude') } };
}
const node = (env, ...args) => spawnSync(process.execPath, args, { env, encoding: 'utf8' });

test('A1 两套登记互斥：登记在一边，另一边的 --add 拒绝', () => {
  const { d, env } = homes();
  try {
    const todo = path.join(d, 'todo.txt');
    let r = node(env, path.join(ROOT, 'scripts/wake/install.mjs'), '--add', 'aaaaaaaa', todo);
    assert.strictEqual(r.status, 0, r.stderr);
    r = node(env, path.join(ROOT, 'scripts/sched/install.mjs'), '--add', 'aaaaaaaa', todo);
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /只能有一个叫醒者/);
    assert.ok(!fs.existsSync(path.join(d, 'sched', 'config.json')));

    r = node(env, path.join(ROOT, 'scripts/sched/install.mjs'), '--add', 'bbbbbbbb', todo, path.join(d, 'handoff.md'));
    assert.strictEqual(r.status, 0, r.stderr);
    r = node(env, path.join(ROOT, 'scripts/wake/install.mjs'), '--add', 'bbbbbbbb', todo);
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /只能有一个叫醒者/);
    assert.ok(!JSON.parse(fs.readFileSync(path.join(d, 'wake', 'config.json'), 'utf8')).jobs.bbbbbbbb);

    // 退出一边以后，另一边就能登记（第 2 阶段的切换顺序）
    r = node(env, path.join(ROOT, 'scripts/wake/install.mjs'), '--remove', 'aaaaaaaa');
    assert.strictEqual(r.status, 0, r.stderr);
    r = node(env, path.join(ROOT, 'scripts/sched/install.mjs'), '--add', 'aaaaaaaa', todo);
    assert.strictEqual(r.status, 0, r.stderr);
    const cfg = JSON.parse(fs.readFileSync(path.join(d, 'sched', 'config.json'), 'utf8'));
    assert.deepStrictEqual(Object.keys(cfg.jobs).sort(), ['aaaaaaaa', 'bbbbbbbb']);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('#444 固定：--add、--status 只读 pins.json，没固定就提醒；读不到说不知道；pins.json 一个字都不改', () => {
  const { d, env } = homes();
  try {
    const jobs = path.join(d, 'jobs'), pins = path.join(jobs, 'pins.json'), e = { ...env, CLAUDE_JOBS_HOME: jobs };
    const todo = path.join(d, 'todo.txt'), I = path.join(ROOT, 'scripts/sched/install.mjs');
    let r = node(e, I, '--add', 'cccccccc', todo);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.match(r.stdout, /不知道 cccccccc 固定了没有/, '没有 pins.json：不当成固定了');
    fs.mkdirSync(jobs, { recursive: true });
    const before = '["c57b1269","aaaaaaaa"]\n';
    fs.writeFileSync(pins, before);
    r = node(e, I, '--add', 'dddddddd', todo);
    assert.match(r.stdout, /未固定：dddddddd 闲 60 分钟后会被收回.*Ctrl\+T/);
    r = node(e, I, '--add', 'aaaaaaaa', todo);
    assert.doesNotMatch(r.stdout, /固定/, '固定了就不提醒');
    r = node(e, I, '--status');
    assert.match(r.stdout, /未固定：cccccccc/); assert.match(r.stdout, /未固定：dddddddd/);
    assert.doesNotMatch(r.stdout, /未固定：aaaaaaaa/);
    assert.strictEqual(fs.readFileSync(pins, 'utf8'), before, 'pins.json 没被改');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('退避加倍：同样的待办连续做完，5、10、20…分钟，最长 60 分钟；待办变了就重来', () => {
  let d = nextDone(null, 'x', T);
  assert.strictEqual(d.streak, 0);
  assert.strictEqual(backoffFor(d), 5 * 60_000);
  d = nextDone(d, 'x', T); assert.strictEqual(backoffFor(d), 10 * 60_000);
  d = nextDone(d, 'x', T); assert.strictEqual(backoffFor(d), 20 * 60_000);
  for (let i = 0; i < 30; i++) d = nextDone(d, 'x', T);
  assert.strictEqual(backoffFor(d), 60 * 60_000);
  assert.strictEqual(nextDone(d, 'y', T).streak, 0);
  const s = { ...base, todoText: 'x\n', lastDone: { snap: 'x', at: T - 15 * 60_000, streak: 2 } }; // 退避 20 分钟，才过 15
  assert.strictEqual(decideSubmit(s).why, 'same-items-backoff');
  assert.strictEqual(decideSubmit({ ...s, now: T + 5 * 60_000 }).submit, true);
});

test('第 3 项：一轮结束时额度用完，欠一次 resume，到 resetsAt 才交、待办空着也交，只交一次', () => {
  const rl = [{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-12-03T01:00:00Z' }];
  const owed = owedAfterTurn(rl, T);
  assert.deepStrictEqual(owed, { kind: 'resume', due: Date.parse('2026-12-03T01:00:00Z') });
  assert.strictEqual(owedAfterTurn([{ kind: 'five_hour', percentUsed: 80 }], T), null);
  assert.strictEqual(owedAfterTurn([{ kind: 'weekly', percentUsed: 100 }], T).due, T + DEFAULTS.noResetRetryMs);
  const empty = { ...base, todoText: '等：CI\n', owed };
  assert.strictEqual(decideSubmit({ ...empty, rateLimits: rl }).why, 'owed-resume-not-due');
  const after = Date.parse('2026-12-03T01:00:01Z');
  const d = decideSubmit({ ...empty, now: after, rateLimits: rl }); // usage 还是旧的 100%，但已经过了 resetsAt
  assert.deepStrictEqual([d.submit, d.owed, d.why], [true, true, 'owed-resume']);
  assert.strictEqual(decideSubmit({ ...empty, now: after, owed: null }).submit, false); // 交了、清掉 owed 以后不再交
  assert.strictEqual(decideSubmit({ ...empty, now: after, paused: true }).submit, false);
  assert.strictEqual(decideSubmit({ ...empty, now: after, status: 'busy' }).submit, false);
});

test('清空后的开机提示（boot）：马上到期，待办空着也交一次', () => {
  const d = decideSubmit({ ...base, todoText: '', owed: { kind: 'boot', due: T } });
  assert.deepStrictEqual([d.submit, d.owed, d.why], [true, true, 'owed-boot']);
});

test('第 4 项：额度 100% 又没给 resetsAt，等满 30 分钟试一次', () => {
  const rl = [{ kind: 'weekly', percentUsed: 100 }];
  assert.strictEqual(decideSubmit({ ...base, rateLimits: rl }).why, 'quota-weekly-until-?');
  assert.strictEqual(decideSubmit({ ...base, rateLimits: rl, limitedSince: T - DEFAULTS.noResetRetryMs + 1 }).submit, false);
  const d = decideSubmit({ ...base, rateLimits: rl, limitedSince: T - DEFAULTS.noResetRetryMs });
  assert.deepStrictEqual([d.submit, d.why], [true, 'submit-quota-retry']);
  // 有 resetsAt 的照旧等到 resetsAt，不提前试
  assert.strictEqual(decideSubmit({ ...base, rateLimits: [{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-12-03T05:00:00Z' }], limitedSince: T - 10 * DEFAULTS.noResetRetryMs }).submit, false);
});
