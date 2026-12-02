// #444 Mod 调度：交不交提示、清不清上下文的纯函数（Fable 7358748435 A2、A3）。
// 不 import 任何东西：Mod 的环境没有 Node，只能 import 插件文件夹里的档；node --test 也直接 import 这一份（test/sched.test.js）。

export const DEFAULTS = {
  consumeMs: 120_000,     // 交了提示、这么久还没看到 busy：当成没交进去，可以再交
  backoffMs: 300_000,     // 上一轮做完、待办一模一样：这么久内不再交（防空转）；连续一样就加倍（5、10、20…分钟）
  backoffMaxMs: 3_600_000, // 加倍到 60 分钟为止
  noResetRetryMs: 1_800_000, // 额度 100% 又没给 resetsAt：闲着不发请求 usage 不会更新，30 分钟试一次（Fable 7359158443 第 4 项）
  clearTokens: 150_000,   // CLAUDE.md「额度第一」的门槛，不另设
  clearIdleMs: 600_000,   // 闲满 10 分钟才清
  handoffFreshMs: 1_800_000, // 交接档 30 分钟内更新过才清
  clearAgainMs: 1_800_000,   // 清过一次，30 分钟内不再清
};

// 和 scripts/wake/todo.mjs 的 actionable 同一条规则（测试比对）：空行、# 注解（#数字 开头的算任务）、等： 开头的不算
export function actionable(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^#(?!\d)/.test(l) && !/^等\s*[：:]/.test(l));
}

// 额度用完、还没到恢复时间的那一项；没给 resetsAt 就当还没恢复
export function limitedBy(rateLimits, now) {
  return (rateLimits || []).find((r) => r && r.percentUsed >= 100 && (!r.resetsAt || Date.parse(r.resetsAt) > now)) || null;
}

// 一轮做完时记下来：待办和上一次做完时一样，streak 加 1（退避加倍用）
export function nextDone(lastDone, snap, now) {
  return { at: now, snap, streak: lastDone && lastDone.snap === snap ? (lastDone.streak || 0) + 1 : 0 };
}

export function backoffFor(lastDone, cfg = {}) {
  const c = { ...DEFAULTS, ...cfg };
  return Math.min(c.backoffMs * 2 ** Math.min(lastDone?.streak || 0, 20), c.backoffMaxMs);
}

// 一轮结束时某项额度 ≥ 100%：那一轮可能被打断了，欠一次「额度恢复了，接着做」（Fable 7359158443 第 3 项）
export function owedAfterTurn(rateLimits, now, cfg = {}) {
  const c = { ...DEFAULTS, ...cfg };
  const lim = (rateLimits || []).find((r) => r && r.percentUsed >= 100);
  if (!lim) return null;
  const reset = lim.resetsAt ? Date.parse(lim.resetsAt) : NaN;
  return { kind: 'resume', due: Number.isFinite(reset) ? reset : now + c.noResetRetryMs };
}

// 回 { submit, why, drop, owed }：drop = true 表示 outstanding 已经超时，调用的人要把它清掉；
// owed = true 表示这次交的是欠的那一次（用 owed.kind 的提示，交了就清掉 owed），待办空着也交。
// outstanding：{ at, snap, sawBusy } 交了还没做完的那一次；lastDone：{ at, snap, streak } 上一次做完时的待办；
// owed：{ kind: 'resume' | 'boot', due } 欠的一次；limitedSince：第一次看到「额度 100%、没有 resetsAt」的时间
export function decideSubmit({ now, paused, todoText, status, waitingFor, outstanding, rateLimits, lastDone, owed, limitedSince, cfg = {} }) {
  const c = { ...DEFAULTS, ...cfg };
  const items = actionable(todoText);
  const snap = items.join('\n');
  let drop = false;
  if (outstanding && !outstanding.sawBusy && now - outstanding.at >= c.consumeMs) { outstanding = null; drop = true; }
  const due = !!owed && now >= owed.due;
  const no = (why) => ({ submit: false, why, drop, owed: false, items: items.length, snap });
  if (paused) return no('pause');
  if (!items.length && !due) return no(owed ? `owed-${owed.kind}-not-due` : String(todoText || '').trim() ? 'only-waiting' : 'todo-empty');
  if (outstanding && !outstanding.sawBusy) return no('not-consumed');
  if (outstanding) return no('turn-running');
  if (status !== 'idle') return no(waitingFor ? `session-${status}(${waitingFor})` : `session-${status || 'unknown'}`);
  const lim = limitedBy(rateLimits, now);
  let why = due ? `owed-${owed.kind}` : 'submit';
  if (lim) {
    if (lim.resetsAt || limitedSince == null || now - limitedSince < c.noResetRetryMs) return no(`quota-${lim.kind}-until-${lim.resetsAt || '?'}`);
    why = `${why}-quota-retry`; // 没有恢复时间、等满 30 分钟：试一次
  }
  if (!due && lastDone && lastDone.snap === snap && now - lastDone.at < backoffFor(lastDone, c)) return no('same-items-backoff');
  return { submit: true, why, drop, owed: due, items: items.length, snap };
}

// 回 { clear, why }。上下文 ≥ 门槛、闲着满 clearIdleMs、只剩「等：」、交接档够新、最近没清过，才清
export function decideClear({ now, paused, tokens, status, idleSince, todoText, handoffMtime, lastClear, cfg = {} }) {
  const c = { ...DEFAULTS, ...cfg };
  const no = (why) => ({ clear: false, why });
  if (paused) return no('pause');
  if (!(tokens >= c.clearTokens)) return no('below-threshold');
  if (status !== 'idle' || idleSince == null) return no(`session-${status || 'unknown'}`);
  if (now - idleSince < c.clearIdleMs) return no('not-idle-long-enough');
  if (actionable(todoText).length) return no('has-work');
  if (handoffMtime == null) return no('no-handoff');
  if (now - handoffMtime > c.handoffFreshMs) return no('handoff-stale');
  if (lastClear != null && now - lastClear < c.clearAgainMs) return no('cleared-recently');
  return { clear: true, why: 'clear' };
}
