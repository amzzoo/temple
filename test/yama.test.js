// 夜摩天的地图：三处各成一片，云路相连，从最低的云走到最高的塔，走得到、也走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildYama, elevation, LANDS, PONDS, GROVE, PEAK, POOL, HORN, STUPA, POSTS } from '../shared/yama.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';

const w = buildYama();
const length = (a, path) => path.reduce((s, q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); a = q; return s + d; }, 0);

test('走路范围：三片云在 135 米以内，再往北是上兜率天的云路；三片云互不重叠，越往北越高', () => {
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 130 && Math.max(...zs) - Math.min(...zs) < 156 && Math.min(...w.walk.filter((p) => Math.abs(p[0] - 8) > 4).map((p) => p[1])) > -73.1);
  const { roam, peak, stupa } = LANDS;
  assert.ok(roam.z - roam.rz > peak.z + peak.rz && peak.z - peak.rz > stupa.z + stupa.rz);
  assert.ok(elevation(0, 45) < elevation(0, -4) && elevation(0, -4) < elevation(0, -54));
  for (let z = 62; z > -73; z -= .5) assert.ok(elevation(0, z - .5) - elevation(0, z) <= .25 && elevation(0, z - .5) >= elevation(0, z)); // 坡不陡、不往下
  for (let z = -73; z > -92; z -= .5) assert.ok(elevation(8, z - .5) - elevation(8, z) <= .25 && elevation(8, z - .5) >= elevation(8, z));
});

test('池边、林里、绕山一圈、塔里都走得到，也走得回来；全程在 4 分钟以内', () => {
  const goals = [[0, 40], [17.5, 47.5], [-11, 38], [3.5, 20], [3, 3], [-12, 11], [-29, -4], [-12, -20], [6, -30], [8, -38], [8, -49], [8, -56], [8, -61], [24, -56], [-8, -56], [8, -70], [8, -91]];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
      assert.ok(length(a, path) / 2.4 < 240);
    }
  }
});

test('水池、山峰、角峰、树干、塔壁、七宝柱、云边以外不能走；塔只有南边一个门', () => {
  for (const [x, z] of [...PONDS, PEAK, HORN, { x: POOL.x + 12, z: POOL.z }, { x: 20, z: 10 }, { x: 0, z: 63 }].map((p) => [p.x, p.z]).concat(GROVE, POSTS)) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(clearPath({ x: STUPA.x, z: -44 }, { x: STUPA.x, z: STUPA.z }, w));
  for (const [x, z] of [[STUPA.x + 9, STUPA.z], [STUPA.x - 9, STUPA.z], [STUPA.x, STUPA.z - 9]]) assert.ok(!clearPath({ x, z }, { x: STUPA.x, z: STUPA.z }, w));
});

test('角峰立在爱见池里、在山峰外面；和山峰一样高（经：都是五百由旬）', () => {
  const d = Math.hypot(HORN.x - POOL.x, HORN.z - POOL.z);
  assert.ok(d + HORN.r < POOL.r && d - HORN.r > PEAK.r); assert.equal(HORN.height, PEAK.height);
});

test('落脚点不在回忉利天的带子里；沿着南边走到尽头就碰到', () => {
  assert.equal(edgeAt(w.spawn, w), null); assert.ok(walkable(w.spawn.x, w.spawn.z, w)); assert.ok(w.spawn.z + w.spawn.r < 60.1);
  assert.equal(edgeAt({ x: 0, z: 60.8 }, w), 'toTrayastrimsa'); assert.ok(walkable(0, 60.8, w));
});
