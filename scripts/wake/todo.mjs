// #444：待办档和额度恢复时间的纯函数（stop-guard、idle-rewake、测试共用）。

// 待办档一行一件。不算任务的：空行、# 开头（注解、"# 卡住：原因"）、"等：" / "等:" 开头（在等别人：审批、CI、作者修正、维护者回答）。
// 只有"现在就能做"的才算，避免会话为了等别人的事被一直推回去空转。
// "#444 实测验收" 这种以 Issue 编号开头的是任务，不是注解（#444 2026-12-02 窗口1 踩到：一开始算成 0 件）。
export function actionable(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^#(?!\d)/.test(l) && !/^等\s*[：:]/.test(l));
}

// 照 job 的 state.json 判断这时候能不能叫（读不到就不挡，退回只看对话记录档）。
// - 在做事（tempo active、state working）：不叫，等它做完
// - 压缩震荡（Autocompact is thrashing）：不叫——叫醒只会再满一次，要人 /clear 或照交接重开
// - 其他 blocked（停下来问人、额度挡住）、done：可以叫
export function wakeBlock(state) {
  if (!state) return null;
  if (/autocompact is thrashing/i.test(state.detail || '')) return 'thrashing';
  if (state.tempo === 'active' || state.state === 'working' || state.state === 'running') return 'busy';
  return null;
}

// 从额度提示里读恢复时间，例如 "You've hit your 5-hour limit · resets 10:40pm (Asia/Singapore)"。
// 回传 now 之后最近的那一刻（毫秒）；读不到回 null。
export function resetAt(text, now = Date.now()) {
  const m = /resets\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*\(([^)]+)\)/i.exec(String(text || ''));
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toLowerCase() === 'pm') h += 12;
  const min = Number(m[2] || 0);
  let fmt;
  try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: m[4], hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch { return null; }
  const start = Math.ceil(now / 60_000) * 60_000;
  for (let i = 0; i <= 1440; i++) {
    const t = start + i * 60_000;
    const [hh, mm] = fmt.format(t).split(':').map(Number);
    if (hh === h && mm === min) return t;
  }
  return null;
}
