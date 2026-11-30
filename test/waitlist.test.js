// 入寺候补（#324）：假时钟、照种子产生的随机事件，每一步检查 #144 7286464517 的 I1–I7
import test from 'node:test';
import assert from 'node:assert/strict';
import { Waitlist, leaseNext } from '../shared/waitlist.js';

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('排队：照 token 认人；重复要求回原来的位置；有空位又没人等就直接入寺', () => {
  const w = new Waitlist({ holdMs: 1000 });
  assert.deepEqual(w.request('a', 0, 1, 0), { direct: true }, '有空位、没人等：不发号');
  const a = w.request('a', 0, 1, 1); // 空位已经给山门排队的新访客了
  assert.equal(a.pos, 1);
  const b = w.request('b', 10, 0, 0);
  assert.equal(b.pos, 2);
  assert.equal(w.request('a', 20, 5, 0).seq, a.seq, '已经在排：原来的号（I4），有空位也不改成直接入寺');
  assert.equal(w.size, 2);
  assert.equal(w.open(5, 0), 3, '新访客的名额要减掉排着的人');
});

test('轮到没来：拿掉并回报 timeout，不自动重排；再要是新号、排到最后', () => {
  const w = new Waitlist({ holdMs: 1000 });
  w.request('a', 0, 0); w.request('b', 0, 0);
  w.seen('a', 0, true); w.seen('b', 0, true);
  let r = w.tick(0, 1, 0);
  assert.deepEqual(r.offers.map((o) => o.token), ['a']);
  assert.equal(r.offers[0].hold, 1000);
  r = w.tick(500, 1, 0);
  assert.deepEqual(r.offers, [], 'I2：轮到的已经占了那一个空位');
  r = w.tick(1000, 1, 0);
  assert.deepEqual(r.timeouts, ['a']);
  assert.deepEqual(r.offers.map((o) => o.token), ['b']);
  assert.deepEqual(w.seen('a', 1000), { pos: 0, reason: 'timeout' }, '续约分得出轮到没来和不认得');
  assert.deepEqual(w.seen('zz', 1000), { pos: 0, reason: 'gone' });
  const a2 = w.request('a', 1000, 0);
  assert.equal(a2.pos, 2); assert.ok(a2.seq > 2);
});

test('共享画面的续约：座位从他下一次该来续的时候起再留 holdMs', () => {
  const w = new Waitlist({ holdMs: 1000, next: () => 5000, minTtl: 0 });
  w.request('a', 0, 0); w.seen('a', 0);
  const r = w.tick(100, 1, 0);
  assert.equal(r.offers[0].hold, 5000 - 100 + 1000);
});

test('山门排队时：期限不过期；断线座位再留 holdMs；座位没了回到原来的位置', () => {
  const w = new Waitlist({ holdMs: 1000 });
  w.request('a', 0, 0); w.request('b', 0, 0); w.seen('a', 0, true);
  w.tick(0, 1, 0);
  assert.equal(w.enter('b', 0), false, '没轮到的不算');
  assert.equal(w.enter('a', 500), true);
  assert.deepEqual(w.tick(5000, 1, 0).timeouts, [], '在山门排队：轮到的期限不过期');
  assert.equal(w.back('a', 5000, true), true);
  assert.equal(w.status('a', 5000).hold, 1000, '断线：座位再留 holdMs');
  assert.equal(w.enter('a', 5500), true);
  assert.equal(w.back('a', 5600, false), true, '座位改小、空位没了');
  assert.equal(w.offered, 0); assert.equal(w.status('a', 5600).pos, 1);
  w.tick(5600, 1, 0);
  assert.equal(w.enter('a', 5600), true);
  assert.equal(w.take('a'), true, '用的是替他留的座位');
  assert.equal(w.size, 1); assert.equal(w.offered, 0);
});

test('断线不拿掉；过了期限才拿掉（gone）；拿掉只做记号、tick 时清掉', () => {
  const w = new Waitlist({ next: () => 2000, minTtl: 10_000 });
  for (let i = 0; i < 5; i++) w.request('t' + i, 0, 0);
  w.cancel('t1'); w.cancel('t3');
  assert.equal(w.list.length, 5, '取消只做记号');
  w.seen('t4', 9000);
  const r = w.tick(10_001, 0, 0);
  assert.deepEqual(r.gone, ['t0', 't2']);
  assert.deepEqual(w.list.map((e) => [e.token, e.pos]), [['t4', 1]]);
});

test('十万人：一趟 tick 清掉几万个过期的不卡', () => {
  const w = new Waitlist({ queueMax: 100_000, next: () => 30_000, minTtl: 0 });
  for (let i = 0; i < 100_000; i++) w.request('t' + i, i % 2 ? 0 : 1000, 0);
  const t0 = performance.now(), r = w.tick(91_000, 10, 0), ms = performance.now() - t0;
  assert.equal(r.gone.length, 50_000); assert.equal(w.size, 50_000); assert.equal(r.offers.length, 10);
  assert.ok(ms < 500, `${ms.toFixed(1)} ms`);
  assert.equal(w.request('x', 91_000, 0).pos, 50_001);
  const full = new Waitlist({ queueMax: 1 }); full.request('a', 0, 0);
  assert.deepEqual(full.request('b', 0, 0), { full: true });
});

test('重启：顺序、顺序号、谁轮到了都照旧，给宽限期；新号排在后面', () => {
  const w = new Waitlist({ holdMs: 1000, graceMs: 60_000 });
  for (const t of ['a', 'b', 'c']) w.request(t, 0, 0);
  w.tick(0, 1, 0); w.cancel('b');
  const w2 = Waitlist.restore(JSON.parse(JSON.stringify(w.toJSON())), 100_000, { holdMs: 1000, graceMs: 60_000 });
  assert.deepEqual(w2.list.map((e) => [e.token, e.seq, !!e.until]), [['a', 1, true], ['c', 3, false]]);
  assert.equal(w2.offered, 1);
  assert.deepEqual(w2.tick(159_000, 1, 0), { offers: [], timeouts: [], gone: [] }, '宽限期内不拿掉');
  assert.ok(w2.request('d', 159_000, 0).seq > 3);
  assert.equal(Waitlist.restore(null, 0).size, 0);
  assert.equal(Waitlist.restore({ q: [['a', 2], ['b', 1], [3, 4], ['a', 5]] }, 0).size, 1, '坏的、乱序的、重复的不收');
});

test('leaseNext：前 front 位 frontMs，其他 leaseMs', () => {
  const f = leaseNext({ front: 2, frontMs: 1, leaseMs: 9 });
  assert.deepEqual([1, 2, 3].map(f), [1, 1, 9]);
});

// ---------- 性质测试：一个小模型（座位、在寺、山门排队、观礼连线），随机事件，每一步检查 I1–I7 ----------
function run(seed, steps) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
  const holdMs = 1000 + Math.floor(R() * 20_000), opts = { holdMs, leaseMs: 30_000, queueMax: 1000, graceMs: 60_000 };
  let w = new Waitlist(opts), now = 0, seats = 1 + Math.floor(R() * 6);
  const tokens = Array.from({ length: 4 + Math.floor(R() * 20) }, (_, i) => 'k' + i);
  const room = new Set(), door = [], conn = new Set(); // 在寺；山门排队 [{token, kind: 'new' | 'offer'}]；观礼的连线
  const want = new Map(); // 模型：谁自己要求了排队、还没取消 / 入寺 / 被拿掉 -> 他的顺序号
  const queuedNew = () => door.filter((d) => d.kind === 'new').length;
  const free = () => seats - room.size;
  const atDoor = (t) => door.some((d) => d.token === t);
  const log = [];
  const check = (afterTick) => {
    const ctx = `seed ${seed} step ${log.length}: ${log.slice(-6).join(' | ')}`;
    // I1：寺里的人数不超过座位数
    assert.ok(room.size <= seats, 'I1 ' + ctx);
    // I2：轮到的 + 山门排队的新访客 ≤ 空位
    assert.ok(w.offered + queuedNew() <= free(), `I2 offered ${w.offered} new ${queuedNew()} free ${free()} ` + ctx);
    // I3、I4：一个 token 一个号；顺序号由小到大、不变；轮到的照顺序（前面没有没轮到的）
    const live = w.list.filter((e) => !e.dead);
    assert.equal(live.length, w.size, 'I4 ' + ctx);
    let last = 0, seenWaiting = false, offered = 0;
    for (const e of live) {
      assert.ok(e.seq > last, 'I3 顺序 ' + ctx); last = e.seq;
      assert.equal(want.get(e.token), e.seq, 'I3 顺序号不变 ' + ctx);
      assert.ok(!room.has(e.token), 'I4 在寺的人不在候补 ' + ctx);
      if (e.until) { offered++; if (afterTick) assert.ok(!seenWaiting, '先来先得 ' + ctx); } else seenWaiting = true;
    }
    assert.equal(offered, w.offered, '轮到的记账 ' + ctx);
    // I5：候补里只有自己要求了的人；有空位又没人等，新访客一定进得来
    assert.deepEqual(new Set(w.byToken.keys()), new Set(want.keys()), 'I5 ' + ctx);
    if (w.size === 0 && free() - queuedNew() > 0) assert.ok(w.open(free(), queuedNew()) > 0, 'I5 ' + ctx);
    // I6：内存跟着排着的人走：tick 之后没有残留的记号；不超过 queueMax
    if (afterTick) { assert.equal(w.list.length, w.size, 'I6 ' + ctx); live.forEach((e, i) => assert.equal(e.pos, i + 1, '位置 ' + ctx)); }
    assert.ok(w.size <= opts.queueMax && w.ended.size <= w.endedMax, 'I6 ' + ctx);
  };
  const doTick = () => {
    const r = w.tick(now, free(), queuedNew());
    for (const t of r.timeouts) assert.ok(!atDoor(t), `在山门排队的不会轮到没来 ${t} seed ${seed}`);
    for (const t of [...r.timeouts, ...r.gone]) {
      assert.ok(want.has(t), `拿掉的人 ${t} seed ${seed}`); want.delete(t);
      const i = door.findIndex((d) => d.token === t); if (i >= 0) door.splice(i, 1); // 在山门排队却很久没续：服务器那边当他断线
    }
    for (const t of r.timeouts) assert.equal(w.status(t, now).reason, 'timeout');
    check(true);
    // 拿掉的不自动重排：只有 request 才会让人回到候补（上面 I5 的集合比对已经保证）
  };
  const ev = {
    arrive() { // 新访客：有名额就进山门排队，不然去观礼
      const t = pick(tokens); if (room.has(t) || atDoor(t) || conn.has(t) || want.has(t)) return;
      if (w.open(free(), queuedNew()) > 0) door.push({ token: t, kind: 'new' }); else conn.add(t);
    },
    watch() { const t = pick(tokens); if (!room.has(t) && !atDoor(t)) conn.add(t); },
    request() {
      const t = pick([...conn]); if (!t || atDoor(t)) return;
      const before = want.get(t), r = w.request(t, now, free(), queuedNew());
      if (r.direct) { assert.ok(before === undefined); conn.delete(t); door.push({ token: t, kind: 'new' }); return; }
      if (before !== undefined) assert.equal(r.seq, before, 'I4 重复要求回原位置'); else want.set(t, r.seq);
      w.seen(t, now, true);
    },
    cancel() { const t = pick([...want.keys()]); if (!t || atDoor(t)) return; w.cancel(t); want.delete(t); },
    disconnect() {
      const t = pick([...conn, ...door.map((d) => d.token)]); if (!t) return;
      conn.delete(t);
      const i = door.findIndex((d) => d.token === t);
      if (i >= 0) { const d = door.splice(i, 1)[0]; if (d.kind === 'offer') assert.equal(w.back(t, now, true), true); }
    },
    reconnect() { const t = pick([...want.keys()]); if (t && !atDoor(t)) { conn.add(t); w.seen(t, now, true); } },
    renew() { // 观礼的连线、共享画面的续约、在山门排队的连线都说"我还在"
      for (const t of conn) if (want.has(t)) w.seen(t, now, R() < 0.5);
      for (const d of door) if (d.kind === 'offer') w.seen(d.token, now, true);
    },
    enter() { // 轮到了、按"入寺"
      const t = pick([...conn]); if (!t || !want.has(t)) return;
      const st = w.status(t, now), ok = w.enter(t, now);
      assert.equal(ok, !!(st.hold > 0), '只有轮到的人能带着留的座位入寺');
      if (ok) { conn.delete(t); door.push({ token: t, kind: 'offer' }); }
    },
    admit() { // joinRate 放行山门排队的第一个
      const d = door.shift(); if (!d) return;
      assert.ok(free() > 0, `I2 兑现：山门排到的 ${d.kind} 一定有座位 seed ${seed}`);
      if (d.kind === 'offer') { assert.equal(w.take(d.token), true); want.delete(d.token); }
      room.add(d.token);
    },
    leave() { const t = pick([...room]); if (t) room.delete(t); },
    time() { now += Math.floor(R() * R() * 40_000); },
    tick: doTick,
    restart() {
      const before = w.list.filter((e) => !e.dead).map((e) => [e.token, e.seq, !!e.until]);
      w = Waitlist.restore(JSON.parse(JSON.stringify(w.toJSON())), now, opts);
      const after = w.list.map((e) => [e.token, e.seq, !!e.until]);
      assert.deepEqual(after, before, 'I7 重启前后顺序、号、轮到的都一样');
      // 山门的队、所有连线重启就没了；在寺的人照 Room 的存档回来；轮到的人座位照旧留着（I2 照样成立）
      door.length = 0; conn.clear();
    },
  };
  const names = Object.keys(ev), weight = { time: 3, tick: 4, renew: 2, restart: 0.3 };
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
  for (const n of ['arrive', 'request', 'cancel', 'disconnect', 'reconnect', 'enter', 'admit', 'leave', 'restart']) assert.ok(counts[n] > 100, n);
  assert.ok(performance.now() - t0 < 5000, '跑得快');
});
