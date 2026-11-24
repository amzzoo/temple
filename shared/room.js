// 静山寺 · 房间逻辑（纯逻辑：不碰网络、不碰文件、不读真实时钟）
// 服务器用它做唯一的判断；浏览器的演示模式和测试也用同一份。
// 所有方法都返回要发出去的消息：{ events: [...广播], reply: [...只回给本人] }

import { SEATS, GRACE_MS, TOLERANCE_MS, BOW_BACK_MS, ACTIONS } from './rules.js';

export const utcDay = (t) => new Date(t).toISOString().slice(0, 10);
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
export const validToken = (s) => typeof s === 'string' && TOKEN_RE.test(s);

function randomId(rand) {
  const c = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += c[(rand() * c.length) | 0];
  return s;
}

export class Room {
  constructor({ now = Date.now, rand = Math.random } = {}) {
    this.now = now;
    this.rand = rand;
    this.people = new Map();   // id -> person（含断线但还在宽限期内的人）
    this.byToken = new Map();  // token -> id
    this.offerings = {};       // 'incense' | 'lamp' ... -> [{ id, slot, at, by }]
    for (const [a, r] of Object.entries(ACTIONS)) if (r.kind === 'offering') this.offerings[a] = [];
    this.beads = { day: utcDay(now()), total: 0 };
    this.beadsSentAt = 0;
    this.beadsDirty = false;
    this.roomLast = {};        // 全寺共享冷却（例如只有一口钟）
    this.bows = new Map();     // 'from>to' -> { at, answered }
  }

  // ---------- 对外公开的人 ----------
  pub(p) { return { id: p.id, seat: p.seat, color: p.color, sitting: p.sitting, away: p.away || !p.online }; }
  presentCount() { let n = 0; for (const p of this.people.values()) if (p.online) n++; return n; }

  snapshot(you) {
    return {
      t: 'snapshot', you, now: this.now(),
      people: [...this.people.values()].map((p) => this.pub(p)),
      offerings: this.offerings,
      beads: this.beads,
    };
  }

  freeSeat() {
    const used = new Set([...this.people.values()].map((p) => p.seat));
    const free = [];
    for (let i = 0; i < SEATS; i++) if (!used.has(i)) free.push(i);
    if (!free.length) return -1;
    const front = free.slice(0, Math.max(1, Math.ceil(free.length / 2))); // 优先坐前排
    return front[(this.rand() * front.length) | 0];
  }

  // ---------- 在场 ----------
  // 同一个 token 在宽限期内回来，接管原来的座位和静坐状态。
  join(token) {
    if (!validToken(token)) return { error: 'hello' };
    const known = this.byToken.get(token);
    if (known) {
      const p = this.people.get(known);
      p.online = true; p.away = false; p.leftAt = 0;
      return { person: p, resumed: true, events: [this.stateEv(p)] };
    }
    const seat = this.freeSeat();
    if (seat < 0) return { error: 'full' };
    const t = this.now();
    let id; do { id = randomId(this.rand); } while (this.people.has(id));
    const p = {
      id, token, seat, color: (this.rand() * 8) | 0,
      sitting: false, away: false, online: true, leftAt: 0,
      last: {}, beadBudget: ACTIONS.beads.burst, beadAt: t,
    };
    this.people.set(id, p);
    this.byToken.set(token, id);
    return { person: p, resumed: false, events: [{ t: 'ev', a: 'join', p: this.pub(p) }] };
  }

  // 连接断开：不立刻离开，标记为暂离，宽限期后由 tick() 移除。
  disconnect(id) {
    const p = this.people.get(id);
    if (!p || !p.online) return { events: [] };
    p.online = false; p.leftAt = this.now();
    return { events: [this.stateEv(p)] };
  }

  // 立即离开（不给宽限期）：用于违规被踢的连接
  remove(id) {
    const p = this.people.get(id);
    if (!p) return { events: [] };
    this.people.delete(id); this.byToken.delete(p.token);
    return { events: [{ t: 'ev', a: 'leave', id }] };
  }

  stateEv(p) { return { t: 'ev', a: 'state', id: p.id, sitting: p.sitting, away: p.away || !p.online }; }

  // 只有状态真的变了才广播（防止"出定"广播风暴）
  setState(id, s = {}) {
    const p = this.people.get(id);
    if (!p || !p.online) return { events: [] };
    let changed = false;
    if (typeof s.sitting === 'boolean' && s.sitting !== p.sitting) { p.sitting = s.sitting; changed = true; }
    if (typeof s.away === 'boolean' && s.away !== p.away) { p.away = s.away; changed = true; }
    return { events: changed ? [this.stateEv(p)] : [] };
  }

  // ---------- 动作 ----------
  act(id, a, arg = {}) {
    const p = this.people.get(id);
    const r = Object.prototype.hasOwnProperty.call(ACTIONS, a) ? ACTIONS[a] : null;
    if (!p || !p.online || !r) return { events: [], reply: [] };
    const t = this.now();
    const no = (reason, wait) => ({ events: [], reply: [{ t: 'no', a, reason, ...(wait ? { wait: Math.ceil(wait) } : {}) }] });

    if (r.kind === 'counter') return this.count(p, a, r, arg, t);

    if (r.cooldown) {
      const wait = r.cooldown - TOLERANCE_MS - (t - (p.last[a] || 0));
      if (wait > 0) return no('cooldown', wait + TOLERANCE_MS);
    }
    if (r.roomCooldown) {
      const wait = r.roomCooldown - TOLERANCE_MS - (t - (this.roomLast[a] || 0));
      if (wait > 0) return no('room', wait + TOLERANCE_MS);
    }

    let to = null, back = false;
    if (r.target) {
      to = typeof arg.to === 'string' ? arg.to : '';
      const q = this.people.get(to);
      if (!q || !q.online || to === id) return no('target');
      const pair = this.bows.get(id + '>' + to);
      if (pair && t - pair.at < r.pairCooldown) return no('pair', r.pairCooldown - (t - pair.at));
      const rev = this.bows.get(to + '>' + id);
      back = !!(rev && !rev.answered && t - rev.at < BOW_BACK_MS);
      if (back) rev.answered = true;
      this.bows.set(id + '>' + to, { at: t, answered: back }); // 回礼本身不再要求回礼
    }

    if (r.kind === 'offering') {
      const list = this.offerings[a];
      if (list.filter((o) => o.by === id).length >= r.perPerson) return no('mine');
      const used = new Set(list.map((o) => o.slot));
      const free = [];
      for (let s = 0; s < r.slots; s++) if (!used.has(s)) free.push(s);
      if (!free.length) return no('full');
      const item = { id: randomId(this.rand), slot: free[(this.rand() * free.length) | 0], at: t, by: id };
      list.push(item);
      p.last[a] = t; if (r.roomCooldown) this.roomLast[a] = t;
      return { events: [{ t: 'ev', a, item }], reply: [] };
    }

    // gesture
    p.last[a] = t; if (r.roomCooldown) this.roomLast[a] = t;
    const ev = { t: 'ev', a, by: id };
    if (to) { ev.to = to; ev.back = back; }
    return { events: [ev], reply: [] };
  }

  // 念珠：按时间补充额度（人手速度上限），回传实际接受的数量
  count(p, a, r, arg, t) {
    this.rollDay(t);
    p.beadBudget = Math.min(r.burst, p.beadBudget + ((t - p.beadAt) / 1000) * r.maxPerSec);
    p.beadAt = t;
    const want = Math.max(0, Math.min(200, Math.floor(Number(arg.n) || 0)));
    const n = Math.min(want, Math.floor(p.beadBudget));
    p.beadBudget -= n;
    if (n) { this.beads.total += n; this.beadsDirty = true; }
    return { events: [], reply: [{ t: 'ack', a, n }] };
  }

  rollDay(t) {
    const d = utcDay(t);
    if (d !== this.beads.day) { this.beads = { day: d, total: 0 }; this.beadsDirty = true; }
  }

  // ---------- 定时：每秒调用一次 ----------
  tick() {
    const t = this.now();
    const events = [];
    for (const [a, list] of Object.entries(this.offerings)) {
      const ttl = ACTIONS[a].ttl;
      for (let i = list.length - 1; i >= 0; i--) {
        if (t - list[i].at >= ttl) { events.push({ t: 'ev', a: 'expire', kind: a, id: list[i].id }); list.splice(i, 1); }
      }
    }
    for (const p of [...this.people.values()]) {
      if (!p.online && t - p.leftAt >= GRACE_MS) {
        this.people.delete(p.id); this.byToken.delete(p.token);
        events.push({ t: 'ev', a: 'leave', id: p.id });
      }
    }
    for (const [k, b] of this.bows) if (t - b.at > ACTIONS.bow.pairCooldown) this.bows.delete(k);
    this.rollDay(t);
    if (this.beadsDirty && t - this.beadsSentAt >= 2000) {
      this.beadsDirty = false; this.beadsSentAt = t;
      events.push({ t: 'total', beads: this.beads });
    }
    return { events };
  }

  // ---------- 存档 ----------
  toJSON() {
    return {
      v: 1, savedAt: this.now(),
      people: [...this.people.values()].map((p) => ({ id: p.id, token: p.token, seat: p.seat, color: p.color, sitting: p.sitting })),
      offerings: this.offerings, beads: this.beads,
    };
  }

  // 重启后：所有人先算"暂离"，宽限期内回来就能回到原座位
  restore(d) {
    if (!d || d.v !== 1) return;
    const t = this.now();
    for (const q of d.people || []) {
      if (!validToken(q.token) || this.people.has(q.id) || q.seat < 0 || q.seat >= SEATS) continue;
      if ([...this.people.values()].some((p) => p.seat === q.seat)) continue;
      this.people.set(q.id, { ...q, away: false, online: false, leftAt: t, last: {}, beadBudget: ACTIONS.beads.burst, beadAt: t });
      this.byToken.set(q.token, q.id);
    }
    for (const a of Object.keys(this.offerings)) {
      const r = ACTIONS[a];
      this.offerings[a] = (d.offerings?.[a] || []).filter((o) => t - o.at < r.ttl && o.slot >= 0 && o.slot < r.slots);
    }
    if (d.beads && d.beads.day === utcDay(t)) this.beads = { day: d.beads.day, total: d.beads.total | 0 };
  }
}
