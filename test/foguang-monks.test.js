// 佛光寺的两位比丘（#785）：一位扫阶、一位经行
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildFoguang, elevation, HALL, TOP, FLOOR } from '../shared/foguang.js';
const place = await import('../public/scene3d/foguang-monks.js');
monksKeep('佛光寺', place, { blocks: buildFoguang().blocks, elevation, whole: place.TIMES.sweeping, spots: [[36, 3], [37, -8], [33, 0], [20, 0]],
  also: (all, t) => { const [a, b] = all.map((m) => m.pose); assert.ok(a.z > .2, `${t} 秒扫地的过了中线`); assert.ok(b.z < -4, '经行的在北边'); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 4.5, '同一张脸不并排'); } });
test('佛光寺：每一级都扫到，扫的时候两脚站在同一级上', () => {
  const seen = new Set(); for (let t = 0; t < place.TIMES.sweeping; t += .1) { const p = place.play(t).monks[0].pose, i = [0, 1, 2, 3].find((k) => Math.abs(p.y - (FLOOR - HALL.base / HALL.steps * (k + .5))) < .002); if (i !== undefined && Math.abs(p.footL.world[1] - p.footR.world[1]) < .12) seen.add(i); assert.ok(p.y > TOP - .01 && p.y < FLOOR); } assert.equal(seen.size, 4);
});
