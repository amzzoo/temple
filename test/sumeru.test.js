// 须弥山的地图（#668）：阶道比例照经文，一路走得上去，高度没有断开
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSumeru, elevation, STAGES, PALACES, PALACE_HALF } from '../shared/sumeru.js';
import { walkable, clearPath, findPath } from '../shared/room.js';

const w = buildSumeru(), stage = (k) => STAGES.find((s) => s.key === k);

test('三级阶道的宽是 60 : 40 : 20（长阿含经卷十八）', () => {
  const [a, b, c] = ['lower', 'middle', 'upper'].map((k) => stage(k).half);
  assert.equal(a / c, 3); assert.equal(b / c, 2);
});

test('各段首尾相接，高度连续，只升不降', () => {
  for (let i = 1; i < STAGES.length; i++) {
    assert.equal(STAGES[i].z0, STAGES[i - 1].z1); assert.equal(STAGES[i].y0, STAGES[i - 1].y1);
  }
  let last = -Infinity;
  for (let z = 35; z >= -140; z -= 0.25) { const y = elevation(0, z); assert.ok(y >= last - 1e-9 && y - Math.max(last, 0) < 0.2, `z=${z}`); last = y; }
  assert.equal(last, stage('summit').y1);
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

test('阶道外面、宫殿里面不能走；四座宫殿在各自的方位', () => {
  assert.ok(!walkable(stage('upper').half + 1, -54, w)); assert.ok(!walkable(0, 31, w)); assert.ok(!walkable(0, -133, w));
  for (const p of Object.values(PALACES)) assert.ok(!walkable(p.x, p.z, w));
  const { east, south, west, north } = PALACES;
  assert.ok(east.x > 0 && west.x < 0 && north.z < east.z && south.z > east.z);
});
