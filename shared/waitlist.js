// 静山寺 · 入寺候补（#324，方案 A 第一段；#144 7286464517 的状态机和 I1–I7，7288966538 第 6、7 条）
// 纯逻辑：不碰网络、不读真实时钟（now 都由外面传进来），服务器和测试共用。
// 候补照 token 认人、与连线分开：实时观礼的连线在、共享画面来续约，都只是叫 seen() 说"我还在"；断线不拿掉，只是不再更新，过了期限才拿掉。
// 只管"自己按了排队入寺"的人；在寺的人（Room）、山门排队的新访客（queuedNew）由外面数好传进来，在寺的人不要再叫 request()。
//
// 记账（I2）：说出去的都兑现 —— 轮到的人数（offered，含已经按了入寺、在山门排队的）+ 山门排队的新访客数 ≤ 空位数。
// 拿掉只做记号（e.dead），tick() 从头走一趟顺便清掉、重算位置（不做二分 + splice，十万人也只是每秒一趟）。

import { WATCH, GRACE_MS } from './rules.js';

// 下一次多久来续（可以换；续约分级暂缓，#144 7288966538 第 7 条）：照现在的服务器，排在前 front 位 frontMs，其他 leaseMs
export const leaseNext = ({ front = 50, frontMs = 2000, leaseMs = WATCH.leaseMs } = {}) => (pos) => (pos <= front ? frontMs : leaseMs);

export class Waitlist {
  // holdMs：轮到了替他留座位多久（watch.holdMs）；queueMax：最多几个人排（watch.queueMax）；graceMs：重启后给的宽限（和座位一样，GRACE_MS）
  // next(pos)：下一次多久来续；没续的期限 = max(3 × next, minTtl)（minTtl 默认 min(75 秒, 3 × leaseMs)：背景分页的计时器会被压到一分钟一次）
  constructor({ holdMs = WATCH.holdMs, leaseMs = WATCH.leaseMs, queueMax = WATCH.queueMax, graceMs = GRACE_MS, next = leaseNext({ leaseMs }), minTtl = Math.min(75_000, 3 * leaseMs), endedMax = 10_000 } = {}) {
    Object.assign(this, { holdMs, queueMax, graceMs, next, minTtl, endedMax });
    this.list = [];          // 照 seq 由小到大；拿掉的留记号到下一次 tick
    this.byToken = new Map(); // token -> 记录（只有还在排的）
    this.seq = 0;            // 顺序号：按"排队"那一刻定下，之后不变（I3）
    this.offered = 0;        // 轮到、还没入寺的人数（含在山门排队的）
    this.ended = new Map();  // token -> 'timeout' | 'gone'：为什么不在候补里了（续约时分得出"轮到没来"和"不认得"）；最多 endedMax 笔
  }

  get size() { return this.byToken.size; }
  get waiting() { return this.byToken.size - this.offered; } // 还在等、没轮到的人

  // 新访客现在能直接进山门排队的名额：空位 − 山门排队的新访客 − 轮到的 − 还在等的（I2、I5：没人等、有空位就一定进得来）
  open(free, queuedNew = 0) { return Math.max(0, free - queuedNew - this.byToken.size); }

  ttl(pos) { return Math.max(3 * this.next(pos), this.minTtl); }

  // 要求排队：已经在排就回原来的位置（I4）；有空位又没人等，不发号、回 direct（外面照新访客进山门排队）；排满了回 full
  request(token, now, free = 0, queuedNew = 0) {
    const e = this.byToken.get(token);
    if (e) return this.view(e, now);
    if (this.open(free, queuedNew) > 0) return { direct: true };
    if (this.byToken.size >= this.queueMax) return { full: true };
    this.ended.delete(token);
    const pos = this.byToken.size + 1, n = this.next(pos);
    const r = { token, seq: ++this.seq, pos, until: 0, door: false, dead: false, nextAt: now + n, exp: now + this.ttl(pos) };
    this.list.push(r); this.byToken.set(token, r);
    return this.view(r, now);
  }

  // "我还在"：live = 实时连线（马上听得到通知）；共享画面的续约 live = false（下一次续约才知道）。不在候补里就回 {pos: 0, reason}
  seen(token, now, live = false) {
    const e = this.byToken.get(token);
    if (!e) return { pos: 0, reason: this.ended.get(token) || 'gone' };
    const n = this.next(e.pos);
    e.nextAt = live ? now : now + n; e.exp = now + this.ttl(e.pos);
    return this.view(e, now);
  }

  view(e, now) { return { pos: e.pos, seq: e.seq, next: this.next(e.pos), wait: this.byToken.size, ...(e.until ? { hold: Math.max(0, e.until - now), ...(e.door ? { door: true } : {}) } : {}) }; }
  status(token, now) { const e = this.byToken.get(token); return e ? this.view(e, now) : { pos: 0, reason: this.ended.get(token) || 'gone' }; }

  drop(e, reason) {
    if (e.dead) return;
    e.dead = true; this.byToken.delete(e.token);
    if (e.until) this.offered--;
    if (reason) { this.ended.set(e.token, reason); if (this.ended.size > this.endedMax) this.ended.delete(this.ended.keys().next().value); }
  }

  cancel(token) { const e = this.byToken.get(token); if (!e) return false; this.drop(e, null); this.ended.delete(token); return true; }

  // 轮到的人按"入寺"、进了山门排队：座位照旧替他留着，期间轮到的期限不过期（期限照样要 seen 续）。没轮到回 false（外面照新访客）
  enter(token, now) {
    const e = this.byToken.get(token);
    if (!e || !e.until || (!e.door && e.until <= now)) return false;
    e.door = true; e.exp = Math.max(e.exp, now + this.ttl(e.pos));
    return true;
  }

  // 在山门排队时出了事：keep = true（断线）座位再替他留 holdMs；keep = false（座位改小、空位没了）回到候补原来的位置、等下一次轮到
  back(token, now, keep) {
    const e = this.byToken.get(token);
    if (!e || !e.until) return false;
    e.door = false;
    if (keep) e.until = now + this.holdMs; else { e.until = 0; this.offered--; }
    return true;
  }

  // 入寺成功（快照发出去以后）才拿掉；回 true 表示用的是替他留的座位（外面不要再当新访客算）
  take(token) { const e = this.byToken.get(token); if (!e) return false; const had = !!e.until; this.drop(e, null); this.ended.delete(token); return had; }

  // 每秒一次：清掉做了记号的、过期没续的（gone）、轮到没来的（timeout：拿掉并回报，不自动重排）；重算位置；照 I2 请下一批
  // 回 { offers: [{token, pos, hold}], timeouts: [token], gone: [token] }；位置用 status() / seen() 拿（最多晚一趟）
  tick(now, free, queuedNew = 0) {
    const out = { offers: [], timeouts: [], gone: [] }, L = this.list;
    let w = 0;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!e.dead && e.until && !e.door && e.until <= now) { this.drop(e, 'timeout'); out.timeouts.push(e.token); }
      else if (!e.dead && now > e.exp) { this.drop(e, 'gone'); out.gone.push(e.token); }
      if (!e.dead) { L[w++] = e; e.pos = w; }
    }
    L.length = w;
    let budget = free - queuedNew - this.offered;
    for (let i = 0; i < w && budget > 0; i++) {
      const e = L[i];
      if (e.until) continue;
      e.until = Math.max(now, e.nextAt) + this.holdMs; this.offered++; budget--;
      out.offers.push({ token: e.token, pos: e.pos, hold: e.until - now });
    }
    return out;
  }

  // 存档：顺序、顺序号、谁轮到了（I7）。在山门排队的记号不存（山门的队重启就没了，回到轮到）
  toJSON() {
    const q = [];
    for (const e of this.list) if (!e.dead) q.push(e.until ? [e.token, e.seq, 1] : [e.token, e.seq]);
    return { seq: this.seq, q };
  }

  // 重启：顺序照旧；每个人和座位一样有 graceMs 回来续；轮到的人座位再留 graceMs + holdMs。不发新号、不多给谁轮到
  static restore(data, now, opts = {}) {
    const w = new Waitlist(opts);
    if (!data || !Array.isArray(data.q)) return w;
    let last = 0;
    for (const it of data.q) {
      if (!Array.isArray(it) || typeof it[0] !== 'string' || !Number.isInteger(it[1]) || it[1] <= last || w.byToken.has(it[0])) continue;
      last = it[1];
      const pos = w.list.length + 1, until = it[2] ? now + w.graceMs + w.holdMs : 0;
      const e = { token: it[0], seq: it[1], pos, until, door: false, dead: false, nextAt: now, exp: now + Math.max(w.graceMs, w.ttl(pos)) };
      w.list.push(e); w.byToken.set(e.token, e); if (until) w.offered++;
    }
    w.seq = Math.max(last, Number.isInteger(data.seq) ? data.seq : 0);
    return w;
  }
}
