// 婆罗浮屠的两位（#785）：合掌右绕
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildBorobudur, elevation } from '../shared/borobudur.js';
const place = await import('../public/scene3d/borobudur-monks.js');
monksKeep('婆罗浮屠', place, { blocks: buildBorobudur().blocks, elevation, whole: Math.max(...Object.values(place.TIMES)), spots: [[20, 0], [0, 20], [-20, 0], [14, -14]] });
test('右绕：塔一直在右手；里侧给访客留出一米以上', () => {
  let sum = 0, was = null; for (let t = 0; t < place.TIMES.circling; t += .25) { const { pose: p } = place.play(t).monks[0], a = Math.atan2(p.x, p.z); assert.ok(Math.hypot(p.x, p.z) - .3 - 19.2 > 1); if (was !== null) { const d = Math.atan2(Math.sin(a - was), Math.cos(a - was)); assert.ok(d < .002); sum += d; } was = a; } assert.ok(Math.abs(sum + 2 * Math.PI) < .05);
});
