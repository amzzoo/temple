// #414 第 1 步：地图几何函数接受 world 参数、Room 用自己的 world。两张地图可以同时用，互不影响；不给 world 的照旧跟着 WORLD
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, walkable, clearPath, findPath, approachPoint, nearObject } from '../shared/room.js';
import { WORLD, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);

test('几何函数照给的 world 算：两张地图同时用、快取各自一份，不给就是现在的 WORLD', () => {
  const small = buildWorld({ courts: 0 }), big = buildWorld({ courts: 7 });
  const zBig = Math.max(...big.walk.map((p) => p[1])) - 3; // 大地图山门附近：小地图根本没有这么远
  assert.ok(walkable(0, zBig, big));
  assert.ok(!walkable(0, zBig, small), '小地图没有这么长');
  // 交错呼叫：快取不会互相盖掉
  for (let k = 0; k < 3; k++) { assert.ok(findPath(big.spawn, { x: 0, z: zBig - 20 }, big)); assert.ok(findPath(small.spawn, small.objects.burner, small) || approachPoint('burner', small.spawn, small)); }
  const pb = approachPoint('burner', big.spawn, big), ps = approachPoint('burner', small.spawn, small);
  assert.ok(nearObject('burner', pb, big) && nearObject('burner', ps, small));
  assert.ok(!nearObject('burner', pb, small) || big.objects.burner.z === small.objects.burner.z, '物件位置照各自的地图');
  assert.ok(clearPath(big.spawn, { x: big.spawn.x, z: big.spawn.z - 2 }, big));
  // 不给 world：跟着 setWorld
  const was = WORLD.courts;
  try {
    setWorld({ courts: 7 }); assert.ok(walkable(0, zBig));
    setWorld({ courts: 0 }); assert.ok(!walkable(0, zBig));
  } finally { setWorld({ courts: was }); }
});

test('两个 Room 各用各的地图：入寺的位置、走路的检查照自己的 world；不给 world 的 Room 跟着 WORLD', () => {
  const small = buildWorld({ courts: 0 }), big = buildWorld({ courts: 7 });
  const now = 1_000_000, a = new Room({ now: () => now, world: small }), b = new Room({ now: () => now, world: big });
  assert.equal(a.world, small); assert.equal(b.world, big);
  const pa = a.join(tok('wa')).person, pb = b.join(tok('wb')).person;
  assert.ok(Math.abs(pa.z - small.spawn.z) < 2 && Math.abs(pb.z - big.spawn.z) < 2, '各自在自己的山门');
  // 往大地图才有的地方走：大的那间可以，小的那间不行
  const far = { x: big.spawn.x, z: big.spawn.z - 6 };
  if (!walkable(far.x, far.z, small)) assert.equal(a.move(pa.id, far.x, far.z).reply[0]?.reason, 'blocked');
  assert.deepEqual(b.move(pb.id, far.x, far.z).reply, []);
  // 不给 world：照旧是现在的 WORLD
  assert.equal(new Room({ now: () => now }).world, WORLD);
});
