// 阿旃陀的两位（#785）：一位在第 19 窟塔前供灯、三拜，一位经行
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildAjanta, elevation } from '../shared/ajanta.js';
const place = await import('../public/scene3d/ajanta-monks.js');
monksKeep('阿旃陀', place, { blocks: buildAjanta().blocks, elevation, whole: Math.max(...Object.values(place.TIMES)), spots: [[-62, 6], [-67, 6], [-70, 5], [-56, 0], [-7, -26]], skip: (i, k) => i === 0 && k === 'stupa' });
test('供灯：从架上拿一盏，放在塔前的石台上，放下的地方接得上', () => {
  let was = null, set = 0; for (let t = 0; t < place.TIMES.lamping; t += .05) { const { things: [hand, laid] } = place.play(t); if (!hand && was) { set++; assert.ok(Math.hypot(was[3] - laid[3], was[7] - laid[7], was[11] - laid[11]) < .06, `放下的时候差了 ${[was[3] - laid[3], was[7] - laid[7], was[11] - laid[11]].map((v) => v.toFixed(3))}`); } was = hand; } assert.equal(set, 1);
});
