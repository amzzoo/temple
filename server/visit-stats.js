// 后台的来访统计（#645，维护者 2026-12-16）：每小时、每天来过几位、同时在线最多几人、在线时间加起来多少、离开的来访最长和最短多久；
// 每天另记国家 / 浏览器 / 设备各几位。只给后台页看（/api/visits），不上前台。由 visits.js 在访客进出时叫，只数普通访客。
//
// 隐私：只有合计。「这一小时 / 今天来过的」要认得出同一位，记的是 visits.js 那个还原不了 token 的代号，小时和天一过就只剩数字。
//   国家、浏览器、设备各自分开加总，不记谁是哪一种；IP 和 User-Agent 不进这里。
// 诚实：服务没开的那几个小时没有行（不写 0）；有行的写 cov（实际记了多久），不满的画面要照实说。
// 一天从 UTC+8 的 0 点算起（北京、新加坡时间）。
export const HOUR_MS = 3600_000, DAY_MS = 24 * HOUR_MS, TZ_MS = 8 * HOUR_MS;
export const KEEP_HOURS = 31 * 24, KEEP_DAYS = 800;
const GAP_MS = 5 * 60_000; // 两次 tick 隔这么久：机器睡着过或时钟跳了，那一段不算

const hourOf = (t) => Math.floor(t / HOUR_MS) * HOUR_MS;
const dayOf = (t) => Math.floor((t + TZ_MS) / DAY_MS) * DAY_MS - TZ_MS;
const KINDS = ['cc', 'br', 'dv'];
const row = (t, day) => ({ t, n: 0, ms: 0, peak: 0, v: 0, min: null, max: null, cov: 0, ...(day ? { cc: {}, br: {}, dv: {} } : {}) });
const num = (x) => Number.isFinite(x) && x >= 0;
const goodRow = (r, day) => r && num(r.t) && num(r.n) && num(r.ms) && num(r.peak) && num(r.v) && num(r.cov) && (r.min === null || num(r.min)) && (r.max === null || num(r.max)) && (!day || KINDS.every((k) => r[k] && typeof r[k] === 'object'));

export function createVisitStats({ now = Date.now, saved = null } = {}) {
  const t0 = now(), ok = saved?.v === 1 && num(saved.since) && saved.since <= t0;
  const since = ok ? saved.since : t0;
  const online = new Map(); // 代号 -> { cc, br, dv }：此刻在线的普通访客
  let last = t0, dirty = !ok;
  // 小时和天是同一套：rows（最后一行是现在这一格）、seen（这一格来过的代号）
  const grid = (day, of, keep, s) => {
    const g = { day, of, keep, rows: (ok && Array.isArray(s?.rows) ? s.rows : []).filter((r) => goodRow(r, day) && r.t <= t0), seen: new Set() };
    if (g.rows.at(-1)?.t === of(t0)) g.seen = new Set(Array.isArray(s.seen) ? s.seen : []); else open(g, t0);
    return g;
  };
  const meet = (g, k, info) => {
    if (g.seen.has(k)) return;
    g.seen.add(k); const r = g.rows.at(-1); r.n++;
    if (g.day) for (const f of KINDS) { const x = info?.[f] || 'other'; r[f][x] = (r[f][x] || 0) + 1; }
  };
  // 开新的一格：还在线的人也算这一格来过的
  function open(g, t) {
    g.rows.push(row(g.of(t), g.day)); g.seen = new Set();
    if (g.rows.length > g.keep) g.rows.splice(0, g.rows.length - g.keep);
    for (const [k, info] of online) meet(g, k, info);
    g.rows.at(-1).peak = online.size; dirty = true;
  }
  const hours = grid(false, hourOf, KEEP_HOURS, saved?.hours), days = grid(true, dayOf, KEEP_DAYS, saved?.days), both = [hours, days];

  // 把 last 到此刻的在线时间记进去，跨过整点就换一格
  function tick() {
    const t = now();
    if (t < last || t - last > GAP_MS) last = t; // 时钟倒退、睡着过
    while (last < t) {
      const end = Math.min(t, hourOf(last) + HOUR_MS), d = end - last;
      for (const g of both) { const r = g.rows.at(-1); if (r.t === g.of(last)) { r.ms += d * online.size; r.cov += d; } }
      last = end;
      for (const g of both) if (g.of(last) > g.rows.at(-1).t) open(g, last);
    }
    for (const g of both) if (g.of(last) > g.rows.at(-1).t) open(g, last);
  }

  return {
    on(k, info) {
      tick(); online.set(k, info);
      for (const g of both) { meet(g, k, info); const r = g.rows.at(-1); r.peak = Math.max(r.peak, online.size); }
    },
    off(k) { tick(); online.delete(k); },
    // 一次来访结束了：记在离开的那一格（宽限期过了才知道，可能已经是上一格）
    end(s, e) {
      for (const g of both) {
        const r = g.rows.findLast((x) => x.t === g.of(e)); if (!r) continue;
        r.v++; r.min = r.min === null ? e - s : Math.min(r.min, e - s); r.max = Math.max(r.max ?? 0, e - s); dirty = true;
      }
    },
    tick,
    get dirty() { return dirty || online.size > 0; },
    view() { tick(); return { since, now: last, tzMs: TZ_MS, online: online.size, hours: hours.rows, days: days.rows }; },
    toJSON() { tick(); dirty = false; return { v: 1, since, hours: { rows: hours.rows, seen: [...hours.seen] }, days: { rows: days.rows, seen: [...days.seen] } }; },
  };
}
