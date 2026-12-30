// 桑耶寺的地图：照须弥山的世界布置；大殿里的转经廊、四洲、四塔都走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSamye, elevation, GATE, FORE, UTSE, PORCH_POSTS, POSTS, SEAT, LANDS, ISLES, SUNMOON, STUPAS, PILLAR, TREES, RING } from '../shared/samye.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';

const w = buildSamye(), length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];
const near = (p, r) => { const a = Math.atan2(p.z, p.x); return [p.x - Math.cos(a) * r, p.z - Math.sin(a) * r]; }; // 朝大殿的那一边

test('东门、大殿的廊、经堂、佛堂、四洲八洲、日月、四塔、石碑都走得到，也走得回来', () => {
  const goals = [[GATE.x, 0], [13.8, 0], [13.8, -13.8], [-13.8, -13.8], [-13.8, 13.8], [13.8, 13.8], [6, 0], [-2.6, 0], ...LANDS.map((p) => near(p, 8.4)), ...ISLES.map((p) => near(p, 6.2)), ...SUNMOON.map((p) => near(p, -6)), ...STUPAS.map((p) => near(p, 9.6)), [PILLAR.x + 2, PILLAR.z], [0, 58.5], [0, -58.5], [-58.5, 0]];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, `${x},${z}`); assert.ok(length(path, a) / 2.4 < 90, `${x},${z}`); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } }
  }
});

test('在廊里右绕一圈，再绕四座塔回到东门：两到四分钟', () => {
  const tour = [[13.8, 0], [13.8, 13.8], [-13.8, 13.8], [-13.8, -13.8], [13.8, -13.8], [13.8, 0], [6, 0], [26, 0], [38, 22], [22, 38], [-38, 22], [-38, -22], [38, -22], [GATE.x, 0]].map(([x, z]) => ({ x, z }));
  let at = w.spawn, sum = 0; for (const p of tour) { const path = findPath(at, p, w); assert.ok(path, JSON.stringify(p)); sum += length(path, at); at = p; }
  const s = sum / 2.4; console.log(`走一遍 ${Math.round(sum)} 米，${Math.round(s)} 秒`); assert.ok(s > 120 && s < 240, String(s));
});

test('墙、柱、座、塔、树不能穿过去；圆墙只有东门能走', () => {
  for (const [x, z] of [[16.5, 5], [12, -6], [0, 16.5], [.5, 6], [SEAT.x, 0], ...[...PORCH_POSTS, ...POSTS, ...LANDS, ...ISLES, ...SUNMOON, ...STUPAS, PILLAR, ...TREES].map((p) => [p.x, p.z]), [0, RING + .5], [0, -RING - .5], [-RING - .5, 0], [65, 5]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(clearPath({ x: 86, z: 0 }, { x: 53, z: 0 }, w));
});

test('照须弥山的世界：四方各一洲、每洲旁边两小洲、日月在大殿两边、四塔在大殿的四角；从台阶走上去不陡', () => {
  assert.deepEqual(LANDS.map((p) => p.key), ['east', 'south', 'west', 'north']); assert.equal(LANDS.length + ISLES.length, 12);
  for (const p of LANDS) assert.equal(ISLES.filter((q) => q.of === p.key && Math.hypot(q.x - p.x, q.z - p.z) < 17).length, 2);
  assert.deepEqual(STUPAS.map((p) => [p.key, Math.sign(p.x), Math.sign(p.z)]), [['white', 1, 1], ['red', -1, 1], ['black', -1, -1], ['green', 1, -1]]);
  let last = 0; for (let x = 26; x > 5; x -= .1) { const y = elevation(x, 0); assert.ok(Math.abs(y - last) < .06, String(x)); last = y; } assert.equal(last, UTSE.floor);
  assert.equal(edgeAt({ x: FORE.x1 - .8, z: 6 }, w), 'toMountain'); assert.equal(edgeAt(w.arrive.mountain, w), null);
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 153 && Math.max(...zs) - Math.min(...zs) <= 150);
});
