// 入寺候补（#324）：假时钟、照种子产生的随机事件，每一步检查 #144 7286464517 的 I1–I7（含 #315 7289532623 第 2 节的更正）
import test from 'node:test';
import assert from 'node:assert/strict';
import { Waitlist, leaseNext } from '../shared/waitlist.js';
import { Room } from '../shared/room.js';

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tokenOf = (i) => 'token-waitlist-' + String(i).padStart(4, '0'); // Room 要 16–64 个字

test('排队：照 token 认人；重复要求回原来的票；有空位又没人在等就直接入寺', () => {
  const w = new Waitlist({ holdMs: 1000 });
  assert.deepEqual(w.request('a', 0, 1, 0), { direct: true }, '有空位、没人等：不发号');
  const a = w.request('a', 0, 1, 1); // 空位已经给山门排队的新访客了
  assert.equal(a.pos, 1);
  const b = w.request('b', 10, 0, 0);
  assert.equal(b.pos, 2);
  assert.equal(w.request('a', 20, 5, 0).seq, a.seq, '已经在排：原来的票（I4），有空位也不改成直接入寺');
  assert.equal(w.size, 2);
  assert.equal(w.open(5, 0), 3, '新访客的名额要减掉现在在、排着的人');
  w.leave('a', a.seq, 30);
  assert.equal(w.open(5, 0), 4, '不在的人不挡新访客');
});

test('轮到没来：拿掉并回报 timeout，不自动重排；再要是新号、排到最后', () => {
  const w = new Waitlist({ holdMs: 1000 });
  const a = w.request('a', 0, 0), b = w.request('b', 0, 0);
  w.seen('a', a.seq, 0, true); w.seen('b', b.seq, 0, true);
  let r = w.tick(0, 1, 0);
  assert.deepEqual(r.offers.map((o) => o.token), ['a']);
  assert.equal(r.offers[0].hold, 1000);
  assert.deepEqual(w.tick(500, 1, 0).offers, [], 'I2：轮到的已经占了那一个空位');
  r = w.tick(1000, 1, 0);
  assert.deepEqual(r.timeouts, ['a']);
  assert.deepEqual(r.offers.map((o) => o.token), ['b']);
  assert.deepEqual(w.seen('a', a.seq, 1000), { pos: 0, reason: 'timeout' }, '续约分得出轮到没来和不认得');
  assert.deepEqual(w.seen('zz', 1, 1000), { pos: 0, reason: 'gone' });
  const a2 = w.request('a', 1000, 0);
  assert.equal(a2.pos, 2); assert.ok(a2.seq > b.seq);
});

test('代际：旧页面晚到的离开、取消、续约，对不上 seq 就不理', () => {
  const w = new Waitlist({ holdMs: 1000 });
  const a1 = w.request('a', 0, 0);
  assert.equal(w.cancel('a', a1.seq), true);
  const a2 = w.request('a', 10, 0);
  assert.notEqual(a2.seq, a1.seq);
  assert.equal(w.leave('a', a1.seq, 20), false, '取消后又排了：旧页面的 pagehide 晚到');
  assert.equal(w.cancel('a', a1.seq), false);
  assert.deepEqual(w.seen('a', a1.seq, 20, true), { pos: 0, reason: 'stale' });
  assert.equal(w.byToken.get('a').here, true, '新票照样算在');
  assert.equal(w.tick(20, 1, 0).offers[0].seq, a2.seq);
});

test('离开不取消：排在前面不在的跳过、不拿掉，宽限期过了才拿掉；回来接着排', () => {
  const w = new Waitlist({ holdMs: 1000, graceMs: 60_000 });
  const a = w.request('a', 0, 0), b = w.request('b', 0, 0);
  w.seen('a', a.seq, 0, true); w.seen('b', b.seq, 0, true);
  w.leave('a', a.seq, 0); // 重载页面：pagehide
  let r = w.tick(100, 1, 0);
  assert.deepEqual(r.offers.map((o) => o.token), ['b'], '只请现在在的');
  assert.equal(w.status('a', 100).pos, 1, 'a 的位置留着');
  w.seen('a', a.seq, 200, true);
  r = w.tick(1100, 1, 0);
  assert.deepEqual(r.timeouts, ['b']); assert.deepEqual(r.offers.map((o) => o.token), ['a'], '回来了，接着排在最前面');
  const c = w.request('c', 1100, 0); w.leave('c', c.seq, 1100);
  assert.deepEqual(w.tick(61_000, 0, 0).gone, [], '宽限期内不拿掉');
  assert.deepEqual(w.tick(61_101, 0, 0).gone, ['c']);
});

test('共享画面的续约：座位从他下一次该来续的时候起再留 holdMs；续约晚一个周期以上就算不在', () => {
  const w = new Waitlist({ holdMs: 1000, next: () => 5000, minTtl: 0 });
  const a = w.request('a', 0, 0); w.seen('a', a.seq, 0);
  assert.equal(w.tick(100, 1, 0).offers[0].hold, 5000 - 100 + 1000);
  const v = new Waitlist({ holdMs: 1000, next: () => 5000, minTtl: 60_000 });
  const x = v.request('x', 0, 0); v.seen('x', x.seq, 0);
  assert.deepEqual(v.tick(10_001, 1, 0).offers, [], '两个周期没来续：跳过、不拿掉');
  assert.equal(v.size, 1);
  v.seen('x', x.seq, 10_002);
  assert.equal(v.tick(10_002, 1, 0).offers.length, 1);
});

test('山门排队时：期限不过期；重复 hello 不多排一次；断线座位再留 holdMs；座位没了回到原来的位置', () => {
  const w = new Waitlist({ holdMs: 1000 });
  const a = w.request('a', 0, 0), b = w.request('b', 0, 0);
  w.seen('a', a.seq, 0, true); w.seen('b', b.seq, 0, true);
  w.tick(0, 1, 0);
  assert.equal(w.enter('b', 0), false, '没轮到的不算');
  assert.equal(w.enter('a', 500, b.seq), false, 'seq 不对不算');
  assert.equal(w.enter('a', 500, a.seq), true);
  assert.equal(w.enter('a', 600), true, '重复 hello');
  assert.equal(w.offered, 1);
  assert.deepEqual(w.tick(5000, 1, 0).timeouts, [], '在山门排队：轮到的期限不过期');
  assert.equal(w.back('a', 5000, true), true);
  assert.equal(w.status('a', 5000).hold, 1000, '断线：座位再留 holdMs');
  assert.equal(w.enter('a', 5500), true);
  assert.equal(w.back('a', 5600, false), true, '座位改小、空位没了');
  assert.equal(w.offered, 0); assert.equal(w.status('a', 5600).pos, 1);
  w.tick(5600, 1, 0);
  assert.equal(w.enter('a', 5600), true);
  assert.equal(w.take('a'), true, 'room.join 成功：用的是替他留的座位');
  assert.equal(w.size, 1); assert.equal(w.offered, 0);
});

test('断线不拿掉；过了期限才拿掉（gone）；拿掉只做记号、tick 时清掉', () => {
  const w = new Waitlist({ next: () => 2000, minTtl: 10_000 });
  const s = [];
  for (let i = 0; i < 5; i++) s.push(w.request('t' + i, 0, 0).seq);
  w.cancel('t1', s[1]); w.cancel('t3', s[3]);
  assert.equal(w.list.length, 5, '取消只做记号');
  w.seen('t4', s[4], 9000);
  const r = w.tick(10_001, 0, 0);
  assert.deepEqual(r.gone, ['t0', 't2']);
  assert.deepEqual(w.list.map((e) => [e.token, e.pos]), [['t4', 1]]);
});

test('十万人：一趟 tick 清掉几万个过期的不卡', () => {
  const w = new Waitlist({ queueMax: 100_000, next: () => 30_000, minTtl: 0 });
  for (let i = 0; i < 100_000; i++) w.request('t' + i, i % 2 ? 0 : 1000, 0);
  const t0 = performance.now(), r = w.tick(91_000, 10, 0), ms = performance.now() - t0;
  assert.equal(r.gone.length, 50_000); assert.equal(w.size, 50_000);
  assert.ok(ms < 3000, `${ms.toFixed(1)} ms`); // 本机约 0.3 秒；要挡的是平方量级（一个一个 splice 五万个要几分钟），2 核的 runner 同时跑两个 job 时 500 ms 会误判（#373）
  assert.equal(w.request('x', 91_000, 0).pos, 50_001);
  const full = new Waitlist({ queueMax: 1 }); full.request('a', 0, 0);
  assert.deepEqual(full.request('b', 0, 0), { full: true });
});

test('重启：和 Room 存在同一个物件里；顺序、顺序号、谁轮到了照旧；两边都有的以 Room 为准', () => {
  const room = new Room({ now: () => 0, rand: rng(7), seats: 3 });
  const opts = { holdMs: 1000, graceMs: 60_000 }, w = new Waitlist(opts);
  const [A, B, C, D] = [0, 1, 2, 3].map(tokenOf);
  room.join(tokenOf(9));
  for (const t of [A, B, C, D]) w.request(t, 0, 0);
  w.tick(0, 1, 0); w.cancel(B, w.status(B, 0).seq);
  // 坏掉的存档：C 已经在 Room 里却还有票（正常的程序不会这样：take 和 room.join 在同一段同步的程序里）
  room.join(C);
  const saved = JSON.parse(JSON.stringify({ ...room.toJSON(), waitlist: w.toJSON() })); // 同一次 stringify
  const room2 = new Room({ now: () => 100_000, rand: rng(8), seats: 3 }); room2.restore(saved);
  const w2 = Waitlist.restore(saved.waitlist, 100_000, opts, new Set(room2.byToken.keys()));
  assert.deepEqual(w2.list.map((e) => [e.token, e.seq, !!e.until]), [[A, 1, true], [D, 4, false]], 'C 以 Room 为准');
  assert.equal(w2.offered, 1);
  assert.deepEqual(w2.tick(100_000, 1, 0).offers, [], '重启后大家先算不在：不多给谁轮到');
  assert.deepEqual(w2.tick(159_000, 1, 0), { offers: [], timeouts: [], gone: [] }, '宽限期内不拿掉');
  assert.ok(w2.request(tokenOf(5), 159_000, 0).seq > 4);
  // 存档之后才发的号没存下来：重启后同一个 token 再排，号不能和旧页面记得的撞
  const v = new Waitlist(opts), x = v.request('x', 0, 0);
  const keep = JSON.stringify(v.toJSON()), y = v.request('y', 10, 0); // 存档之后才排的 y
  const v2 = Waitlist.restore(JSON.parse(keep), 20, opts), y2 = v2.request('y', 20, 0);
  assert.notEqual(y2.seq, y.seq);
  assert.equal(v2.leave('y', y.seq, 30), false, '旧页面晚到的 pagehide 不碰新票');
  assert.ok(y2.seq > x.seq);
  assert.equal(Waitlist.restore(null, 0).size, 0);
  assert.equal(Waitlist.restore({ q: [['a', 2], ['b', 1], [3, 4], ['a', 5]] }, 0).size, 1, '坏的、乱序的、重复的不收');
});

test('leaseNext：前 front 位 frontMs，其他 leaseMs', () => {
  const f = leaseNext({ front: 2, frontMs: 1, leaseMs: 9 });
  assert.deepEqual([1, 2, 3].map(f), [1, 1, 9]);
});

// ---------- 性质测试：一个小模型（座位、在寺、山门排队、连线、存档），随机事件，每一步检查 I1–I7 ----------
function run(seed, steps) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
  const holdMs = 1000 + Math.floor(R() * 20_000), opts = { holdMs, leaseMs: 30_000, queueMax: 1000, graceMs: 60_000 };
  let w = new Waitlist(opts), now = 0, saved = null;
  const seats = 1 + Math.floor(R() * 6);
  const tokens = Array.from({ length: 4 + Math.floor(R() * 20) }, (_, i) => tokenOf(i));
  let room = new Set();
  const door = [];          // 山门排队 [{token, kind: 'new' | 'offer'}]
  const conn = new Map();   // 观礼的连线：token -> 这个页面知道的票（seq，没有票是 0）
  const live = new Set();   // 上一次说"我还在"是实时连线、之后没离开的
  const pages = [];         // 旧页面记得的 [token, seq]：之后可能晚到
  let want = new Map();     // 模型：谁自己要求了排队、还没取消 / 入寺 / 被拿掉 -> 他的顺序号
  const queuedNew = () => door.filter((d) => d.kind === 'new').length;
  const free = () => seats - room.size;
  const atDoor = (t) => door.some((d) => d.token === t);
  const log = [];
  const ctx = () => `seed ${seed} step ${log.length}: ${log.slice(-6).join(' | ')}`;
  const check = (afterTick) => {
    assert.ok(room.size <= seats, 'I1 ' + ctx());
    assert.ok(w.offered + queuedNew() <= free(), `I2 offered ${w.offered} new ${queuedNew()} free ${free()} ` + ctx());
    const lv = w.list.filter((e) => !e.dead);
    assert.equal(lv.length, w.size, 'I4 ' + ctx());
    let last = 0, offered = 0, ready = 0, readyNow = 0;
    for (const e of lv) {
      assert.ok(e.seq > last, 'I3 顺序 ' + ctx()); last = e.seq;
      assert.equal(want.get(e.token), e.seq, 'I3 顺序号不变 ' + ctx());
      assert.ok(!room.has(e.token), 'I4 在寺的人不在候补 ' + ctx());
      if (e.until) offered++;
      if (e.ready) ready++;
      if (!e.until && w.present(e, now)) readyNow++;
    }
    assert.equal(offered, w.offered, '轮到的记账 ' + ctx());
    assert.equal(ready, w.ready, '在等的记账 ' + ctx());
    assert.ok(w.ready >= readyNow, '在等的人只会多算、不会少算（新访客不会越过现在在的人）' + ctx());
    // I5：候补里只有自己要求了的人；没人在等又有空位，新访客一定进得来
    assert.deepEqual(new Set(w.byToken.keys()), new Set(want.keys()), 'I5 ' + ctx());
    if (afterTick && readyNow === 0 && free() - queuedNew() - w.offered > 0) assert.ok(w.open(free(), queuedNew()) > 0, 'I5 ' + ctx());
    // I6：内存跟着排着的人走
    if (afterTick) { assert.equal(w.list.length, w.size, 'I6 ' + ctx()); lv.forEach((e, i) => assert.equal(e.pos, i + 1, '位置 ' + ctx())); }
    assert.ok(w.size <= opts.queueMax && w.ended.size <= w.endedMax, 'I6 ' + ctx());
  };
  const forget = (t) => { const s = conn.get(t); if (s) pages.push([t, s]); conn.delete(t); live.delete(t); };
  const doTick = () => {
    const r = w.tick(now, free(), queuedNew());
    for (const t of r.timeouts) assert.ok(!atDoor(t), `在山门排队的不会轮到没来 ${t} ` + ctx());
    for (const t of [...r.timeouts, ...r.gone]) {
      assert.ok(want.has(t), `拿掉的人 ${t} ` + ctx()); want.delete(t);
      if (r.gone.includes(t)) assert.ok(!live.has(t), '实时连着的人不会过期 ' + ctx());
      live.delete(t);
    }
    for (const t of r.timeouts) assert.equal(w.status(t, now).reason, 'timeout');
    // 先来先得、只请现在在的：还有名额就没有实时连着、没轮到的人；请到的人前面没有实时连着、没轮到的人
    const lastOffer = Math.max(0, ...r.offers.map((o) => o.pos)), left = free() - queuedNew() - w.offered;
    for (const e of w.list) if (!e.until && live.has(e.token)) assert.ok(left <= 0 && e.pos > lastOffer, '先来先得 ' + ctx());
    check(true);
  };
  const snap = (t) => { const e = w.byToken.get(t); return e && { seq: e.seq, here: e.here, live: e.live, until: e.until, exp: e.exp, ready: e.ready }; };
  const ev = {
    arrive() { // 新访客：有名额就进山门排队，不然去观礼
      const t = pick(tokens); if (room.has(t) || atDoor(t) || conn.has(t) || want.has(t)) return;
      if (w.open(free(), queuedNew()) > 0) door.push({ token: t, kind: 'new' }); else conn.set(t, 0);
    },
    watch() { const t = pick(tokens); if (room.has(t) || atDoor(t) || conn.has(t)) return; conn.set(t, want.get(t) || 0); if (want.has(t)) { w.seen(t, want.get(t), now, true); live.add(t); } },
    request() { // 按"排队入寺"；已经在排的再按（重复 hello）回原来的票
      const t = pick([...conn.keys()]); if (!t) return;
      const before = want.get(t), r = w.request(t, now, free(), queuedNew());
      if (r.direct) { assert.equal(before, undefined); forget(t); door.push({ token: t, kind: 'new' }); return; }
      if (r.full) return;
      if (before !== undefined) assert.equal(r.seq, before, 'I4 重复要求回原来的票 ' + ctx()); else want.set(t, r.seq);
      conn.set(t, r.seq); w.seen(t, r.seq, now, true); live.add(t);
    },
    cancel() { const t = pick([...conn.keys()].filter((x) => want.has(x))); if (!t) return; assert.equal(w.cancel(t, conn.get(t)), true); want.delete(t); pages.push([t, conn.get(t)]); conn.set(t, 0); live.delete(t); },
    disconnect() { // 断线、pagehide：只当"现在不在"
      const t = pick([...conn.keys(), ...door.map((d) => d.token)]); if (!t) return;
      const i = door.findIndex((d) => d.token === t);
      if (i >= 0) { const d = door.splice(i, 1)[0]; if (d.kind === 'offer') assert.equal(w.back(t, now, true), true); return; }
      if (want.has(t) && conn.get(t) === want.get(t)) assert.equal(w.leave(t, conn.get(t), now), true);
      forget(t);
    },
    late() { // 旧页面晚到的离开、取消、续约：票换过了就不理
      const p = pick(pages); if (!p) return;
      const [t, s] = p; if (want.get(t) === s) return;
      const b = snap(t), k = Math.floor(R() * 3);
      const r = k === 0 ? w.leave(t, s, now) : k === 1 ? w.cancel(t, s) : w.seen(t, s, now, true).pos;
      assert.ok(!r, '旧的票不算 ' + ctx()); assert.deepEqual(snap(t), b, '新票不受影响 ' + ctx());
    },
    twoConn() { // 同一个 token 开了两个页面：一个关掉（pagehide 带同一个 seq），另一个下一次续约又算在
      const t = pick([...conn.keys()].filter((x) => want.has(x) && conn.get(x) === want.get(x))); if (!t) return;
      const s = conn.get(t);
      assert.equal(w.request(t, now, free(), queuedNew()).seq, s, '第二个页面的 hello 回同一张票');
      assert.equal(w.leave(t, s, now), true);
      assert.equal(w.seen(t, s, now, true).seq, s); live.add(t);
    },
    reconnect() { const t = pick([...want.keys()]); if (!t || atDoor(t) || room.has(t)) return; conn.set(t, want.get(t)); w.seen(t, want.get(t), now, true); live.add(t); },
    renew() { // 观礼的连线、共享画面的续约
      for (const [t, s] of conn) if (s && want.get(t) === s) { const l = R() < 0.5; w.seen(t, s, now, l); if (l) live.add(t); else live.delete(t); }
    },
    enter() { // 轮到了、按"入寺"
      const t = pick([...conn.keys()]); if (!t || !want.has(t)) return;
      const st = w.status(t, now), ok = w.enter(t, now, conn.get(t));
      assert.equal(ok, !!(st.hold > 0) && conn.get(t) === want.get(t), '只有轮到的人能带着留的座位入寺 ' + ctx());
      if (ok) { conn.delete(t); live.delete(t); door.push({ token: t, kind: 'offer' }); }
    },
    dupEnter() { const d = pick(door.filter((x) => x.kind === 'offer')); if (d) { assert.equal(w.enter(d.token, now), true); assert.equal(w.offered <= free(), true); } },
    admit() { // joinRate 放行山门排队的第一个：room.join 成功，同一段同步的程序里 take
      const d = door.shift(); if (!d) return;
      assert.ok(free() > 0, `I2 兑现：山门排到的 ${d.kind} 一定有座位 ` + ctx());
      room.add(d.token);
      const had = w.take(d.token);
      assert.equal(had, d.kind === 'offer'); want.delete(d.token);
    },
    leave() { const t = pick([...room]); if (t) room.delete(t); },
    time() { now += Math.floor(R() * R() * 40_000); },
    tick: doTick,
    save() { saved = { json: JSON.stringify({ room: [...room], waitlist: w.toJSON() }), want: new Map(want) }; },
    restart() { // 从最近一次存档重启（存档之后的事都没了，Room 和候补一起回到那一刻）；没存过就先存
      if (!saved || R() < 0.5) ev.save();
      const d = JSON.parse(saved.json);
      const before = JSON.parse(JSON.stringify(d.waitlist.q)).filter((q) => !d.room.includes(q[0])).map((q) => [q[0], q[1], !!q[2]]);
      room = new Set(d.room);
      w = Waitlist.restore(d.waitlist, now, opts, room);
      assert.deepEqual(w.list.map((e) => [e.token, e.seq, !!e.until]), before, 'I7 重启前后顺序、号、轮到的都一样 ' + ctx());
      want = new Map([...saved.want].filter(([t]) => !room.has(t)));
      door.length = 0; for (const t of [...conn.keys()]) forget(t);
    },
  };
  const names = Object.keys(ev), weight = { time: 3, tick: 4, renew: 2, save: 0.5, restart: 0.3 };
  const total = names.reduce((s, n) => s + (weight[n] ?? 1), 0);
  for (let s = 0; s < steps; s++) {
    let x = R() * total, name = names[0];
    for (const n of names) { x -= weight[n] ?? 1; if (x < 0) { name = n; break; } }
    log.push(name); ev[name](); check(false);
  }
  return log;
}

test('性质测试：随机事件，每一步检查 I1–I7', () => {
  const t0 = performance.now(), counts = {};
  for (let seed = 1; seed <= 300; seed++) for (const n of run(seed, 400)) counts[n] = (counts[n] || 0) + 1;
  for (const n of ['arrive', 'request', 'cancel', 'disconnect', 'late', 'twoConn', 'reconnect', 'enter', 'dupEnter', 'admit', 'leave', 'save', 'restart']) assert.ok(counts[n] > 100, n);
  assert.ok(performance.now() - t0 < 5000, '跑得快');
});

test('换认人的键（#326）：租约 id 换成 token，位置、顺序号、轮到都照旧；同一个人两张票留轮到的、否则留先排的', () => {
  const w = new Waitlist({ holdMs: 1000 });
  const l = w.request('L:x', 0, 0), t = w.request('tok', 0, 0), m = w.request('L:y', 0, 0);
  assert.equal(w.rekey('L:nope', 'tok'), null);
  const kept = w.rekey('L:x', 'tok');
  assert.equal(kept.seq, l.seq, '先排的那张留下'); assert.equal(w.size, 2);
  assert.equal(w.status('tok', 0).pos, 1); assert.equal(w.status('L:x', 0).pos, 0);
  assert.equal(w.leave('tok', t.seq, 0), false, '拿掉的那张的顺序号对不上了');
  w.seen('tok', l.seq, 0, true); w.seen('L:y', m.seq, 0, true);
  w.tick(0, 1, 0); // 请 tok
  w.request('u', 0, 0);
  const r = w.rekey('u', 'tok');
  assert.equal(r.seq, l.seq, '轮到的那张留下'); assert.equal(w.offered, 1);
  w.tick(0, 2, 0);
  assert.equal(w.rekey('L:y', 'v').until > 0, true, '轮到了也照样换'); assert.equal(w.offered, 2);
  assert.equal(w.take('v'), true); assert.equal(w.offered, 1);
});
