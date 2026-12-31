// 成年比丘的动作（#785）：脚踩着不滑、腿够得到、关节不乱转；模型档的面数和骨头对得上
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BONES, STEP, createRig, footAt, walkPose, wholeSteps } from '../public/scene3d/bhikkhu-motion.js';

const read = (name) => { const b = fs.readFileSync(new URL(`../public/models/${name}.bin`, import.meta.url)), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n)); return { head, bytes: b.length - 4 - n }; };
const far = read('bhikkhu-open'), near = read('bhikkhu-open-near');
const bend = (d) => ({ x: 6 * Math.sin(d / 6), z: 6 * Math.cos(d / 6), yaw: d / 6 + Math.PI / 2, y: 0 }); // 绕着半径 6 米走

test('面数：近 ≤ 20,000，手机 ≤ 5,000，远 ≤ 800；骨头次序和动作一样', () => {
  const faces = [...near.head.levels, ...far.head.levels].map((l) => l.i / 3);
  assert.ok(faces[0] <= 20000 && faces[1] <= 5000 && faces[2] <= 800, String(faces));
  for (const f of [near, far]) { assert.deepEqual(f.head.bones, [...BONES]); assert.equal(f.bytes, f.head.levels.reduce((n, l) => n + Math.ceil(l.i * 2 / 4) * 4 + Math.ceil(l.v * 6 / 4) * 4 + Math.ceil(l.v * 3 / 4) * 4 + l.v * 16, 0)); }
});

test('走路：踩着的前掌一直在原地，腿够得到，停下时两脚并拢', () => {
  const rig = createRig(far.head.joints), out = new Float32Array(BONES.length * 12), total = 24 * STEP, B = rig.B; let moved = 0, reach = 0;
  for (let f = 0; f < 2; f++) {
    let last = null;
    for (let g = 0; g <= total + STEP; g += .01) {
      const p = walkPose(bend, g, total); rig.solve(p, out);
      const foot = footAt(bend, g, total, f), s = f ? 'R' : 'L', a = B['foot' + s] * 12, toe = far.head.joints[B['toe' + s]];
      const at = [0, 1, 2].map((k) => out[a + k * 4] * toe[0] + out[a + k * 4 + 1] * 0 + out[a + k * 4 + 2] * toe[2] + out[a + k * 4 + 3]); // 前掌底下那一点
      const u = ((g / STEP + f) / 2 + .06) % 1; reach = Math.max(reach, Math.hypot(...[0, 1, 2].map((k) => rig.P[B['foot' + s]][k] - foot.world[k])));
      if (u > .1 && u < .6) { if (last && u > last.u) moved = Math.max(moved, Math.hypot(at[0] - last.at[0], at[2] - last.at[2])); last = { at, u }; } else last = null;
      for (const v of out) assert.ok(Number.isFinite(v));
    }
  }
  assert.ok(moved < .004, `脚滑了 ${moved}`); assert.ok(reach < .006, `腿够不到，差 ${reach}`);
  const [l, r] = [0, 1].map((f) => footAt(bend, total + STEP, total, f).world); assert.ok(Math.abs(Math.hypot(l[0] - r[0], l[2] - r[2]) - .15) < .02);
  assert.ok(Math.abs(wholeSteps(18) * Math.round(18 / STEP) - 18) < 1e-9);
});
