// #444 Mod 调度（scripts/sched/）：交不交、清不清的纯函数，待办规则和叫醒 hook 一致，两套登记互斥（Fable 7358748435 A1–A3）。
import { test } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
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

const clearBase = { now: T, paused: false, tokens: 160_000, status: 'idle', waitingFor: undefined, idleSince: T - DEFAULTS.clearIdleMs, outstanding: null, clearMark: null, byMod: true };

test('#547 清空（维护者 2026-12-03）：待办没事时，没暂停、≥ 25 万、真的闲满 60 秒、不在等审批、没有在途的提示就清；不看交接档', () => {
  const big = { ...clearBase, tokens: 260_000 }; // 15 万–25 万见下面 Fable 7532100071 那个测试
  assert.deepStrictEqual(decideClear(big), { clear: true, why: 'clear' });
  assert.strictEqual(DEFAULTS.clearTokens, 150_000); // CLAUDE.md「额度第一」的门槛
  assert.strictEqual(DEFAULTS.clearIdleMs, 60_000);
  assert.strictEqual(DEFAULTS.settleGraceMs, 30_000);
  assert.ok(!('handoffFreshMs' in DEFAULTS) && !('clearAgainMs' in DEFAULTS), '不再用交接档时间、不拿时间往后推');
  const cases = {
    pause: { paused: true },
    'below-threshold': { tokens: 59_999 },
    'session-busy': { status: 'busy' },
    'session-idle(permission)': { waitingFor: 'permission' },
    'not-idle-long-enough': { idleSince: T - DEFAULTS.clearIdleMs + 1 },
    outstanding: { outstanding: { at: T - 1000, snap: 'x', sawBusy: false } },
    'cleared-awaiting-turn': { clearMark: { tokens: 260_000, turned: false } },
  };
  for (const [why, over] of Object.entries(cases)) assert.strictEqual(decideClear({ ...big, ...over }).why, why, why);
  // decideClear 不收交接档；待办只收「有没有能做的事」（hasItems，见下一个测试）
  assert.strictEqual(decideClear({ ...big, todoText: '做 A\n', handoffMtime: undefined }).clear, true);
  // 清过以后：跑过一轮、数字也重新量过才再清；只跑过一轮但 usage 还报旧数字，不清
  assert.strictEqual(decideClear({ ...big, clearMark: { tokens: 260_000, turned: true } }).why, 'cleared-awaiting-turn');
  assert.strictEqual(decideClear({ ...big, tokens: 270_000, clearMark: { tokens: 260_000, turned: true } }).clear, true);
});

// Fable 7532100071：闲着不发请求、留着上下文不花钱，缓存 1 小时才失效。15 万–25 万、待办没事，Mod 交的那一轮也不照 60 秒清，
// 和别的情况一样闲满 50 分钟（快过期）、收尾了才清；有待办照旧先清再交（约 4 个请求回本）；25 万以上照旧
test('#546 缓存还在不清（Fable 7532100071）：15 万–25 万、待办没事，Mod 交的也要闲满 50 分钟、收尾才清；先清再交、25 万以上照旧', () => {
  const o = { ...clearBase, tokens: 200_000, settled: true };
  assert.strictEqual(decideClear(o).why, 'not-idle-long-enough', '1. Mod 交的、闲 60 秒：不清（缓存还在）');
  assert.strictEqual(decideClear({ ...o, tokens: 150_000 }).why, 'not-idle-long-enough', '1. 15 万整也一样');
  assert.strictEqual(decideClear({ ...o, idleSince: T - DEFAULTS.idleClearMs + 1 }).why, 'not-idle-long-enough', '1. 差 1 毫秒不满 50 分钟');
  assert.deepStrictEqual(decideClear({ ...o, idleSince: T - DEFAULTS.idleClearMs }), { clear: true, why: 'clear-idle' }, '3. 闲满 50 分钟、收尾了：清');
  assert.strictEqual(decideClear({ ...o, idleSince: T - DEFAULTS.idleClearMs, settled: false }).why, 'idle-not-settled', '3/5. 没收尾不清');
  assert.deepStrictEqual(decideClear({ ...o, hasItems: true, idleSince: T - 5000 }), { clear: true, why: 'clear-settled' }, '2. 有待办、收尾了：先清再交');
  assert.deepStrictEqual(decideClear({ ...o, tokens: 250_000 }), { clear: true, why: 'clear' }, '4. 25 万以上：闲 60 秒清');
  assert.strictEqual(decideClear({ ...o, tokens: 249_999 }).why, 'not-idle-long-enough', '4. 差一点 25 万');
});

// Fable 7389813378：待办一直有事时 Mod 闲 5 秒就交，60 秒永远等不到。有待办、上一轮写了 result:（settled）就先清再交
test('#547 先清再交：有待办、上一轮收尾（settled）就清，不等 60 秒；没收尾、欠接续、等审批、有在途、不到 15 万、刚清过都不清', () => {
  const items = { ...clearBase, idleSince: T - 5000, hasItems: true, settled: true };
  assert.deepStrictEqual(decideClear(items), { clear: true, why: 'clear-settled' }, '1. 15 万、闲 5 秒、有待办、done：清');
  assert.strictEqual(decideClear({ ...items, settled: false }).why, 'items-not-settled', '2. 不是 done（或 done 早于这次闲下来）：不清，照旧交');
  assert.strictEqual(decideClear({ ...items, settled: false, idleSince: T - 10 * DEFAULTS.clearIdleMs }).why, 'items-not-settled', '2. 闲再久也不清（交不出去也一样）');
  assert.strictEqual(decideClear({ ...items, owed: { resume: { due: T } } }).why, 'owed-resume', '3. 欠接续');
  assert.strictEqual(decideClear({ ...items, waitingFor: 'permission' }).why, 'session-idle(permission)', '4. 等审批');
  assert.strictEqual(decideClear({ ...items, outstanding: { at: T - 1000, snap: 'x', sawBusy: false } }).why, 'outstanding', '5. 有交了没跑的');
  assert.strictEqual(decideClear({ ...items, tokens: 149_999 }).why, 'not-idle-long-enough', '6. 不到 15 万：要闲满 50 分钟（下一个测试）');
  assert.strictEqual(decideClear({ ...items, clearMark: { tokens: 160_000, turned: true } }).why, 'cleared-awaiting-turn', '7. 刚清过、usage 还报旧数字');
  assert.strictEqual(decideClear({ ...items, paused: true }).why, 'pause');
  // 待办没事那条不变：闲满 60 秒才清，不看 settled
  assert.strictEqual(decideClear({ ...clearBase, idleSince: T - 5000, settled: true }).why, 'not-idle-long-enough');
});

// #547 7518336706：Mod 只在 15 万以上清，15 万以下的窗口带着大上下文过夜，醒来整段重写（前端 11 万，两次 85.9k、89.1k）
test('#547 闲置清：6 万–15 万、上一轮收尾、闲满 50 分钟就清（不看待办）；没收尾、闲不够、不到 6 万都不清', () => {
  assert.strictEqual(DEFAULTS.idleClearTokens, 60_000);
  assert.strictEqual(DEFAULTS.idleClearMs, 50 * 60_000, '缓存只留 1 小时，留 10 分钟余量');
  const idle = { ...clearBase, tokens: 110_000, idleSince: T - DEFAULTS.idleClearMs, settled: true };
  assert.deepStrictEqual(decideClear(idle), { clear: true, why: 'clear-idle' }, '1. 11 万、闲满 50 分钟、收尾了：清');
  assert.strictEqual(decideClear({ ...idle, tokens: 60_000 }).clear, true, '1. 6 万整也清');
  assert.strictEqual(decideClear({ ...idle, idleSince: T - DEFAULTS.idleClearMs + 1 }).why, 'not-idle-long-enough', '2. 闲不满 50 分钟（缓存还在，醒来便宜）');
  assert.strictEqual(decideClear({ ...idle, idleSince: T - DEFAULTS.clearIdleMs }).why, 'not-idle-long-enough', '2. 15 万的 60 秒不适用');
  assert.strictEqual(decideClear({ ...idle, idleSince: undefined }).why, 'not-idle-long-enough');
  assert.strictEqual(decideClear({ ...idle, settled: false }).why, 'idle-not-settled', '3. 没写 result: / needs input:（可能在等自己的后台命令、做到一半）');
  assert.deepStrictEqual(decideClear({ ...idle, hasItems: true }), { clear: true, why: 'clear-idle' }, '4. 待办有事但闲了 50 分钟（交不出去：额度、退避、等后台命令，#547 7518632924）：照清');
  assert.strictEqual(decideClear({ ...idle, hasItems: true, idleSince: T - 5000 }).why, 'not-idle-long-enough', '4. 待办有事、刚闲下来：不清，照旧交');
  assert.strictEqual(decideClear({ ...idle, tokens: 59_999 }).why, 'below-threshold', '5. 不到 6 万');
  assert.strictEqual(decideClear({ ...idle, tokens: undefined }).why, 'below-threshold', '5. usage 读不到');
  assert.strictEqual(decideClear({ ...idle, owed: { resume: { due: T } } }).why, 'owed-resume', '6. 欠接续');
  assert.strictEqual(decideClear({ ...idle, waitingFor: 'permission' }).why, 'session-idle(permission)', '6. 等审批');
  assert.strictEqual(decideClear({ ...idle, status: 'busy' }).why, 'session-busy');
  assert.strictEqual(decideClear({ ...idle, outstanding: { at: T - 1000, snap: 'x', sawBusy: false } }).why, 'outstanding');
  assert.strictEqual(decideClear({ ...idle, clearMark: { tokens: 110_000, turned: true } }).why, 'cleared-awaiting-turn', '7. 刚清过、usage 还报旧数字');
  assert.strictEqual(decideClear({ ...idle, paused: true }).why, 'pause');
  assert.strictEqual(decideClear({ ...idle, cfg: { idleClearMs: 10 * 60_000 }, idleSince: T - 10 * 60_000 }).clear, true, '8. config.json 的 cfg 可以改');
  // 25 万以上照旧：待办没事闲满 60 秒就清，不看 settled（15 万–25 万也走 50 分钟，Fable 7532100071）
  assert.deepStrictEqual(decideClear({ ...idle, tokens: 250_000, settled: false, idleSince: T - DEFAULTS.clearIdleMs }), { clear: true, why: 'clear' });
  assert.deepStrictEqual(decideClear({ ...idle, tokens: 150_000 }), { clear: true, why: 'clear-idle' }, '15 万、Mod 交的：一样闲满 50 分钟清');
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

test('第 3 项：一轮结束时额度用完，欠一次 resume，到 resetsAt 才交、待办空着也交', () => {
  const rl = [{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-12-03T01:00:00Z' }];
  const r = owedAfterTurn(rl, T);
  assert.deepStrictEqual(r, { due: Date.parse('2026-12-03T01:00:00Z') });
  assert.strictEqual(owedAfterTurn([{ kind: 'five_hour', percentUsed: 80 }], T), null);
  assert.strictEqual(owedAfterTurn([{ kind: 'weekly', percentUsed: 100 }], T).due, T + DEFAULTS.noResetRetryMs);
  const empty = { ...base, todoText: '等：CI\n', owed: { resume: r } };
  assert.strictEqual(decideSubmit({ ...empty, rateLimits: rl }).why, 'owed-resume-not-due');
  const after = Date.parse('2026-12-03T01:00:01Z');
  const d = decideSubmit({ ...empty, now: after, rateLimits: rl }); // usage 还是旧的 100%，但已经过了 resetsAt
  assert.deepStrictEqual([d.submit, d.resume, d.why], [true, true, 'owed-resume']);
  assert.strictEqual(decideSubmit({ ...empty, now: after, owed: null }).submit, false); // 做完、删掉 owed 以后不再交
  assert.strictEqual(decideSubmit({ ...empty, now: after, paused: true }).submit, false);
  assert.strictEqual(decideSubmit({ ...empty, now: after, status: 'busy' }).submit, false);
  assert.strictEqual(decideSubmit({ ...empty, now: after, outstanding: { at: after - 1000, snap: '', sawBusy: false } }).why, 'not-consumed', '交了还没消费：不重复交');
});

test('#547 E：清空后的开机提示（boot）只在待办有能做的事时交，放在那次提示里；待办空着不调用模型', () => {
  assert.strictEqual(decideSubmit({ ...base, todoText: '', owed: { boot: true } }).why, 'todo-empty');
  assert.strictEqual(decideSubmit({ ...base, todoText: '等：CI\n', owed: { boot: true } }).why, 'only-waiting');
  const d = decideSubmit({ ...base, owed: { boot: true } });
  assert.deepStrictEqual([d.submit, d.boot, d.resume, d.why], [true, true, false, 'submit+boot']);
  // 同样的待办刚做过（在退避里）也交：清空以后第一轮要读交接档开机
  assert.strictEqual(decideSubmit({ ...base, owed: { boot: true }, lastDone: { at: T - 1000, snap: '做一件事', streak: 3 } }).submit, true);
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

// ---------- #547 scheduler.mjs 用假的 $ 跑（不碰真的会话、不烧额度） ----------
function fakeEnv() {
  const files = new Map(), submits = [], clears = [], args = [];
  const env = { t: Date.UTC(2026, 11, 3, 12, 0, 0), status: 'idle', tokens: 50_000, rateLimits: [], submitFails: 0 };
  const H = '/h/.claude', CFG = `${H}/sched/config.json`, ST = `${H}/sched/state/aaaaaaaa`;
  const $ = {
    env: { get: async (k) => ({ CLAUDE_JOB_DIR: '/jobs/aaaaaaaa', USERPROFILE: '/h' })[k] },
    clock: { now: async () => env.t },
    fs: {
      read: async (p) => { if (!files.has(p)) throw new Error('ENOENT ' + p); return files.get(p); },
      write: async (p, s) => { files.set(p, s); },
      exists: async (p) => files.has(p),
      remove: async (p) => { files.delete(p); },
      stat: async (p) => { if (!files.has(p)) throw new Error('ENOENT ' + p); return { mtimeMs: env.t, size: Buffer.byteLength(files.get(p)) }; },
    },
    session: {
      info: async () => ({ state: { status: env.status } }),
      usage: async () => ({ context: { tokens: env.tokens }, rateLimits: env.rateLimits }),
      id: async () => 'sid-1',
      load: async () => { clears.push('load'); return {}; },
    },
    command: { run: async () => { clears.push('command'); return { text: '' }; } },
    prompt: { submit: async (a) => { if (env.submitFails > 0) { env.submitFails--; throw new Error('rejected'); } if (a.wait !== false) submits.push(a.text); args.push(a); return {}; } }, // submits 只记交的那一轮；wait:false 插进正在跑的那一轮的只在 args
  };
  const register = (extra = {}) => files.set(CFG, JSON.stringify({ jobs: { aaaaaaaa: { todo: '/todo.txt', ...extra } } }));
  const todo = (s) => files.set('/todo.txt', s);
  return { $, env, files, submits, clears, args, register, todo, CFG, OWED: `${ST}/owed.json`, LOG: `${ST}/mod.log`, CLEAR_NOW: `${ST}/clear-now` };
}
async function loadSch() { return (await import('../scripts/sched/mod/hooks/scheduler.mjs')).createScheduler({ inst: 'test' }); }
// 走 n 圈（每圈 5 秒）
async function ticks(sch, f, n) { for (let i = 0; i < n; i++) { f.env.t += 5000; await sch.tick(f.$); } await sch.flush(); }
// 模拟交进去的那一轮真的跑完：busy 一下再 idle
// #546 Fable 7525943431：不是 Mod 交的那一轮，过 15 万也不照 60 秒清。测 Mod 那条路的，先说下一轮是 Mod 交的（等于 Mod 交了提示），
// 或说上一轮是 Mod 交的（Mod 起来时不知道，当不是）
const modNext = (sch, f) => { sch.s.outstanding = { at: f.env.t, snap: '' }; };
const lastByMod = (sch) => { sch.s.byMod = true; };
async function runTurn(sch, f) { f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1); f.env.status = 'idle'; await sch.onState(f.$, 'idle'); await ticks(sch, f, 1); }

test('#547 A：设定每分钟重读；--remove、读不懂都当成没登记，不交、不清，在途的提示丢掉', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.todo('做 A\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 13);
  assert.strictEqual(f.submits.length, 0, '没登记不交');
  // 第一次读登记就失败也记一行；原因没变，之后每分钟重读不再记（#552 Fable 第 4 项）
  assert.strictEqual((f.files.get(f.LOG) || '').match(/unregistered: no-config; no submit, no clear \(job not managed yet\)/g)?.length, 1);
  f.register();
  await ticks(sch, f, 12);
  assert.strictEqual(f.submits.length, 1, '登记了，一分钟内接上');
  assert.match(f.files.get(f.LOG), /registered: mod=546-cache job=aaaaaaaa/, '版本标记：换了复制以后靠这一行认新版');
  assert.ok(sch.s.outstanding, '交了、还没消费');
  f.files.delete(f.CFG); // --remove（这里等于登记档没了）
  await ticks(sch, f, 12);
  assert.strictEqual(sch.s.ctx, null); assert.strictEqual(sch.s.outstanding, null, '在途的提示丢掉');
  assert.match(f.files.get(f.LOG), /unregistered: no-config; no submit, no clear, outstanding dropped/);
  f.env.tokens = 200_000;
  await ticks(sch, f, 30);
  assert.strictEqual(f.submits.length, 1); assert.strictEqual(f.clears.length, 0, '没登记：不交也不清');
  f.register(); await ticks(sch, f, 12);
  f.files.set(f.CFG, '{ 坏掉的 JSON');
  await ticks(sch, f, 12);
  assert.strictEqual(sch.s.ctx, null); assert.match(f.files.get(f.LOG), /unregistered: config-unreadable/);
});

test('#547 清空：待办没事时 ≥ 25 万、真的闲满 60 秒就清；等审批不清；清过以后 usage 还报旧数字就不再清', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register({ boot: '读交接档开机' }); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.tokens = 260_000;
  await sch.onState(f.$, 'idle', 'permission'); // 等审批
  await ticks(sch, f, 20);
  assert.strictEqual(f.clears.length, 0, '等审批不清');
  modNext(sch, f);
  await sch.onState(f.$, 'busy'); await sch.onState(f.$, 'idle'); // 审批完、跑完、闲下来
  await ticks(sch, f, 11);
  assert.strictEqual(f.clears.length, 0, '闲不到 60 秒不清');
  await ticks(sch, f, 2);
  assert.deepStrictEqual(f.clears, ['command'], '清了一次');
  assert.match(f.files.get(f.LOG), /auto clear \(clear\): ctx=260000/);
  assert.deepStrictEqual(JSON.parse(f.files.get(f.OWED)), { boot: true }, '登记了 boot：欠一次开机提示');
  await ticks(sch, f, 30);
  assert.strictEqual(f.clears.length, 1, 'usage 还报 26 万（旧数字）：不再清');
  assert.strictEqual(f.submits.length, 0, '只剩「等：」：清了也不交');
});

// #546 Fable 7525943431：有人在会话里一问一答，每轮都写 result:；过 15 万照 60 秒清，下一句就到了空会话
test('#546 不是 Mod 交的那一轮：不到 25 万照 6–15 万那条（闲满 50 分钟、收尾才清），待办有事也不先清；25 万以上照旧', () => {
  const o = { ...clearBase, byMod: false, tokens: 200_000, settled: true };
  assert.strictEqual(decideClear(o).why, 'not-idle-long-enough', '1. 闲 60 秒：不清（人可能还要问）');
  assert.strictEqual(decideClear({ ...o, hasItems: true, idleSince: T - 5000 }).why, 'not-idle-long-enough', '2. 待办有事：不先清（照旧交）');
  assert.deepStrictEqual(decideClear({ ...o, idleSince: T - DEFAULTS.idleClearMs }), { clear: true, why: 'clear-idle' }, '3. 闲满 50 分钟、收尾了：清');
  assert.strictEqual(decideClear({ ...o, idleSince: T - DEFAULTS.idleClearMs, settled: false }).why, 'idle-not-settled', '3. 没收尾不清');
  assert.deepStrictEqual(decideClear({ ...o, tokens: 250_000 }), { clear: true, why: 'clear' }, '4. 25 万以上照旧：闲 60 秒清');
  assert.deepStrictEqual(decideClear({ ...o, tokens: 250_000, hasItems: true, idleSince: T - 5000 }), { clear: true, why: 'clear-settled' }, '4. 25 万以上、有待办、收尾：先清再交');
  assert.strictEqual(decideClear({ ...o, byMod: undefined }).why, 'not-idle-long-enough', '5. 没说（Mod 刚起来不知道）：当不是 Mod 交的');
  assert.strictEqual(decideClear({ ...o, byMod: true }).why, 'not-idle-long-enough', '6. Mod 交的、待办没事：也不照 60 秒清（Fable 7532100071）');
  assert.deepStrictEqual(decideClear({ ...o, byMod: true, hasItems: true, idleSince: T - 5000 }), { clear: true, why: 'clear-settled' }, '6. Mod 交的、有待办：先清再交（byMod 只差在这里）');
});

// #547 7518336706：15 万以下、收尾了、待办没事：闲满 50 分钟才清（缓存只留 1 小时）；没收尾不清
test('#547 闲置清（scheduler）：11 万、上一轮 done / blocked、只剩「等：」→ 闲满 50 分钟清一次，不交；working 不清', async () => {
  const STATE = '/jobs/aaaaaaaa/state.json';
  for (const [st, cleared] of [['done', true], ['blocked', true], ['working', false]]) {
    const f = fakeEnv(), sch = await loadSch();
    f.register({ boot: '读交接档开机' }); f.todo('等：CI\n');
    await sch.onStart(f.$, 'bg');
    await ticks(sch, f, 1);
    f.env.tokens = 110_000;
    f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 2);
    f.files.set(STATE, JSON.stringify({ state: st, updatedAt: new Date(f.env.t - 200).toISOString() }));
    f.env.status = 'idle'; await sch.onState(f.$, 'idle');
    await ticks(sch, f, 50 * 12 - 2); // 差 10 秒满 50 分钟
    assert.strictEqual(f.clears.length, 0, st + '：闲不满 50 分钟不清（15 万的 60 秒不适用）');
    await ticks(sch, f, 3);
    if (cleared) {
      assert.deepStrictEqual(f.clears, ['command'], st + '：闲满 50 分钟清');
      assert.match(f.files.get(f.LOG), /auto clear \(clear-idle\): ctx=110000 idle=30\d\ds items=no/);
    } else assert.strictEqual(f.clears.length, 0, st + '：没收尾不清');
    await ticks(sch, f, 12 * 30);
    assert.strictEqual(f.clears.length, cleared ? 1 : 0, st + '：usage 还报旧数字，不再清');
    assert.strictEqual(f.submits.length, 0, st + '：只剩「等：」，不交、不调用模型');
  }
});

// #547 7518632924：待办有事但交不出去（额度被别的窗口用完，这一轮结束时还没到 100%，不欠接续）：闲满 50 分钟照清，恢复后交一次开机提示
test('#547 闲置清（scheduler）：待办有事、额度用完交不出去 → 闲满 50 分钟清；额度恢复后交一次开机提示（带待办）', async () => {
  const STATE = '/jobs/aaaaaaaa/state.json';
  const f = fakeEnv(), sch = await loadSch();
  f.register({ boot: '读交接档开机' }); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.tokens = 110_000;
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 2);
  f.files.set(STATE, JSON.stringify({ state: 'done', updatedAt: new Date(f.env.t - 200).toISOString() }));
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  f.env.rateLimits = [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(f.env.t + 3 * 3_600_000).toISOString() }];
  f.todo('做 A\n');
  await ticks(sch, f, 50 * 12 - 2);
  assert.strictEqual(f.submits.length + f.clears.length, 0, '额度用完：不交；闲不满 50 分钟：不清');
  await ticks(sch, f, 3);
  assert.deepStrictEqual(f.clears, ['command'], '闲满 50 分钟清');
  assert.match(f.files.get(f.LOG), /auto clear \(clear-idle\): ctx=110000 idle=30\d\ds items=yes/);
  await ticks(sch, f, 12 * 60);
  assert.strictEqual(f.submits.length, 0, '额度还没恢复：清完也不交');
  f.env.rateLimits = [];
  await ticks(sch, f, 2);
  assert.strictEqual(f.submits.length, 1, '恢复后交一次');
  assert.ok(f.submits[0].startsWith('读交接档开机\n\n待办档 /todo.txt'), '开机提示在最前面，带待办');
  assert.strictEqual(f.clears.length, 1, 'usage 还报旧数字，不再清');
});

// Fable 7389813378 + 实测：state.json 的 done 比 Mod 看到 idle 早 0.1–9 秒（52 轮），所以拿「闲下来 − 30 秒」比
test('#547 先清再交（scheduler）：有待办、上一轮 done → 闲 5 秒就清，清完只交一次开机提示（带待办）；不是 done 就交、不清', async () => {
  const STATE = '/jobs/aaaaaaaa/state.json';
  for (const [label, st, at, cleared] of [
    ['done，比闲下来早 0.2 秒', 'done', -200, true],
    ['done，比闲下来早 9 秒', 'done', -9000, true],
    ['blocked（写了 needs input:，#547 7458556199）', 'blocked', -200, true],
    ['working', 'working', -200, false],
    ['done 但早于这次闲下来 31 秒以上（上一轮以前的）', 'done', -31_000, false],
    ['读不到', null, 0, false],
  ]) {
    const f = fakeEnv(), sch = await loadSch();
    f.register({ boot: '读交接档开机' }); f.todo('等：CI\n');
    await sch.onStart(f.$, 'bg');
    await ticks(sch, f, 1);
    f.env.tokens = 260_000; // 过 25 万：不管这一轮是谁交的都照这条（15–25 万、不是 Mod 交的见 #546 那两个测试）
    f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 2);
    f.todo('做 A\n'); // 这一轮里监看写进了能做的事
    if (st) f.files.set(STATE, JSON.stringify({ state: st, updatedAt: new Date(f.env.t + at).toISOString() }));
    f.env.status = 'idle'; await sch.onState(f.$, 'idle');
    await ticks(sch, f, 1); // 闲 5 秒
    if (cleared) {
      assert.deepStrictEqual(f.clears, ['command'], label + '：清');
      assert.strictEqual(f.submits.length, 0, label + '：先清，这一圈不交');
      assert.match(f.files.get(f.LOG), /auto clear \(clear-settled\): ctx=260000 idle=5s items=yes by=other/);
      await ticks(sch, f, 1);
      assert.strictEqual(f.submits.length, 1, label + '：清完交一次');
      assert.ok(f.submits[0].startsWith('读交接档开机\n\n待办档 /todo.txt'), label + '：开机提示在最前面，带待办');
      await ticks(sch, f, 20);
      assert.strictEqual(f.submits.length, 1, label + '：只交一次');
      assert.strictEqual(f.clears.length, 1, label + '：usage 还报旧数字，不再清');
    } else {
      assert.strictEqual(f.clears.length, 0, label + '：不清');
      assert.strictEqual(f.submits.length, 1, label + '：照旧交');
      assert.ok(!f.submits[0].startsWith('读交接档开机'), label + '：没清就没有开机提示');
      await ticks(sch, f, 20);
      assert.strictEqual(f.clears.length, 0, label + '：交了还没跑，再闲也不清');
    }
  }
});

test('#547 E：清空以后待办空着不交（不调用模型）；有能做的事才交，开机提示放最前面，跑完才删 owed.json', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register({ boot: '读交接档开机' }); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg'); lastByMod(sch);
  f.env.tokens = 260_000;
  await ticks(sch, f, 14);
  assert.strictEqual(f.clears.length, 1);
  await ticks(sch, f, 30);
  assert.strictEqual(f.submits.length, 0, '只剩「等：」：不交');
  f.todo('做 A\n');
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 1);
  assert.ok(f.submits[0].startsWith('读交接档开机\n\n'), f.submits[0]);
  assert.ok(f.files.has(f.OWED), '还没跑完：owed.json 留着');
  await runTurn(sch, f);
  assert.ok(!f.files.has(f.OWED), '跑完了：删掉');
});

test('#547 B：欠的 resume 写进 owed.json；交失败、没消费都留着；重启读回来；做完删掉、不再交', async () => {
  const f = fakeEnv();
  let sch = await loadSch();
  f.register(); f.todo('');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  // 一轮结束时额度用完（没给恢复时间：30 分钟后试）
  f.env.rateLimits = [{ kind: 'five_hour', percentUsed: 100 }];
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1);
  f.env.status = 'idle'; await sch.onState(f.$, 'idle'); await ticks(sch, f, 1);
  const owed = JSON.parse(f.files.get(f.OWED));
  assert.ok(owed.resume && owed.resume.due > f.env.t, JSON.stringify(owed));
  // 重启（进程被收回、重新载入）：读回来
  sch = await loadSch();
  await sch.onStart(f.$, 'bg');
  assert.deepStrictEqual(sch.s.owed, owed);
  f.env.rateLimits = [];
  f.env.t = owed.resume.due;
  f.env.submitFails = 1;
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 0); assert.ok(f.files.has(f.OWED), '交失败：留着');
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 1, '下一圈再交');
  assert.match(f.submits[0], /^额度恢复了/);
  await ticks(sch, f, 25); // 120 秒还没变 busy：丢掉那一次
  assert.ok(f.files.has(f.OWED), '没消费：留着');
  assert.strictEqual(f.submits.length, 2, '丢掉以后再交一次');
  await runTurn(sch, f);
  assert.ok(!f.files.has(f.OWED), '真的跑完了才删');
  await ticks(sch, f, 60);
  assert.strictEqual(f.submits.length, 2, '做完了：待办空着就不再交');
});

test('#547 旧 hook 的 --clear 停用：开启报错、指向 Mod；off 照样能关掉旧的登记', () => {
  const { d, env } = homes();
  try {
    const I = path.join(ROOT, 'scripts/wake/install.mjs'), todo = path.join(d, 'todo.txt');
    assert.strictEqual(node(env, I, '--add', 'aaaaaaaa', todo).status, 0);
    const cfgFile = path.join(d, 'wake', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    cfg.jobs.aaaaaaaa.clear = { handoff: 'x' }; // 以前开过的
    fs.writeFileSync(cfgFile, JSON.stringify(cfg));
    let r = node(env, I, '--clear', 'aaaaaaaa', path.join(d, 'handoff.md'));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /停用了（#547）.*scripts\/sched\/install\.mjs --add/);
    r = node(env, I, '--clear', 'aaaaaaaa', 'off');
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(!JSON.parse(fs.readFileSync(cfgFile, 'utf8')).jobs.aaaaaaaa.clear);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// 一轮结束时额度 100%（一小时后恢复）：模拟那一轮 busy → idle
async function quotaTurn(sch, f) {
  f.env.rateLimits = [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(f.env.t + 3_600_000).toISOString() }];
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1);
  f.env.status = 'idle'; await sch.onState(f.$, 'idle'); await ticks(sch, f, 1);
}

test('#549 G：被额度打断、欠着接续时不清；接续真的跑完以后再闲 60 秒才清', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.tokens = 260_000;
  await quotaTurn(sch, f);
  assert.ok(sch.s.owed?.resume, '欠一次接续');
  await ticks(sch, f, 13); // 闲 65 秒，state.json 读不到：照旧欠着
  assert.strictEqual(f.clears.length, 0, '欠着接续：不清');
  f.env.t = sch.s.owed.resume.due; f.env.rateLimits = [];
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 1); assert.match(f.submits[0], /^额度恢复了/);
  assert.strictEqual(f.clears.length, 0);
  await runTurn(sch, f);
  assert.ok(!sch.s.owed?.resume, '接续跑完：删掉');
  await ticks(sch, f, 13);
  assert.deepStrictEqual(f.clears, ['command'], '跑完、再闲 60 秒：清');
});

test('#549 H：那一轮已经收尾（state.json 是 done、在那一轮开始以后）就删掉 resume、不交、不挡清；working / blocked / 读不到照旧交', async () => {
  const STATE = '/jobs/aaaaaaaa/state.json';
  for (const [st, settled] of [['done', true], ['working', false], ['blocked', false], [null, false], ['{坏的', false]]) {
    const f = fakeEnv(), sch = await loadSch();
    f.register(); f.todo('');
    await sch.onStart(f.$, 'bg');
    await ticks(sch, f, 1);
    f.env.tokens = 260_000;
    modNext(sch, f);
    await quotaTurn(sch, f);
    if (st === '{坏的') f.files.set(STATE, st);
    else if (st) f.files.set(STATE, JSON.stringify({ state: st, updatedAt: new Date(f.env.t).toISOString() }));
    await ticks(sch, f, 14);
    const label = `state=${st}`;
    if (settled) {
      assert.ok(!sch.s.owed?.resume && !f.files.has(f.OWED), label + '：删掉');
      assert.match(f.files.get(f.LOG), /resume skipped: last turn settled/);
      assert.deepStrictEqual(f.clears, ['command'], label + '：不挡清空');
    } else {
      assert.ok(sch.s.owed?.resume, label + '：照旧欠着');
      assert.strictEqual(f.clears.length, 0, label + '：不清');
    }
    f.env.t = Date.parse(f.env.rateLimits[0].resetsAt) + 1000; f.env.rateLimits = [];
    await ticks(sch, f, 1);
    assert.strictEqual(f.submits.length, settled ? 0 : 1, label + (settled ? '：不交' : '：到时交接续'));
  }
  // 那一轮开始以前就是 done（旧的）：不算收尾
  const { settledSince } = await import('../scripts/sched/mod/hooks/decide.mjs');
  assert.strictEqual(settledSince(JSON.stringify({ state: 'done', updatedAt: '2026-12-03T00:00:00Z' }), Date.parse('2026-12-03T01:00:00Z')), false);
});

test('#549 小问题：清过以后比 5 秒短的一轮也算跑过一轮（事件里记）；清空自己的 busy（2 秒内）不算', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('');
  await sch.onStart(f.$, 'bg'); lastByMod(sch);
  f.env.tokens = 260_000;
  await ticks(sch, f, 14);
  assert.strictEqual(f.clears.length, 1);
  f.env.t = sch.s.clearMark.at + 50; // 清空那一刻
  await sch.onState(f.$, 'busy'); await sch.onState(f.$, 'idle'); // 清空命令自己的 busy
  assert.ok(!sch.s.clearMark.turned, '2 秒内的不算');
  f.env.t += 3000;
  modNext(sch, f);
  await sch.onState(f.$, 'busy'); f.env.t += 1000; await sch.onState(f.$, 'idle'); // 1 秒的一轮，轮询看不到
  assert.ok(sch.s.clearMark.turned, '事件里记到了');
  f.env.tokens = 270_000;
  await ticks(sch, f, 13);
  assert.strictEqual(f.clears.length, 2, '跑过一轮、数字也变了：再清');
});

test('#549 引擎的规则：$ 不传出去、$.env.get 只收字面的名字；scheduler.mjs、decide.mjs 不碰 $（违反了整个 Mod 载入不了、一行记录都没有）', () => {
  const H = path.join(ROOT, 'scripts/sched/mod/hooks');
  const code = (f) => fs.readFileSync(path.join(H, f), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const reg = code('register.ts').replace(/async \(\$, e, next\)/g, 'HOOK'); // hook 自己的参数列可以有 $
  assert.doesNotMatch(reg, /[(,]\s*\$\s*[,)]/, 'register.ts 把 $ 当参数传出去了：传给 import 进来的函数，引擎会拒绝载入整个 Mod（同一个档里的函数它追得到、可以，这里一律不传，省得分不清）');
  assert.doesNotMatch(reg, /=\s*\$\s*[;\n]|\.\.\.\$\b|return\s+\$\s*[;\n]/, 'register.ts 把 $ 存起来、展开或回传了');
  for (const m of reg.matchAll(/\$\.env\.get\(([^)]*)\)/g)) assert.match(m[1], /^'[A-Z_]+'$/, `$.env.get 要字面的名字：${m[0]}`);
  for (const f of ['scheduler.mjs', 'decide.mjs']) assert.doesNotMatch(code(f).replace(/\$\{/g, ''), /\$/, `${f} 用到了 $：只能用 register.ts 组的 io`);
});

// ---------- #547 revive.mjs：登记在 Mod 的 job 被收回时叫回来 ----------
test('#547 revive 决定：在就不叫；不见了先等宽限；有能做的事、没暂停、读得到 state 才叫；退避加倍，连着 3 次失败就停手', async () => {
  const { decideRevive, REVIVE } = await import('../scripts/sched/revive.mjs');
  const st = { sessionId: '8f2d7f4f-3d9a', cwd: 'C:\\temple\\jingshan' };
  const base = { now: T, alive: false, paused: false, todoText: '做 A\n', st, rec: {} };
  assert.deepStrictEqual(decideRevive({ ...base, alive: true }), { action: 'none', why: 'alive', rec: {} });
  let d = decideRevive(base);
  assert.deepStrictEqual([d.action, d.why, d.rec.goneSince], ['wait', 'grace', T], '刚不见：先等（刚 stop 就 resume 会开副本）');
  for (const [why, over] of [['pause', { paused: true }], ['no-work', { todoText: '等：CI\n' }], ['no-state', { st: null }], ['no-state', { st: { sessionId: 'x' } }], ['stopped', { st: { ...st, state: 'stopped' } }]])
    assert.strictEqual(decideRevive({ ...base, ...over, now: T + REVIVE.graceMs, rec: { goneSince: T } }).why, why, why);
  let now = T + REVIVE.graceMs, rec = { goneSince: T };
  const seq = [];
  for (let i = 0; i < 12; i++) {
    d = decideRevive({ ...base, now, rec });
    seq.push(d.action === 'wait' ? '.' : d.action === 'resume' ? 'R' : d.action === 'give-up' ? 'X' : 'n');
    rec = d.rec; now += 60_000;
  }
  // 第 1 次马上叫；之后 5、10 分钟退避；3 次都没回来就停手，只记一次
  assert.strictEqual(seq.join(''), 'R....R......', '第 0 分钟叫；退避 5 分钟，第 5 分钟再叫；再退避 10 分钟');
  // 跑完 40 分钟：一共叫 3 次，然后停手一次，之后都是 gave-up
  now = T + REVIVE.graceMs; rec = { goneSince: T };
  const acts = [];
  for (let i = 0; i < 40; i++) { d = decideRevive({ ...base, now, rec }); acts.push(d.action); rec = d.rec; now += 60_000; }
  assert.strictEqual(acts.filter((a) => a === 'resume').length, 3);
  assert.strictEqual(acts.filter((a) => a === 'give-up').length, 1);
  assert.strictEqual(decideRevive({ ...base, now, rec }).why, 'gave-up');
  // 回来了：清零
  d = decideRevive({ ...base, alive: true, rec });
  assert.deepStrictEqual([d.why, d.rec], ['back', {}]);
});

test('#547 revive --once：用完整 sessionId、从 state.json 的 cwd、不带参数 resume；在的、没登记的不叫', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'revive-'));
  try {
    const sched = path.join(d, 'sched'), jobs = path.join(d, 'jobs'), wake = path.join(d, 'wake');
    const todo = path.join(d, 'todo.txt'); fs.writeFileSync(todo, '做 A\n');
    fs.mkdirSync(sched, { recursive: true });
    fs.writeFileSync(path.join(sched, 'config.json'), JSON.stringify({ jobs: { aaaaaaaa: { todo, handoff: path.join(d, 'h.md') }, bbbbbbbb: { todo } } }));
    for (const j of ['aaaaaaaa', 'bbbbbbbb']) { fs.mkdirSync(path.join(jobs, j), { recursive: true }); fs.writeFileSync(path.join(jobs, j, 'state.json'), JSON.stringify({ sessionId: `${j}-1111-2222`, cwd: d })); }
    const calls = path.join(d, 'calls.txt'), fake = path.join(d, 'fake.mjs');
    fs.writeFileSync(fake, `import fs from 'node:fs';
const a = process.argv.slice(2);
if (a[0] === 'agents') console.log(JSON.stringify([{ id: 'bbbbbbbb' }, { id: '37d64872' }]));
else { fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify({ a, cwd: process.cwd() }) + '\\n'); console.log('note: woke session ' + a[1].slice(0, 8)); }`);
    const env = { ...process.env, SCHED_HOME: sched, CLAUDE_JOBS_HOME: jobs, WAKE_HOME: wake, WAKE_CLAUDE_CMD: JSON.stringify([process.execPath, fake]) };
    const run = () => spawnSync(process.execPath, [path.join(ROOT, 'scripts/sched/revive.mjs'), '--once'], { env, encoding: 'utf8' });
    let r = run();
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(!fs.existsSync(calls), '刚不见：宽限内不叫');
    // 宽限过了（把 goneSince 往前拨）
    const rf = path.join(sched, 'state', 'aaaaaaaa', 'revive.json');
    fs.writeFileSync(rf, JSON.stringify({ ...JSON.parse(fs.readFileSync(rf, 'utf8')), goneSince: Date.now() - 200_000 }));
    r = run();
    assert.strictEqual(r.status, 0, r.stderr);
    const got = fs.readFileSync(calls, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.strictEqual(got.length, 1, '只叫 aaaaaaaa（bbbbbbbb 还在）');
    assert.deepStrictEqual(got[0].a.slice(0, 3), ['--resume', 'aaaaaaaa-1111-2222', '--bg'], '完整 sessionId、不带别的参数');
    assert.strictEqual(got[0].a.length, 4);
    assert.match(got[0].a[3], /读交接档 .*h\.md 开机/);
    assert.strictEqual(fs.realpathSync(got[0].cwd), fs.realpathSync(d), 'state.json 的 cwd');
    assert.match(fs.readFileSync(path.join(sched, 'state', 'aaaaaaaa', 'revive.log'), 'utf8'), /gone; claude --resume aaaaaaaa-1111-2222 --bg.*exit 0 note: woke session/);
    // 马上再跑：退避内不再叫
    run();
    assert.strictEqual(fs.readFileSync(calls, 'utf8').trim().split('\n').length, 1);
    // 暂停了：不叫
    fs.mkdirSync(path.join(wake, 'state', 'aaaaaaaa'), { recursive: true }); fs.writeFileSync(path.join(wake, 'state', 'aaaaaaaa', 'pause'), '');
    fs.writeFileSync(rf, JSON.stringify({ goneSince: 0, fails: 0 }));
    run();
    assert.strictEqual(fs.readFileSync(calls, 'utf8').trim().split('\n').length, 1, '暂停不叫');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// ---------- #547 7458556199：等自己的后台命令时不空转（BlueV8 c0d35414 12-06 13:19–13:48 的 mod.log 重现） ----------
test('#547 7458556199 bg-wait（decide）：上一轮留着自己开的后台命令、待办没变就不交；命令做完、待办变了、满 60 分钟、resume 到期、boot 照交', async () => {
  const { bgTasks, settledSince } = await import('../scripts/sched/mod/hooks/decide.mjs');
  const lastTurn = { at: T - 60_000, snap: '做一件事', bg: ['b1'] };
  const running = { b1: T - 120_000 };
  assert.strictEqual(decideSubmit({ ...base, lastTurn, running }).why, 'bg-wait');
  assert.strictEqual(decideSubmit({ ...base, lastTurn, running: {} }).submit, true, '命令做完（fan 里没了）：回到平常的规则');
  assert.strictEqual(decideSubmit({ ...base, todoText: '做一件事\n新的事\n', lastTurn, running }).submit, true, '新的事：交');
  assert.strictEqual(decideSubmit({ ...base, lastTurn, running: { b1: T - DEFAULTS.bgWaitMaxMs } }).submit, true, '满 60 分钟：不再等它');
  assert.strictEqual(decideSubmit({ ...base, lastTurn, running, owed: { resume: { due: T - 1 } } }).why, 'owed-resume', 'resume 到期照交');
  assert.match(decideSubmit({ ...base, lastTurn, running, owed: { boot: true } }).why, /\+boot$/, '清空后的 boot 照交');
  assert.strictEqual(decideSubmit({ ...base, lastTurn: { ...lastTurn, bg: [] }, running }).submit, true, '不是那一轮开的（早就在跑的监看）不算');
  assert.strictEqual(decideSubmit({ ...base, lastTurn, running, lastDone: { snap: '做一件事', at: T - 1000 } }).why, 'bg-wait', 'bg-wait 先于退避');
  assert.strictEqual(decideSubmit({ ...base, lastTurn, running: {}, lastDone: { snap: '做一件事', at: T - 1000 } }).why, 'same-items-backoff', '做完以后照旧退避');
  // bgTasks：fan 的 id、startedAt；读不懂、没有 fan 都当没有
  const st = JSON.stringify({ fan: [{ id: 'old', startedAt: 100 }, { id: 'new', startedAt: 200 }, { id: 'bad' }] });
  assert.deepStrictEqual(bgTasks(st, 150), { running: { old: 100, new: 200 }, since: ['new'] });
  assert.deepStrictEqual(bgTasks('{坏的', 0), { running: {}, since: [] });
  assert.deepStrictEqual(bgTasks(JSON.stringify({ state: 'done' }), 0), { running: {}, since: [] });
  // settledSince：默认只认 done（resume 用）；先清再交另外认 blocked
  const blocked = JSON.stringify({ state: 'blocked', updatedAt: new Date(T).toISOString() });
  assert.strictEqual(settledSince(blocked, T - 1), false);
  assert.strictEqual(settledSince(blocked, T - 1, ['done', 'blocked']), true);
  assert.strictEqual(settledSince(JSON.stringify({ state: 'working', updatedAt: new Date(T).toISOString() }), T - 1, ['done', 'blocked']), false);
});

// state.json：fan 放后台命令（和真的一样：开了就写进去、做完就消失）
function setFan(f, list, state = 'working') {
  f.files.set('/jobs/aaaaaaaa/state.json', JSON.stringify({ state, updatedAt: new Date(f.env.t).toISOString(), fan: list }));
}
// 交进去的那一轮：busy，跑 2 圈，中间做 during()（开后台命令、改待办），再 idle
async function modTurn(sch, f, during) {
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 2);
  await during();
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
}

test('#547 7458556199 重现 c0d35414：那一轮改了那一行、留着后台测量 → 测量跑着一次都不交；做完由后台通知叫醒会话接着做，Mod 不多交', async () => {
  const f = fakeEnv(), sch = await loadSch();
  const watcher = { id: 'bwatch', kind: 'shell', startedAt: f.env.t - 86_400_000 }; // 早就在跑的监看，不算
  f.register(); f.todo('V2 任务 1\n'); setFan(f, [watcher]);
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 1, '有事：交');
  await modTurn(sch, f, async () => {
    setFan(f, [watcher, { id: 'bmeas', kind: 'shell', startedAt: f.env.t }]);
    f.todo('V2 任务 1：回归在后台跑，跑完写报告\n'); // 改了字，还是能做的事（会话没改成「等：」）
  });
  await ticks(sch, f, 12 * 30);
  assert.strictEqual(f.submits.length, 1, '测量跑了 30 分钟：一次都不交（以前 13:29、13:34、13:44 交了 3 次）');
  assert.match(f.files.get(f.LOG), /same-items streak 0, bg bmeas\)/);
  assert.match(f.files.get(f.LOG), /-> bg-wait/);
  // 测量做完：后台通知叫醒会话（不是 Mod 交的），这一轮写完报告、删掉那一行
  setFan(f, [watcher]);
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 2);
  f.todo('');
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  await ticks(sch, f, 12 * 90);
  assert.strictEqual(f.submits.length, 1, '会话自己接着做完了：Mod 不多交');
});

test('#547 7458556199 那一轮改了那一行的字、没有后台命令：比的是结束时的待办，退避 5 分钟才再交（以前马上又交）', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('做 A\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  await modTurn(sch, f, async () => { f.todo('做 A：第一步做完了\n'); });
  await ticks(sch, f, 1);
  assert.match(f.files.get(f.LOG), /same-items streak 0\)/);
  assert.strictEqual(f.submits.length, 1, '刚做完、待办没再变：不马上交');
  await ticks(sch, f, 58);
  assert.strictEqual(f.submits.length, 1, '5 分钟内不交');
  await ticks(sch, f, 2);
  assert.strictEqual(f.submits.length, 2, '5 分钟到了再交一次（真的还没做完的事照样推进）');
});

test('#547 7458556199 等后台命令时来了新的事：马上交；后台通知丢了（命令没了、会话没醒）：照退避再交一次', async () => {
  { // 新的事
    const f = fakeEnv(), sch = await loadSch();
    f.register(); f.todo('做 A\n'); setFan(f, []);
    await sch.onStart(f.$, 'bg');
    await ticks(sch, f, 1);
    await modTurn(sch, f, async () => { setFan(f, [{ id: 'bbuild', kind: 'shell', startedAt: f.env.t }]); });
    await ticks(sch, f, 24);
    assert.strictEqual(f.submits.length, 1, '构建跑着：不交');
    f.todo('做 A\n新点名 600\n');
    await ticks(sch, f, 1);
    assert.strictEqual(f.submits.length, 2, '新的事：下一圈就交');
  }
  { // 命令没了但会话没被叫醒：不卡住，照退避（结束后 5 分钟）交一次
    const f = fakeEnv(), sch = await loadSch();
    f.register(); f.todo('做 A\n'); setFan(f, []);
    await sch.onStart(f.$, 'bg');
    await ticks(sch, f, 1);
    await modTurn(sch, f, async () => { setFan(f, [{ id: 'bbuild', kind: 'shell', startedAt: f.env.t }]); });
    await ticks(sch, f, 12);
    setFan(f, []);
    await ticks(sch, f, 46);
    assert.strictEqual(f.submits.length, 1, '还在退避（结束后不到 5 分钟）');
    await ticks(sch, f, 3);
    assert.strictEqual(f.submits.length, 2, '命令没了、到了退避：交一次');
  }
});

test('#610 Codex P1：比 5 秒一圈还短、被额度打断的一轮（state=blocked）也欠 resume、不清（轮询看不到，靠事件）', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.tokens = 200_000;
  f.env.rateLimits = [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(f.env.t + 3_600_000).toISOString() }];
  // 两圈之间：busy 1 秒就 idle，轮询的 status 一直是 idle
  f.env.t += 1000; await sch.onState(f.$, 'busy');
  f.todo('做 A\n');
  f.env.t += 1000;
  f.files.set('/jobs/aaaaaaaa/state.json', JSON.stringify({ state: 'blocked', updatedAt: new Date(f.env.t).toISOString() }));
  await sch.onState(f.$, 'idle');
  await ticks(sch, f, 1);
  assert.ok(sch.s.owed?.resume, '欠一次 resume');
  assert.match(f.files.get(f.LOG), /turn ended at quota limit/);
  assert.strictEqual(f.clears.length, 0, 'blocked 但欠着 resume：不清');
  await ticks(sch, f, 12);
  assert.strictEqual(f.clears.length, 0, '之后也不清');
  assert.match(f.files.get(f.LOG), /items-not-settled|clear=owed-resume/);
});

test('#547 7458556199 等后台命令时被额度打断：resume 到期照交（不被 bg-wait 挡住）', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('做 A\n'); setFan(f, []);
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.rateLimits = [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(f.env.t + 600_000).toISOString() }];
  await modTurn(sch, f, async () => { setFan(f, [{ id: 'blong', kind: 'shell', startedAt: f.env.t }]); });
  await ticks(sch, f, 1);
  assert.ok(sch.s.owed?.resume, '欠一次 resume');
  f.env.t = Date.parse(f.env.rateLimits[0].resetsAt) + 1000; f.env.rateLimits = [];
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 2, 'resume 到期：交');
  assert.ok(f.submits[1].startsWith('额度恢复了'), '交的是 resume');
});

// 用户级插件只在 plugin.json 的 version 变了才换 ~/.claude/plugins/cache 里那份；换上没有，看 mod.log 的 MOD_VERSION（README「换新版本」第 5 步）。
// #610 改了 Mod、没把 version 加 1：plugin update 不换，旧版照跑也看不出来。所以改了 mod/ 的档：version 加 1、MOD_VERSION 换新名字，再在表尾加一行（sha256 照失败讯息填）。
const MOD_RELEASES = [
  { version: '0.1.0', mod: '549' },
  { version: '0.1.1', mod: '547-settled' },
  { version: '0.1.2', mod: '547-bgwait', sha256: '6975695991f94669f223476315ab2b74908dd8bbfe6066b466042dc82224270c' },
  { version: '0.1.3', mod: '547-idleclear', sha256: '33a5a88685de0c43f87942cddb5c69c77f62098c1409ffa3d8f9aff86116f9e7' },
  { version: '0.1.4', mod: '546-notice', sha256: '635622ab0ba85aa9f50dcbcc7d55090f5dc6dec899d500119f51d39a6f485ed1' },
  { version: '0.1.5', mod: '546-recheck', sha256: '9007f628bdaf693301674211e90529d36b54c637115cccfc0509341d73acb687' },
  { version: '0.1.6', mod: '546-byother', sha256: '816274d44b32f00f73798208b9d60f1274ba72b9ad847fc1a9b8b52012053015' },
  { version: '0.1.7', mod: '618-turnstart', sha256: 'b12c699a31ed924b0766d9d0580320f050e244fca199393f36d97437a689d800' },
  { version: '0.1.8', mod: '546-cache', sha256: '06c4bb4ab26bd2674d36f5640a2d7ba94aef6938a7e7f1649758a690868bc222' },
];

function modTreeHash() {
  const dir = path.join(ROOT, 'scripts/sched/mod');
  const files = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (r === '.claude-plugin') continue; // plugin.json 本身、引擎生成的 types/
      if (e.isDirectory()) walk(r); else files.push(r);
    }
  };
  walk('');
  const h = crypto.createHash('sha256');
  for (const f of files.sort()) h.update(`${f}\n${fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n')}\n`);
  return h.digest('hex');
}

test('#610 改了 Mod 就要换 plugin.json 的 version 和 MOD_VERSION（不然 plugin update 不换、mod.log 看不出来）', () => {
  const last = MOD_RELEASES.at(-1);
  const sha = modTreeHash();
  assert.strictEqual(sha, last.sha256, `scripts/sched/mod 改过了：plugin.json 的 version 加 1、scheduler.mjs 的 MOD_VERSION 换新名字，在 MOD_RELEASES 尾加一行，sha256 填 ${sha}`);
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/sched/mod/.claude-plugin/plugin.json'), 'utf8'));
  assert.strictEqual(plugin.version, last.version, 'plugin.json 的 version 要和表尾一样');
  const mod = fs.readFileSync(path.join(ROOT, 'scripts/sched/mod/hooks/scheduler.mjs'), 'utf8').match(/export const MOD_VERSION = '([^']+)'/)[1];
  assert.strictEqual(mod, last.mod, 'MOD_VERSION 要和表尾一样');
  assert.strictEqual(new Set(MOD_RELEASES.map((r) => r.version)).size, MOD_RELEASES.length, 'version 不能重用');
  assert.strictEqual(new Set(MOD_RELEASES.map((r) => r.mod)).size, MOD_RELEASES.length, 'MOD_VERSION 不能重用');
});

// ---------- #547 reload.mjs：换版以后逐个重开登记的 job（7459042726） ----------
const iso = (ms) => new Date(ms).toISOString();
test('#547 reload 判断：已换上、欠额度接续、没有 state 都跳过；闲不闲看 tempo 和最后一行 session.state；欠 boot 带开机提示', async () => {
  const { planJob, idleSince, loadedIn, promptFor, childEnv, lastTick } = await import('../scripts/sched/reload.mjs');
  const now = Date.now();
  const old = [`${iso(now - 600_000)} [a] registered: mod=547-settled job=x sid=s owed=null`, `${iso(now - 500_000)} [a] session.state idle`, `${iso(now - 400_000)} [a] tick 9 status=idle items=0 ctx=1 rl= owed={"boot":true} clear=x -> only-waiting`];
  const st = { sessionId: 'x-1', cwd: 'C:/x', tempo: 'idle' };
  assert.strictEqual(planJob({ lines: old, ver: '547-bgwait', st }), 'go');
  assert.strictEqual(planJob({ lines: old, ver: '547-settled', st }), 'loaded');
  assert.strictEqual(planJob({ lines: old, ver: '547-bgwait', st: { cwd: 'C:/x' } }), 'no-state');
  assert.strictEqual(planJob({ lines: [...old, `${iso(now)} [a] tick 10 status=idle owed={"resume":{"at":1}} clear=x`], ver: '547-bgwait', st }), 'owed-resume');
  assert.ok(!loadedIn([`${iso(now)} [a] unregistered: mod=547-bgwait`], '547-bgwait'), 'unregistered 不算');
  assert.ok(!loadedIn(old, '547-settled', now - 1000), '只算 since 以后的');
  assert.strictEqual(idleSince(old, 'idle'), now - 500_000);
  assert.strictEqual(idleSince(old, 'active'), null, 'tempo active 不算闲');
  assert.strictEqual(idleSince([...old, `${iso(now)} [a] session.state busy`], 'idle'), null);
  assert.strictEqual(idleSince([`${iso(now)} [a] tick 1 status=idle`], 'idle'), null, '没有 session.state 不当成闲');
  const c = { todo: 'T.txt', boot: '先读交接档。' };
  const todoText = '# 注解\n等：CI\n做 #12\n';
  assert.ok(promptFor({ ver: 'v', c, tick: lastTick(old), todoText }).startsWith('先读交接档。 【Mod 换版重开'), '欠 boot：开机提示放前面');
  assert.ok(promptFor({ ver: 'v', c, tick: 'owed=null', todoText }).startsWith('【Mod 换版重开'));
  assert.match(promptFor({ ver: 'v', c, todoText }), /待办档 T\.txt/);
  assert.strictEqual(promptFor({ ver: 'v', c, tick: lastTick(old), todoText: '# 注解\n等：CI\n\n' }), null, '待办没有能做的事：不交提示（维护者 2026-12-08：没事就不叫醒）');
  assert.strictEqual(promptFor({ ver: 'v', c }), null, '待办档读不到也不交');
  assert.deepStrictEqual(childEnv({ CLAUDE_JOB_DIR: 'j', CLAUDECODE: '1', PATH: 'p' }), { PATH: 'p' });
});

test('#547 reload 整个跑：放暂停档 → 闲了才 stop → 不在列表再用完整 sessionId 不带参数 resume（待办没事连提示也不带）→ 见到新版删暂停档；忙的等不到就删暂停档跳过', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'reload-'));
  try {
    const sched = path.join(d, 'sched'), jobs = path.join(d, 'jobs'), wake = path.join(d, 'wake');
    const now = Date.now(), V = '547-bgwait';
    const J = { aaaaaaaa: 'idle', bbbbbbbb: 'loaded', cccccccc: 'owed-resume', dddddddd: 'busy', eeeeeeee: 'paused' };
    const conf = {};
    for (const [j, kind] of Object.entries(J)) {
      conf[j] = { todo: path.join(d, `${j}.txt`), boot: `开机${j}。` };
      fs.mkdirSync(path.join(jobs, j), { recursive: true });
      fs.writeFileSync(path.join(jobs, j, 'state.json'), JSON.stringify({ sessionId: `${j}-1111-2222`, cwd: d, tempo: kind === 'busy' ? 'active' : 'idle' }));
      const log = [`${iso(now - 600_000)} [o] registered: mod=547-settled job=${j} sid=s owed=null`, `${iso(now - 500_000)} [o] session.state idle`,
        `${iso(now - 400_000)} [o] tick 9 status=idle owed=${kind === 'owed-resume' ? '{"resume":{"at":1}}' : '{"boot":true}'} clear=x`];
      if (kind === 'loaded') log.push(`${iso(now - 300_000)} [n] registered: mod=${V} job=${j} sid=s owed=null`);
      fs.mkdirSync(path.join(sched, 'state', j), { recursive: true });
      fs.writeFileSync(path.join(sched, 'state', j, 'mod.log'), log.join('\n') + '\n');
    }
    fs.writeFileSync(path.join(sched, 'config.json'), JSON.stringify({ jobs: conf }));
    fs.writeFileSync(conf.aaaaaaaa.todo, '做 #12\n'); fs.writeFileSync(conf.eeeeeeee.todo, '# 注解\n等：CI\n');
    fs.mkdirSync(path.join(wake, 'state', 'eeeeeeee'), { recursive: true }); fs.writeFileSync(path.join(wake, 'state', 'eeeeeeee', 'pause'), 'by hand');
    const listedF = path.join(d, 'listed.json'), calls = path.join(d, 'calls.txt'), fake = path.join(d, 'fake.mjs');
    fs.writeFileSync(listedF, JSON.stringify(Object.keys(J)));
    fs.writeFileSync(fake, `import fs from 'node:fs'; import path from 'node:path';
const a = process.argv.slice(2), L = ${JSON.stringify(listedF)}, ids = JSON.parse(fs.readFileSync(L, 'utf8'));
const rec = (o) => fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify({ a, cwd: process.cwd(), jobDir: process.env.CLAUDE_JOB_DIR ?? null, ...o }) + '\\n');
if (a[0] === 'agents') console.log(JSON.stringify(ids.map((id) => ({ id }))));
else if (a[0] === 'stop') { rec({ paused: fs.existsSync(path.join(${JSON.stringify(wake)}, 'state', a[1], 'pause')) }); fs.writeFileSync(L, JSON.stringify(ids.filter((i) => i !== a[1]))); console.log('stopped ' + a[1]); }
else { const j = a[1].slice(0, 8); rec({}); fs.writeFileSync(L, JSON.stringify([...ids, j]));
  fs.appendFileSync(path.join(${JSON.stringify(sched)}, 'state', j, 'mod.log'), new Date().toISOString() + ' [n] registered: mod=${V} job=' + j + ' sid=s owed=null\\n'); console.log('backgrounded · ' + j); }`);
    const inbox = path.join(d, 'inbox.txt');
    const env = { ...process.env, SCHED_HOME: sched, CLAUDE_JOBS_HOME: jobs, WAKE_HOME: wake, CLAUDE_JOB_DIR: 'me', WAKE_CLAUDE_CMD: JSON.stringify([process.execPath, fake]),
      RELOAD_CFG: JSON.stringify({ idleMs: 50, waitIdleMs: 400, goneMs: 2000, graceMs: 10, regMs: 3000, pollMs: 20 }) };
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/sched/reload.mjs'), V, ...Object.keys(J), '--inbox', inbox], { env, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    const got = fs.readFileSync(calls, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepStrictEqual(got.map((g) => `${g.a[0]} ${g.a[1]}`), ['stop aaaaaaaa', '--resume aaaaaaaa-1111-2222', 'stop eeeeeeee', '--resume eeeeeeee-1111-2222'], '只重开 a、e：b 已换上、c 欠接续、d 一直忙');
    assert.ok(got.filter((g) => g.a[0] === 'stop').every((g) => g.paused), 'stop 时暂停档在');
    const res = got.find((g) => g.a[0] === '--resume');
    assert.strictEqual(res.a.length, 4, '不带别的参数');
    assert.ok(res.a[3].startsWith('开机aaaaaaaa。 【Mod 换版重开'), '欠 boot：带开机提示');
    assert.deepStrictEqual(got.find((g) => g.a[1] === 'eeeeeeee-1111-2222').a, ['--resume', 'eeeeeeee-1111-2222', '--bg'], 'e 的待办只有等：不带提示，不叫醒模型');
    assert.strictEqual(fs.realpathSync(res.cwd), fs.realpathSync(d), 'state.json 的 cwd');
    assert.ok(got.every((g) => g.jobDir === null), '子进程不带 CLAUDE_JOB_DIR');
    assert.ok(!fs.existsSync(path.join(wake, 'state', 'aaaaaaaa', 'pause')), 'a 换好删暂停档');
    assert.ok(!fs.existsSync(path.join(wake, 'state', 'dddddddd', 'pause')), 'd 等不到闲：暂停档也删');
    assert.strictEqual(fs.readFileSync(path.join(wake, 'state', 'eeeeeeee', 'pause'), 'utf8'), 'by hand', '原本的暂停档不动');
    assert.match(fs.readFileSync(inbox, 'utf8'), /aaaaaaaa ok，bbbbbbbb loaded，cccccccc owed-resume，dddddddd busy，eeeeeeee ok/);
    assert.match(fs.readFileSync(path.join(sched, `reload-${V}.log`), 'utf8'), /aaaaaaaa: OK/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// ---------- #546 ②B 一轮中间过线插一句、④ 开机提示报交接档大小（Fable 7519404113） ----------
test('#546 ②B decideNotice：busy 过 15 万插一次、过 25 万再插一次；掉回 15 万以下才重新计；闲着、暂停、等审批、旧数字都不插', async () => {
  const { decideNotice, noticeText, DEFAULTS } = await import('../scripts/sched/mod/hooks/decide.mjs');
  assert.strictEqual(DEFAULTS.handoffTokens, 250_000);
  const b = { status: 'busy', noticed: 0 };
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 149_999 }), { level: 0, noticed: 0 });
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 150_000 }), { level: 1, noticed: 1 }, '过 15 万：插');
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 200_000, noticed: 1 }), { level: 0, noticed: 1 }, '同一条线只插一次');
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 250_000, noticed: 1 }), { level: 2, noticed: 2 }, '过 25 万再插一次');
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 300_000, noticed: 2 }), { level: 0, noticed: 2 });
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 260_000 }), { level: 2, noticed: 2 }, '一下跳过 25 万：只插 25 万那句');
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 40_000, noticed: 2 }), { level: 0, noticed: 0 }, '清空、压缩后掉回去：重新计');
  assert.deepStrictEqual(decideNotice({ ...b, tokens: 160_000, noticed: 0 }), { level: 1, noticed: 1 }, '重新计以后再过线又插');
  for (const [k, v] of [['status', 'idle'], ['status', 'waiting'], ['waitingFor', 'permission'], ['paused', true], ['stale', true]])
    assert.deepStrictEqual(decideNotice({ ...b, tokens: 160_000, [k]: v }), { level: 0, noticed: 0 }, `${k}=${v} 不插（闲着插会另开一轮）`);
  assert.deepStrictEqual(decideNotice({ ...b, tokens: undefined, noticed: 1 }), { level: 0, noticed: 1 }, '读不到数字：不动');
  const t1 = noticeText(1, 153_456), t2 = noticeText(2, 251_000);
  assert.match(t1, /上下文 15\.3 万/); assert.match(t1, /result:/); assert.match(t1, /不用「等：」开头/); assert.match(t1, /不用马上停/);
  assert.doesNotMatch(t1, /25 万/);
  assert.match(t2, /上下文 25\.1 万/); assert.match(t2, /过了 25 万：先把交接/);
  assert.match(noticeText(2, 77_522, { handoffTokens: 70_926 }), /上下文 7\.8 万.*过了 7\.1 万：先把交接/, '门槛照设定写（2026-12-08 实测时写死的 25 万对不上）');
});

test('#546 ②B scheduler：一轮中间过线用 wait:false 插一句、只插一次；两轮之间不插、不多交；清空后的旧数字不插', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.status = 'busy'; await sch.onState(f.$, 'busy');
  f.env.tokens = 120_000; await ticks(sch, f, 2);
  assert.strictEqual(f.args.length, 0, '不到 15 万不插');
  f.env.tokens = 155_000; await ticks(sch, f, 3);
  assert.strictEqual(f.args.length, 1, '过 15 万插一次（3 圈也只一次）');
  assert.strictEqual(f.args[0].wait, false, 'wait:false：进正在跑的那一轮，不另开一轮');
  assert.match(f.args[0].text, /上下文 15\.5 万/);
  assert.match(f.files.get(f.LOG), /notice level 1 inserted: ctx=155000/);
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  f.env.tokens = 260_000; await ticks(sch, f, 5);
  assert.strictEqual(f.args.length, 1, '闲着过 25 万不插（插了会另开一轮）；待办只有等：也不交');
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 2);
  assert.strictEqual(f.args.length, 2, '下一轮 busy 时插 25 万那句');
  assert.match(f.args[1].text, /过了 25 万/); assert.strictEqual(f.args[1].wait, false);
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  // 人工清空：usage 还报清空前的数字，不当真；数字掉下来才重新计
  f.files.set(f.CLEAR_NOW, 'command'); await ticks(sch, f, 1);
  assert.strictEqual(f.clears.length, 1);
  f.env.status = 'busy'; await sch.onState(f.$, 'busy');
  await ticks(sch, f, 2);
  assert.strictEqual(f.args.length, 2, '清空后旧数字（26 万）不插');
  f.env.tokens = 50_000; await ticks(sch, f, 1);
  f.env.tokens = 151_000; await ticks(sch, f, 1);
  assert.strictEqual(f.args.length, 3, '掉回去以后再过 15 万：又插');
  // 暂停不插
  f.env.tokens = 40_000; await ticks(sch, f, 1);
  f.files.set('/h/.claude/wake/state/aaaaaaaa/pause', 'x');
  f.env.tokens = 170_000; await ticks(sch, f, 2);
  assert.strictEqual(f.args.length, 3, '暂停不插');
});

test('#546 ②B scheduler：这一圈 await 时那一轮结束了（usage 期间来了 idle）：不插；下一轮 busy 再插（#616 Codex）', async () => {
  const f = fakeEnv(), sch = await loadSch();
  f.register(); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.status = 'busy'; await sch.onState(f.$, 'busy');
  const usage = f.$.session.usage;
  f.$.session.usage = async () => { f.env.status = 'idle'; await sch.onState(f.$, 'idle'); f.$.session.usage = usage; return usage(); };
  f.env.tokens = 155_000; await ticks(sch, f, 3);
  assert.strictEqual(f.args.length, 0, '那一轮已经结束：不交 wait:false（会另开一轮）');
  assert.match(f.files.get(f.LOG), /notice level 1 dropped: turn ended before insert/);
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1);
  assert.strictEqual(f.args.length, 1, '没插成的不算插过：下一轮 busy 插');
  assert.strictEqual(f.args[0].wait, false);
});

test('#546 scheduler：人打字的那一轮 20 万、收尾了 → 闲 60 秒不清、待办来了照交不先清；Mod 交的那一轮跑完也闲满 50 分钟才清（#546 Fable 7525943431、7532100071）', async () => {
  const STATE = '/jobs/aaaaaaaa/state.json';
  const f = fakeEnv(), sch = await loadSch();
  f.register({ boot: '读交接档开机' }); f.todo('等：CI\n');
  await sch.onStart(f.$, 'bg');
  await ticks(sch, f, 1);
  f.env.tokens = 200_000;
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1); // 维护者问了一句
  f.files.set(STATE, JSON.stringify({ state: 'done', updatedAt: new Date(f.env.t).toISOString() }));
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  await ticks(sch, f, 20);
  assert.strictEqual(f.clears.length, 0, '闲 100 秒：不清（下一句还要用上下文）');
  f.todo('做 A\n');
  await ticks(sch, f, 1);
  assert.strictEqual(f.clears.length, 0, '待办来了：不先清');
  assert.strictEqual(f.submits.length, 1, '照旧交');
  assert.ok(!f.submits[0].startsWith('读交接档开机'), '没清就没有开机提示');
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1);
  f.todo('等：CI\n');
  f.files.set(STATE, JSON.stringify({ state: 'done', updatedAt: new Date(f.env.t).toISOString() }));
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  await ticks(sch, f, 13);
  assert.strictEqual(f.clears.length, 0, 'Mod 交的那一轮跑完、只剩「等：」：闲 60 秒也不清（缓存还在，Fable 7532100071）');
  await ticks(sch, f, DEFAULTS.idleClearMs / 5000);
  assert.deepStrictEqual(f.clears, ['command'], '闲满 50 分钟：清');
  assert.match(f.files.get(f.LOG), /auto clear \(clear-idle\): ctx=200000 idle=\d+s items=no by=mod/);
});

test('#618 Codex：Mod 那一轮刚结束、5 秒一圈还没处理，人就开了新一轮 → 人那一轮不算 Mod 交的，20 万收尾了闲 60 秒也不清', async () => {
  const STATE = '/jobs/aaaaaaaa/state.json';
  const f = fakeEnv(), sch = await loadSch();
  f.register({ boot: '读交接档开机' }); f.todo('做 A\n');
  await sch.onStart(f.$, 'bg');
  f.env.tokens = 200_000;
  await ticks(sch, f, 1);
  assert.strictEqual(f.submits.length, 1, 'Mod 交了');
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); await ticks(sch, f, 1);
  f.todo('等：CI\n');
  f.env.status = 'idle'; await sch.onState(f.$, 'idle'); // Mod 那一轮结束
  f.env.status = 'busy'; await sch.onState(f.$, 'busy'); // 下一圈之前，维护者问了一句
  await ticks(sch, f, 1);
  f.files.set(STATE, JSON.stringify({ state: 'done', updatedAt: new Date(f.env.t).toISOString() }));
  f.env.status = 'idle'; await sch.onState(f.$, 'idle');
  await ticks(sch, f, 20);
  assert.strictEqual(f.clears.length, 0, '人那一轮：闲 100 秒不清');
  assert.strictEqual(f.submits.length, 1, '只剩「等：」，不交');
});

test('#546 ④ 开机提示：交接档超过 4 KB 加一句叫它精简；没超过、没登记交接档都不加', async () => {
  const { handoffNote } = await import('../scripts/sched/mod/hooks/decide.mjs');
  assert.strictEqual(handoffNote(4096), '', '刚好 4 KB 不加');
  assert.strictEqual(handoffNote(4097), '交接档 4 KB，超过 4 KB：先精简，只留现状和下一步，历史放 Issue。');
  assert.match(handoffNote(10_650), /^交接档 10\.4 KB，超过 4 KB/);
  assert.strictEqual(handoffNote(undefined), '', '读不到大小不加');
  for (const [size, want] of [[5000, true], [3000, false]]) {
    const f = fakeEnv(), sch = await loadSch();
    f.register({ boot: '读交接档开机。', handoff: '/h.md' }); f.todo('做 A\n');
    f.files.set('/h.md', 'x'.repeat(size));
    await sch.onStart(f.$, 'bg');
    f.files.set(f.CLEAR_NOW, 'command'); await ticks(sch, f, 1);
    await ticks(sch, f, 2);
    assert.strictEqual(f.submits.length, 1, '清空后交一次开机提示');
    assert.ok(f.submits[0].startsWith('读交接档开机。'), '开机提示放最前面');
    assert.strictEqual(/交接档 4\.9 KB，超过 4 KB：先精简/.test(f.submits[0]), want, `交接档 ${size} 字节`);
  }
  const f = fakeEnv(), sch = await loadSch();
  f.register({ boot: '开机。' }); f.todo('做 A\n');
  await sch.onStart(f.$, 'bg');
  f.files.set(f.CLEAR_NOW, 'command'); await ticks(sch, f, 3);
  assert.ok(f.submits[0].startsWith('开机。\n\n'), '没登记交接档：照旧');
});
