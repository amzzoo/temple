import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Interest } from '../server/interest.js';
import { NEAR } from '../shared/rules.js';

let seed = 3;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const crowd = (n, w = 28, h = 30) => { const m = new Map(); for (let i = 0; i < n; i++) m.set('p' + i, { x: -w / 2 + R() * w, z: -9 + R() * h }); return m; };
const brute = (pos, v, n) => [...pos].filter(([id]) => id !== v).map(([id, p]) => ({ id, d: Math.hypot(p.x - pos.get(v).x, p.z - pos.get(v).z) })).sort((a, b) => a.d - b.d).slice(0, n).map((c) => c.id);

test('兴趣范围：每人看到的正好是离自己最近的 k 人（和逐一比较的结果一样）', () => {
  const pos = crowd(500);
  const it = new Interest({ k: NEAR.k, exit: NEAR.exit, cell: NEAR.cell });
  it.index(pos);
  const viewers = [...pos.keys()];
  it.update(viewers);
  for (const v of viewers.slice(0, 80)) {
    const got = it.visible(v);
    assert.equal(got.size, NEAR.k);
    assert.deepEqual([...got].sort(), brute(pos, v, NEAR.k).sort(), v);
    assert.ok(!got.has(v), '名单里不含自己');
  }
  // 反向索引一致：A 看得到 B ⇔ B 的观看者里有 A
  for (const v of viewers) for (const id of it.visible(v)) assert.ok(it.audience(id).has(v));
});

test('用网格索引：算距离的次数远少于两两比较', () => {
  const pos = crowd(2000, 80, 80);
  const it = new Interest({ k: 60, exit: 70, cell: 2 });
  it.index(pos);
  it.update([...pos.keys()]);
  const pairs = pos.size * (pos.size - 1);
  assert.ok(it.stats.checked < pairs / 10, `算了 ${it.stats.checked} 次距离，两两比较是 ${pairs} 次`);
});

test('迟滞：前 k 名才加入，掉出前 exit 名才移除；变化以 enter / exit 返回', () => {
  // 观看者在原点，其他人排成一条线：第 i 个人在 i 米处
  const line = (shift = 0) => { const m = new Map([['me', { x: 0, z: 0 }]]); for (let i = 1; i <= 20; i++) m.set('p' + i, { x: i + (i === 7 ? shift : 0), z: 0 }); return m; };
  const it = new Interest({ k: 5, exit: 8, cell: 2 });
  it.index(line());
  let d = it.update(['me']);
  assert.deepEqual(d[0].enter.sort(), ['p1', 'p2', 'p3', 'p4', 'p5']);
  // p5 被挤到第 7 名（还在前 8 名）：留下
  const m = line(); m.set('p5', { x: 6.5, z: 0 }); m.set('p6', { x: 4.5, z: 0 }); m.set('p7', { x: 4.6, z: 0 });
  it.index(m); d = it.update(['me']);
  assert.ok(it.visible('me').has('p5'), '第 7 名还在 exit 以内，不移除');
  assert.deepEqual(d[0].enter, ['p6']); // 第 5 名加入
  assert.ok(!it.visible('me').has('p7'), '第 6 名原来不在名单里，没进前 k 名就不加入');
  // p5 走到第 9 名以外：移除
  m.set('p5', { x: 30, z: 0 }); it.index(m); d = it.update(['me']);
  assert.deepEqual(d[0].exit, ['p5']);
  // 没有变化就不返回
  assert.deepEqual(it.update(['me']), []);
});

test('鞠躬的人一定看得到：force 立刻加入并保留到期；离开寺就从所有名单拿掉', () => {
  const pos = new Map([['a', { x: 0, z: 0 }], ['b', { x: 1, z: 0 }], ['far', { x: 20, z: 0 }]]);
  const it = new Interest({ k: 1, exit: 1, cell: 2 });
  it.index(pos); it.update(['a', 'b', 'far']);
  assert.ok(!it.sees('a', 'far'));
  assert.equal(it.force('a', 'far', 1000), true);
  assert.equal(it.force('a', 'far', 1000), false); // 已经看得到
  assert.ok(it.sees('a', 'far') && it.audience('far').has('a'));
  it.update(['a'], 500); assert.ok(it.sees('a', 'far'), '还没到期');
  it.update(['a'], 1500); assert.ok(!it.sees('a', 'far'), '到期后按距离');
  assert.deepEqual(it.forget('b').sort(), ['a', 'far']);
  assert.ok(!it.sees('a', 'b') && !it.audience('b').size);
  // 不再观看（断线）：别人还看得到他
  it.index(new Map([['a', { x: 0, z: 0 }], ['far', { x: 20, z: 0 }]])); it.update(['a', 'far']);
  it.stopViewing('far');
  assert.equal(it.visible('far').size, 0);
  assert.ok(it.sees('a', 'far'));
});
