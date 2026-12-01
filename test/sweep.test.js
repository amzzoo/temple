// 打扫落叶（#368）：落叶照服务器时间落回来（不计时）、并发同处只扫一次、站在旁边才行、存档接着落、地图上走得到且不挡路
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Leaves, SWEEP } from '../shared/sweep.js';
import { Room, approachPoint, findPath, nearObject, walkable } from '../shared/room.js';
import { WORLD, setWorld } from '../shared/rules.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);

test('落叶：一开始满的；扫一下少一堆；照服务器时间每 regrow 落回一堆、到上限为止；扫干净了回 clean', () => {
  const L = new Leaves({ spots: 1, cap: 3, regrowMs: 100 });
  assert.equal(L.count(0, 0), 3);
  assert.equal(L.sweep(0, 3, 1000).n, 2, '满的：从扫的那一刻起算');
  assert.equal(L.count(0, 1099), 2); assert.equal(L.count(0, 1100), 3);
  assert.equal(L.sweep(0, 2, 1050).n, 1);
  assert.equal(L.count(0, 1099), 1, '扫的时候落回来的进度接着算（1000 起算）');
  assert.equal(L.count(0, 1100), 2);
  L.sweep(0, 1, 1060);
  assert.equal(L.sweep(0, 0, 1070).reason, 'clean');
  assert.equal(L.count(0, 1000 + 300), 3, '最多落回到上限');
  assert.equal(L.count(0, 1e9), 3);
  assert.equal(L.sweep(4, 0, 0).reason, 'target');
});

test('同一处：看到的堆数不对（别人刚扫了、刚落了一堆）就回 changed、什么都不改', () => {
  const L = new Leaves({ spots: 1, cap: 3, regrowMs: 100 });
  assert.equal(L.sweep(0, 3, 0).n, 2);
  assert.equal(L.sweep(0, 3, 0).reason, 'changed', '两个人同时扫：只扫掉一堆');
  assert.equal(L.count(0, 0), 2);
  assert.equal(L.sweep(0, 2, 100).reason, 'changed', '刚落回一堆：照新的数');
});

test('存档：照原来的时间接着落；坏资料、未来的时间当作满的', () => {
  const L = new Leaves({ spots: 2, cap: 3, regrowMs: 100 });
  L.sweep(0, 3, 50); L.sweep(0, 2, 60);
  const M = new Leaves({ spots: 2, cap: 3, regrowMs: 100 });
  M.restore(JSON.parse(JSON.stringify(L.toJSON())), 160);
  assert.equal(M.count(0, 160), 2);
  M.restore([[1, 9e12], [7, 0]], 1000);
  assert.deepEqual(M.toJSON(), [[3, 0], [3, 0]]);
});

test('Room：要站在旁边、每人有冷却；扫掉一堆是给所有人的 ev；快照带 leaves；存档读回来照旧', () => {
  let now = 5_000_000;
  const room = new Room({ now: () => now });
  const { id } = room.join(tok('sweep')).person;
  assert.equal(room.act(id, 'sweep', { n: 0, s: SWEEP.cap }).reply[0].reason, 'far');
  const at = approachPoint('leaf0', room.where(id)), p = room.people.get(id);
  p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = now;
  const ev = room.act(id, 'sweep', { n: 0, s: SWEEP.cap }).events.at(-1);
  assert.equal(ev.a, 'sweep'); assert.equal(ev.by, id); assert.equal(ev.n, 0); assert.deepEqual(ev.spot, [SWEEP.cap - 1, now]);
  assert.equal(room.act(id, 'sweep', { n: 0, s: SWEEP.cap - 1 }).reply[0].reason, 'cooldown');
  assert.deepEqual(room.snapshot(id).leaves.spots[0], [SWEEP.cap - 1, now]);
  const back = new Room({ now: () => now });
  back.restore(JSON.parse(JSON.stringify(room.toJSON())));
  assert.equal(back.leaves.count(0, now), SWEEP.cap - 1);
});

test('地图：每种院落数，6 处落叶都在走得到的地上（不是障碍）、从山门走得到', () => {
  const was = WORLD;
  try {
    for (const courts of [0, 1, 2, 4, 7, 12]) {
      const w = setWorld({ courts });
      for (let i = 0; i < SWEEP.spots; i++) {
        const o = w.objects[`leaf${i}`];
        assert.ok(o && walkable(o.x, o.z) && !w.blocks[`leaf${i}`], `courts ${courts} leaf${i} 不挡路`);
        const at = approachPoint(`leaf${i}`, w.spawn);
        assert.ok(at && nearObject(`leaf${i}`, at) && findPath(w.spawn, at), `courts ${courts} leaf${i} 走得到`);
      }
    }
  } finally { setWorld({ courts: was.courts }); }
});
