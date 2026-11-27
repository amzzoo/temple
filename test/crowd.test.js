// 远处人群概况（#116 第 3 项）：格子人数是真的；只发有变化的格子；浏览器减掉已经画出来的人
import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdCells, crowdDiff, applyCrowd, crowdLeft, crowdSpot, cellOf } from '../shared/crowd.js';
import { WORLD } from '../shared/rules.js';
import { regionAt } from '../shared/room.js';

const at = (x, z, extra = {}) => ({ x, z, dx: x, dz: z, t: 0, online: true, ...extra });
const hallPoint = () => { const r = WORLD.regions.hall.poly, xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); const q = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }; assert.equal(regionAt(q.x, q.z), 'hall'); return q; };

test('格子人数：只算在线的、不在殿和讲堂里的；礼拜、鞠躬另外数', () => {
  const s = WORLD.spawn, h = hallPoint();
  const people = new Map([
    ['a', at(s.x + 0.1, s.z + 0.1)], ['b', at(s.x + 0.5, s.z + 0.5, { act: { a: 'bow', t0: 0 } })],
    ['c', at(s.x + 0.2, s.z + 0.3, { online: false })], ['d', at(h.x, h.z)], ['e', at(s.x + 9, s.z)],
    ['f', at(s.x + 0.3, s.z + 0.2, { act: { a: 'gassho', t0: 0 } })], ['g', at(s.x + 0.4, s.z + 0.1, { act: { a: 'worship', t0: -60_000 } })],
  ]);
  const cells = crowdCells(people, 100, 2);
  const [cx, cz] = cellOf(s.x + 0.1, s.z + 0.1, 2);
  assert.deepEqual(cells.get(cx + ',' + cz), [cx, cz, 4, 1], '同一格 a、b、f、g 四个人；b 在鞠躬，g 的礼拜早就结束了，f 合掌不算');
  const total = [...cells.values()].reduce((n, c) => n + c[2], 0);
  assert.equal(total, 5, '断线的 c、殿里的 d 不算');
});

test('只发有变化的格子；没人的格子发 0；浏览器套上去以后和服务器一样', () => {
  const a = new Map([['0,0', [0, 0, 3, 0]], ['1,0', [1, 0, 1, 0]]]);
  const b = new Map([['0,0', [0, 0, 3, 0]], ['2,0', [2, 0, 2, 1]]]);
  const d = crowdDiff(a, b);
  assert.deepEqual(d.sort(), [[1, 0, 0, 0], [2, 0, 2, 1]].sort());
  const client = applyCrowd(new Map([...a].map(([k, v]) => [k, [...v]])), d);
  assert.deepEqual([...client.values()].sort(), [...b.values()].sort());
});

test('浏览器减掉已经一个一个画出来的人（不会多画）；位置固定在格子里', () => {
  const cells = new Map([['0,0', [0, 0, 3, 2]], ['1,0', [1, 0, 1, 0]]]);
  const left = crowdLeft(cells, [{ x: 0.5, z: 0.5 }, { x: 1.5, z: 1.9 }, { x: 2.5, z: 0.5 }], 2);
  assert.deepEqual(left, [[0, 0, 1, 1]], '0,0 格 3 人画了 2 个剩 1（在礼拜的最多也只剩 1）；1,0 格已经画了');
  const p = crowdSpot(3, -2, 0, 2), q = crowdSpot(3, -2, 0, 2);
  assert.deepEqual(p, q, '同一个人每次站同一个地方');
  assert.ok(p.x >= 6 && p.x < 8 && p.z >= -4 && p.z < -2, '在格子里');
});

test('单独画的人已经走进隔壁的格子：从最近还有剩的格子减，单独画的 + 人群不超过真实人数', () => {
  const cells = new Map([['0,0', [0, 0, 2, 0]], ['5,5', [5, 5, 3, 0]]]); // 一共 5 人
  const drawn = [{ x: 2.5, z: 0.5 }, { x: 2.5, z: 1.5 }]; // 这两个人刚从 0,0 走到 1,0（服务器上一次还算在 0,0）
  const left = crowdLeft(cells, drawn, 2);
  assert.deepEqual(left, [[5, 5, 3, 0]], '0,0 那两个就是画出来的两个');
  assert.ok(left.reduce((n, c) => n + c[2], 0) + drawn.length <= 5);
  const many = crowdLeft(cells, Array.from({ length: 9 }, () => ({ x: 100, z: 100 })), 2);
  assert.deepEqual(many, [], '单独画的比格子里的还多：人群一个都不画');
});

test('人走了、格子还没更新：照最新的人数减（上一次 100 人、现在只剩自己），单独画的 + 人群不超过此刻的真实人数', async () => {
  const { crowdBudget } = await import('../shared/crowd.js');
  const cells = new Map([['0,0', [0, 0, 60, 10]], ['3,3', [3, 3, 40, 0]]]); // 上一次：100 人
  const me = [{ x: 0.5, z: 0.5 }];
  assert.equal(crowdBudget(1, {}, me.length), 0);
  assert.deepEqual(crowdLeft(cells, me, 2, crowdBudget(1, {}, me.length)), [], '只剩自己：人群一个都不画');
  // 还有 51 人，其中 10 人在大殿：人群最多 40，照比例 60:40 → 24:16，礼拜的不超过这格的人数
  const b = crowdBudget(51, { hall: 10 }, me.length);
  assert.equal(b, 40);
  const left = crowdLeft(cells, me, 2, b);
  assert.equal(left.reduce((n, c) => n + c[2], 0), 40);
  assert.deepEqual(left, [[0, 0, 24, 10], [3, 3, 16, 0]]);
  assert.equal(crowdBudget(undefined, {}, 3), Infinity, '还不知道人数（演示）：不限');
});
