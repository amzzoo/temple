// 祇树给孤独园的地图：门朝东、香室在中央；律里列的房舍都走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildJeta, elevation, PARK, GATE, MOAT, FORE, BODHI, GANDHA, KOSAMBA, MANGO, HALL, SEAT, DINING, KITCHEN, LATRINE, POND, BATH, WELL, WALKWAY, PATH, GOLD, TOWERS, HUTS, TREES } from '../shared/jeta.js';
import { walkable, clearPath, findPath } from '../shared/room.js';

const w = buildJeta();
const length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];

test('门、香室的廊、讲堂、食堂、水池、浴室、井屋、两处经行、僧房、布金的地方都走得到，也走得回来', () => {
  const goals = [[GATE.x, 0], [-14.8, 0], [HALL.x, HALL.z], [HALL.x + 7, HALL.z - 2], [DINING.x, DINING.z], [POND.x, POND.z - POND.hd - 1], [BATH.x - 4.4, BATH.z], [WELL.x - 1.55, WELL.z], [WALKWAY.x, WALKWAY.z], [PATH.x0 + 1, PATH.z], [GOLD.x, GOLD.z], [BODHI.x - 3, BODHI.z], [KOSAMBA.x + 4, KOSAMBA.z], [MANGO.x, MANGO.z + 3], [KITCHEN.x, KITCHEN.z + 4], [LATRINE.x, LATRINE.z + 3], ...TOWERS.map((p) => [p.x + 4.6, p.z]), ...HUTS.map((p) => [p.x, p.z + 3])];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`); assert.ok(length(path, a) / 2.4 < 90, `${x},${z}`);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
    }
  }
});

test('堑只能从桥上过；墙、内室、佛座、水池、树不能穿过去', () => {
  for (const [x, z] of [[44, 4], [44, -4], [PARK.x1 + 1, 10], [GANDHA.x, 0], [SEAT.x, SEAT.z], [POND.x, POND.z], [BODHI.x, BODHI.z], ...TREES.map((t) => [t.x, t.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(clearPath({ x: FORE.x0 + 1, z: 0 }, { x: PARK.x1 - 1, z: 0 }, w)); assert.ok(MOAT.x0 > GATE.x && MOAT.x1 < FORE.x0);
});

test('高低：台基、讲堂、食堂、悬经行处高出地面，走上去每一步都不陡', () => {
  assert.equal(elevation(GANDHA.x, 0), GANDHA.rise); assert.equal(elevation(HALL.x, HALL.z), HALL.rise); assert.equal(elevation(WALKWAY.x, WALKWAY.z), WALKWAY.rise); assert.equal(elevation(0, 0), 0);
  const run = (points) => { let last = elevation(...points[0]); for (const p of points) { const y = elevation(...p); assert.ok(Math.abs(y - last) < .06, String(p)); last = y; } };
  const line = (f, a, b) => Array.from({ length: Math.round(Math.abs(b - a) / .1) + 1 }, (_, i) => f(a + Math.sign(b - a) * i * .1));
  run(line((x) => [x, 0], 0, -15)); run(line((z) => [HALL.x, z], -10, -26)); run(line((z) => [DINING.x, z], -25, -37)); run(line((x) => [x, WALKWAY.z], -40, 0));
});

test('照律：浴室在边上，不在屋前；阶道两边花树、果树、叶树都有；大小在上限以内', () => {
  assert.ok(PARK.x1 - BATH.x < 8); const line = TREES.filter((t) => t.avenue); assert.equal(line.length, 10); assert.equal(new Set(line.map((t) => t.kind)).size, 3); assert.ok(TREES.length > 40);
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 134 && Math.max(...zs) - Math.min(...zs) <= 134);
});
