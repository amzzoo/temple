// 须弥山的地图（#668）：阶道比例照经文，一路走得上去，高度没有断开
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSumeru, elevation, STAGES, PALACES, PALACE_HALF, PALACE } from '../shared/sumeru.js';
import { walkable, clearPath, findPath, flyRoute } from '../shared/room.js';

const w = buildSumeru(), stage = (k) => STAGES.find((s) => s.key === k);

test('三级阶道的宽是 60 : 40 : 20（长阿含经卷十八）', () => {
  const [a, b, c] = ['lower', 'middle', 'upper'].map((k) => stage(k).half);
  assert.equal(a / c, 3); assert.equal(b / c, 2);
});

test('各段首尾相接，高度连续，只升不降', () => {
  for (let i = 1; i < STAGES.length; i++) {
    assert.equal(STAGES[i].z0, STAGES[i - 1].z1); assert.equal(STAGES[i].y0, STAGES[i - 1].y1);
  }
  let last = 0;
  for (let z = 35; z >= -500; z -= 0.25) { const y = elevation(z < stage('kings').z0 && z > stage('kings').z1 ? 25 : 0, z); assert.ok(y >= last - 1e-9 && y - last < 0.2, `z=${z}`); last = y; }
  assert.equal(last, stage('summit').y1); assert.equal(stage('kings').y0 * 2, last, '四天王天在山高的一半（长阿含经卷十八）');
});

test('从到达点走得到每一段和四座宫殿前，也走得回来；每一段路都过得了服务器的检查', () => {
  assert.ok(walkable(w.spawn.x, w.spawn.z, w));
  const goals = STAGES.map((s) => ({ x: s.half - 1, z: (s.z0 + s.z1) / 2 }));
  for (const p of Object.values(PALACES)) goals.push({ x: p.x, z: p.z + PALACE_HALF + 1 });
  for (const g of goals) {
    assert.ok(walkable(g.x, g.z, w), JSON.stringify(g));
    for (const [from, to] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(from, to, w); assert.ok(path, JSON.stringify(g));
      let at = from; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
    }
  }
});

test('走完全程不超过四分钟；四座宫殿里走得进去，四面都有门', () => {
  let at = w.spawn, far = 0; for (const q of findPath(w.spawn, w.stops[0], w)) { far += Math.hypot(q.x - at.x, q.z - at.z); at = q; }
  assert.ok(far / 2.4 < 240, `${(far / 2.4).toFixed(0)} 秒`);
  for (const p of Object.values(PALACES)) for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const door = { x: p.x + a * (PALACE.dais + 1), z: p.z + b * (PALACE.dais + 1) };
    assert.ok(findPath(w.spawn, door, w), JSON.stringify(door)); assert.equal(elevation(door.x, door.z), 60 + PALACE.floor);
  }
});

test('可以飞：活动范围是凸的，走得到的地方都在里面，沿着正中任何两处都飞得到；斜着穿过石壁不行', () => {
  const poly = w.flyBounds, n = poly.length, turn = poly.map((p, i) => { const q = poly[(i + 1) % n], r = poly[(i + 2) % n]; return Math.sign((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])); });
  assert.equal(w.fly, true); assert.equal(new Set(turn).size, 1);
  const spots = STAGES.flatMap((s) => [-1, 1].map((k) => ({ x: k * (s.half - .5), z: (s.z0 + s.z1) / 2 })));
  const axis = spots.filter((p) => p.x > 0).map((p) => ({ x: 0, z: p.z })); for (const a of axis) for (const b of axis) assert.ok(flyRoute(a, b, w), JSON.stringify([a, b]));
  for (const a of spots) assert.ok(flyRoute(a, { x: 0, z: a.z }, w) && flyRoute({ x: 0, z: a.z }, a, w), JSON.stringify(a)); // 每一层的边上都起得来、落得下
  assert.equal(flyRoute(spots[0], { x: -59.5, z: -256 }, w), null);
});

test('阶道外面、莲座上不能走；四座宫殿在各自的方位', () => {
  assert.ok(!walkable(stage('upper').half + 1, -180, w)); assert.ok(!walkable(0, 41, w)); assert.ok(!walkable(0, -497, w));
  for (const p of Object.values(PALACES)) assert.ok(!walkable(p.x, p.z, w));
  const { east, south, west, north } = PALACES;
  assert.ok(east.x > 0 && west.x < 0 && north.z < east.z && south.z > east.z);
});
