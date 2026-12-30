// 忉利天的地图（#672）：方位照长阿含经卷二十，处处走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrayastrimsa, elevation, GARDENS, PALACE, HALL, POOL, TREE, STAIRS, CITY } from '../shared/trayastrimsa.js';
import { walkable, clearPath, findPath } from '../shared/room.js';

const w = buildTrayastrimsa();

test('方位照经文：宫在堂北；东麤涩、南画乐、西杂、北大喜；池在东园南园之间，树在西园北园之间', () => {
  assert.ok(PALACE.z < HALL.z && Math.abs(PALACE.z) < CITY.half);
  const g = GARDENS;
  assert.ok(g.east.x > 0 && g.south.z > 0 && g.west.x < 0 && g.north.z < 0);
  assert.ok(POOL.x > 0 && POOL.z > 0); assert.ok(TREE.x < 0 && TREE.z < 0);
  for (const x of Object.values(g)) assert.equal(x.stones.length, 2);
});

test('堂、宫前、四园、池边、树下、龙宫前、三道宝阶都走得到，也走得回来', () => {
  const goals = [[4, 0], [0, -19], [64, 0], [0, 64], [-64, 0], [0, -64], [62, 51], [-62, -57], [62, -52], ...STAIRS.lanes.map((l) => [STAIRS.x1 - 1, l.z])];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
    }
  }
});

test('城墙只能从四个门进出；中柱、池水、树干、宝阶之间的栏杆不能走', () => {
  assert.ok(!clearPath({ x: 20, z: 50 }, { x: 20, z: 30 }, w));
  for (const [x, z] of [[0, 45], [0, -45], [45, 0], [-45, 0]]) assert.ok(clearPath({ x, z }, { x: x * 0.8, z: z * 0.8 }, w));
  for (const [x, z] of [[0, 0], [POOL.x, POOL.z], [TREE.x, TREE.z], [95, 24], [95, 30], [109, 27]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
});

test('宝阶往东一路往下，别处是平的；往下走时琉璃在右（南）、玛瑙在左（北）', () => {
  assert.equal(elevation(0), 0); assert.equal(elevation(STAIRS.x0), 0); assert.equal(elevation(STAIRS.x1), -STAIRS.drop);
  const [l, m, r] = STAIRS.lanes; assert.ok(l.z < m.z && m.z < r.z);
  assert.deepEqual([l.stone, m.stone, r.stone], ['玛瑙', '阎浮檀金', '琉璃']);
});
