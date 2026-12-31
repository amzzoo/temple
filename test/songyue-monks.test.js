// 嵩岳寺的两位（#785）：一位右绕十五层塔，一位扫地
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildSongyue, elevation } from '../shared/songyue.js';
const place = await import('../public/scene3d/songyue-monks.js');
monksKeep('嵩岳寺', place, { blocks: buildSongyue().blocks, elevation, whole: Math.max(...Object.values(place.TIMES)), spots: [[0, 14], [-9, 0], [0, -17], [4, 18], [9, 4]], skip: (i, k) => i === 0 && /^curb/.test(k) });
test('绕塔：塔一直在右手，走一圈', () => {
  let sum = 0, was = null; for (let t = 0; t < place.TIMES.circling; t += .25) { const { pose: p } = place.play(t).monks[0], a = Math.atan2(p.x, p.z); if (was !== null) { const d = Math.atan2(Math.sin(a - was), Math.cos(a - was)); assert.ok(d < .002, `${t} 秒往回走了`); sum += d; } was = a; } assert.ok(Math.abs(sum + 2 * Math.PI) < .05);
});
