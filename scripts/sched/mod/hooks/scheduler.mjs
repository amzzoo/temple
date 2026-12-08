// #444 Mod 调度的状态和每 5 秒那一圈（#547 从 register.ts 搬出来，测试用假的 io 直接跑这一份；register.ts 只接事件）。
// 只用 io 给的东西（register.ts 用 $ 组的，形状和 $ 一样：io.fs / io.clock / io.env / io.session / io.prompt / io.command）。$ 本身不能传进来（引擎拒绝载入，#549）；不 import Node：Mod 的环境没有 Node。
// 只管 ~/.claude/sched/config.json 里登记的、而且是 CLAUDE_JOB_DIR 自己那一个 job。
// - 设定每分钟重读（#547 A）：读不到、读不懂、被 --remove，都当成没登记：不交、不清，丢掉在途的提示，记一行 unregistered。
// - 欠的一次（owed）写在 state/<job>/owed.json（#547 B）：开机读回来；交了要真的跑过一轮（busy → idle）才删，交失败、没消费就留着。
// - 清空照 decide.mjs 的 decideClear（照缓存定，Fable 7532100071：15 万以上、待办有事、上一轮写了 result: 就先清再交，Fable 7389813378；25 万以上待办没事闲满 60 秒；其余 6 万以上收尾了、闲满 50 分钟才清，#547 7518336706；不看交接档）。
// - 清空以后（#547 E）：登记了 boot 就欠一次开机提示，但待办有能做的事才交，没有就不调用模型。
// - 每一轮结束（session.state 变 idle 那一刻）记下待办和那一轮开的、还在跑的后台命令（lastTurn，#547 7458556199）：
//   退避比的是那一刻的待办（README「上一轮做完以后，待办和那时一模一样」），不是交的时候的；后台命令还在跑就 bg-wait。
// - 一轮中间过了 15 万 / 25 万（#546 ②B）：用 wait:false 插一句，让会话自己看到数字、到断点收尾；每过一次线只插一次，掉回 15 万以下才重新计。
// - 清空后的开机提示（#546 ④）：交接档超过 4 KB 就加一句叫它精简。
import { decideSubmit, decideClear, decideNotice, noticeText, handoffNote, limitedBy, nextDone, owedAfterTurn, settledSince, actionable, bgTasks, DEFAULTS } from './decide.mjs';

export const DEFAULT_PROMPT = (todo) =>
  `待办档 ${todo} 里有现在就能做的事。照 CLAUDE.md 处理第一件（空行、# 注解、等： 开头的不算），做完删掉那一行，接着做下一件；在等别人或等自己后台命令的，改成「等：」开头（后台命令做完会自己叫醒你）。`;

export const RESUME_PROMPT = (todo) =>
  `额度恢复了。上一轮结束时额度已经用完，可能被打断：先看交接档和待办档 ${todo}，接着做被打断的事；没有被打断的事就照待办做，都没有就结束。`;

// 版本标记：mod.log 的 registered、session.start 行带 mod=<这个>，换了复制以后看这一栏就知道载入的是哪一版（旧版没有这一栏）
export const MOD_VERSION = '546-cache';
export const MAX_LOG_LINES = 2000;
export const RELOAD_TICKS = 12; // 每 12 圈（5 秒一圈 = 1 分钟）重读一次设定

const fwd = (p) => p.replace(/\\/g, '/').replace(/\/+io/, '');
const msg = (e) => String(e?.message ?? e);

// 读登记：回 { ctx } 或 { why }（为什么当成没登记）
export async function loadCtx(io) {
  const jobDir = await io.env.get('CLAUDE_JOB_DIR');
  const home = (await io.env.get('USERPROFILE')) || (await io.env.get('HOME'));
  if (!jobDir || !home) return { why: 'no-job-dir' };
  const job = fwd(jobDir).split('/').pop();
  const base = `${fwd(home)}/.claude`;
  const st = `${base}/sched/state/${job}`;
  const log = `${st}/mod.log`; // 没登记也知道记录写哪里：第一次读登记就失败时也记一行（#552 Fable 第 4 项）
  let text;
  try { text = await io.fs.read(`${base}/sched/config.json`); } catch { return { why: 'no-config', log }; }
  let cfg;
  try { cfg = JSON.parse(text); } catch { return { why: 'config-unreadable', log }; }
  const c = cfg?.jobs?.[job];
  if (!c?.todo) return { why: 'not-registered', log };
  return { ctx: { job, todo: c.todo, handoff: c.handoff, prompt: c.prompt, boot: c.boot, cfg: c.cfg,
    stateFile: `${fwd(jobDir)}/state.json`, pause: `${base}/wake/state/${job}/pause`, log, clearNow: `${st}/clear-now`, owedFile: `${st}/owed.json` } };
}

export function createScheduler(opts = {}) {
  const inst = opts.inst ?? Math.random().toString(36).slice(2, 8);
  const s = {
    ctx: undefined, state: 'idle', waitingFor: undefined, idleSince: undefined, ticks: 0, lastWhy: '',
    outstanding: null, lastDone: null, lastTurn: null, owed: null, limitedSince: undefined, lastStatus: 'idle', clearMark: null, busySince: undefined, noticed: 0,
  };
  let logChain = Promise.resolve();

  function log(io, line, file = s.ctx?.log) {
    if (!file) return logChain;
    logChain = logChain.then(async () => {
      const t = new Date(await io.clock.now()).toISOString();
      let old = '';
      try { old = await io.fs.read(file); } catch {}
      // io.fs 没有追加：读出来、加一行、只留最后 MAX_LOG_LINES 行再写回（Fable 7359158443 建议）
      const lines = `${old}${t} [${inst}] ${line}\n`.split('\n');
      await io.fs.write(file, lines.slice(Math.max(0, lines.length - 1 - MAX_LOG_LINES)).join('\n'));
    }).catch(() => {});
    return logChain;
  }

  const read = async (io, p) => { try { return await io.fs.read(p); } catch { return ''; } };
  const norm = (o) => (o && (o.resume || o.boot)
    ? { ...(o.resume ? { resume: { due: o.resume.due, ...(o.resume.turnAt != null ? { turnAt: o.resume.turnAt } : {}) } } : {}), ...(o.boot ? { boot: true } : {}) }
    : null);

  async function readOwed(io) {
    try { return norm(JSON.parse(await io.fs.read(s.ctx.owedFile))); } catch { return null; }
  }
  async function saveOwed(io) {
    s.owed = norm(s.owed);
    try {
      if (s.owed) await io.fs.write(s.ctx.owedFile, JSON.stringify(s.owed));
      else if (await io.fs.exists(s.ctx.owedFile)) await io.fs.remove(s.ctx.owedFile);
    } catch (e) { await log(io, `owed.json write failed: ${msg(e)}`); }
  }

  async function register(io, r) {
    const first = !s.ctx;
    s.ctx = r.ctx;
    if (first) {
      s.owed = await readOwed(io);
      await log(io, `registered: mod=${MOD_VERSION} job=${s.ctx.job} sid=${await io.session.id().catch(() => '?')} owed=${JSON.stringify(s.owed)}`);
    }
  }

  // 重读设定：登记了就换成新的设定；没登记（含读不到、读不懂）就停手
  async function reload(io) {
    const r = await loadCtx(io).catch((e) => ({ why: `load-error ${msg(e)}` }));
    if (r.ctx) { s.unregWhy = undefined; return register(io, r); }
    if (s.ctx) {
      await log(io, `unregistered: ${r.why}; no submit, no clear${s.outstanding ? ', outstanding dropped' : ''}`);
      s.ctx = null; s.outstanding = null;
    } else {
      // 一直没登记上：原因变了才记一行（不每分钟记）
      if (r.log && r.why !== s.unregWhy) await log(io, `unregistered: ${r.why}; no submit, no clear (job not managed yet)`, r.log);
      s.ctx = null;
    }
    s.unregWhy = r.why;
  }

  async function clearNow(io, how) {
    try {
      const r = how === 'load' ? await io.session.load({ messages: [] }) : await io.command.run({ command: 'clear' });
      await log(io, `clear via ${how}: ${JSON.stringify(r).slice(0, 160)}`);
      return true;
    } catch (e) {
      await log(io, `clear via ${how} rejected: ${msg(e)}`);
      return false;
    }
  }

  async function afterClear(io, now, tokens) {
    s.clearMark = { tokens, turned: false, at: now };
    s.outstanding = null;
    s.lastStatus = 'idle';
    if (s.ctx?.boot) { s.owed = { ...s.owed, boot: true }; await saveOwed(io); }
  }

  async function tick(io) {
    s.ticks++;
    if (s.ticks % RELOAD_TICKS === 1 || s.ctx === undefined) await reload(io);
    const ctx = s.ctx;
    if (!ctx) return;
    const now = await io.clock.now();
    const info = await io.session.info().catch(() => ({}));
    const status = info?.state?.status ?? s.state;
    const paused = await io.fs.exists(ctx.pause).catch(() => false);
    const todoText = await read(io, ctx.todo);
    const u = await io.session.usage().catch(() => ({}));
    const tokens = u?.context?.tokens;

    // 一轮结束：轮询看到 busy → idle，或事件里记了一轮结束（lastTurn）而这一圈还没处理。比 5 秒一圈短的一轮轮询看不到，
    // 被额度打断的短一轮也要欠 resume，不然 blocked 收尾会被清掉、做到一半的事就丢了（#610 Codex P1）
    const evTurn = !!s.lastTurn && s.lastTurn.at !== s.turnSeenAt;
    s.turnSeenAt = s.lastTurn?.at;
    const turnEnded = (status === 'idle' && s.lastStatus !== 'idle') || evTurn;
    s.lastStatus = status;
    if (turnEnded && s.clearMark) s.clearMark.turned = true;
    // 这一轮是不是 Mod 交的（onState 在它开始的那一刻定的）：不是的，过 15 万也不先清再交（#546 Fable 7525943431）
    if (turnEnded) s.byMod = !!s.turnByMod;
    // 交的那一轮真的跑完了：欠的、这次带上的部分才删掉（#547 B）
    if (s.outstanding && s.outstanding.sawBusy && status === 'idle') {
      const o = s.outstanding;
      // 比的是那一轮结束时的待办（那一轮可能改了那一行的字，c0d35414 12-06 13:29 就因为比交的时候的待办，马上又交了一次）
      const endSnap = s.lastTurn && s.lastTurn.at >= o.at ? s.lastTurn.snap : actionable(todoText).join('\n');
      s.lastDone = nextDone(s.lastDone, endSnap, now);
      s.outstanding = null;
      if (s.owed && (o.resume || o.boot)) {
        if (o.resume) delete s.owed.resume;
        if (o.boot) delete s.owed.boot;
        await saveOwed(io);
      }
      await log(io, `consumed: the submitted turn ran and the session is idle again (same-items streak ${s.lastDone.streak}${s.lastTurn?.bg?.length ? `, bg ${s.lastTurn.bg.join(',')}` : ''}${o.resume ? ', resume done' : ''}${o.boot ? ', boot done' : ''})`);
    }
    // 一轮结束（不管是不是 Mod 交的）：额度用完了就欠一次「恢复后接着做」（Fable 7359158443 第 3 项）
    if (turnEnded) {
      const o = owedAfterTurn(u?.rateLimits, now, ctx.cfg);
      if (o) { s.owed = { ...s.owed, resume: { ...o, turnAt: s.busySince ?? now } }; await saveOwed(io); await log(io, `turn ended at quota limit: owe one resume at ${new Date(o.due).toISOString()}`); }
    }

    // 欠着 resume、那一轮其实已经照约定收尾（state.json 是 done）：删掉，不交、也不挡清空（#549 Fable H）
    if (s.owed?.resume && !s.outstanding?.resume && ctx.stateFile) {
      const st = await read(io, ctx.stateFile);
      if (settledSince(st, s.owed.resume.turnAt ?? 0)) {
        delete s.owed.resume;
        await saveOwed(io);
        await log(io, 'resume skipped: last turn settled (state.json done)');
      }
    }

    // #546 ②B：一轮中间过线插一句（wait:false 进正在跑的那一轮；只在 busy 插，闲着插会另开一轮）
    const nt = decideNotice({ tokens, status, waitingFor: s.waitingFor, paused, stale: !!s.clearMark && tokens === s.clearMark.tokens, noticed: s.noticed, cfg: ctx.cfg });
    // 交之前再看一次：这一圈前面 await 的时候那一轮可能已经结束（onState 记了 idle、status 还是旧的），闲着交 wait:false 会另开一轮（#616 Codex）。
    // 没插成的不算插过，下一轮 busy 再插
    const still = nt.level && s.state !== 'idle' && !s.waitingFor && (await io.session.info().catch(() => ({})))?.state?.status === 'busy' && s.state !== 'idle';
    if (nt.level && !still) await log(io, `notice level ${nt.level} dropped: turn ended before insert`);
    else s.noticed = nt.noticed;
    if (still) {
      try {
        const r = await io.prompt.submit({ text: noticeText(nt.level, tokens, ctx.cfg), wait: false });
        await log(io, `notice level ${nt.level} inserted: ctx=${tokens} -> ${JSON.stringify(r).slice(0, 120)}`);
      } catch (e) { await log(io, `notice level ${nt.level} rejected (not retried): ${msg(e)}`); }
    }

    // 人工要求清（实测用）：state 目录放 clear-now，内容 command（默认）或 load
    if (await io.fs.exists(ctx.clearNow).catch(() => false)) {
      const how = (await read(io, ctx.clearNow)).trim() || 'command';
      try { await io.fs.remove(ctx.clearNow); } catch {}
      if (await clearNow(io, how)) await afterClear(io, now, tokens);
      return;
    }

    // 待办有事：上一轮写了 result: 收尾（state.json 是 done、这次闲下来时写的）就先清再交（#547 Fable 7389813378）
    const hasItems = actionable(todoText).length > 0;
    let settled = false;
    // 6 万以上闲满 50 分钟：上一轮收尾才清（#547 7518336706），闲够了才读 state.json
    const idleLong = s.idleSince != null && now - s.idleSince >= (ctx.cfg?.idleClearMs ?? DEFAULTS.idleClearMs);
    if (status === 'idle' && s.idleSince != null && ctx.stateFile
      && ((hasItems && tokens >= (ctx.cfg?.clearTokens ?? DEFAULTS.clearTokens)) || (idleLong && tokens >= (ctx.cfg?.idleClearTokens ?? DEFAULTS.idleClearTokens))))
      settled = settledSince(await read(io, ctx.stateFile), s.idleSince - (ctx.cfg?.settleGraceMs ?? DEFAULTS.settleGraceMs), ['done', 'blocked']);
    const cl = decideClear({ now, paused, tokens, status, waitingFor: s.waitingFor, idleSince: s.idleSince, outstanding: s.outstanding, clearMark: s.clearMark, owed: s.owed, hasItems, settled, byMod: !!s.byMod, cfg: ctx.cfg });
    if (cl.clear) {
      await log(io, `auto clear (${cl.why}): ctx=${tokens} idle=${Math.round((now - s.idleSince) / 1000)}s items=${hasItems ? 'yes' : 'no'} by=${s.byMod ? 'mod' : 'other'}`);
      if ((await clearNow(io, 'command')) || (await clearNow(io, 'load'))) await afterClear(io, now, tokens);
      return;
    }

    const lim = limitedBy(u?.rateLimits, now);
    if (lim && !lim.resetsAt) s.limitedSince ??= now;
    else s.limitedSince = undefined;
    // 上一轮留着后台命令：每圈看一次 state.json 的 fan 还有没有它（做完就消失）
    const running = s.lastTurn?.bg?.length && status === 'idle' && ctx.stateFile ? bgTasks(await read(io, ctx.stateFile), Infinity).running : {};
    const d = decideSubmit({ now, paused, todoText, status, waitingFor: s.waitingFor, outstanding: s.outstanding, rateLimits: u?.rateLimits, lastDone: s.lastDone, owed: s.owed, limitedSince: s.limitedSince, lastTurn: s.lastTurn, running, cfg: ctx.cfg });
    if (d.drop) { s.outstanding = null; await log(io, 'submitted prompt never turned busy: dropped, may submit again (owed kept)'); }
    const rl = (u?.rateLimits ?? []).map((r) => `${r.kind}=${r.percentUsed}%`).join(',');
    if (d.why !== s.lastWhy || s.ticks % 120 === 0 || d.submit)
      await log(io, `tick ${s.ticks} status=${status} items=${d.items} ctx=${tokens ?? '-'} rl=${rl || '-'} owed=${JSON.stringify(s.owed)} clear=${cl.why} -> ${d.why}`);
    s.lastWhy = d.why;
    if (!d.submit) return;
    s.outstanding = { at: now, snap: d.snap, sawBusy: false, resume: d.resume, boot: d.boot };
    if (d.why.includes('quota-retry')) s.limitedSince = now;
    const body = d.resume ? RESUME_PROMPT(ctx.todo) : (ctx.prompt || DEFAULT_PROMPT(ctx.todo));
    const note = d.boot && ctx.boot && ctx.handoff ? handoffNote((await io.fs.stat(ctx.handoff).catch(() => null))?.size, ctx.cfg) : '';
    const text = d.boot && ctx.boot ? `${ctx.boot}${note ? `\n${note}` : ''}\n\n${body}` : body;
    try {
      const r = await io.prompt.submit({ text });
      await log(io, `submit resolved: ${JSON.stringify(r).slice(0, 160)}`);
    } catch (e) {
      s.outstanding = null; // owed 留着，下一圈再交
      await log(io, `submit rejected: ${msg(e)}`);
    }
  }

  async function onStart(io, surface) {
    if (s.ctx === undefined) await reload(io);
    s.idleSince ??= await io.clock.now();
    // 没登记的会话（包括维护者自己开的）不交、不清，只每分钟看一次登记档
    if (s.ctx) await log(io, `session.start mod=${MOD_VERSION} surface=${surface} job=${s.ctx.job} sid=${await io.session.id().catch(() => '?')}`);
  }

  async function onState(io, status, waitingFor) {
    // 忙闲一律记（晚登记的 job 也要知道闲了多久）；没登记的不写记录
    const now = await io.clock.now();
    if (status === 'idle' && s.state !== 'idle') {
      s.idleSince = now;
      // 一轮结束的那一刻：记下待办和这一轮开的后台命令（加上前几轮留着、还在跑的）。5 秒一圈才看会把这几秒里新来的事算成旧的
      if (s.ctx) {
        const snap = actionable(await read(io, s.ctx.todo)).join('\n');
        const bg = s.ctx.stateFile ? bgTasks(await read(io, s.ctx.stateFile), s.busySince ?? Infinity) : { running: {}, since: [] };
        const kept = (s.lastTurn?.bg || []).filter((id) => bg.running[id] != null);
        s.lastTurn = { at: now, snap, bg: [...new Set([...kept, ...bg.since])] };
      }
    }
    if (status !== 'idle') s.idleSince = undefined;
    if (status === 'busy' && s.state !== 'busy') s.busySince = now;
    // 一轮开始（闲 → 不闲）的那一刻定它是不是 Mod 交的：交了提示、还没看到忙起来的才是。不在一轮结束时从 outstanding 推：
    // Mod 那一轮刚结束、5 秒一圈还没处理，人或后台通知就开了新一轮，outstanding 还在，人那一轮会被当成 Mod 的、过 15 万先清再交（#618 Codex）
    if (status !== 'idle' && s.state === 'idle') s.turnByMod = !!s.outstanding && !s.outstanding.sawBusy;
    // 清过以后跑过一轮：事件里就记，不靠 5 秒一圈的轮询（短的一轮会漏掉）；清空命令自己引起的 busy 不到 0.1 秒，2 秒以内的不算
    if (s.clearMark && status === 'busy' && now - s.clearMark.at >= 2000) s.clearMark.sawBusy = true;
    if (s.clearMark && status === 'idle' && s.clearMark.sawBusy) s.clearMark.turned = true;
    s.state = status;
    s.waitingFor = waitingFor;
    if (status === 'busy' && s.outstanding) s.outstanding.sawBusy = true;
    if (s.ctx) await log(io, `session.state ${status}${waitingFor ? ' ' + waitingFor : ''}`);
  }

  return { s, tick, onStart, onState, error: (io, e) => log(io, `tick error ${msg(e)}`), flush: () => logChain };
}
