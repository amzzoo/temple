// 飞（#713）：只有写了 fly 的地图可以；从障碍上面过去、落脚的地方要能站；落地才能做动作；别人看得到你在飞
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { Room, posAt, airborne, walkable, clearPath, edgeAt, flyPath, flyLand, flownAt, flyWait, flyHeight, flyHigh, FLY_HIGH as HIGH } from '../shared/room.js';
import { PROTOCOL, FLY_SPEED, WALK_SPEED, MOVE_PER_SEC, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { buildBamboo } from '../shared/bamboo.js';
import { buildMountain } from '../shared/land.js';
import { buildSumeru } from '../shared/sumeru.js';
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { buildYama } from '../shared/yama.js';
import { buildTushita, PALACE, WALL, WALL_OUT, wallRing, TOWER, THRONE, MANI, PILLAR_AT } from '../shared/tushita.js';
import { buildNaga } from '../shared/naga.js';
import { record, decode, REC } from '../shared/wire.js';
import { start } from '../server/main.js';
import './_browser-paths.js';
import { cpuMs } from './_cpu-ms.js';

const { flySpot, flyTarget } = await import('../public/steer.js');
const { createWalker } = await import('../public/walk.js');
const { createFlights, cameraRise } = await import('../public/scene3d/flight.js');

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
const SOUTH = { x: 0, z: 201 }, NORTH = { x: 0, z: -201 };

test('哪些地图能飞：天上四处、龙宫的海里（#762）；寺院、竹林、山水不行，回 nofly，人不动', () => {
  for (const w of [buildSumeru(), T, buildYama(), buildTushita(), buildNaga()]) assert.equal(w.fly, true);
  for (const w of [buildWorld(), buildBamboo(), buildMountain()]) assert.ok(!w.fly);
  for (const map of ['nalanda']) {
    const { room, fly } = setup(map), p = room.join('flyerabcdefghijklmnopqrstu').person, x = p.x, z = p.z;
    const r = fly(p, x, z - 1);
    assert.equal(reason(r), 'nofly'); assert.equal(r.events.length, 0); assert.deepEqual([p.dx, p.dz], [x, z]);
  }
});

test('从墙和殿上面飞过去：走不过去的直线飞得过；照 FLY_SPEED 算位置；落地以后走路照旧', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  assert.ok(!clearPath(SOUTH, NORTH, T)); assert.equal(reason(room.move(p.id, NORTH.x, NORTH.z)), 'blocked');
  assert.deepEqual(events(fly(p, NORTH.x, NORTH.z)), [{ t: 'ev', a: 'move', id: p.id, x: 0, z: -201, fly: true }]);
  clock.t += 3000;
  assert.ok(Math.abs(room.where(p.id).z - (201 - 3 * FLY_SPEED)) < 1e-9); assert.equal(room.pub(p).fly, true);
  clock.t += 402 / FLY_SPEED * 1000 - 3000 + 1;
  assert.deepEqual(room.where(p.id), NORTH); assert.ok(!airborne(p, clock.t)); assert.ok(!('fly' in room.pub(p)));
  const ev = events(room.move(p.id, 0, -199)); assert.deepEqual(ev, [{ t: 'ev', a: 'move', id: p.id, x: 0, z: -199 }]);
  clock.t += 500; assert.ok(Math.abs(room.where(p.id).z - (-201 + WALK_SPEED / 2)) < 1e-9);
});

test('终点在障碍里、不是数字：回 blocked，原来那一段照样飞', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH), stone = Object.values(T.blocks)[0];
  fly(p, 0, 40); clock.t += 1100;
  const mid = [stone.reduce((s, q) => s + q[0], 0) / stone.length, stone.reduce((s, q) => s + q[1], 0) / stone.length];
  for (const [x, z] of [mid, [NaN, 0], ['1', 2]]) assert.equal(reason(fly(p, x, z)), 'blocked');
  assert.deepEqual([p.dx, p.dz, p.fly], [0, 40, true]);
});

test('活动范围（#718）：没写 flyBounds 用 walk 的外框；飞出去的拉回最近的落脚处；途中也不能飞出范围', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  const e = events(fly(p, 30, -500))[0]; assert.ok(walkable(e.x, e.z, T)); assert.ok(Math.abs(e.x - 30) < 1 && e.z < -205, JSON.stringify(e));
  assert.deepEqual([p.dx, p.dz], [e.x, e.z], '广播的就是真正的落点');
  const Y = buildYama(), xs = Y.walk.map((q) => q[0]), at = flyLand(Y.spawn, { x: 900, z: -20 }, Y); // 三片云：外框里大半不能站
  assert.ok(flyPath(Y.spawn, at, Y) && at.x <= Math.max(...xs));
  for (const far of [[1e9, 1e9], [-1e6, 0], [0, 1e6]]) { const q = flyLand(SOUTH, { x: far[0], z: far[1] }, T); assert.ok(q && walkable(q.x, q.z, T)); }
  // 凹形的范围：两条手臂之间是远景，不能抄近路穿过去
  const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], U = { ...T, flySolid: undefined, flyOver: undefined, walk: box(-50, -50, 50, 50), blocks: {}, objects: {}, flyBounds: [[-40, -40], [-20, -40], [-20, 20], [20, 20], [20, -40], [40, -40], [40, 40], [-40, 40]] };
  const L = { x: -30, z: -30 }, R = { x: 30, z: -30 };
  assert.ok(!flyPath(L, R, U)); assert.ok(flyPath(L, { x: -30, z: 30 }, U)); assert.ok(!flyPath(L, { x: 0, z: 0 }, U), '范围外就算能站也不落'); assert.ok(flyPath({ x: 45, z: 45 }, { x: 30, z: 30 }, U), '走到范围外的人飞得回来');
  const c = flyLand(L, { x: 0, z: -30 }, U); assert.ok(c.x < -19.9 && Math.abs(c.z + 30) < 1.1 && flyPath(L, c, U), JSON.stringify(c));
  const far = flySpot(L, { x: 1, z: 0 }, 1e4, { w: U }); assert.ok(far.x <= -20, '点天空也不会越过去');
  const r2 = new Room({ now: () => clock.t, maps: { u: U } }), q = r2.join('flyerabcdefghijklmnopqrstu').person; Object.assign(q, { x: -30, dx: -30, z: -30, dz: -30 });
  assert.equal(reason(r2.move(q.id, 30, -30, false, undefined, true)), 'blocked'); assert.equal(r2.move(q.id, 0, -30, false, undefined, true).events.length, 1); assert.ok(q.dx <= -20);
});

test('飞的时候可以改目的地，不能改成走；限流和走路同一条', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  fly(p, 0, 40); clock.t += 1000;
  const at = room.where(p.id);
  assert.equal(reason(room.move(p.id, 0, 150)), 'fly'); assert.deepEqual([p.dx, p.dz], [0, 40]);
  assert.equal(events(fly(p, 50, 50)).length, 1);
  assert.deepEqual([p.x, p.z], [at.x, at.z], '从此刻的位置接着飞');
  let ok = 1; for (let i = 0; i < 6; i++) if (events(fly(p, 50, 50 - i)).length) ok++;
  assert.equal(ok, MOVE_PER_SEC); const no = fly(p, 0, 60).reply[0]; assert.equal(no.reason, 'rate'); assert.ok(no.wait > 0);
});

test('在空中不能礼拜、合掌、鞠躬、坐下、从入口换图；落地就可以；也不能向天上的人鞠躬', () => {
  const { clock, room, join, fly } = setup(), p = join(1, { x: 0, z: 204.5 }), q = join(2, { x: 1, z: 204.5 });
  fly(p, 0, 211);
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
  assert.deepEqual(fly(p, 0, 195).events.map((e) => e.a), ['state', 'move']);
  const q = join(2, SOUTH); room.act(q.id, 'worship');
  assert.equal(reason(fly(q, 0, 195)), 'worship'); assert.equal(events(room.move(q.id, 0, 195, true, undefined, true)).length, 1);
});

test('飞到一半重启：存的是落脚的地方，不会停在殿里；断线重连看到的照样在飞', () => {
  const { clock, room, join, fly } = setup(), p = join(1, SOUTH);
  fly(p, NORTH.x, NORTH.z); clock.t += 19400;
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
  assert.deepEqual(flyTarget(SOUTH, { x: 5, z: 40 }, T), { x: 5, z: 40 });
  const roof = flyTarget(SOUTH, { x: 0, z: 0 }, T); assert.ok(walkable(roof.x, roof.z, T) && Math.hypot(roof.x, roof.z) < 30);
  const far = flySpot(SOUTH, { x: 0, z: -1 }, 1e4, { w: T }); assert.ok(far.z < -200 && far.z > -210 && !edgeAt(far, T));
  const out = flyTarget(SOUTH, { x: 0, z: -400 }, T); assert.deepEqual(out, far);
  assert.ok(edgeAt(flySpot(SOUTH, { x: 0, z: -1 }, 1e4, { w: T, edges: true }), T), '按着键往前飞，和走路一样进得去');
  assert.equal(flySpot({ x: 0, z: 211.9 }, { x: 0, z: 1 }, 1e4, { w: T }), null);
});

test('walk.js：选了飞就一段直飞；在空中走去做事也用飞的；停下 = 落在前面不远处；服务器照单全收', () => {
  setWorld({ map: 'trayastrimsa' });
  const now = Date.now(), room = new Room({ now: () => now, maps: { trayastrimsa: T } }), p = room.join('flyerabcdefghijklmnopqrstu').person;
  p.x = p.dx = 0; p.z = p.dz = 201; p.mt = now;
  let on = true; const sent = [], w = createWalker({ me: () => p, flying: () => on, send: (m) => { sent.push(m); const r = room.move(p.id, m.x, m.z, false, undefined, m.fly === true); assert.equal(r.reply.length, 0); return true; } });
  w.to(NORTH); assert.deepEqual(sent, [{ t: 'move', x: 0, z: -201, fly: true }]);
  on = false; w.stop(); assert.ok(sent[1].fly); assert.equal(w.tag(), 'land');
  const d = 201 - sent[1].z; assert.ok(d > 1 && d < 20, `前面 ${d} 米`); w.stop(); assert.equal(sent.length, 2, '已经在落了，不重复送');
  w.to({ x: 5, z: 150 }); assert.ok(sent[2].fly, '还在空中：下一段照样是飞'); w.cancel();
});

test('高度：两头是 0、越远越高；第一次看到就在飞的人直接在那个高度；改目的地不会跳', () => {
  assert.equal(flyHeight(0), 0); assert.equal(flyHeight(1000), HIGH); assert.ok(flyHeight(5) < flyHeight(20));
  const f = createFlights(), p = { x: 0, z: 76, dx: 0, dz: -76, mt: 0, fly: true };
  assert.equal(f.at('late', p, 3000, 0), HIGH);
  assert.equal(f.at('me', { ...p, fly: false }, 0, 0), 0);
  let h = 0, top = 0; for (let t = 33; t < 14000; t += 33) { const n = f.at('me', p, t, t); assert.ok(Math.abs(n - h) < 1.5); h = n; top = Math.max(top, n); }
  assert.ok(top > HIGH * .95); assert.equal(h, 0);
});

test('飞多高由地图写（flyHigh）；高物照外形早一点升上去（flyOver），服务器和画面是同一条线，最后刚好落到地上', () => {
  assert.equal(flyHigh(buildSumeru()), HIGH); assert.equal(flyHigh(buildYama()), 32); assert.ok(flyHigh(T) >= 60 && flyHigh(T) <= 70);
  setWorld({ map: 'trayastrimsa' });
  for (const [a, b, least] of [[SOUTH, NORTH, 85], [SOUTH, { x: 0, z: 40 }, 59]]) { // 从帝释宫（85.2 米）上面过；飞到堂前要先过南城门楼（59.4 米）
    assert.ok(flyPath(a, b, T)); const p = { x: a.x, z: a.z, dx: b.x, dz: b.z, mt: 0, fly: true, fh: 0 }, f = createFlights(), ms = Math.hypot(b.x - a.x, b.z - a.z) / FLY_SPEED * 1000; let top = 0, last = 0;
    for (let t = 0; t < ms; t += 50) { const h = flownAt(p, t, T).h; assert.ok(h >= 0 && Math.abs(h - last) < 2.6 * FLY_SPEED * .05 + .1, `${t} ${last} → ${h}`); assert.equal(f.at('me', p, t, t), h); last = h; top = Math.max(top, h); }
    assert.ok(top > least && last < .6, `最高 ${top}，落地前 ${last}`);
  }
  assert.ok(!flyPath({ x: 0, z: 129.5 }, { x: 0, z: 60 }, T) || flownAt({ x: 0, z: 129.5, dx: 0, dz: 60, mt: 0, fly: true, fh: 0 }, 400, T).h < 23, '贴着城门起飞：要嘛从门洞出去，要嘛飞不成，不穿门楼');
});

test('贴着大殿起飞：先直着升到够高再往前，升的时候人不动、也算在空中；头顶有东西就飞不成', () => {
  setWorld({ map: 'trayastrimsa' }); const { clock, room, join, fly } = setup(), a = { x: 0, z: 30 }, p = join(1, a), t0 = clock.t, wait = flyWait(a, NORTH, T);
  assert.ok(wait > 200 && wait < 4000, `${wait}`); assert.equal(events(fly(p, NORTH.x, NORTH.z)).length, 1); assert.equal(p.mt, t0 + wait);
  let last = 0; for (let ms = 0; ms <= wait + 1500; ms += 50) { const q = flownAt(p, t0 + ms, T); assert.ok(airborne(p, t0 + ms)); if (ms < wait) assert.deepEqual([q.x, q.z], [0, 30]); assert.ok(Math.abs(q.h - last) < 2.2, `${ms} ${last} → ${q.h}`); last = q.h; }
  assert.ok(last > 20); assert.ok(!flyPath({ x: 0, z: 11 }, NORTH, T), '堂里面'); assert.equal(flyWait(SOUTH, NORTH, buildYama()), 0);
});

test('起飞的镜头：前面、中间有屋顶就先抬高到屋顶上面再跟；没有就不动', () => {
  const roof = (x, z) => (Math.abs(x) < 5 && z > 2 && z < 12 ? 17 : 0), focus = { x: 0, y: 1, z: 0 }, dir = { x: 0, z: -1 };
  assert.ok(3 + cameraRise({ x: 0, y: 3, z: 7 }, focus, dir, roof) >= 18.5); assert.equal(cameraRise({ x: 20, y: 3, z: 7 }, { x: 20, y: 1, z: 0 }, dir, roof), 0);
  assert.equal(cameraRise({ x: 0, y: 40, z: 7 }, { x: 0, y: 38, z: 0 }, dir, roof), 0);
});

// ---------- 飞多高、飞不过去的高物写在地图里（#716） ----------
const Y18 = buildSumeru();
test('飞多高由地图写：没写是 18 米，兜率天 40 米；两边都不跳，落地时到 0', () => {
  assert.equal(HIGH, 18);
  for (const [w, high] of [[Y18, 18], [U, 40]]) {
    assert.equal(w.flyHigh || HIGH, high); assert.equal(flyHeight(1000, high), high);
    const f = createFlights(high), p = { x: 0, z: 200, dx: 0, dz: -200, mt: 0, fly: true }; let h = f.at('me', { ...p, fly: false }, 0, 0), top = 0, jump = 0;
    for (let t = 33; t < 36000; t += 33) { const n = f.at('me', p, t, t); jump = Math.max(jump, Math.abs(n - h)); h = n; top = Math.max(top, n); }
    assert.ok(top > high * .97 && top <= high, `${top}`); assert.ok(jump < 1.5, `${jump}`); assert.equal(h, 0);
  }
});

const U = buildTushita(), polar = (a, r, o = PALACE) => ({ x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r });
test('穿墙的直线：高得过去就从上面过，过不去就拦住（blocked）；四十九重、宝柱、殿顶要绕', () => {
  const g = PALACE.gate, out = (a, r) => polar(a, r);
  // 贴着垣的两点，中间隔着几重垣：飞不高，拦住
  const a = out(g + 1, WALL_OUT + 6), b = out(g + 2, WALL_OUT + 6);
  assert.ok(!flyPath(a, b, U));
  // 离得够远：从垣的上面横过去（不碰中间的宝宫）
  const c = { x: PALACE.x - 89, z: PALACE.z - 108 }, d = { x: PALACE.x - 1, z: PALACE.z + 140 }, near = Math.abs((d.x - c.x) * (PALACE.z - c.z) - (d.z - c.z) * (PALACE.x - c.x)) / Math.hypot(d.x - c.x, d.z - c.z);
  assert.ok(near < WALL_OUT - 4 && near > PALACE.body + 1, `离宫心 ${near}`); assert.ok(!clearPath(c, d, U)); assert.ok(flyPath(c, d, U));
  // 门道是走的：里面短短一段飞得过，从外面一口气飞进宝宫会撞上门楼
  const gate = (r) => polar(g, r); assert.ok(flyPath(gate(WALL_OUT + 6), gate(WALL_OUT - 6), U)); assert.ok(!flyPath(gate(WALL_OUT + 60), gate(PALACE.court - 6), U));
  assert.ok(flyPath(gate(PALACE.court - 3), { x: gate(PALACE.court - 3).x + 3, z: gate(PALACE.court - 3).z - 3 }, U), '宝宫前的平地上飞得起来');
  // 四十九重底下走得到、低低地飞得到；高高地穿过去不行
  assert.ok(!flyPath({ x: TOWER.x + 10, z: TOWER.z + 180 }, { x: TOWER.x + 10, z: TOWER.z - 88 }, U));
  assert.ok(!flyPath({ x: PILLAR_AT[0][0] - 60, z: PILLAR_AT[0][1] }, { x: PILLAR_AT[0][0] + 40, z: PILLAR_AT[0][1] }, U));
  assert.ok(!flyPath({ x: THRONE.x - 60, z: THRONE.z }, { x: THRONE.x + 40, z: THRONE.z }, U)); assert.ok(!flyPath({ x: MANI.x - 70, z: MANI.z }, { x: MANI.x + 70, z: MANI.z }, U));
  assert.ok(flyPath(U.spawn, { x: 0, z: 20 }, U), '从莲花坡沿大道飞下来');
});

test('飞过高物的一路上，画面里的高度真的在墙的上面；半路改目的地从此刻的高度接着算', () => {
  const c = { x: PALACE.x - 89, z: PALACE.z - 108 }, d = { x: PALACE.x - 1, z: PALACE.z + 140 }, p = { ...c, dx: d.x, dz: d.z, mt: 0, fly: true }, f = createFlights(40); f.at('me', { ...p, fly: false }, 0, 0); let over = 0;
  for (let t = 16; airborne(p, t); t += 16) {
    const q = flownAt(p, t, U), h = f.at('me', p, t, t), r = Math.hypot(q.x - PALACE.x, q.z - PALACE.z); assert.ok(Math.abs(q.h - h) < .8, `${q.h} ${h}`);
    for (let i = 0; i < PALACE.rings; i++) { const w = wallRing(i); if (r > w.r0 && r < w.r1) { over++; assert.ok(h > WALL.height, `第 ${i} 重上面只有 ${h}`); } }
  }
  assert.ok(over > 20);
  const now = { t: 0 }, room = new Room({ now: () => now.t, maps: { tushita: U } }), me = room.join('flyerabcdefghijklmnopqrstu').person; Object.assign(me, { x: 0, dx: 0, z: 225, dz: 225 });
  assert.equal(room.move(me.id, 0, 20, false, undefined, true).events.length, 1); assert.equal(me.fh, 0); now.t = 6000;
  assert.equal(room.move(me.id, -20, 30, false, undefined, true).events.length, 1); assert.ok(me.fh > 30, `${me.fh}`);
  const no = room.move(me.id, TOWER.x, TOWER.z - 88, false, undefined, true); assert.equal(no.reply[0].reason, 'blocked'); assert.deepEqual([me.dx, me.dz], [-20, 30], '拦住了，原来那一段照样飞');
});

test('没写 flySolid 的图照旧：什么都从上面过去；点到塔上落在旁边，按着键往前飞停在塔前', () => {
  const M = buildSumeru(), a = { x: 0, z: 24 }, b = { x: 0, z: -60 }; assert.ok(!M.flySolid && flyPath(a, b, M)); assert.equal(flownAt({ ...a, dx: b.x, dz: b.z, mt: 0, fly: true }, 3000, M).h, undefined);
  const from = { x: TOWER.x, z: -40 }, at = flyTarget(from, { x: TOWER.x, z: TOWER.z - 88 }, U); assert.ok(at && walkable(at.x, at.z, U) && flyPath(from, at, U));
  const t = cpuMs(), s = flySpot({ x: 0, z: 231 }, { x: 0, z: -1 }, 1e4, { w: U }); assert.ok(s && s.z < 0 && flyPath({ x: 0, z: 231 }, s, U), JSON.stringify(s)); assert.ok(cpuMs() - t < 2000);
  for (const [x, z] of [[PALACE.x, PALACE.z], [TOWER.x, TOWER.z], [MANI.x, MANI.z], [THRONE.x, THRONE.z], [-128, 100]]) { const q = flyTarget(U.spawn, { x, z }, U); assert.ok(q && flyPath(U.spawn, q, U), `${x},${z}`); }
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
    a.send({ t: 'move', x: 0, z: -201, fly: true }); b.send({ t: 'move', x: 2, z: -201, fly: true });
    for (const [x, id] of [[a, ia], [a, ib], [b, ia], [b, ib]]) assert.equal((await x.next((m) => m.a === 'move' && m.id === id, 'move')).fly, true);
    c = client(port, 3);
    const s = await c.next((m) => m.t === 'snapshot', 'c'); await c.next((m) => sees(m, ia), 'c 看到 a');
    const p = s.people.find((q) => q.id === ia) || c.msgs.find((m) => m.a === 'join' && m.p.id === ia).p;
    assert.equal(p.fly, true); assert.equal(p.dz, -201); assert.ok(p.z < 203 && p.z > -201);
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
    put(ids[0], 0, 201); put(ids[1], 1, 201); put(ids[2], 20, 201); await sleep(900);
    const n = a.msgs.length; c.send({ t: 'move', x: 20, z: 195, fly: true }); await sleep(500); c.send({ t: 'move', x: 20, z: 193 });
    const seen = await a.next((m) => a.msgs.indexOf(m) >= n && m.a === 'join' && m.p.id === ids[2] && m.p.dz === 193, '远处的位置');
    assert.equal(seen.l, 1); assert.ok(seen.p.z <= 195.01 && seen.p.z > 192.9); assert.ok(!seen.p.fly);
    assert.ok(b);
  } finally { await Promise.all(all.map((x) => x.close())); await app.stop(); }
});
