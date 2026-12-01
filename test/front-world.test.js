// 前端「照 WORLD 推出来」的东西，每种院落数都要成立（temple-front#45 审计第 3 项）：
// 改了 shared/（尤其是地图）的 PR，这里当场就红，不用等 shared 同步到 temple-front、那边的 CI 才发现（#415 → 0 个院落绕塔撞墙）。
// public/ 是从 temple-front 同步进来的，这里照样跑得起来。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { setWorld, WORLD } from '../shared/rules.js';
import { clearPath, findPath } from '../shared/room.js';

const { circuitPoints, stupaCenter } = await import('../public/scene3d/circuit.js');
const { perches } = await import('../public/scene3d/birds.js');
const COURTS = Array.from({ length: 13 }, (_, i) => i); // 后台设定 courts 没有上限（不加人为上限），这里查 0–12

test('绕塔（#360）：每种院落数都有整圈可走的顺时针路线，从山门走得到起点', () => {
  const was = WORLD.courts;
  try {
    for (const courts of COURTS) {
      const w = setWorld({ courts }), pts = circuitPoints(w);
      assert.ok(pts, `courts ${courts}：佛塔 ${JSON.stringify(stupaCenter(w))} 周围绕不了一圈（撞墙或不能站）`);
      assert.ok(findPath(w.spawn, pts[0]), `courts ${courts}：从山门走不到绕塔的起点`);
      for (let i = 0; i < pts.length; i++) assert.ok(clearPath(pts[i], pts[(i + 1) % pts.length]), `courts ${courts} 第 ${i} 段`);
    }
  } finally { setWorld({ courts: was }); }
});

test('鸟（#382）：每种院落数都有停的地方（菩提树、佛塔）', () => {
  const was = WORLD.courts;
  try {
    for (const courts of COURTS) assert.ok(perches(setWorld({ courts })).length >= 5, `courts ${courts}`);
  } finally { setWorld({ courts: was }); }
});
