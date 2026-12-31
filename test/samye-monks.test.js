// 桑耶寺的两位（#785）：一位右绕乌孜大殿、到东门前合掌，一位在译经洲前看经
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildSamye, elevation } from '../shared/samye.js';
const place = await import('../public/scene3d/samye-monks.js');
monksKeep('桑耶寺', place, { blocks: buildSamye().blocks, elevation, whole: place.TIMES.circling, spots: [[27, 3], [0, 34], [-22, 10], [10, -22], [40, 0]] });
test('右绕：殿一直在右手边，绕满一圈', () => {
  let round = 0, was = null; for (let t = 0; t < place.TIMES.circling; t += .2) { const { pose: p } = place.play(t).monks[0], a = Math.atan2(p.z, p.x), d = was && [p.x - was.x, p.z - was.z]; if (d && Math.hypot(...d) > .05) { assert.ok(-Math.cos(p.yaw) * -p.x + Math.sin(p.yaw) * -p.z > 0, `${t.toFixed(1)} 秒殿不在右手边`); round += Math.atan2(Math.sin(a - was.a), Math.cos(a - was.a)); } was = { x: p.x, z: p.z, a }; } assert.ok(round > 6, `${round}`);
});
test('披单：另有一张布，跟着身体；颜色是暗褐红，不是大红', () => { for (const { over: [r, g, b] } of place.MONKS) assert.ok(r < .12 && r > g * 3 && g < .04 && b < .03); });
