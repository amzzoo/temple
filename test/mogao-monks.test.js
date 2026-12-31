// 莫高窟的两位（#785）：一位捧灯进第 45 窟供灯，一位在崖下扫沙
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildMogao, C45, elevation } from '../shared/mogao.js';
const place = await import('../public/scene3d/mogao-monks.js');
monksKeep('莫高窟', place, { blocks: buildMogao().blocks, elevation, whole: place.TIMES.sweeping, spots: [[-40, 18], [-46, 18], [-55, 18], [-40, 8], [-30, 12]] });
test('供灯：从架上拿一盏，放在龛沿上，放下的地方接得上，人不进龛', () => {
  let was = null, set = 0; for (let t = 0; t < place.TIMES.lamping; t += .05) { const { monks: [m], things: [hand, shelf] } = place.play(t); assert.ok(m.pose.x > C45.back + .3); if (!hand && was) { set++; assert.ok(Math.hypot(was[3] - shelf[3], was[7] - shelf[7], was[11] - shelf[11]) < .06, `放下的时候差了 ${[was[3] - shelf[3], was[7] - shelf[7], was[11] - shelf[11]].map((v) => v.toFixed(3))}`); } was = hand; } assert.equal(set, 1);
});
