// #444 Mod 调度（scripts/sched/）：交不交、清不清的纯函数，待办规则和叫醒 hook 一致，两套登记互斥（Fable 7358748435 A1–A3）。
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { decideSubmit, decideClear, actionable, limitedBy, DEFAULTS } from '../scripts/sched/mod/hooks/decide.mjs';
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
