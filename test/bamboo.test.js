// 竹林精舍的地图（#414，#511 照 V6 原型）：到达点能站；回那烂陀寺的入口、池边、亭子里、禅修场、佛像亭都从到达点走得到
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBamboo, BAMBOO_ID } from '../shared/bamboo.js';
import { walkable, findPath, approachPoint, nearObject } from '../shared/room.js';

const w = buildBamboo();

test('竹林精舍：格式和那烂陀寺的地图一样；到达点能站', () => {
  assert.equal(w.map, BAMBOO_ID);
  for (const k of ['walk', 'spawn', 'objects', 'blocks', 'regions', 'zones']) assert.ok(w[k], k);
  assert.ok(walkable(w.spawn.x, w.spawn.z, w), '到达点能站');
});

test('从到达点走得到：回那烂陀寺的入口、池边的小径、两座亭里、禅修场、佛像亭前、山门外', () => {
  const at = approachPoint('toNalanda', w.spawn, w);
  assert.ok(at && nearObject('toNalanda', at, w) && findPath(w.spawn, at, w), '回那烂陀寺的入口');
  for (const [name, p] of [['西池边的小径', { x: -3, z: 13 }], ['东池边的小径', { x: 3, z: 20 }], ['西亭里', { x: -13, z: -1 }], ['东亭里', { x: 13, z: -1 }], ['禅修场东北', { x: 18, z: -40 }], ['禅修场西南', { x: -18, z: -14 }], ['佛像亭前', { x: 0, z: -45 }], ['山门外', { x: 0, z: 48 }]]) {
    assert.ok(walkable(p.x, p.z, w), `${name} 能站`);
    assert.ok(findPath(w.spawn, p, w), `${name} 走得到`);
  }
  for (const [x, z] of [[-13, 13], [13, 13]]) assert.ok(!walkable(x, z, w), '池里不能走');
  assert.ok(!walkable(0, -48, w), '佛像那里不能走');
  assert.ok(!walkable(2.7, 44, w) && walkable(0, 44, w), '门柱挡着，门洞能走');
});

test('setWorld({ map: bamboo })：浏览器换地图时 WORLD 换成竹林；其他照旧是那烂陀寺（#414）', async () => {
  const { setWorld, WORLD } = await import('../shared/rules.js');
  const was = WORLD.courts;
  try {
    const b = setWorld({ map: BAMBOO_ID });
    assert.equal(b.map, BAMBOO_ID); assert.ok(b.objects.toNalanda);
    const n = setWorld({ courts: 4 });
    assert.notEqual(n.map, BAMBOO_ID); assert.equal(n.courts, 4);
  } finally { setWorld({ courts: was }); }
});

test('布局照 V6 原型（#511）：地面约 108×118 米，可走的范围比首版的 60×60 大得多；禅修场站得下几百人', () => {
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]);
  assert.ok(Math.max(...xs) - Math.min(...xs) >= 40 && Math.max(...zs) - Math.min(...zs) >= 100, '可走范围');
  const a = w.zones.assembly;
  assert.ok((a.x1 - a.x0) * (a.z1 - a.z0) >= 1500, '禅修场的面积');
  for (let x = a.x0 + 1; x < a.x1; x += 4) for (let z = a.z0 + 1; z < a.z1; z += 4) assert.ok(walkable(x, z, w), `禅修场 ${x},${z} 开阔能站`);
  assert.ok(w.spawn.z > a.z1 && w.zones.shrine.z1 <= a.z0 + 1, '南边进来，最北是佛像亭');
});
