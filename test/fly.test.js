// 飞（#713、#788）：和魔兽一样悬停。只有写了 fly 的地图可以；高度在协议里，服务器核对；碰到东西挡住；落地才能做动作
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { Room, airborne, walkable, edgeAt, flownAt, glide, flyRoute, landRoute, legMs, takeLeg, solidAt, groundAt, topAt } from '../shared/room.js';
import { PROTOCOL, FLY_SPEED, FLY_LIFT, FLY_UP, WALK_SPEED, MOVE_PER_SEC, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { buildBamboo } from '../shared/bamboo.js';
import { buildMountain } from '../shared/land.js';
import { buildSumeru } from '../shared/sumeru.js';
import { buildTrayastrimsa, PALACE as INDRA } from '../shared/trayastrimsa.js';
import { buildYama } from '../shared/yama.js';
import { buildTushita, TOWER } from '../shared/tushita.js';
import { buildNirmanarati } from '../shared/nirmanarati.js';
import { buildParanirmita } from '../shared/paranirmita.js';
import { buildNaga } from '../shared/naga.js';
import { record, decode, REC } from '../shared/wire.js';
import { start } from '../server/main.js';
import './_browser-paths.js';
import { cpuMs } from './_cpu-ms.js';

const { createPilot, flyAhead } = await import('../public/steer.js');
const { createWalker } = await import('../public/walk.js');
const { bodyDrop, createFlights, flySpotOf, flyView, openArm } = await import('../public/scene3d/flight.js');

const T = buildTrayastrimsa(), HEAVENS = { sumeru: buildSumeru(), trayastrimsa: T, yama: buildYama(), tushita: buildTushita(), nirmanarati: buildNirmanarati(), paranirmita: buildParanirmita(), naga: buildNaga() };
afterEach(() => setWorld());
const events = (r) => r.events.filter((e) => e.a === 'move'), reason = (r) => r.reply[0]?.reason;
function setup(map = 'trayastrimsa', world = HEAVENS[map]) {
  const clock = { t: Date.UTC(2026, 11, 30) }, room = new Room({ now: () => clock.t, maps: { [map]: world, ...(map === 'sumeru' ? {} : { sumeru: HEAVENS.sumeru }) } });
  const join = (n, at, h) => { const p = room.join(`flyer${n}abcdefghijklmnopqrstu`).person; Object.assign(p, { x: at.x, dx: at.x, z: at.z, dz: at.z, mt: clock.t }, h === undefined ? {} : { fly: true, land: false, h, dh: h }); return p; };
  const move = (p, m) => room.move(p.id, m.x, m.z, m.interruptWorship === true, undefined, { fly: true, ...m }), at = (p) => flownAt(p, clock.t);
  return { clock, room, join, move, at };
}
const SOUTH = { x: 60, z: 209 }; // 城南的空地

test('哪些地图能飞：天上六处和龙宫；人间的寺回 nofly、人不动，走路照旧', () => {
  for (const [k, w] of Object.entries(HEAVENS)) { assert.equal(w.fly, true, k); assert.ok(Number.isFinite(w.flyHigh) && w.flySolid.length && w.elevation, k); }
  for (const w of [buildWorld(), buildBamboo(), buildMountain()]) assert.ok(!w.fly);
  const { clock, room, move } = setup('nalanda', buildWorld()), p = room.join('flyerabcdefghijklmnopqrstu').person, { x, z } = p;
  for (const m of [{ h: 4 }, { x, z: z - 1, h: 4 }, { x, z: z - 1 }, { land: true }]) { const r = move(p, m); assert.equal(reason(r), 'nofly'); assert.equal(r.events.length, 0); }
  assert.deepEqual([p.dx, p.dz], [x, z]);
  assert.deepEqual(events(room.move(p.id, x, z - 1)), [{ t: 'ev', a: 'move', id: p.id, x, z: Math.round((z - 1) * 100) / 100 }]); clock.t += 1000 / WALK_SPEED + 1; assert.equal(p.h, undefined); assert.ok(!('fly' in room.pub(p)));
});

test('起飞、悬停、平飞、降落：没人碰就一直停在那个高度；平飞高度一点不变；落地以后照旧走路', () => {
  const { clock, room, join, move, at } = setup(), p = join(1, SOUTH);
  assert.equal(reason(move(p, { x: 60, z: 190 })), 'blocked', '站在地上没写高度：不起飞');
  assert.deepEqual(events(move(p, { h: FLY_UP })), [{ t: 'ev', a: 'move', id: p.id, x: 60, z: 209, fly: true, h: 4 }]);
  let last = 0; for (let k = 0; k < 40; k++) { clock.t += 50; const h = at(p).h; assert.ok(h >= last && h - last <= FLY_LIFT * .05 + 1e-9); last = h; }
  assert.equal(last, 4); clock.t += 3600e3; assert.deepEqual(at(p), { x: 60, z: 209, h: 4 }); assert.ok(airborne(p, clock.t), '一小时以后还在');
  move(p, { x: 90, z: 209 }); const t0 = clock.t; assert.equal(p.dh, 4);
  while (clock.t - t0 < 30 / FLY_SPEED * 1000) { const c = at(p); assert.equal(c.h, 4); assert.ok(Math.abs(c.x - 60 - FLY_SPEED * (clock.t - t0) / 1000) < 1e-9); clock.t += 100; }
  assert.deepEqual(at(p), { x: 90, z: 209, h: 4 });
  assert.equal(reason(room.move(p.id, 90, 208)), 'fly', '在空中不能走');
  assert.deepEqual(events(move(p, { land: true })), [{ t: 'ev', a: 'move', id: p.id, x: 90, z: 209, fly: true }]);
  assert.ok(legMs(p) > 1000 && legMs(p) < 2500, `${legMs(p)}`); clock.t += legMs(p) - 1; assert.ok(airborne(p, clock.t)); clock.t += 2; assert.ok(!airborne(p, clock.t)); assert.ok(!('fly' in room.pub(p)));
  assert.equal(events(room.move(p.id, 90, 208)).length, 1);
});

test('放开按键：没写的那一样停在服务器的此刻，不会弹回去；升降和平飞互不影响', () => {
  const { clock, join, move, at } = setup(), p = join(1, SOUTH, 40);
  move(p, { x: 60, z: 150, h: 92 }); clock.t += 1000; let c = at(p); assert.ok(c.h > 46 && c.z < 196);
  move(p, { x: 60, z: 150 }); assert.ok(Math.abs(p.dh - c.h) < .006, '放开空格：停在这个高度'); assert.equal(p.dz, 150);
  clock.t += 500; c = at(p); move(p, {}); assert.deepEqual([p.dx, p.dz], [c.x, Math.round(c.z * 100) / 100]); clock.t += 5000; assert.ok(Math.abs(at(p).z - c.z) < .01 && Math.abs(at(p).h - c.h) < .01);
});

test('超速：送多远、送多密，每秒最多平飞 14 米、升降 7 米；每秒最多 4 次', () => {
  const { clock, join, move, at } = setup(), p = join(1, { x: 0, z: 208 }, 45); let q = at(p), ok = 0;
  for (let k = 0; k < 200; k++) { const r = move(p, { x: (k % 2 ? 1e6 : -1e6), z: 0, h: k % 3 ? 1e9 : 0 }); if (r.events.length) ok++; else assert.equal(reason(r), 'rate'); clock.t += 50; const c = at(p); assert.ok(Math.hypot(c.x - q.x, c.z - q.z) <= FLY_SPEED * .05 + .02, `${k}`); assert.ok(Math.abs(c.h - q.h) <= FLY_LIFT * .05 + .02); q = c; }
  assert.ok(ok <= MOVE_PER_SEC * 10 + 1, `${ok}`);
  for (const m of [{ x: NaN, z: 0 }, { x: '1', z: 2 }, { x: 0, z: Infinity }, { h: NaN }, { h: 'a' }, { x: 0, z: 0, h: null }]) { clock.t += 2000; assert.equal(reason(move(p, m)), 'blocked', JSON.stringify(m)); }
});

test('超高、出界：到天花板、范围的边就停；广播的是真的到得了的地方', () => {
  for (const [k, w] of Object.entries(HEAVENS)) {
    const { clock, join, move, at } = setup(k), s = k === 'naga' ? { x: 0, z: -92 } : w.spawn, p = join(1, s);
    move(p, { h: 1e4 }); clock.t += 60e3; const top = at(p).h; assert.ok(top <= w.flyHigh + 1e-9 && top > groundAt(s.x, s.z, w) + 3, `${k} ${top}`);
    for (const [x, z] of [[1e5, 0], [-1e5, 1e5], [0, -1e5], [1e5, 1e5]]) {
      const e = events(move(p, { x, z }))[0]; assert.ok(Math.abs(e.x) < 400 && Math.abs(e.z) < 520, JSON.stringify(e)); clock.t += 60e3; const c = at(p); assert.deepEqual([c.x, c.z, c.h], [e.x, e.z, e.h]); assert.ok(!solidAt(c.x, c.z, c.h, w), k);
    }
  }
});

test('穿墙：低处撞城墙停在墙前，升到墙顶上面就过得去；悬停在屋顶上再往下，停在屋顶', () => {
  const { clock, join, move, at } = setup(), p = join(1, { x: 24, z: 160 }, 10);
  let e = events(move(p, { x: 24, z: 80 }))[0]; assert.ok(e.z > 129 && e.z < 131.5, JSON.stringify(e)); assert.equal(e.h, 10); clock.t += 9000;
  move(p, { h: 34 }); clock.t += 9000; e = events(move(p, { x: 24, z: 118.5 }))[0]; assert.equal(e.z, 118.5); clock.t += 9000;
  e = events(move(p, { h: 1 }))[0]; assert.ok(e.h > 33.5 && e.h < 33.8, JSON.stringify(e)); assert.equal(reason(move(p, { land: true })), 'blocked', '脚下是墙，不能直着落');
  const q = join(2, { x: 0, z: INDRA.z + 60 }, 30), palace = events(move(q, { x: 0, z: INDRA.z - 60 }))[0]; assert.ok(palace.z > INDRA.z + 20, JSON.stringify(palace));
});

test('坡和山：须弥山平着飞撞到宝阶就停，边升边飞就上得去；最后停的地方都在地面上面', () => {
  const w = HEAVENS.sumeru, { clock, join, move, at } = setup('sumeru'), p = join(1, { x: 0, z: 20 }, 4);
  const e = events(move(p, { x: 0, z: -200 }))[0]; assert.ok(e.z < 0 && e.z > -20 && e.h === 4, JSON.stringify(e)); clock.t += 60e3;
  move(p, { h: 138 }); clock.t += 60e3; assert.equal(events(move(p, { x: 0, z: -490 }))[0].z, -490); clock.t += 60e3; move(p, { land: true }); clock.t += legMs(p) + 1; assert.ok(!airborne(p, clock.t) && w.elevation(0, -490) === 120);
  const side = glide({ x: 0, z: -30, h: 20 }, { x: 60, z: -30, h: 20 }, w); assert.ok(side.x < 14, '宝阶两边的栏、石壁');
});

test('随机乱飞两千步：从来不在高物里、地面下、范围外、天花板上；半路改主意也一样', () => {
  let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [k, w] of Object.entries(HEAVENS)) {
    const { clock, join, move, at } = setup(k), start0 = k === 'naga' ? { x: 0, z: -92 } : w.spawn, p = join(1, start0); move(p, { h: groundAt(start0.x, start0.z, w) + 4 }); let far = 0;
    for (let i = 0; i < 300; i++) {
      clock.t += 300 + rnd() * 3000; const c = at(p), r = move(p, rnd() < .15 ? {} : { x: c.x + (rnd() - .5) * 200, z: c.z + (rnd() - .5) * 200, ...(rnd() < .5 ? { h: c.h + (rnd() - .45) * 60 } : {}) }); assert.equal(r.reply.length, 0, k);
      for (let t = 0, T = Math.min(4000, legMs(p)); t <= T; t += 90) { const q = flownAt(p, clock.t + t); far = Math.max(far, Math.hypot(q.x - start0.x, q.z - start0.z)); assert.ok(!(solidAt(q.x, q.z, q.h + .1, w, .3) && solidAt(q.x, q.z, q.h - .1, w, .3)), `${k} ${i} ${JSON.stringify(q)}`); assert.ok(q.h > groundAt(q.x, q.z, w) + .5, `${k} ${i} ${JSON.stringify(q)} 地 ${groundAt(q.x, q.z, w)}`); assert.ok(q.h <= w.flyHigh + .01); }
    }
    assert.ok(far > 40, `${k} 只飞了 ${far} 米`);
  }
});

test('每张图从到达的地方都飞得起来；大半走得到的地方都飞得起来，殿里、塔里不行', () => {
  let s = 3; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, out = {};
  for (const [k, w] of Object.entries(HEAVENS)) {
    const { room } = setup(k), xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]), up = (x, z) => !!room.flight({ x, z }, { x, z }, { h: Math.min(w.flyHigh, groundAt(x, z, w) + 4) }, w);
    for (const a of [w.spawn, ...Object.values(w.arrive || {})]) assert.ok(up(a.x, a.z), `${k} ${JSON.stringify(a)}`);
    let n = 0, ok = 0; while (n < 600) { const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs)); if (!walkable(x, z, w)) continue; n++; if (up(x, z)) ok++; }
    out[k] = Math.round(ok / n * 100); assert.ok(ok / n > .6, `${k} ${ok}/${n}`);
  }
  console.log('走得到的地方有百分之几飞得起来', JSON.stringify(out));
  assert.equal(reason(setup().move(setup().join(1, { x: 0, z: 11 }), { h: 4 })), undefined); const { join, move } = setup(); assert.equal(reason(move(join(1, { x: 0, z: 11 }), { h: 4 })), 'blocked', '善法堂里面');
});

test('降落：脚下能站就直着落；脚下是屋顶、池、海就飞到最近能站的地方；不会落进尽头的入口', () => {
  assert.deepEqual(landRoute({ ...SOUTH, h: 30 }, T), [{ fly: true, x: 60, z: 209, land: true }]);
  for (const [k, w, a] of [['trayastrimsa', T, { x: 0, z: INDRA.z, h: 91 }], ['trayastrimsa', T, { x: -230, z: 150, h: 60 }], ['tushita', HEAVENS.tushita, { x: TOWER.x, z: TOWER.z + 20, h: 13 }], ['yama', HEAVENS.yama, { x: -34, z: 24, h: 50 }]]) {
    const { clock, join, move, at } = setup(k), p = join(1, a, a.h), legs = landRoute(a, w); assert.ok(legs?.length > 1, k);
    for (const m of legs) { assert.equal(events(move(p, m)).length, 1); if (m.x !== undefined) assert.deepEqual([p.dx, p.dz], [m.x, m.z]); clock.t += legMs(p) + 1; }
    assert.ok(!airborne(p, clock.t)); const c = at(p); assert.ok(walkable(c.x, c.z, w) && !edgeAt(c, w), JSON.stringify(c));
    assert.ok(Math.hypot(c.x - a.x, c.z - a.z) < 60);
  }
  const t = cpuMs(); for (let i = 0; i < 20; i++) landRoute({ x: 0, z: INDRA.z, h: 91 }, T); console.log('找降落处', ((cpuMs() - t) / 20).toFixed(1), '毫秒');
});

test('导航走过去：在空中先升到过得去的高度、平飞、落在出口的带子里', () => {
  for (const [k, from, to] of [['trayastrimsa', { ...SOUTH, h: 4 }, { x: 0, z: -211.5 }], ['sumeru', { x: 0, z: 20, h: 4 }, { x: 0, z: -495 }]]) {
    const w = HEAVENS[k], legs = flyRoute(from, to, w), { clock, join, move, at } = setup(k), p = join(1, from, from.h); assert.ok(legs, k);
    for (const m of legs) { assert.equal(move(p, m).reply.length, 0); clock.t += legMs(p) + 1; }
    assert.ok(!airborne(p, clock.t) && edgeAt(at(p), w)); console.log(k, '飞到出口', JSON.stringify(legs));
  }
  assert.equal(flyRoute({ ...SOUTH, h: 4 }, { x: 0, z: INDRA.z }, T), null);
});

test('导航：比天花板高的东西挡在中间就转一次弯；出口在门洞里就在外面降低再飞进去；兜率天从落脚处、忉利天随便哪里都不用落地改走', () => {
  let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [k, to, near] of [['tushita', { x: -116, z: -225.5 }, true], ['trayastrimsa', { x: 0, z: 211 }, false]]) {
    const w = HEAVENS[k]; for (let n = 0; n < 25;) {
      const a = near ? { x: rnd() * 2 - 1, z: 230 + rnd() * 2 } : { x: rnd() * 400 - 200, z: rnd() * 400 - 200 }; if (!walkable(a.x, a.z, w)) continue;
      const { clock, join, move, at } = setup(k), p = join(1, a); move(p, { h: groundAt(a.x, a.z, w) + 4 }); clock.t += 4000; n++; if (!airborne(p, clock.t)) continue; // 殿里起飞不了
      const legs = flyRoute(at(p), to, w); assert.ok(legs, `${k} ${JSON.stringify(a)}`);
      for (const m of legs) { assert.equal(move(p, m).reply.length, 0, k); if (m.x !== undefined) assert.deepEqual([p.dx, p.dz], [m.x, m.z], `${k} ${JSON.stringify([a, m])}`); clock.t += legMs(p) + 300; }
      assert.ok(!airborne(p, clock.t) && edgeAt(at(p), w), k);
    }
  }
});

test('檐下起飞：头顶有东西就停在它下面（头不过 3.1 米），平着飞出来才升得上去；按着空格和 W 也出得来', () => {
  let s = 7, n = 0; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 6000 && n < 12; i++) {
    const a = { x: rnd() * 400 - 200, z: rnd() * 400 - 200 }; if (!walkable(a.x, a.z, T) || !solidAt(a.x, a.z, 1, T, .4)) continue;
    const { clock, join, move, at } = setup(), p = join(1, a); if (!move(p, { h: 40 }).events.length) continue; n++; clock.t += 9000; assert.ok(at(p).h + 1.8 <= 3.11, JSON.stringify([a, at(p)]));
  }
  assert.ok(n >= 8, `${n}`); const b = browser({ x: -95.6, z: 90 }), out = Math.PI * 1.5; assert.ok(solidAt(-95.6, 80, 1, T, .4)); b.p.z = b.p.dz = b.me.z = b.me.dz = 80; b.turn(out); b.held.add('Space'); b.held.add('KeyW'); b.wait(7000); assert.ok(b.at().h > 10 && b.at().x > -95, JSON.stringify(b.at()));
});

test('在空中不能礼拜、合掌、鞠躬、坐下、从入口换图；落地就可以；也不能向天上的人鞠躬', () => {
  const { clock, room, join, move } = setup(), p = join(1, { x: 0, z: 211 }), q = join(2, { x: 1, z: 210 }); move(p, { h: 4 }); clock.t += 5000;
  for (const a of ['worship', 'gassho', 'muyu']) assert.equal(reason(room.act(p.id, a)), 'fly', a);
  assert.equal(reason(room.act(p.id, 'bow', { to: q.id })), 'fly'); assert.equal(reason(room.act(q.id, 'bow', { to: p.id })), 'far');
  const sit = room.setState(p.id, { sitting: true }); assert.equal(sit.reply[0].reason, 'fly'); assert.ok(!p.sitting && !sit.events.length);
  assert.equal(reason(room.go(p.id, 'sumeru')), 'fly'); move(p, { land: true }); assert.equal(reason(room.act(p.id, 'gassho')), 'fly', '还没落到地上'); clock.t += legMs(p) + 1;
  assert.equal(room.act(p.id, 'gassho').events.length, 1); assert.equal(room.go(p.id, 'sumeru').from, 'trayastrimsa'); assert.equal(p.fly, false); assert.equal(flownAt(p, clock.t).h, undefined);
});

test('静坐、礼拜中起飞和走路同一套：坐着飞 = 起身；三拜要带中断', () => {
  const { room, join, move } = setup(), p = join(1, SOUTH); room.setState(p.id, { sitting: true });
  assert.deepEqual(move(p, { h: 4 }).events.map((e) => e.a), ['state', 'move']);
  const q = join(2, SOUTH); room.act(q.id, 'worship'); assert.equal(reason(move(q, { h: 4 })), 'worship'); assert.equal(events(move(q, { h: 4, interruptWorship: true })).length, 1);
});

test('断线重连、换设备：高度还在；重启：照样悬停在那里；那里不能待了就落在附近能站的地方', () => {
  const { clock, room, join, move } = setup(), p = join(1, SOUTH, 50); move(p, { x: 60, z: 100 }); clock.t += 5000;
  room.disconnect(p.id); clock.t += 100; assert.ok(room.join(p.token).resumed); const me = room.snapshot(p.id).people[0]; assert.deepEqual([me.fly, me.h, me.dh], [true, 50, 50]); assert.ok(Math.abs(me.z - (209 - 5.1 * FLY_SPEED)) < .02);
  const saved = JSON.parse(JSON.stringify(room)), load = (d) => { const back = new Room({ now: () => clock.t, maps: { trayastrimsa: T } }); back.restore(d); return back.people.get(p.id); };
  const r = load(saved); assert.deepEqual([r.fly, r.h, r.dh, r.x, r.z], [true, 50, 50, me.x, me.z]); assert.ok(airborne(r, clock.t + 1e6));
  for (const bad of [{ x: 0, z: INDRA.z, h: 30 }, { ...SOUTH, h: 500 }, { ...SOUTH, h: 'x' }]) { const d = structuredClone(saved); Object.assign(d.people[0], bad); const q = load(d); assert.equal(q.fly, false); assert.ok(walkable(q.x, q.z, T)); assert.ok(Math.hypot(q.x - bad.x, q.z - bad.z) < 60); }
});

test('线上格式：悬停是记录 8（比走多 2 字节），降落是 7；在空中的 join 多 4 字节；走路的字节一个都没变', () => {
  const hex = (u) => Buffer.from(u).toString('hex'), walk = { t: 'ev', a: 'move', id: 'abcdefgh', x: 1.25, z: -2 }, land = { ...walk, fly: true }, fly = { ...land, h: -12.34 };
  assert.equal(hex(record(walk)), '0108' + '6162636465666768' + '0000007d' + 'ffffff38'); assert.equal(hex(record(land)), '0708' + '6162636465666768' + '0000007d' + 'ffffff38'); assert.equal(hex(record(fly)), '0808' + '6162636465666768' + '0000007d' + 'ffffff38' + 'fb2e');
  const on = { id: 'ab', seat: 300, color: 5, n: 1234, sitting: false, away: false, x: 0.01, z: -0.01, dx: 10, dz: -10.5 }, p = { ...on, fly: true, h: 4, dh: 66 }, join = (q, l) => ({ t: 'ev', a: 'join', p: q, ...(l ? { l } : {}) });
  assert.equal(hex(record(join(on))), '0202' + '6162' + '012c' + '05' + '04d2' + '00' + '00000001' + 'ffffffff' + '000003e8' + 'fffffbe6'); assert.equal(hex(record(join(p))), '0202' + '6162' + '012c' + '05' + '04d2' + '40' + '00000001' + 'ffffffff' + '000003e8' + 'fffffbe6' + '0190' + '19c8');
  const down = { ...p }; delete down.dh;
  for (const o of [walk, land, fly, join(on), join(p), join(down), join({ ...p, tg: 2 }, 1), join({ ...down, tg: 1 })]) { const r = record(o); assert.notEqual(r[0], REC.JSON); assert.deepEqual(decode(r), [o]); assert.deepEqual(decode(Buffer.concat([r, record(walk)])), [o, walk]); }
  for (const o of [{ ...fly, h: 400 }, { ...fly, h: 1.234 }, { ...walk, h: 2 }, join({ ...p, fly: false }), join({ ...p, h: 1e4 })]) { const r = record(o); assert.equal(r[0], REC.JSON); assert.deepEqual(decode(r), [o]); }
  for (let k = 1; k < 20; k++) decode(record(join(p)).subarray(0, 30 - k)); // 拆到一半不抛错
});

// ---------- 浏览器这边 ----------
// 假的浏览器：自己的人照收到的 ev:move 更新（takeLeg），和 app.js 一样；一趟来回 lag 毫秒
function browser(from, h, map = 'trayastrimsa', lag = 0) {
  const { clock, room, join } = setup(map), p = join(1, from, h), me = { ...p }, held = new Set(), sent = [], later = []; setWorld({ map }); let yaw = 0, retry = null;
  const run = () => { while (later.length && later[0].at <= clock.t) later.shift().go(); };
  const send = (m) => { sent.push(m); later.push({ at: clock.t + lag / 2, go: () => { const r = room.move(p.id, m.x, m.z, false, undefined, { fly: true, ...m }); later.push({ at: clock.t + lag / 2, go: () => { for (const e of events(r)) takeLeg(me, e, clock.t); if (r.reply[0]?.reason === 'rate') retry(r.reply[0].wait); } }); } }); later.sort((a, b) => a.at - b.at); if (!lag) { run(); run(); } };
  const pilot = createPilot({ me: () => me, yaw: () => yaw, held, send, ms: () => 280, turned: (a, b) => Math.hypot(a.x - b.x, a.z - b.z) > .17, now: () => clock.t, time: () => clock.t }); retry = pilot.retry;
  return { me, p, held, sent, pilot, clock, turn: (v) => { yaw = v; }, at: () => flownAt(me, clock.t), real: () => flownAt(p, clock.t), wait(ms, each) { for (let k = 0; k < ms; k += 50) { clock.t += 50; run(); if (k % 150 === 0) pilot.step(); each?.(); } } };
}
test('空格：点一下升到平常的高度；按住一直升，放开就停；X 往下，到地上就落地；W 平着飞高度不变', () => {
  const b = browser(SOUTH); const press = (k) => { b.held.add(k); b.pilot.step(); }, up = (k) => { b.held.delete(k); b.pilot.step(); };
  press('Space'); b.wait(100); up('Space'); b.wait(3000); assert.equal(b.at().h, FLY_UP);
  press('Space'); b.wait(2000); up('Space'); const h = b.at().h; assert.ok(h > 15 && h < 20, `${h}`); b.wait(4000); assert.ok(Math.abs(b.at().h - h) < .02);
  const n = b.sent.length; press('KeyW'); b.wait(1000, () => assert.ok(Math.abs(b.at().h - h) < .02)); up('KeyW'); const z = b.at().z; assert.ok(z < 196 && z > 193, `${z}`); assert.equal(b.sent.length - n, 2, '按下、放开各一次');
  press('KeyX'); b.wait(8000); console.log('树上停在', JSON.stringify(b.at())); assert.ok(b.at().h > 12); up('KeyX'); press('KeyS'); b.wait(1000); up('KeyS'); b.wait(300); // 底下是行树：停在树顶上；退回空地再降
  press('KeyX'); b.wait(8000); assert.equal(b.at().h, undefined, '落地了'); up('KeyX'); assert.ok(!b.pilot.busy());
});
test('撞墙：沿着边滑过去；按着空格就贴着墙升上去、过了墙顶接着往前；网络慢（来回 200 毫秒）也不弹回、停得住', () => {
  const b = browser({ x: 24, z: 145 }, 10); b.turn(.6); b.held.add('KeyW'); b.wait(2100); const c = b.at(); assert.ok(c.z > 129 && c.z < 132, JSON.stringify(c)); assert.ok(c.x < 13, `滑到 ${c.x}`); assert.ok(b.sent.length < 9, `${b.sent.length}`); console.log('滑墙 2 秒送', b.sent.length, '次');
  b.turn(0); b.held.add('Space'); b.wait(12000); assert.ok(b.at().h > 33 && b.at().z < 120, JSON.stringify(b.at())); b.held.clear(); b.pilot.step();
  const f = browser({ x: 24, z: 145 }, 10); f.held.add('KeyW'); f.wait(4000); assert.ok(Math.abs(f.at().x - 24) < .1 && f.at().z < 131, `正对着墙：停住，不往旁边漂 ${JSON.stringify(f.at())}`);
  const s = browser(SOUTH, 40, 'trayastrimsa', 200); s.held.add('KeyA'); s.pilot.step(); s.wait(1500); let q = s.at(), back = 0; s.held.clear(); s.pilot.step(); s.wait(1500, () => { const n = s.at(); if (n.x > q.x + .02) back = Math.max(back, n.x - q.x); q = n; }); assert.ok(back < .05, `弹回 ${back} 米`); assert.ok(Math.hypot(s.at().x - s.real().x, s.at().z - s.real().z) < .02 && s.p.dx === s.me.dx);
});
test('walk.js：在空中走去哪里都是飞过去再落下；停下 = 停在空中；途中被挡住就 fail("wall")', async () => {
  setWorld({ map: 'trayastrimsa' }); const p = { x: 0, z: 201, dx: 0, dz: 201, mt: Date.now(), fly: true, land: false, h: 60, dh: 60 }, sent = [], w = createWalker({ me: () => p, send: (m) => { sent.push(m); return true; } });
  w.to({ x: 0, z: 150 }); assert.deepEqual(sent[0], { t: 'move', fly: true, x: 0, z: 150 }); w.stop(); assert.deepEqual(sent[1], { t: 'move', fly: true });
  let why = null; w.fly([{ x: 0, z: 0 }], null, (r) => { why = r; }); const e = { x: 0, z: 200.9, h: 60, fly: true }; takeLeg(p, e, Date.now()); w.onMove(e); await sleep(120); assert.equal(why, 'wall');
});
test('样子：停着直立、往前飞前倾；影子越高越淡；镜头不钻进屋顶；在地上什么都不改', () => {
  setWorld({ map: 'trayastrimsa' }); const f = createFlights(), p = { x: 0, z: 0, dx: 0, dz: -200, mt: 0, fly: true, land: false, h: 30, dh: 30 }, spot = () => ({ id: 'a', y: 0, ground: 0, pitch: 0, roll: 0, clip: [0, 1, 0] });
  assert.equal(f.at('x', { x: 0, z: 0, dx: 1, dz: 0, mt: 0 }, 0, 0), null); const go = spot(), stay = spot(), low = spot(), none = spot();
  flySpotOf(go, f.at('a', p, 10, 0), 0); flySpotOf(stay, f.at('b', { ...p, dz: 0 }, 10, 0), 0); flySpotOf(low, { h: 3, lean: 0 }, 0); flySpotOf(none, null, 0);
  assert.equal(go.y, 30); assert.ok(go.pitch > .8 && stay.pitch < .2 && stay.shade < low.shade && low.shade < 1); assert.equal(none.y, 0); assert.equal(none.shade, undefined);
  const eye = (z, y) => openArm({ x: 24, y, z }, { x: 24, y: y + 1, z: z + 9 }, 9); assert.ok(eye(105, 12) < 4, `${eye(105, 12)}`); assert.equal(eye(105, 60), 9);
  for (const up of [0, 2, 4, 6, 8, 10, 60]) { const v = flyView(up), y = (b) => .5 + Math.tan(Math.atan2(v.dist * Math.sin(v.pitch) + b, v.dist * Math.cos(v.pitch)) - v.pitch) / Math.tan(32 / 57.3) / 2 + .075; assert.ok(y(v.aim - 1.6) > .45 && y(v.aim) < .75, `人在中间偏下 ${up}`); if (up <= 3) assert.ok(y(v.aim + up) < .9, `影子 ${up} ${y(v.aim + up)}`); assert.ok(v.pitch > .35 && v.pitch < .44 && v.dist >= 8 && v.dist <= 9); }
  assert.ok(openArm({ x: 12, y: 11.2, z: 130.5 }, { x: 15, y: 13, z: 138 }, 8.2) > 5, '身后一根宝柱：镜头不缩'); assert.ok(openArm({ x: 0, y: 5, z: 0 }, { x: 0, y: 6, z: 9 }, 9, { flySolid: [] }, (x, z) => (z > 5 ? 20 : 0), 3) < 5, '石壁也挡');
});
test('挡在镜头和人之间的东西：飞着时从头到脚都在挖开的洞里；刚离地时脚下的地面不挖', () => {
  const eye = 2.12; assert.equal(bodyDrop(0, eye), 0); for (const up of [3, 6, 60]) { const mid = eye - bodyDrop(up, eye); assert.ok(mid < .9 && 1.32 - mid < .9, `${up} ${mid}`); }
  for (let up = .3; up < 3; up += .1) assert.ok(eye - bodyDrop(up, eye) - 1.9 > -up, `${up}`);
});
test('每张能飞的图：每个到达点按空格都能起飞、升得到 4 米高；周围 20 米 95% 以上也飞得起来（灯、树、幢不挡）', () => {
  const out = {};
  for (const [k, w] of Object.entries(HEAVENS)) {
    const { room } = setup(k), up = (x, z) => { const e = room.flight({ x, z }, { x, z }, { h: topAt(x, z, w) }, w); return e ? e.h - groundAt(x, z, w) : 0; }; let n = 0, ok = 0; const bad = [];
    for (const a of [w.spawn, ...Object.values(w.arrive || {})]) {
      for (let i = 0; i < 24; i++) { const r = (a.r || 1.2) * (i % 3) / 2, x = a.x + Math.cos(i) * r, z = a.z + Math.sin(i) * r; if (walkable(x, z, w)) assert.ok(up(x, z) >= 4, `${k} 到达点 ${x.toFixed(1)}, ${z.toFixed(1)}：${up(x, z)}`); }
      for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) { const q = { x: a.x + x, z: a.z + z }; if (Math.hypot(x, z) > 20 || !walkable(q.x, q.z, w)) continue; n++; if (up(q.x, q.z) >= 4) ok++; else bad.push(`${q.x.toFixed(0)},${q.z.toFixed(0)}`); }
    }
    out[k] = `${ok}/${n}`; assert.ok(ok / n > .95, `${k} ${bad.join(' ').slice(0, 600)}`); // 剩下的是贴着城门、幢的脚站着
  }
  console.log('到达点周围 20 米飞得起来的', JSON.stringify(out));
});
test('龙宫：从海边起飞，一直按着往前，顺着宝阶进海、飞进城里，不会撞上看不见的墙；城里最高仍在海面下', () => {
  const w = HEAVENS.naga; for (const [x, z] of [[0, -14], [0, -92], [0, -200], [24, -14]]) assert.ok(Math.abs(topAt(x, z, w) + 7) < 1e-9, `${x},${z}`);
  for (const h of [4, 11.9]) { const s = browser({ x: 1.19, z: 56.07 }, h, 'naga'); s.held.add('KeyW'); s.wait(9000, () => s.pilot.step()); const c = s.at(); assert.ok(c.z < -60 && c.h < -6, `${h} ${JSON.stringify(c)}`); }
});
test('算得快：服务器查一段两百米的平飞、浏览器贴着墙找滑的方向', () => {
  const t = cpuMs(); for (let i = 0; i < 200; i++) glide({ x: i % 40 - 20, z: 205, h: 60 }, { x: 0, z: 0, h: 60 }, T); const a = (cpuMs() - t) / 200, t1 = cpuMs(); for (let i = 0; i < 100; i++) flyAhead({ x: 24, z: 130.5, h: 10 }, { x: 0, z: -1 }, 10, true, T); const b = (cpuMs() - t1) / 100;
  console.log('一段', a.toFixed(3), '毫秒；滑墙', b.toFixed(3), '毫秒'); assert.ok(a < 3 && b < 12);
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
    for (const [id, x] of [[ia, 80], [ib, 82]]) { const p = app.room.people.get(id); p.x = p.dx = x; p.z = p.dz = 209; }
    a.send({ t: 'move', h: 88, fly: true }); b.send({ t: 'move', h: 4, fly: true });
    for (const [x, id, h] of [[a, ia, 88], [a, ib, 4], [b, ia, 88], [b, ib, 4]]) { const e = await x.next((m) => m.a === 'move' && m.id === id, 'move'); assert.deepEqual([e.fly, e.h], [true, h]); }
    c = client(port, 3);
    const s = await c.next((m) => m.t === 'snapshot', 'c'); await c.next((m) => sees(m, ia), 'c 看到 a');
    const p = s.people.find((q) => q.id === ia) || c.msgs.find((m) => m.a === 'join' && m.p.id === ia).p;
    assert.equal(p.fly, true); assert.equal(p.dh, 88); assert.ok(p.h >= 0 && p.h < 88);
    a.send({ t: 'do', a: 'gassho' }); assert.equal((await a.next((m) => m.t === 'no', 'no')).reason, 'fly');
  } finally { await Promise.all([a, b, c].filter(Boolean).map((x) => x.close())); await app.stop(); }
});

test('名单外的远处：能飞的图补的是此刻的位置（和多高）', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', INTEREST_MS: '50', CROWD_MS: '0', NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', NEAR_FAR: '2', NEAR_FAR_MS: '700', NEAR_DIST_MAX: '0', NEAR_STAY_X: '0', NEAR_STAY_M: '0', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'js-fly-')), maps: { trayastrimsa: T } });
  await new Promise((r) => app.server.once('listening', r));
  const port = app.server.address().port, all = [1, 2, 3].map((n) => client(port, n));
  try {
    const [a, b, c] = all, ids = []; for (const x of all) ids.push((await x.next((m) => m.t === 'snapshot', '快照')).you);
    const put = (id, x, z) => { const p = app.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; p.mt = app.room.now(); };
    put(ids[0], 0, 201); put(ids[1], 1, 201); put(ids[2], 20, 201); await sleep(900);
    const n = a.msgs.length; c.send({ t: 'move', x: 20, z: 195, h: 30, fly: true });
    const seen = await a.next((m) => a.msgs.indexOf(m) >= n && m.a === 'join' && m.p.id === ids[2] && m.p.dz === 195, '远处的位置');
    assert.equal(seen.l, 1); assert.ok(seen.p.z <= 201.01 && seen.p.z > 194.9); assert.ok(seen.p.fly && seen.p.dh === 30 && seen.p.h <= 30);
    assert.ok(b);
  } finally { await Promise.all(all.map((x) => x.close())); await app.stop(); }
});
