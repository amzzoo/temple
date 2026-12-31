// 桑奇大塔的地图（#771）：栏里右绕、双阶梯上台再绕、三号塔都走得通；上下两条道在平面上不重叠；尺寸照 docs/sutra/places/sanchi.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANYAN, BODHI, GATE, GATES, PILLAR, RAIL, SEAT, SHADE, STAIR, STONES, STUPA, THIRD, buildSanchi, elevation, polar, railAt, stairAt } from '../shared/sanchi.js';
import { buildJeta } from '../shared/jeta.js';
import { Room, walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildSanchi(), at = (r, a) => { const [x, , z] = polar(r, a); return { x, z }; }, length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0], PI = Math.PI;
const walk = (points) => { let sum = 0; for (let i = 1; i < points.length; i++) { const path = findPath(points[i - 1], points[i], w); assert.ok(path, JSON.stringify(points[i])); let p = points[i - 1]; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } sum += length(path, points[i - 1]); } return sum; };
const west = at(22.2, -PI / 2), north = at(22.2, PI), east = at(22.2, PI / 2), foot = at(22, STAIR.a + STAIR.land + STAIR.sweep + .05), landing = at(21.8, STAIR.a), deck = [-PI / 2, PI, PI / 2].map((a) => at(19, a)), third = { x: THIRD.x, z: THIRD.z - 9.2 };

test('南门进、栏里右绕、双阶梯上台再绕、三号塔、菩提树的空座：都走得到，也走得回来', () => {
  for (const g of [west, north, east, landing, ...deck, third, { x: SEAT.x + 2, z: SEAT.z }, { x: PILLAR.x + 2, z: PILLAR.z }, ...w.stops]) { assert.ok(walkable(g.x, g.z, w), JSON.stringify(g)); walk([w.spawn, g, w.spawn]); }
});

test('地面一圈约一百四十米；台上一圈约一百二十米；走一遍两到五分钟', () => {
  const south = at(24.6, 0), ring = walk([south, west, north, east, south]); assert.ok(ring > 125 && ring < 160, String(ring));
  const upper = walk([landing, ...deck, landing]); assert.ok(upper > 105 && upper < 130, String(upper));
  const all = walk([w.spawn, { x: 0, z: 34 }, south, west, north, east, foot, landing, ...deck, landing, south, { x: THIRD.x, z: THIRD.z + 15 }, w.spawn]), s = all / 2.4; console.log(`走一遍 ${Math.round(all)} 米，${Math.round(s)} 秒`); assert.ok(s > 120 && s < 300, String(s));
});

test('上下两条道在平面上分开：台沿以内是台面，以外是地面，中间走不过去，只在双阶梯接上', () => {
  for (let a = 0; a < 2 * PI; a += .02) {
    assert.equal(elevation(...Object.values(at(19, a))), STUPA.deck); const g = at(22.2, a); if (stairAt(g.x, g.z) === null) assert.ok(elevation(g.x, g.z) < .3, String(a));
    const off = Math.abs(Math.atan2(Math.sin(a - STAIR.a), Math.cos(a - STAIR.a))); if (off > .06) assert.ok(!clearPath(at(19.2, a), at(21.4, a), w), `台沿漏了 ${a}`); assert.ok(!walkable(...Object.values(at(17, a)), w)); // 覆钵
    if (GATES.every((o) => Math.abs(Math.atan2(Math.sin(a - o.a), Math.cos(a - o.a))) > .1)) assert.ok(!clearPath(at(railAt(a) - .7, a), at(railAt(a) + .8, a), w), `石栏漏了 ${a}`);
  }
  assert.ok(clearPath(at(19.2, STAIR.a), landing, w)); assert.equal(STAIR.n, 26); assert.ok(Math.abs(STUPA.deck / STAIR.n - .18) < .01); assert.ok(Math.abs(STAIR.sweep * 21.7 / STAIR.n - .43) < .04); // 每段 25½ 级，级高约 0.18、踏面约 0.43
  let last = 0; for (let b = STAIR.land + STAIR.sweep + .02; b >= 0; b -= .002) for (const s of [1]) { const g = at(21.8, STAIR.a + s * b), y = elevation(g.x, g.z); assert.ok(y - last < .2 && y >= last - 1e-9, String(b)); last = y; } assert.equal(last, STUPA.deck);
});

test('尺寸照 Marshall、Cunningham 量的；四座门朝正南北东西；三号塔在东北约四十五米；石柱离南门约十五米', () => {
  assert.ok(Math.abs(STUPA.r * 2 - 36.6) < .6); assert.equal(STUPA.top, 16.5); assert.equal(STUPA.deck, 4.72); assert.equal(RAIL.posts, 30); assert.equal(GATE.post, .69); for (const a of [PI / 2, PI]) assert.ok(railAt(a) * 2 > 44 && railAt(a) * 2 < 48);
  assert.deepEqual(GATES.map((g) => [Math.sign(Math.round(g.x)), Math.sign(Math.round(g.z))]), [[0, 1], [-1, 0], [0, -1], [1, 0]]); assert.ok(Math.abs(STAIR.a * 180 / PI + 15) < .01);
  assert.ok(Math.abs(Math.hypot(THIRD.x, THIRD.z) - 45.7) < 1.5 && THIRD.x > 0 && THIRD.z < 0); assert.equal(THIRD.foot * 2, 15.1); assert.ok(Math.abs(PILLAR.z - GATES[0].z - 15) < 1); assert.equal(PILLAR.h, 12.8);
});

test('塔、石栏、门柱、石柱、空座、树、石不能穿过去；路处处不陡', () => {
  for (const [x, z] of [[0, 0], [GATES[0].x + GATE.half, GATES[0].z], [GATES[1].x, GATE.half], [PILLAR.x, PILLAR.z], [SEAT.x, SEAT.z], [THIRD.x, THIRD.z], [THIRD.x + THIRD.rail, THIRD.z], ...[BODHI, BANYAN, ...SHADE, ...STONES].map((p) => [p.x, p.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  for (const g of [west, landing, deck[1], third]) { let a = w.spawn, last = elevation(a.x, a.z); for (const b of findPath(w.spawn, g, w)) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .1); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, y = elevation(x, z); assert.ok(Math.abs(y - last) < .38, `${x.toFixed(1)},${z.toFixed(1)} 一步 ${(y - last).toFixed(2)}`); last = y; } a = b; } }
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 100 && Math.max(...zs) - Math.min(...zs) <= 150);
});

test('祇园门外往南的大路接过来，走到山路尽头回去；刚到时面向塔', () => {
  const J = buildJeta(), GO = J.objects.toSanchi, BACK = w.objects.toJeta, HOME = J.arrive.sanchi; assert.equal(edgeAt(GO, J), 'toSanchi'); assert.equal(edgeAt(BACK, w), 'toJeta'); assert.equal(edgeAt(HOME, J), null); assert.equal(edgeAt(w.spawn, w), null);
  assert.ok(findPath(J.spawn, GO, J) && findPath(HOME, { x: 0, z: 0 }, J) && findPath(w.spawn, BACK, w)); assert.ok(Math.abs(arrivalYaw(w.spawn, w)) < .3); assert.equal(edgeAt(J.objects.toBamboo, J), 'toBamboo');
  const room = new Room({ now: () => 1e9, maps: { jeta: J, sanchi: w } }), p = room.join('sanchiabcdefghijklmnopqr').person; Object.assign(p, { map: 'jeta', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'sanchi').from, 'jeta'); assert.ok(Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { sanchi: w, jeta: J } }), q = back.join('sanchiabcdefghijklmnopqr').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: BACK.z, dz: BACK.z }); assert.equal(back.go(q.id, 'jeta').from, 'sanchi'); assert.ok(Math.hypot(q.x - HOME.x, q.z - HOME.z) < 2);
});

test('去婆罗浮屠的路（#778）：出西塔门一直往西走到坡口；踩上去就是出口，刚回来不会又被送走，面向塔', () => {
  const GO = w.objects.toBorobudur, HOME = w.arrive.borobudur; walk([w.spawn, west, { x: -36.8, z: 0 }]); walk([HOME, west]); walk([HOME, w.objects.toJeta]);
  assert.equal(GO.to, 'borobudur'); assert.equal(edgeAt({ x: -36.8, z: 0 }, w), 'toBorobudur'); assert.equal(edgeAt(HOME, w), null); assert.equal(edgeAt({ x: -34, z: 5 }, w), null); assert.ok(Math.abs(arrivalYaw(HOME, w) + PI / 2) < .3);
});
