// 静山寺 · 入寺候补（#324，方案 A 第一段；#144 7286464517 的状态机和 I1–I7，7288966538 第 6、7 条，#315 7289532623 第 2 节的更正）
// 纯逻辑：不碰网络、不读真实时钟（now 都由外面传进来），服务器和测试共用。
// 候补照 token 认人、与连线分开：实时观礼的连线在、共享画面来续约，都只是叫 seen() 说"我还在"。
// 顺序号 seq 就是这张票的代际（7289532623 第 2 节第 2 点）：每发一次都不一样；续约、取消、离开都带 seq，对不上（旧页面晚到的）就不理。
// 离开（断线、pagehide）不取消，只当"现在不在"（同第 3 点）：请人只请现在在的，排在前面不在的跳过、不拿掉，宽限期过了才拿掉（同第 4 点）。
// 只管"自己按了排队入寺"的人；在寺的人（Room）、山门排队的新访客（queuedNew）由外面数好传进来，在寺的人不要再叫 request()。
//
// 记账（I2）：说出去的都兑现 —— 轮到的人数（offered，含已经按了入寺、在山门排队的）+ 山门排队的新访客数 ≤ 空位数。
// 提交点（同第 2 节）：take() 在 room.join 成功的那一刻、同一段同步的程序里叫（票消掉 ⇔ 人在 Room 里），不是等快照发出去；join 成功后马上绑连线，之后才做会出错的事。
// 存档：toJSON() 和 room.toJSON() 放在同一个存档物件里（同一次 JSON.stringify），restore() 传进 Room 里已经有的 token，两边都有的以 Room 为准（I4）。
// 拿掉只做记号（e.dead），tick() 从头走一趟顺便清掉、重算位置（不做二分 + splice，十万人也只是每秒一趟）。

import { WATCH, GRACE_MS } from './rules.js';

// 下一次多久来续（可以换；续约分级暂缓，#144 7288966538 第 7 条）：照现在的服务器，排在前 front 位 frontMs，其他 leaseMs
export const leaseNext = ({ front = 50, frontMs = 2000, leaseMs = WATCH.leaseMs } = {}) => (pos) => (pos <= front ? frontMs : leaseMs);

export class Waitlist {
  // holdMs：轮到了替他留座位多久（watch.holdMs）；queueMax：最多几个人排（watch.queueMax）；graceMs：不在了（离开、重启）留着位置多久（和座位一样，GRACE_MS）
  // next(pos)：共享画面下一次多久来续；晚了一个周期就算"现在不在"；没续的期限 = max(3 × next, minTtl)（minTtl 默认 min(75 秒, 3 × leaseMs)：背景分页的计时器会被压到一分钟一次）
  constructor({ holdMs = WATCH.holdMs, leaseMs = WATCH.leaseMs, queueMax = WATCH.queueMax, graceMs = GRACE_MS, next = leaseNext({ leaseMs }), minTtl = Math.min(75_000, 3 * leaseMs), endedMax = 10_000 } = {}) {
    Object.assign(this, { holdMs, queueMax, graceMs, next, minTtl, endedMax });
    this.list = [];          // 照 seq 由小到大；拿掉的留记号到下一次 tick
    this.byToken = new Map(); // token -> 记录（只有还在排的）
    this.seq = 0;            // 顺序号：按"排队"那一刻定下，之后不变（I3）；也是代际
    this.offered = 0;        // 轮到、还没入寺的人数（含在山门排队的）
    this.ready = 0;          // 现在在、还没轮到的人数（新访客要让的；共享画面续约晚了的要到下一次 tick 才不算，只会多算、不会少算）
    this.ended = new Map();  // token -> 'timeout' | 'gone'：为什么不在候补里了（续约时分得出"轮到没来"和"不认得"）；最多 endedMax 笔
  }

  get size() { return this.byToken.size; }

  // 新访客现在能直接进山门排队的名额：空位 − 山门排队的新访客 − 轮到的 − 现在在、还在等的（I2、I5：没人在等、有空位就一定进得来）
  open(free, queuedNew = 0) { return Math.max(0, free - queuedNew - this.offered - this.ready); }

  ttl(pos) { return Math.max(3 * this.next(pos), this.minTtl); }
  // 现在在：实时连线还连着，或共享画面的续约没有晚一个周期以上
  present(e, now) { return e.live || (e.here && now <= e.nextAt + this.next(e.pos)); }
  mark(e, on) { on = on && !e.until; if (on !== e.ready) { e.ready = on; this.ready += on ? 1 : -1; } }
  cur(token, seq) { const e = this.byToken.get(token); return e && (seq === undefined || e.seq === seq) ? e : null; }

  // 要求排队：已经在排就回原来的票（I4，重复 hello 也一样）；有空位又没人在等，不发号、回 direct（外面照新访客进山门排队）；排满了回 full
  request(token, now, free = 0, queuedNew = 0) {
    const e = this.byToken.get(token);
    if (e) return this.view(e, now);
    if (this.open(free, queuedNew) > 0) return { direct: true };
    if (this.byToken.size >= this.queueMax) return { full: true };
    this.ended.delete(token);
    const pos = this.byToken.size + 1, n = this.next(pos);
    const r = { token, seq: ++this.seq, pos, until: 0, door: false, dead: false, here: true, live: false, ready: false, nextAt: now + n, exp: now + this.ttl(pos) };
    this.list.push(r); this.byToken.set(token, r); this.mark(r, true);
    return this.view(r, now);
  }

  // "我还在"：live = 实时连线（马上听得到通知，直到 leave 都算在）；共享画面的续约 live = false（下一次续约才知道）。
  // seq 对不上（旧页面、旧的票）就不理，回 {pos: 0, reason: 'stale'}；不在候补里回 {pos: 0, reason}
  seen(token, seq, now, live = false) {
    const e = this.byToken.get(token);
    if (!e) return { pos: 0, reason: this.ended.get(token) || 'gone' };
    if (e.seq !== seq) return { pos: 0, reason: 'stale' };
    e.here = true; e.live = live;
    e.nextAt = live ? now : now + this.next(e.pos); e.exp = live ? Infinity : now + this.ttl(e.pos);
    this.mark(e, true);
    return this.view(e, now);
  }

  // 离开（断线、pagehide）：不取消，只当"现在不在"；位置留着，graceMs 内回来（seen）接着排，过了 tick 才拿掉。seq 对不上就不理
  leave(token, seq, now) {
    const e = this.cur(token, seq);
    if (!e) return false;
    e.here = false; e.live = false; e.exp = Math.min(e.exp, now + this.graceMs);
    this.mark(e, false);
    return true;
  }

  view(e, now) { return { pos: e.pos, seq: e.seq, next: this.next(e.pos), wait: this.byToken.size, ...(e.until ? { hold: Math.max(0, e.until - now), ...(e.door ? { door: true } : {}) } : {}) }; }
  status(token, now) { const e = this.byToken.get(token); return e ? this.view(e, now) : { pos: 0, reason: this.ended.get(token) || 'gone' }; }

  drop(e, reason) {
    if (e.dead) return;
    this.mark(e, false);
    e.dead = true; this.byToken.delete(e.token);
    if (e.until) this.offered--;
    if (reason) { this.ended.set(e.token, reason); if (this.ended.size > this.endedMax) this.ended.delete(this.ended.keys().next().value); }
  }

  // 自己取消：seq 对不上（取消之后又排了新的，旧页面的取消晚到）就不理
  cancel(token, seq) { const e = this.cur(token, seq); if (!e) return false; this.drop(e, null); this.ended.delete(token); return true; }

  // 轮到的人按"入寺"、进了山门排队：座位照旧替他留着，期间轮到的期限不过期（重复 hello 也一样回 true）。没轮到回 false（外面照新访客）
  enter(token, now, seq) {
    const e = this.cur(token, seq);
    if (!e || !e.until || (!e.door && e.until <= now)) return false;
    e.door = true; e.here = true; e.live = true; e.exp = Infinity;
    return true;
  }

  // 在山门排队时出了事：keep = true（断线）座位再替他留 holdMs，人算"现在不在"；keep = false（座位改小、空位没了）回到候补原来的位置、等下一次轮到
  back(token, now, keep) {
    const e = this.byToken.get(token);
    if (!e || !e.until) return false;
    e.door = false;
    if (keep) { e.until = now + this.holdMs; e.here = false; e.live = false; e.exp = Math.min(e.exp, now + this.graceMs); }
    else { e.until = 0; this.offered--; this.mark(e, this.present(e, now)); }
    return true;
  }

  // 换认人的键（#326 第二段：旧页面的共享画面续约只带租约 id、不带 token，票先照租约 id 认；改看实时、带租约入寺时换成 token）。
  // to 已经有票：同一个人两张票只留一张（轮到的优先，否则留先排的），另一张拿掉。回传留下的那张（没有 from 的票回 null）
  rekey(from, to) {
    const a = this.byToken.get(from);
    if (!a || from === to) return a || null;
    const b = this.byToken.get(to);
    if (b) {
      if (!!b.until > !!a.until || (!!b.until === !!a.until && b.seq < a.seq)) { this.drop(a, null); this.ended.delete(from); return b; }
      this.drop(b, null);
    }
    this.byToken.delete(from); a.token = to; this.byToken.set(to, a); this.ended.delete(to);
    return a;
  }

  // 提交点：room.join 成功的那一刻、同一段同步的程序里叫（不是快照发出去以后）。在寺的人不留票（I4），所以不看 seq。
  // 回 true 表示用的是替他留的座位（外面不要再当新访客算）
  take(token) { const e = this.byToken.get(token); if (!e) return false; const had = !!e.until; this.drop(e, null); this.ended.delete(token); return had; }

  // 每秒一次：清掉做了记号的、过期没续的或离开超过宽限的（gone）、轮到没来的（timeout：拿掉并回报，不自动重排）；重算位置；
  // 照 I2 请下一批，只请现在在的（排在前面不在的跳过、不拿掉）。回 { offers: [{token, seq, pos, hold}], timeouts: [token], gone: [token] }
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
    for (let i = 0; i < w; i++) {
      const e = L[i];
      if (e.until) continue;
      const here = this.present(e, now);
      if (here && budget > 0) {
        this.mark(e, false);
        e.until = Math.max(now, e.nextAt) + this.holdMs; this.offered++; budget--;
        out.offers.push({ token: e.token, seq: e.seq, pos: e.pos, hold: e.until - now });
      } else this.mark(e, here);
    }
    return out;
  }

  // 存档：顺序、顺序号、谁轮到了（I7）。和 room.toJSON() 放在同一个存档物件里，例如 { ...room.toJSON(), waitlist: wl.toJSON() }。
  // 在山门排队、在不在的记号不存（山门的队、所有连线重启就没了）
  toJSON() {
    const q = [];
    for (const e of this.list) if (!e.dead) q.push(e.until ? [e.token, e.seq, 1] : [e.token, e.seq]);
    return { seq: this.seq, q };
  }

  // 重启：顺序照旧；每个人和座位一样先算"不在"，graceMs 内回来（seen）接着排；轮到的人座位再留 graceMs + holdMs。
  // inRoom：同一个存档里 Room 已经有的 token，以 Room 为准、票拿掉（I4）。不发新号、不多给谁轮到
  static restore(data, now, opts = {}, inRoom = new Set()) {
    const w = new Waitlist(opts);
    if (!data || !Array.isArray(data.q)) return w;
    let last = 0;
    for (const it of data.q) {
      if (!Array.isArray(it) || typeof it[0] !== 'string' || !Number.isInteger(it[1]) || it[1] <= last || w.byToken.has(it[0])) continue;
      last = it[1];
      if (inRoom.has(it[0])) continue;
      const pos = w.list.length + 1, until = it[2] ? now + w.graceMs + w.holdMs : 0;
      const e = { token: it[0], seq: it[1], pos, until, door: false, dead: false, here: false, live: false, ready: false, nextAt: now, exp: now + w.graceMs };
      w.list.push(e); w.byToken.set(e.token, e); if (until) w.offered++;
    }
    // 存档之后、重启之前发出去的号没存下来，旧页面可能还记得：新号从 now × 1000 起跳，不会和它们撞（代际照样唯一；每毫秒不到一千个人排就不会追上）
    w.seq = Math.max(last, Number.isInteger(data.seq) ? data.seq : 0, Math.floor(now) * 1000);
    return w;
  }
}
