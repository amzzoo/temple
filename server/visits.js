// 近 24 小时、7 天、30 天的来访（#645，维护者 2026-12-16；每周、每月和每周前 3 个国家是 2026-12-17 front#158 加的）：
// 来过几位访客、每次来访在线多久（取中位数）。给前台看，放在快照和 /watch.json 的 day、week、month。
//
// 只数普通访客：测试、维护的连线（p.tg）、观礼的人、寺里的僧人都不算（main.js 只在普通访客入寺时叫 enter）。
// 一次来访：入寺那一刻到最后在线那一刻；断线后宽限期内回来的接着算同一次，宽限期里没回来的那一段不算。还在寺里的算到此刻。
// 几位：同一个 token（同一个浏览器分页）在那段时间里来几次都算一位；没有账号，换分页、换设备会算成另一位。
//   一周、一个月的也是不重复的人数，不是每天的人数加起来（每天都来的人算一位）。
// 中位数不是平均：寺里允许长期在线，平均会被一两个挂几天的人拉高。
// 隐私：不存 token、IP、名字；只存入寺和离开的时间、国家代码（只用来排每周前 3 个国家），和一个还原不了 token 的代号（每台机器自己的随机盐），离开满 30 天就删。
// 诚实：记录开始（或因为太多而丢掉旧的）以前的不知道，since 说明从什么时候算起，不满那段时间时画面要照实写。
import { createHmac, randomBytes } from 'node:crypto';

export const DAY_MS = 24 * 3600_000;
export const WINDOWS = { day: DAY_MS, week: 7 * DAY_MS, month: 30 * DAY_MS }; // 最长的那段决定留多久
const KEEP_MS = WINDOWS.month;
export const MAX_DONE = 100_000;  // 最多留几次已经结束的来访（满了约 20 MB 内存、每分钟存一次约 5 MB、清一次和存一次各约 20 毫秒，2026-12-17 devbox 量）；再多就丢最旧的，since 跟着往后移
export const TOP_CC = 3;          // 每周前几个国家
const PRUNE_MS = 60_000;          // 隔多久清一次过期的
const MED_MS = 10_000;            // 中位数、国家排名隔多久重算一次（要排序；千人同时入寺时不能每人算一次）
const NAMES = Object.keys(WINDOWS);
const goodCc = (x) => typeof x === 'string' && /^[A-Z]{2}$/.test(x) && x !== 'ZZ'; // ZZ：查不到

// log：后台的来访统计（visit-stats.js），进、出、结束各告诉它一声
export function createVisits({ now = Date.now, saved = null, tokens = [], max = MAX_DONE, log = null } = {}) {
  const t0 = now(), ok = saved?.v === 1 && typeof saved.salt === 'string' && Number.isFinite(saved.since) && saved.since <= t0;
  const salt = ok ? saved.salt : randomBytes(16).toString('base64url');
  // keep：存档那一版留多久；旧版（没写）只留 24 小时，更早离开的已经删了，since 不能早过那时（不然一周、一个月会少算却说从更早算起）
  let since = ok ? Math.max(saved.since, t0 - (Number.isFinite(saved.keep) ? Math.min(saved.keep, KEEP_MS) : DAY_MS)) : t0;
  const keyOf = (token) => createHmac('sha256', salt).update(token).digest('base64url').slice(0, 12);
  const open = new Map();   // token -> { k, s, e, cc }：还没结束的来访；e 是断线的时刻，在线是 null；cc 国家（不知道是 null）
  let done = [];            // [k, s, e, cc]：结束了的来访，cc 不知道就没有第 4 项
  // 每段时间里来过的代号 -> 国家（最后一次来访的）；大小就是几位。清过期时整个重算，入寺时加上
  const seen = Object.fromEntries(NAMES.map((w) => [w, new Map()]));
  let dirty = !ok, prunedAt = t0, cache = null, cacheAt = -Infinity;

  const valid = (r) => Array.isArray(r) && typeof r[0] === 'string' && Number.isFinite(r[1]) && Number.isFinite(r[2]) && r[1] <= r[2] && r[2] <= t0;
  const rec = (k, s, e, cc) => (goodCc(cc) ? [k, s, e, cc] : [k, s, e]);

  if (ok) {
    const here = new Map([...tokens].map((token) => [keyOf(token), token])); // 重启后还在宽限期里的人
    for (const r of saved.done || []) if (valid(r)) done.push(rec(r[0], r[1], r[2], r[3]));
    for (const r of saved.open || []) {
      if (!valid(r)) continue;
      if (here.has(r[0])) open.set(here.get(r[0]), { k: r[0], s: r[1], e: r[2], cc: goodCc(r[3]) ? r[3] : null });
      else { done.push(rec(r[0], r[1], r[2], r[3])); log?.end(r[1], r[2]); }
    }
  }
  prune(t0);

  function prune(t) {
    prunedAt = t;
    const cut = t - KEEP_MS;
    let keep = done.filter((r) => r[2] > cut);
    if (keep.length > max) {
      keep.sort((a, b) => a[2] - b[2]);
      for (const r of keep.splice(0, keep.length - max)) since = Math.max(since, r[2]);
    }
    if (keep.length !== done.length) dirty = true;
    done = keep;
    // 重算每段时间来过的：先按离开的先后，还在的最后，所以同一位记的是最后一次来访的国家
    for (const w of NAMES) seen[w].clear();
    const add = (k, e, cc) => { for (const w of NAMES) if (e === null || e > t - WINDOWS[w]) seen[w].set(k, cc); };
    for (const r of [...done].sort((a, b) => a[2] - b[2])) add(r[0], r[2], r[3] ?? null);
    for (const v of open.values()) add(v.k, null, v.cc);
  }

  const median = (d) => {
    if (!d.length) return null;
    const a = Float64Array.from(d).sort(), m = a.length >> 1;
    return Math.round(a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2);
  };
  // 每周前 3 个国家：[[代码, 几位], …]，大到小，一样多的照代码排；ZZ 和不知道的不排；一个都没有是 null
  const topCc = (m) => {
    const n = new Map();
    for (const cc of m.values()) if (cc) n.set(cc, (n.get(cc) || 0) + 1);
    const top = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, TOP_CC);
    return top.length ? top : null;
  };

  return {
    // 普通访客入寺，或断线后回来；info.cc 国家记在这次来访上，浏览器、设备只转给 log，这里不存
    enter(token, info) {
      let v = open.get(token);
      // 回来的：没有国家就补上（#661 上线前就在线、从存档还原的人没存国家；允许永久在线，不补就永远排不进去），已有的不改
      if (v) { v.e = null; if (!v.cc && goodCc(info?.cc)) v.cc = info.cc; } else open.set(token, (v = { k: keyOf(token), s: now(), e: null, cc: goodCc(info?.cc) ? info.cc : null }));
      for (const w of NAMES) seen[w].set(v.k, v.cc);
      dirty = true; log?.on(v.k, info);
    },
    // 断线、或被请出去：先记下时刻，人真的离寺了（sweep）才算这次来访结束
    left(token) { const v = open.get(token); if (v && v.e === null) { v.e = now(); dirty = true; log?.off(v.k); } },
    // 每秒一次：has(token) 是人还在不在寺里（含宽限期）
    sweep(has) {
      for (const [token, v] of open) if (v.e !== null && !has(token)) { open.delete(token); done.push(rec(v.k, v.s, v.e, v.cc)); dirty = true; log?.end(v.s, v.e); }
      log?.tick();
      const t = now();
      if (t - prunedAt >= PRUNE_MS || done.length > max * 1.1) prune(t);
    },
    // { day, week, month }：各是 { n 几位, med 每次在线的中位数（毫秒；还没有人来过是 null）, since 从什么时候算起（服务器时间）}；
    // week 另有 cc（前 3 个国家，没有就不给）
    stats() {
      const t = now();
      if (t - cacheAt >= MED_MS || (cache?.day.med === null && open.size)) {
        const d = Object.fromEntries(NAMES.map((w) => [w, []]));
        const add = (e, x) => { for (const w of NAMES) if (e === null || e > t - WINDOWS[w]) d[w].push(x); };
        for (const r of done) add(r[2], r[2] - r[1]);
        for (const v of open.values()) add(v.e, (v.e ?? t) - v.s);
        cache = Object.fromEntries(NAMES.map((w) => [w, { med: median(d[w]) }]));
        const cc = topCc(seen.week); if (cc) cache.week.cc = cc;
        cacheAt = t;
      }
      const out = {};
      for (const w of NAMES) out[w] = { n: seen[w].size, med: cache[w].med, since: Math.max(since, t - WINDOWS[w]), ...(cache[w].cc ? { cc: cache[w].cc } : {}) };
      return out;
    },
    // 此刻在线的人里待得最久的多久（后台页；没人是 null）
    longest() { let s = Infinity; for (const v of open.values()) if (v.e === null && v.s < s) s = v.s; return s === Infinity ? null : now() - s; },
    get dirty() { return dirty || open.size > 0; }, // 有人在寺里也要存：突然断电时才知道他至少待到什么时候
    // 存档：还在线的人写此刻；突然断电时，重启后照最后一次存的时刻算离开
    toJSON() { const t = now(); dirty = false; return { v: 1, keep: KEEP_MS, salt, since, done, open: [...open.values()].map((v) => rec(v.k, v.s, v.e ?? t, v.cc)) }; },
  };
}
