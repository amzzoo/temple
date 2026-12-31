// 灵鹫山的两位（#785）：一位石室前经行，一位在山顶朝讲石顶礼
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import * as GIJJ from '../shared/gijjhakuta.js';
const { buildGijjhakuta, elevation } = GIJJ;
const place = await import('../public/scene3d/gijjhakuta-monks.js');
monksKeep('灵鹫山', place, { blocks: buildGijjhakuta().blocks, elevation, whole: Math.max(...Object.values(place.TIMES)), spots: [[-14, -21], [-9, -23], [-8, -49], [4, -50]] });
test('经行：脚都落在一级的面上，离阶沿够远；给访客留出一大半', () => {
  const { steps, at } = GIJJ, n = steps[7], A = at(7, 0), B = at(7, 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l; let was = null;
  for (let t = 0; t < place.TIMES.pacing; t += .1) { const { pose: p } = place.play(t).monks[0]; assert.ok(Math.abs((p.x - A[0]) * uz - (p.z - A[1]) * ux) > .75, '站到路中间了'); if (was) for (const f of ['footL', 'footR']) { const [x, , z] = p[f].world; if (Math.hypot(x - was[f].world[0], z - was[f].world[2]) > .001) continue; const u = ((x - A[0]) * ux + (z - A[1]) * uz) / l * n, e = Math.min(u - Math.floor(u), Math.ceil(u) - u) * l / n; assert.ok(e > .13, `${t.toFixed(1)} 秒脚离阶沿 ${e.toFixed(2)} 米`); } was = p; }
});
