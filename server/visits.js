// 近 24 小时的来访（#645，维护者 2026-12-16）：来过几位访客、每次来访在线多久（取中位数）。给前台看，放在快照和 /watch.json 的 day。
//
// 只数普通访客：测试、维护的连线（p.tg）、观礼的人、寺里的僧人都不算（main.js 只在普通访客入寺时叫 enter）。
// 一次来访：入寺那一刻到最后在线那一刻；断线后宽限期内回来的接着算同一次，宽限期里没回来的那一段不算。还在寺里的算到此刻。
// 几位：同一个 token（同一个浏览器分页）24 小时里来几次都算一位；没有账号，换分页、换设备会算成另一位。
// 隐私：不存 token、IP、名字、位置；只存入寺和离开的时间，和一个还原不了 token 的代号（每台机器自己的随机盐），离开满 24 小时就删。
// 诚实：记录开始（或因为太多而丢掉旧的）以前的不知道，since 说明从什么时候算起，不满 24 小时时画面要照实写。
import { createHmac, randomBytes } from 'node:crypto';

export const DAY_MS = 24 * 3600_000;
export const MAX_DONE = 20_000;   // 最多留几次已经结束的来访；再多就丢最旧的，since 跟着往后移
const PRUNE_MS = 60_000;          // 隔多久清一次过期的
const MED_MS = 10_000;            // 中位数隔多久重算一次（要排序；千人同时入寺时不能每人算一次）

// log：后台的来访统计（visit-stats.js），进、出、结束各告诉它一声
export function createVisits({ now = Date.now, saved = null, tokens = [], max = MAX_DONE, log = null } = {}) {
  const t0 = now(), ok = saved?.v === 1 && typeof saved.salt === 'string' && Number.isFinite(saved.since) && saved.since <= t0;
  const salt = ok ? saved.salt : randomBytes(16).toString('base64url');
  let since = ok ? saved.since : t0;
  const keyOf = (token) => createHmac('sha256', salt).update(token).digest('base64url').slice(0, 12);
  const open = new Map();   // token -> { k, s, e }：还没结束的来访；e 是断线的时刻，在线是 null
  let done = [];            // [k, s, e]：结束了的来访
  const seen = new Map();   // k -> 几次（done 和 open 里的），大小就是几位
  let dirty = !ok, prunedAt = t0, med = null, medAt = -Infinity;

  const inc = (k) => seen.set(k, (seen.get(k) || 0) + 1);
  const dec = (k) => { const n = seen.get(k) - 1; if (n > 0) seen.set(k, n); else seen.delete(k); };
  const valid = (r) => Array.isArray(r) && typeof r[0] === 'string' && Number.isFinite(r[1]) && Number.isFinite(r[2]) && r[1] <= r[2] && r[2] <= t0;

  if (ok) {
    const here = new Map([...tokens].map((token) => [keyOf(token), token])); // 重启后还在宽限期里的人
    for (const r of saved.done || []) if (valid(r)) { done.push([r[0], r[1], r[2]]); inc(r[0]); }
    for (const r of saved.open || []) {
      if (!valid(r)) continue;
      inc(r[0]);
      if (here.has(r[0])) open.set(here.get(r[0]), { k: r[0], s: r[1], e: r[2] }); else { done.push([r[0], r[1], r[2]]); log?.end(r[1], r[2]); }
    }
    prune(t0);
  }

  function prune(t) {
    prunedAt = t;
    const cut = t - DAY_MS, keep = [];
    for (const r of done) if (r[2] > cut) keep.push(r); else dec(r[0]);
    if (keep.length > max) {
      keep.sort((a, b) => a[2] - b[2]);
      for (const r of keep.splice(0, keep.length - max)) { dec(r[0]); since = Math.max(since, r[2]); }
    }
    if (keep.length !== done.length) dirty = true;
    done = keep;
  }

  return {
    // 普通访客入寺，或断线后回来；info（国家、浏览器、设备）只转给 log，这里不存
    enter(token, info) {
      const v = open.get(token), k = v ? v.k : keyOf(token);
      if (v) v.e = null; else { open.set(token, { k, s: now(), e: null }); inc(k); }
      dirty = true; log?.on(k, info);
    },
    // 断线、或被请出去：先记下时刻，人真的离寺了（sweep）才算这次来访结束
    left(token) { const v = open.get(token); if (v && v.e === null) { v.e = now(); dirty = true; log?.off(v.k); } },
    // 每秒一次：has(token) 是人还在不在寺里（含宽限期）
    sweep(has) {
      for (const [token, v] of open) if (v.e !== null && !has(token)) { open.delete(token); done.push([v.k, v.s, v.e]); dirty = true; log?.end(v.s, v.e); }
      log?.tick();
      const t = now();
      if (t - prunedAt >= PRUNE_MS || done.length > max * 1.1) prune(t);
    },
    // n 几位、med 每次在线的中位数（毫秒；还没有人来过是 null）、since 从什么时候算起（服务器时间）
    stats() {
      const t = now();
      if (t - medAt >= MED_MS || (med === null && open.size)) {
        const d = done.map((r) => r[2] - r[1]);
        for (const v of open.values()) d.push((v.e ?? t) - v.s);
        d.sort((a, b) => a - b);
        const m = d.length >> 1;
        med = d.length ? Math.round(d.length % 2 ? d[m] : (d[m - 1] + d[m]) / 2) : null; medAt = t;
      }
      return { n: seen.size, med, since: Math.max(since, t - DAY_MS) };
    },
    // 此刻在线的人里待得最久的多久（后台页；没人是 null）
    longest() { let s = Infinity; for (const v of open.values()) if (v.e === null && v.s < s) s = v.s; return s === Infinity ? null : now() - s; },
    get dirty() { return dirty || open.size > 0; }, // 有人在寺里也要存：突然断电时才知道他至少待到什么时候
    // 存档：还在线的人写此刻；突然断电时，重启后照最后一次存的时刻算离开
    toJSON() { const t = now(); dirty = false; return { v: 1, salt, since, done, open: [...open.values()].map((v) => [v.k, v.s, v.e ?? t]) }; },
  };
}
