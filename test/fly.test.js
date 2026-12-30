// 飞（#713）：只有写了 fly 的地图可以；从障碍上面过去、落脚的地方要能站；落地才能做动作；别人看得到你在飞
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { Room, posAt, airborne, walkable, clearPath, edgeAt, flyPath, flyLand } from '../shared/room.js';
import { PROTOCOL, FLY_SPEED, WALK_SPEED, MOVE_PER_SEC, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { buildBamboo } from '../shared/bamboo.js';
import { buildMountain } from '../shared/land.js';
import { buildSumeru } from '../shared/sumeru.js';
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { buildYama } from '../shared/yama.js';
import { buildNaga } from '../shared/naga.js';
import { record, decode, REC } from '../shared/wire.js';
import { start } from '../server/main.js';
import './_browser-paths.js';

const { flySpot, flyTarget } = await import('../public/steer.js');
const { createWalker } = await import('../public/walk.js');
const { flyHeight, createFlights, HIGH } = await import('../public/scene3d/flight.js');

const T = buildTrayastrimsa();
afterEach(() => setWorld());
const events = (r) => r.events.filter((e) => e.a === 'move');
const reason = (r) => r.reply[0]?.reason;
function setup(map = 'trayastrimsa') {
  const clock = { t: Date.UTC(2026, 11, 30) };
  const room = new Room({ now: () => clock.t, maps: { [map]: { trayastrimsa: T, naga: buildNaga(), nalanda: buildWorld() }[map], sumeru: buildSumeru() } });
  const join = (n, at) => { const p = room.join(`flyer${n}abcdefghijklmnopqrstu`).person; p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = clock.t; return p; };
  const fly = (p, x, z) => room.move(p.id, x, z, false, undefined, true);
  return { clock, room, join, fly };
}
const SOUTH = { x: 0, z: 76 }, NORTH = { x: 0, z: -76 };

test('哪些地图能飞：天上三处；寺院、竹林、山水、龙宫不行，回 nofly，人不动', () => {
  for (const w of [buildSumeru(), T, buildYama()]) assert.equal(w.fly, true);
  for (const w of [buildWorld(), buildBamboo(), buildMountain(), buildNaga()]) assert.ok(!w.fly);
  for (const map of ['nalanda', 'naga']) {
    const { room, fly } = setup(map), p = room.join('flyerabcdefghijklmnopqrstu').person, x = p.x, z = p.z;
    const r = fly(p, x, z - 1);
    assert.equal(reason(r), 'nofly'); assert.equal(r.events.length, 0); assert.deepEqual([p.dx, p.dz], [x, z]);
  }
});

test('从墙和殿上面飞过去：走不过去的直线飞得过；照 FLY_SPEED 算位置；落地以后走路照旧', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  assert.ok(!clearPath(SOUTH, NORTH, T)); assert.equal(reason(room.move(p.id, NORTH.x, NORTH.z)), 'blocked');
  assert.deepEqual(events(fly(p, NORTH.x, NORTH.z)), [{ t: 'ev', a: 'move', id: p.id, x: 0, z: -76, fly: true }]);
  clock.t += 3000;
  assert.ok(Math.abs(room.where(p.id).z - (76 - 3 * FLY_SPEED)) < 1e-9); assert.equal(room.pub(p).fly, true);
  clock.t += 152 / FLY_SPEED * 1000 - 3000 + 1;
  assert.deepEqual(room.where(p.id), NORTH); assert.ok(!airborne(p, clock.t)); assert.ok(!('fly' in room.pub(p)));
  const ev = events(room.move(p.id, 0, -74)); assert.deepEqual(ev, [{ t: 'ev', a: 'move', id: p.id, x: 0, z: -74 }]);
  clock.t += 500; assert.ok(Math.abs(room.where(p.id).z - (-76 + WALK_SPEED / 2)) < 1e-9);
});

test('终点在障碍里、不是数字：回 blocked，原来那一段照样飞', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH), stone = Object.values(T.blocks)[0];
  fly(p, 0, 20); clock.t += 1100;
  const mid = [stone.reduce((s, q) => s + q[0], 0) / stone.length, stone.reduce((s, q) => s + q[1], 0) / stone.length];
  for (const [x, z] of [mid, [NaN, 0], ['1', 2]]) assert.equal(reason(fly(p, x, z)), 'blocked');
  assert.deepEqual([p.dx, p.dz, p.fly], [0, 20, true]);
});

test('活动范围（#718）：没写 flyBounds 用 walk 的外框；飞出去的拉回最近的落脚处；途中也不能飞出范围', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  const e = events(fly(p, 30, -500))[0]; assert.ok(walkable(e.x, e.z, T)); assert.ok(Math.abs(e.x - 30) < 1 && e.z < -82, JSON.stringify(e));
  assert.deepEqual([p.dx, p.dz], [e.x, e.z], '广播的就是真正的落点');
  const Y = buildYama(), xs = Y.walk.map((q) => q[0]), at = flyLand(Y.spawn, { x: 900, z: -20 }, Y); // 三片云：外框里大半不能站
  assert.ok(flyPath(Y.spawn, at, Y) && at.x <= Math.max(...xs));
  for (const far of [[1e9, 1e9], [-1e6, 0], [0, 1e6]]) { const q = flyLand(SOUTH, { x: far[0], z: far[1] }, T); assert.ok(q && walkable(q.x, q.z, T)); }
  // 凹形的范围：两条手臂之间是远景，不能抄近路穿过去
  const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], U = { ...T, walk: box(-50, -50, 50, 50), blocks: {}, objects: {}, flyBounds: [[-40, -40], [-20, -40], [-20, 20], [20, 20], [20, -40], [40, -40], [40, 40], [-40, 40]] };
  const L = { x: -30, z: -30 }, R = { x: 30, z: -30 };
  assert.ok(!flyPath(L, R, U)); assert.ok(flyPath(L, { x: -30, z: 30 }, U)); assert.ok(!flyPath(L, { x: 0, z: 0 }, U), '范围外就算能站也不落'); assert.ok(flyPath({ x: 45, z: 45 }, { x: 30, z: 30 }, U), '走到范围外的人飞得回来');
  const c = flyLand(L, { x: 0, z: -30 }, U); assert.ok(c.x < -19.9 && Math.abs(c.z + 30) < 1.1 && flyPath(L, c, U), JSON.stringify(c));
  const far = flySpot(L, { x: 1, z: 0 }, 1e4, { w: U }); assert.ok(far.x <= -20, '点天空也不会越过去');
  const r2 = new Room({ now: () => clock.t, maps: { u: U } }), q = r2.join('flyerabcdefghijklmnopqrstu').person; Object.assign(q, { x: -30, dx: -30, z: -30, dz: -30 });
  assert.equal(reason(r2.move(q.id, 30, -30, false, undefined, true)), 'blocked'); assert.equal(r2.move(q.id, 0, -30, false, undefined, true).events.length, 1); assert.ok(q.dx <= -20);
});

test('飞的时候可以改目的地，不能改成走；限流和走路同一条', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  fly(p, 0, 20); clock.t += 1000;
  const at = room.where(p.id);
  assert.equal(reason(room.move(p.id, 0, 60)), 'fly'); assert.deepEqual([p.dx, p.dz], [0, 20]);
  assert.equal(events(fly(p, 50, 50)).length, 1);
  assert.deepEqual([p.x, p.z], [at.x, at.z], '从此刻的位置接着飞');
  let ok = 1; for (let i = 0; i < 6; i++) if (events(fly(p, 50, 50 - i)).length) ok++;
  assert.equal(ok, MOVE_PER_SEC); const no = fly(p, 0, 60).reply[0]; assert.equal(no.reason, 'rate'); assert.ok(no.wait > 0);
});

test('在空中不能礼拜、合掌、鞠躬、坐下、从入口换图；落地就可以；也不能向天上的人鞠躬', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH), q = join(2, { x: 1, z: 76 });
  fly(p, 0, 82.5);
  for (const a of ['worship', 'gassho', 'muyu']) assert.equal(reason(room.act(p.id, a)), 'fly', a);
  assert.equal(reason(room.act(p.id, 'bow', { to: q.id })), 'fly');
  assert.equal(reason(room.act(q.id, 'bow', { to: p.id })), 'far');
  const sit = room.setState(p.id, { sitting: true }); assert.equal(sit.reply[0].reason, 'fly'); assert.ok(!p.sitting && !sit.events.length);
  clock.t += 440; assert.ok(edgeAt(posAt(p, clock.t), T)); assert.equal(reason(room.go(p.id, 'sumeru')), 'fly', '从入口上面飞过去不算走进去');
  clock.t += 200; assert.equal(room.act(p.id, 'gassho').events.length, 1);
  assert.equal(room.go(p.id, 'sumeru').from, 'trayastrimsa'); assert.equal(p.fly, false);
});

test('静坐、礼拜中起飞和走路同一套：坐着飞 = 起身；三拜要带中断', () => {
  const { room, join, fly } = setup(), p = join(1, SOUTH);
  room.setState(p.id, { sitting: true });
  assert.deepEqual(fly(p, 0, 70).events.map((e) => e.a), ['state', 'move']);
  const q = join(2, SOUTH); room.act(q.id, 'worship');
  assert.equal(reason(fly(q, 0, 70)), 'worship'); assert.equal(events(room.move(q.id, 0, 70, true, undefined, true)).length, 1);
});

test('飞到一半重启：存的是落脚的地方，不会停在殿里；断线重连看到的照样在飞', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  fly(p, NORTH.x, NORTH.z); clock.t += 5400;
  assert.ok(!walkable(room.where(p.id).x, room.where(p.id).z, T), '正在障碍上面');
  room.disconnect(p.id); clock.t += 100; room.join(p.token);
  assert.equal(room.snapshot(p.id).people[0].fly, true);
  const saved = JSON.parse(JSON.stringify(room)), back = new Room({ now: () => clock.t, maps: { trayastrimsa: T } });
  back.restore(saved); assert.deepEqual(back.where(p.id), NORTH);
});

test('线上格式：飞是记录 7（长度和走一样），join 用旗标 64；走路的字节一个都没变', () => {
  const hex = (u) => Buffer.from(u).toString('hex');
  const walk = { t: 'ev', a: 'move', id: 'abcdefgh', x: 1.25, z: -2 }, fly = { ...walk, fly: true };
  assert.equal(hex(record(walk)), '0108' + '6162636465666768' + '0000007d' + 'ffffff38');
  assert.equal(hex(record(fly)), '0708' + '6162636465666768' + '0000007d' + 'ffffff38');
  const p = { id: 'ab', seat: 300, color: 5, n: 1234, sitting: false, away: false, x: 0.01, z: -0.01, dx: 10, dz: -10.5, fly: true };
  assert.equal(hex(record({ t: 'ev', a: 'join', p })), '0202' + '6162' + '012c' + '05' + '04d2' + '40' + '00000001' + 'ffffffff' + '000003e8' + 'fffffbe6');
  for (const o of [walk, fly, { t: 'ev', a: 'join', p }, { t: 'ev', a: 'join', p: { ...p, tg: 2 }, l: 1 }]) { const r = record(o); assert.notEqual(r[0], REC.JSON); assert.deepEqual(decode(r), [o]); }
  for (const o of [{ ...walk, fly: 1 }, { t: 'ev', a: 'join', p: { ...p, fly: false } }]) { const r = record(o); assert.equal(r[0], REC.JSON); assert.deepEqual(decode(r), [o]); }
});

test('点哪里落哪里：能站就是那里；点到殿上落在旁边；点天空落在那个方向最远处，不会落进尽头的入口', () => {
  assert.deepEqual(flyTarget(SOUTH, { x: 10, z: 60 }, T), { x: 10, z: 60 });
  const roof = flyTarget(SOUTH, { x: 0, z: 0 }, T); assert.ok(walkable(roof.x, roof.z, T) && Math.hypot(roof.x, roof.z) < 2.5);
  const far = flySpot(SOUTH, { x: 0, z: -1 }, 1e4, { w: T }); assert.ok(far.z < -75 && far.z > -82 && !edgeAt(far, T));
  const out = flyTarget(SOUTH, { x: 0, z: -400 }, T); assert.deepEqual(out, far);
  assert.ok(edgeAt(flySpot(SOUTH, { x: 0, z: -1 }, 1e4, { w: T, edges: true }), T), '按着键往前飞，和走路一样进得去');
  assert.equal(flySpot({ x: 0, z: 83.9 }, { x: 0, z: 1 }, 1e4, { w: T }), null);
});

test('walk.js：选了飞就一段直飞；在空中走去做事也用飞的；停下 = 落在前面不远处；服务器照单全收', () => {
  setWorld({ map: 'trayastrimsa' });
  const now = Date.now(), room = new Room({ now: () => now, maps: { trayastrimsa: T } }), p = room.join('flyerabcdefghijklmnopqrstu').person;
  p.x = p.dx = 0; p.z = p.dz = 76; p.mt = now;
  let on = true; const sent = [], w = createWalker({ me: () => p, flying: () => on, send: (m) => { sent.push(m); const r = room.move(p.id, m.x, m.z, false, undefined, m.fly === true); assert.equal(r.reply.length, 0); return true; } });
  w.to(NORTH); assert.deepEqual(sent, [{ t: 'move', x: 0, z: -76, fly: true }]);
  on = false; w.stop(); assert.ok(sent[1].fly); assert.equal(w.tag(), 'land');
  const d = 76 - sent[1].z; assert.ok(d > 1 && d < 20, `前面 ${d} 米`); w.stop(); assert.equal(sent.length, 2, '已经在落了，不重复送');
  w.to({ x: 20, z: 60 }); assert.ok(sent[2].fly, '还在空中：下一段照样是飞'); w.cancel();
});

test('高度：两头是 0、越远越高；第一次看到就在飞的人直接在那个高度；改目的地不会跳', () => {
  assert.equal(flyHeight(0), 0); assert.equal(flyHeight(1000), HIGH); assert.ok(flyHeight(5) < flyHeight(20));
  const f = createFlights(), p = { x: 0, z: 76, dx: 0, dz: -76, mt: 0, fly: true };
  assert.equal(f.at('late', p, 3000, 0), HIGH);
  assert.equal(f.at('me', { ...p, fly: false }, 0, 0), 0);
  let h = 0, top = 0; for (let t = 33; t < 14000; t += 33) { const n = f.at('me', p, t, t); assert.ok(Math.abs(n - h) < 1.5); h = n; top = Math.max(top, n); }
  assert.ok(top > HIGH * .95); assert.equal(h, 0);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function client(port, n) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': `10.9.0.${n}` } }), msgs = [];
  ws.on('message', (d, bin) => msgs.push(...decode(d, bin))); ws.on('error', () => {});
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: `flying${n}abcdefghijklmnopqrstuvwxyz`.slice(0, 24) })));
  return { msgs, send: (o) => ws.send(JSON.stringify(o)), close: () => new Promise((r) => { ws.once('close', r); ws.close(); }),
    async next(pred, what) { for (let i = 0; i < 400; i++) { const m = msgs.find(pred); if (m) return m; await sleep(20); } throw new Error('等不到：' + what); } };
}
test('服务器：两个人互相看得到在飞；飞到一半才进来的人快照里是对的', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', INTEREST_MS: '100', CROWD_MS: '0', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'js-fly-')), maps: { trayastrimsa: T } });
  await new Promise((r) => app.server.once('listening', r));
  const port = app.server.address().port, a = client(port, 1), b = client(port, 2); let c = null;
  try {
    const ia = (await a.next((m) => m.t === 'snapshot', 'a')).you, ib = (await b.next((m) => m.t === 'snapshot', 'b')).you;
    const sees = (m, id) => (m.t === 'snapshot' && m.people.some((p) => p.id === id)) || (m.a === 'join' && m.p.id === id);
    await a.next((m) => sees(m, ib), 'a 看到 b'); await b.next((m) => sees(m, ia), 'b 看到 a');
    a.send({ t: 'move', x: 0, z: -76, fly: true }); b.send({ t: 'move', x: 2, z: -76, fly: true });
    for (const [x, id] of [[a, ia], [a, ib], [b, ia], [b, ib]]) assert.equal((await x.next((m) => m.a === 'move' && m.id === id, 'move')).fly, true);
    c = client(port, 3);
    const s = await c.next((m) => m.t === 'snapshot', 'c'); await c.next((m) => sees(m, ia), 'c 看到 a');
    const p = s.people.find((q) => q.id === ia) || c.msgs.find((m) => m.a === 'join' && m.p.id === ia).p;
    assert.equal(p.fly, true); assert.equal(p.dz, -76); assert.ok(p.z < 78 && p.z > -76);
    a.send({ t: 'do', a: 'gassho' }); assert.equal((await a.next((m) => m.t === 'no', 'no')).reason, 'fly');
  } finally { await Promise.all([a, b, c].filter(Boolean).map((x) => x.close())); await app.stop(); }
});

test('名单外的远处：能飞的图补的是此刻的位置（飞过去又走了几步，远处的人不会看到他走上一分钟）', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', INTEREST_MS: '50', CROWD_MS: '0', NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', NEAR_FAR: '2', NEAR_FAR_MS: '700', NEAR_DIST_MAX: '0', NEAR_STAY_X: '0', NEAR_STAY_M: '0', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'js-fly-')), maps: { trayastrimsa: T } });
  await new Promise((r) => app.server.once('listening', r));
  const port = app.server.address().port, all = [1, 2, 3].map((n) => client(port, n));
  try {
    const [a, b, c] = all, ids = []; for (const x of all) ids.push((await x.next((m) => m.t === 'snapshot', '快照')).you);
    const put = (id, x, z) => { const p = app.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; p.mt = app.room.now(); };
    put(ids[0], 0, 76); put(ids[1], 1, 76); put(ids[2], 30, 76); await sleep(900);
    const n = a.msgs.length; c.send({ t: 'move', x: 30, z: 70, fly: true }); await sleep(500); c.send({ t: 'move', x: 30, z: 68 });
    const seen = await a.next((m) => a.msgs.indexOf(m) >= n && m.a === 'join' && m.p.id === ids[2] && m.p.dz === 68, '远处的位置');
    assert.equal(seen.l, 1); assert.ok(seen.p.z <= 70.01 && seen.p.z > 67.9); assert.ok(!seen.p.fly);
    assert.ok(b);
  } finally { await Promise.all(all.map((x) => x.close())); await app.stop(); }
});
