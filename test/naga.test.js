// 龙宫的地图：照海龙王经卷三，三道宝阶从海边下到海底的大殿；处处走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNaga, elevation, SEA, FLOOR, STAIRS, REST, HALL, THRONE, CORAL, PEARLS, SIDES, CITY, TREE, SHORE, ROWS } from '../shared/naga.js';
import { walkable, clearPath, findPath } from '../shared/room.js';

const w = buildNaga();
const length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];

test('三道宝阶、半路的平台、大殿、师子座前、两处景、侧殿、殿后都走得到，也走得回来；走到殿里不到两分钟', () => {
  const goals = [...STAIRS.lanes.flatMap((l) => [[l.x, 35], [l.x, 0]]), [REST.half - .5, 17], [0, -45], [0, THRONE.z + THRONE.hd + 1], [9.05, -51], [-13.6, -51], [CORAL.x, CORAL.z + 6], [PEARLS.x, PEARLS.z + 6], ...SIDES.map((s) => [s.x, s.z + 6]), [0, -66], [0, 63]];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`); assert.ok(length(path, a) / 2.4 < 120);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
    }
  }
});

test('栏楯、柱、座、珊瑚、树不能穿过去；阶两边走不出去', () => {
  for (const [x, z] of [[2.95, 35], [-2.95, 0], [15, -41], [0, THRONE.z], [CORAL.x, CORAL.z], [PEARLS.x, PEARLS.z], [TREE.x, TREE.z], [8, 35], [-9, 0], [CITY.half + 1, -40], ...ROWS.map((r) => [r.x, r.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(!clearPath({ x: 0, z: -66 }, { x: 0, z: -50 }, w)); assert.ok(!clearPath({ x: 20, z: -50 }, { x: 13.6, z: -50 }, w)); // 只能从正面的阶上殿
});

test('一路往下：海边在海面以上，半路的平台和海底在海面以下；大殿的台基高出海底', () => {
  assert.equal(elevation(0, w.spawn.z), 0); assert.ok(SEA < 0 && REST.y < SEA - 5);
  let last = 0; for (let z = SHORE.z1; z >= STAIRS.z1; z -= .25) { const y = elevation(0, z); assert.ok(y <= last + 1e-9 && last - y < .15); last = y; }
  assert.equal(elevation(0, -20), FLOOR); assert.equal(elevation(0, HALL.z), FLOOR + HALL.rise); assert.equal(elevation(30, HALL.z), FLOOR);
});

test('左右照往下走的方向：中间金、右边（东）银、左边（西）琉璃；中间一道最宽', () => {
  const [l, m, r] = STAIRS.lanes; assert.ok(l.x < m.x && m.x < r.x && m.half > l.half);
  assert.deepEqual([l.stone, m.stone, r.stone], ['琉璃', '金', '银']);
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 134 && Math.max(...zs) - Math.min(...zs) <= 134);
});
