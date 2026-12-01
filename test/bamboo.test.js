// 竹林精舍的地图（#414）：到达点能站；回那烂陀寺的入口、池边、亭子里都从到达点走得到；竹丛不挡住小径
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

test('从到达点走得到：回那烂陀寺的入口、池边、亭子里、竹林四角的小径', () => {
  const at = approachPoint('toNalanda', w.spawn, w);
  assert.ok(at && nearObject('toNalanda', at, w) && findPath(w.spawn, at, w), '回那烂陀寺的入口');
  for (const [name, p] of [['池边', { x: -14, z: 3 }], ['亭子里', { x: 15, z: -2 }], ['东北', { x: 18, z: -18 }], ['西北', { x: -18, z: -18 }]]) {
    assert.ok(walkable(p.x, p.z, w), `${name} 能站`);
    assert.ok(findPath(w.spawn, p, w), `${name} 走得到`);
  }
  assert.ok(!walkable(-14, -2, w), '池里不能走');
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
