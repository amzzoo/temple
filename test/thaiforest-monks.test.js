// 泰国森林道场清晨的三位比丘（#785）：经行、打水、洗钵；清晨不扫落叶
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildThaiForest, land } from '../shared/thaiforest.js';
const place = await import('../public/scene3d/thaiforest-monks.js'); assert.ok(!place.THINGS.includes('broom'), '清晨不扫落叶');
monksKeep('森林道场', place, { blocks: buildThaiForest().blocks, elevation: land, whole: Math.max(...Object.values(place.TIMES)) + 20, spots: [[8, 6], [-27, 33], [12, 18]], skip: (i, k) => i === 1 && k === 'well', also: (all) => { for (const { pose } of all) assert.ok(Math.abs(land(pose.x, pose.z)) < .002, '脚下的沙地要是平的'); } });
// 倒水：右手提梁、左手托桶底，两只前臂和手都在桶外（真画面里穿过桶身，2026-12-31）
test('倒水：两臂不穿桶', async () => {
  const { readFileSync } = await import('node:fs'), { createRig, turnPose, BONES } = await import('../public/scene3d/bhikkhu-motion.js'), { POUR, pourPose } = await import('../public/scene3d/bhikkhu-acts.js');
  const b = readFileSync(new URL('../public/models/bhikkhu-work.bin', import.meta.url)), h = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), r = createRig(h.joints, h.bind), out = new Float64Array(BONES.length * 12);
  for (let t = 0; t <= POUR; t += .05) { const p = pourPose(turnPose({ x: 0, y: 0, z: 0, yaw: 0 }, 0, 0, 0), t), M = p.hold.bucket; r.solve(p, out);
    for (const [x, y, far] of [['armL', 'foreL', .06], ['armR', 'foreR', .06], ['foreL', 'handL', .015], ['foreR', 'handR', .045]]) for (let u = 0; u <= 1; u += .05) { const d = r.P[r.B[x]].map((v, i) => v + (r.P[r.B[y]][i] - v) * u - M[3 + i * 4]), q = [0, 1, 2].map((c) => M[c] * d[0] + M[4 + c] * d[1] + M[8 + c] * d[2]), off = Math.max(Math.hypot(q[0], q[2]) - .10 - q[1] * .11, -q[1], q[1] - .262); assert.ok(off > far, `${t.toFixed(2)} 秒 ${y} 离桶壁 ${(off * 100).toFixed(1)} 厘米`); } }
});
