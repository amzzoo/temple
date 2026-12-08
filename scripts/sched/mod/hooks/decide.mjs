// #444 Mod 调度：交不交提示、清不清上下文的纯函数（Fable 7358748435 A2、A3；清空规则照维护者 2026-12-03，#547）。
// 不 import 任何东西：Mod 的环境没有 Node，只能 import 插件文件夹里的档；node --test 也直接 import 这一份（test/sched.test.js）。

export const DEFAULTS = {
  consumeMs: 120_000,     // 交了提示、这么久还没看到 busy：当成没交进去，可以再交
  backoffMs: 300_000,     // 上一轮做完、待办一模一样：这么久内不再交（防空转）；连续一样就加倍（5、10、20…分钟）
  backoffMaxMs: 3_600_000, // 加倍到 60 分钟为止
  bgWaitMaxMs: 3_600_000, // 一轮结束时留着自己开的后台命令、待办没变：等它跑完（会话会被后台完成通知叫醒）；一个后台命令最多等 60 分钟（#547 7458556199）
  noResetRetryMs: 1_800_000, // 额度 100% 又没给 resetsAt：闲着不发请求 usage 不会更新，30 分钟试一次（Fable 7359158443 第 4 项）
  clearTokens: 150_000,   // CLAUDE.md「额度第一」的门槛，不另设；一轮中间过了这条线也插一句（#546 ②B）
  handoffTokens: 250_000, // CLAUDE.md「额度第一」：过了 25 万先写交接；一轮中间过线再插一句（#546 ②B）
  handoffWarnBytes: 4096, // 清空后的开机提示：交接档超过 4 KB 就加一句叫它精简（#546 ④）
  clearIdleMs: 60_000,    // 待办没有能做的事：真的闲满 60 秒就清（维护者 2026-12-03 10:43 / 11:04，#547）
  idleClearTokens: 60_000, // 不到 15 万、长时间闲着也清（CLAUDE.md「预计要长时间闲着…」，#547 7518336706）；开机固定的一段约 4.2 万，再低清了也省不了多少
  idleClearMs: 3_000_000,  // 闲满 50 分钟：缓存只留 1 小时。清空不调用模型，什么时候清都不花钱；1 小时内醒来读缓存便宜、上下文也在，过了才要整段重写
  settleGraceMs: 30_000,  // 待办有事：state.json 的 done 晚于「闲下来 − 30 秒」才算这一轮收尾。实测 52 轮 done 都早于 idle 0.1–9 秒、没有晚于的（#547 Fable 7389813378）
};

// 和 scripts/wake/todo.mjs 的 actionable 同一条规则（测试比对）：空行、# 注解（#数字 开头的算任务）、等： 开头的不算
export function actionable(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^#(?!\d)/.test(l) && !/^等\s*[：:]/.test(l));
}

// #546 ②B：一轮中间过了 15 万 / 25 万，插一句（prompt.submit 的 wait:false）让会话自己看到数字。回 { level, noticed }：
//   level 0 = 不插，1 = 15 万那句，2 = 25 万那句；noticed 是插过的最高一级，调用的人存起来下一圈传回来。
// 每过一次线只插一次；掉回 15 万以下（清空、压缩）才重新计。一下跳过 25 万只插 25 万那句。
// 只在 busy 插：闲着时 wait:false 会另开一轮（类型定义：「may wait to start the next turn」），等于多叫一次模型；暂停、等审批不插。
// stale：刚清过、usage 还报清空前的数字（README），不当真。
export function decideNotice({ tokens, status, waitingFor, paused, stale, noticed = 0, cfg = {} }) {
  const c = { ...DEFAULTS, ...cfg };
  if (typeof tokens !== 'number' || stale) return { level: 0, noticed };
  const lv = tokens >= c.handoffTokens ? 2 : tokens >= c.clearTokens ? 1 : 0;
  if (!lv) return { level: 0, noticed: 0 };
  if (lv <= noticed || paused || waitingFor || status !== 'busy') return { level: 0, noticed };
  return { level: lv, noticed: lv };
}

// 插进去的那句，照 CLAUDE.md「额度第一」写，不另立规则（#546 Fable 7519404113 第 4 项）：不叫它马上停，不丢掉没存的进度
export function noticeText(level, tokens, cfg = {}) {
  const c = { ...DEFAULTS, ...cfg };
  const wan = (t) => `${Math.round(t / 1000) / 10} 万`;
  const n = wan(tokens);
  const save = level >= 2
    ? `过了 ${wan(c.handoffTokens)}：先把交接（手上的 Issue、做到哪一步、下一步）写进 Issue / 交接档`
    : '先把进度写进 Issue / 交接档';
  return `【Mod：上下文 ${n}】到下一个自然的断点（PR 开了、等 CI、一件事做完），${save}；还要接着做的留成待办一行（不用「等：」开头），再写 \`result:\` 收尾，Mod 会先清再交。不用马上停，也不要丢掉没存的进度。`;
}

// #546 ④：清空后的开机提示，交接档超过 4 KB 就加这一句；没超过（或读不到大小）回空字串
export function handoffNote(size, cfg = {}) {
  const c = { ...DEFAULTS, ...cfg };
  if (typeof size !== 'number' || size <= c.handoffWarnBytes) return '';
  return `交接档 ${Math.round(size / 102.4) / 10} KB，超过 ${c.handoffWarnBytes / 1024} KB：先精简，只留现状和下一步，历史放 Issue。`;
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

// 一轮结束时某项额度 ≥ 100%：那一轮可能被打断了，欠一次「额度恢复了，接着做」（Fable 7359158443 第 3 项）。回 { due } 或 null
export function owedAfterTurn(rateLimits, now, cfg = {}) {
  const c = { ...DEFAULTS, ...cfg };
  const lim = (rateLimits || []).find((r) => r && r.percentUsed >= 100);
  if (!lim) return null;
  const reset = lim.resetsAt ? Date.parse(lim.resetsAt) : NaN;
  return { due: Number.isFinite(reset) ? reset : now + c.noResetRetryMs };
}

// job 的 state.json 里 fan（会话的后台命令，每个有 id、startedAt；做完就从这里消失，2026-12-06 c0d35414、8f2d7f4f 实看）。
// 回 { running: { id: startedAt }（现在还在的）, since: [startedAt ≥ sinceMs 的 id] }；读不到、读不懂、没有 fan 都当成没有后台命令
export function bgTasks(stateText, sinceMs) {
  const running = {}, since = [];
  try {
    const fan = JSON.parse(stateText)?.fan;
    for (const f of Array.isArray(fan) ? fan : []) {
      if (!f || typeof f.id !== 'string' || !Number.isFinite(f.startedAt)) continue;
      running[f.id] = f.startedAt;
      if (f.startedAt >= sinceMs) since.push(f.id);
    }
  } catch {}
  return { running, since };
}

// 回 { submit, why, drop, resume, boot, items, snap }。
// owed：{ resume?: { due }, boot?: true } 欠的（写在 state/<job>/owed.json，真的做完才删，#547 B）：
//   resume：额度打断后欠的一次「恢复了接着做」，到期就交，待办空着也交（被打断的事不一定在待办里）；
//   boot：清空以后的开机提示，**待办有能做的事才交**，放在那次提示的最前面（#547 E：无任务不调用模型）。
// resume / boot 回 true：这次的提示要带上它，调用的人要把它记进 outstanding，消费了才从 owed 删掉。
// outstanding：{ at, snap, sawBusy } 交了还没做完的那一次；lastDone：{ at, snap, streak } 上一次做完时的待办；
// limitedSince：第一次看到「额度 100%、没有 resetsAt」的时间
// lastTurn：{ at, snap, bg } 最近一轮（不管是不是 Mod 交的）结束时的待办和那时它留着的后台命令 id；running：bgTasks 的 running
//   （#547 7458556199）：待办和那一轮结束时一样、它开的后台命令还在跑（不到 60 分钟）→ bg-wait，不交：
//   后台命令做完会自己叫醒会话，这时再交就是空转（c0d35414 12-06 13:29–13:44 交了 3 次，每次 7–14 秒）。
//   待办一变（新的事）、欠的 resume 到期、清空后的 boot 照交；后台命令做完、超过 60 分钟就回到下面的退避。
export function decideSubmit({ now, paused, todoText, status, waitingFor, outstanding, rateLimits, lastDone, owed, limitedSince, lastTurn, running, cfg = {} }) {
  const c = { ...DEFAULTS, ...cfg };
  const items = actionable(todoText);
  const snap = items.join('\n');
  let drop = false;
  if (outstanding && !outstanding.sawBusy && now - outstanding.at >= c.consumeMs) { outstanding = null; drop = true; }
  const due = !!owed?.resume && now >= owed.resume.due;
  const no = (why) => ({ submit: false, why, drop, resume: false, boot: false, items: items.length, snap });
  if (paused) return no('pause');
  if (!items.length && !due) return no(owed?.resume ? 'owed-resume-not-due' : String(todoText || '').trim() ? 'only-waiting' : 'todo-empty');
  if (outstanding && !outstanding.sawBusy) return no('not-consumed');
  if (outstanding) return no('turn-running');
  if (status !== 'idle' || waitingFor) return no(waitingFor ? `session-${status}(${waitingFor})` : `session-${status || 'unknown'}`);
  const lim = limitedBy(rateLimits, now);
  let why = due ? 'owed-resume' : 'submit';
  if (lim) {
    if (lim.resetsAt || limitedSince == null || now - limitedSince < c.noResetRetryMs) return no(`quota-${lim.kind}-until-${lim.resetsAt || '?'}`);
    why = `${why}-quota-retry`; // 没有恢复时间、等满 30 分钟：试一次
  }
  const boot = !!owed?.boot && items.length > 0;
  if (!due && !boot && lastTurn && lastTurn.snap === snap
    && (lastTurn.bg || []).some((id) => running?.[id] != null && now - running[id] < c.bgWaitMaxMs)) return no('bg-wait');
  if (!due && !boot && lastDone && lastDone.snap === snap && now - lastDone.at < backoffFor(lastDone, c)) return no('same-items-backoff');
  if (boot) why = `${why}+boot`;
  return { submit: true, why, drop, resume: due, boot, items: items.length, snap };
}

// 欠着 resume 时看 job 的 state.json（只读，维护者 2026-12-02 18:55 准了只读）：那一轮开始以后 state 已经是 done，
// 就是那一轮照约定写了 result: 才结束（只是额度刚好到 100%），不用再交「接着做」（#549 Fable H）。读不到、读不懂都回 false（照旧欠着）
// states：算收尾的 state。resume 只认 done（额度打断那一轮可能被标成 blocked）；先清再交还认 blocked（写了 needs input:，
//   CLAUDE.md 一样要求先把进度写进 Issue 或交接档；额度打断的那一轮有 owed.resume 挡着清空，#547 7458556199）
export function settledSince(stateText, sinceMs, states = ['done']) {
  try {
    const s = JSON.parse(stateText);
    const at = Date.parse(s?.updatedAt);
    return states.includes(s?.state) && Number.isFinite(at) && at >= sinceMs;
  } catch { return false; }
}

// 回 { clear, why }（维护者 2026-12-03 10:43 / 11:04，#547；有待办那条照 Fable 7389813378「先清再交」）：
//   共同条件：没暂停、上下文 ≥ 6 万、真的闲着（idle，不在等审批）、没有已交未消费的提示、没欠 owed.resume、清过以后跑过一轮。
//   照缓存定（Fable 7532100071）：闲着不发请求、留着上下文不花钱，缓存 1 小时才失效，所以缓存还在、不到 25 万就不清，只有下面两种例外。
//   - ≥ 15 万（big）、待办有能做的事（hasItems）：上一轮写了 result: 或 needs input: 收尾（settled：state.json 是 done / blocked、是这次闲下来时写的）就马上清，
//     不等（有待办时 Mod 闲 5 秒就交）；清完照 #547 E 交开机提示、待办放在最前面，只交一次。清一次多花约 3.8 万折算、之后每个请求省约 1 万，
//     约 4 个请求回本，一件待办平均约 10 个请求（Fable 7532100071）。没收尾（working、blocked、读不到）：可能做到一半，不清，照旧交。
//   - ≥ 25 万（handoffTokens）、待办没事：真的闲满 60 秒就清（到断点就清，接近上限），不看 state.json。
//   - 其余（6 万–25 万；待办没事，或不是 Mod 交的）（idleClearTokens，#547 7518336706）：只在长时间闲着时清：上一轮收尾（settled，同上）、真的闲满 50 分钟
//     （idleClearMs，缓存只留 1 小时）。不看待办：待办有事时 Mod 5 秒就交，闲得了 50 分钟的是交不出去（额度用完、退避、等后台命令），
//     醒来时缓存一样过期（#547 7518632924）；清完照 #547 E 交开机提示。没收尾（可能做到一半）不清。用定时器、不在交提示时才清：
//     后台命令做完、有人打字、resume 这些叫醒都不经过 Mod 交提示。
//     前端 11 万闲过夜，醒两次整段重写 85.9k、89.1k，占全部缓存写的 68%；清空后醒来只写开机那一段加交接档。
//   不看交接档的修改时间：每一轮结束时进度已经写进 Issue 或交接档（CLAUDE.md 现有规则），Mod 不检查、不为它叫醒模型。
// clearMark：上次清空时 { tokens, turned }。清空以后 usage 还会报旧的数字，要等跑过一轮（busy → idle，turned）、
//   数字也重新量过（和清空时不一样）才能再清；不拿时间往后推。
// owed.resume 欠着（一轮被额度打断、接续还没跑完）不清：那一轮做到一半，进度可能只在上下文里（#549 Fable G）
// byMod：上一轮是 Mod 交的。不是（人在会话里打字、后台通知；Mod 刚起来不知道的也算不是）的，不到 25 万就照 50 分钟那条：
// 闲满 50 分钟、上一轮收尾才清；待办来了照旧交、不先清（byMod 只差在先清再交）。一问一答时每轮都写 result:，照 60 秒清，下一句就到了空会话（#546 Fable 7525943431）
export function decideClear({ now, paused, tokens, status, waitingFor, idleSince, outstanding, clearMark, owed, hasItems = false, settled = false, byMod = false, cfg = {} }) {
  const c = { ...DEFAULTS, ...cfg };
  const no = (why) => ({ clear: false, why });
  if (paused) return no('pause');
  const big = tokens >= c.clearTokens && (byMod || tokens >= c.handoffTokens);
  if (!big && !(tokens >= c.idleClearTokens)) return no('below-threshold');
  if (status !== 'idle' || waitingFor) return no(waitingFor ? `session-${status}(${waitingFor})` : `session-${status || 'unknown'}`);
  if (outstanding) return no('outstanding');
  if (owed?.resume) return no('owed-resume');
  if (clearMark && (!clearMark.turned || tokens === clearMark.tokens)) return no('cleared-awaiting-turn');
  if (big && hasItems) return settled ? { clear: true, why: 'clear-settled' } : no('items-not-settled');
  if (tokens >= c.handoffTokens) {
    if (idleSince == null || now - idleSince < c.clearIdleMs) return no('not-idle-long-enough');
    return { clear: true, why: 'clear' };
  }
  if (idleSince == null || now - idleSince < c.idleClearMs) return no('not-idle-long-enough');
  return settled ? { clear: true, why: 'clear-idle' } : no('idle-not-settled');
}
