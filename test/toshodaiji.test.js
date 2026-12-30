// 唐招提寺的地图（#777）：南大门 → 中门 → 前院 → 金堂 → 讲堂 → 东边 → 西边，走得通；尺寸照 docs/sutra/places/toshodaiji.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHI, KONDO, XS, ZS, KODO, CHUMON, NANDAIMON, CORRIDOR, PAGODA, KURA, KAIDAN, SIX, SEAT, PINES, HAGI, buildToshodaiji, elevation } from '../shared/toshodaiji.js';
import { buildMountain, SAIL, SPIT, elevation as shore } from '../shared/land.js';
import { Room, walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildToshodaiji(), M = buildMountain(), P = (x, z) => ({ x, z }), via = { outside: P(0, 90), gate: P(0, 50), court: P(0, 30), porch: P(-9, 5.7), hall: P(0, 2.4), behind: P(9.6, -3), back: P(0, -8.6), lecture: P(0, -42.4), stores: P(76, -15), pagoda: P(55, 18), platform: P(-52, 5), seat: P(-27, -44) };
const walk = (points) => { let sum = 0; for (let i = 1; i < points.length; i++) { const path = findPath(points[i - 1], points[i], w); assert.ok(path, JSON.stringify(points[i])); let p = points[i - 1]; for (const q of path) { assert.ok(clearPath(p, q, w)); sum += Math.hypot(q.x - p.x, q.z - p.z); p = q; } } return sum; };

test('南大门、中门、前院、金堂里、讲堂里、藏、塔、戒坛都走得到，也走得回来；走一遍三到六分钟', () => {
  for (const g of [...Object.values(via), ...w.stops]) { assert.ok(walkable(g.x, g.z, w), JSON.stringify(g)); walk([w.spawn, g, w.spawn]); }
  const s = walk([w.spawn, ...Object.values(via), w.spawn]) / 2.4; console.log(`走一遍 ${Math.round(s)} 秒`); assert.ok(s > 180 && s < 360, String(s));
  assert.ok(clearPath(via.court, P(0, 11), w)); assert.ok(clearPath(P(0, 5.7), via.hall, w)); assert.ok(clearPath(P(0, -5.6), P(0, -36), w)); // 前廊、门、后门都是直的
});

test('尺寸照天平尺：金堂七间，正中最宽、往两边递减，前面一间敞开八根柱；讲堂九间等宽', () => {
  assert.ok(Math.abs(XS[7] - XS[0] - 27.87) < .02 && Math.abs(ZS[4] - ZS[0] - 14.53) < .02); assert.equal(XS.length, 8); const bay = KONDO.bays; assert.ok(bay[3] > bay[2] && bay[2] > bay[1] && bay[1] > bay[0]); assert.ok(Math.abs(ZS[4] - ZS[3] - 11 * CHI) < 1e-9);
  assert.equal(KODO.bays.length, 9); assert.ok(Math.abs(KODO.hw * 2 - 34.7) < .05); assert.ok(KODO.z < 0 && PAGODA.x > 40 && KURA.every((k) => k.x > PAGODA.x) && KAIDAN.x < -40); assert.ok(KURA[1].z < KURA[0].z && KURA[1].hx > KURA[0].hx); // 宝藏在北，大一号
  for (const g of [CHUMON, NANDAIMON]) assert.equal(g.bays.length, 5);
  assert.equal(SIX.length, 6); assert.ok(SIX.every((s, i) => !i || s.z < SIX[i - 1].z) && SIX[5].z - .8 > CHUMON.z + CHUMON.hd + CHUMON.out + CHUMON.n * CHUMON.tread); assert.ok(SEAT.x < -KODO.hw);
});

test('前院是空的：回廊、中门、金堂中间没有一样东西', () => {
  const x = CORRIDOR.x - CORRIDOR.aisle - .7, z1 = 44; for (let a = -x; a <= x; a += .7) for (let b = 13; b <= z1; b += .7) { assert.ok(walkable(a, b, w), `${a},${b}`); assert.equal(elevation(a, b) < .31, true); }
  for (const o of [...PINES, ...HAGI]) assert.ok(Math.abs(o.x) > CORRIDOR.x + 5 || o.z > CORRIDOR.z1 + 6 || o.z < -20, JSON.stringify(o));
});

test('墙、柱、坛、塔、藏不能穿；回廊的墙从外面进不来；路处处不陡', () => {
  for (const [x, z] of [[XS[0], ZS[4]], [0, -2.5], [KONDO.hw, 0], [PAGODA.x, PAGODA.z], [KAIDAN.x, KAIDAN.z], [SEAT.x, SEAT.z], ...KURA.map((k) => [k.x, k.z]), ...PINES.map((p) => [p.x, p.z]), [0, KODO.z - 2]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  for (const s of [-1, 1]) for (let z = 10; z < 45; z += 1.3) assert.ok(!clearPath(P(s * 28, z), P(s * 39, z), w), String(z));
  for (const g of Object.values(via)) { let a = w.spawn, last = elevation(a.x, a.z); for (const b of findPath(w.spawn, g, w)) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .1); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, y = elevation(x, z); assert.ok(Math.abs(y - last) < .2, `${x.toFixed(1)},${z.toFixed(1)} 一步 ${(y - last).toFixed(2)}`); last = y; } a = b; } }
});

test('山水寺院佛塔正南的湖岸接过来，走出南边的路就回去；刚到时面向南大门', () => {
  const GO = M.objects.toToshodaiji, BACK = w.objects.toMountain, HOME = M.arrive.toshodaiji; assert.equal(edgeAt(GO, M), 'toToshodaiji'); assert.equal(edgeAt(BACK, w), 'toMountain'); assert.equal(edgeAt(HOME, M), null); assert.equal(edgeAt(w.spawn, w), null); assert.deepEqual(w.spawn, w.arrive.mountain);
  assert.ok(findPath(M.spawn, GO, M) && findPath(HOME, M.spawn, M) && findPath(w.spawn, BACK, w)); assert.ok(Math.abs(arrivalYaw(w.spawn, w)) < .3); let last = shore(SAIL.x, 21); for (let z = 21; z <= SAIL.z1; z += .1) { const y = shore(SAIL.x, z); assert.ok(Math.abs(y - last) < .06); last = y; } assert.ok(Math.abs(SAIL.x - SPIT.x) > 8);
  const room = new Room({ now: () => 1e9, maps: { mountain: M, toshodaiji: w } }), p = room.join('toshodaijiabcdefghijklmno').person; Object.assign(p, { map: 'mountain', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'toshodaiji').from, 'mountain'); assert.ok(Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) < 3);
  Object.assign(p, { x: BACK.x, dx: BACK.x, z: BACK.z, dz: BACK.z }); const back = new Room({ now: () => 2e9, maps: { toshodaiji: w, mountain: M } }), q = back.join('toshodaijiabcdefghijklmno').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: BACK.z, dz: BACK.z }); assert.equal(back.go(q.id, 'mountain').from, 'toshodaiji'); assert.ok(Math.hypot(q.x - HOME.x, q.z - HOME.z) < 2);
});
