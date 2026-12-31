// 成年比丘的动作（#785）：脚踩着不滑、腿够得到、关节不乱转；模型档的面数和骨头对得上
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readBody, readDress, wear } from '../public/scene3d/bhikkhu-data.js';
import { BONES, STEP, createRig, footAt, turnPose, walkPose, wholeSteps } from '../public/scene3d/bhikkhu-motion.js';

const buffer = (name) => { const b = fs.readFileSync(new URL(`../public/models/bhikkhu-${name}.bin`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const far = readDress(buffer('open')), KINDS = ['open', 'cover', 'work'], small = readBody(buffer('body'), BONES), fine = readBody(buffer('body-near'), BONES);
const bend = (d) => ({ x: 6 * Math.sin(d / 6), z: 6 * Math.cos(d / 6), yaw: d / 6 + Math.PI / 2, y: 0 }); // 绕着半径 6 米走

test('三套衣：近 ≤ 20,000 面，手机 ≤ 5,100，远 ≤ 800；骨头次序和动作一样；解开的数字都合理', () => {
  for (const kind of KINDS) for (const [dress, bodies] of [[readDress(buffer(kind + '-near')), fine], [readDress(buffer(kind)), small]]) {
    assert.deepEqual(dress.head.bones, [...BONES]);
    dress.levels.forEach((l, i) => {
      const g = wear(bodies[i], dress, i), n = g.position.length / 3, faces = g.index.length / 3, most = bodies === fine ? 20000 : [5100, 800][i]; assert.ok(faces <= most, `${kind} ${faces}`); assert.equal(faces, dress.head.levels[i].draw);
      assert.ok(g.index.every((k) => k < n)); for (let k = 0; k < n; k++) { const y = g.position[k * 3 + 1], w = g.weight[k * 4] + g.weight[k * 4 + 1] + g.weight[k * 4 + 2] + g.weight[k * 4 + 3]; assert.ok(y > -.01 && y < 1.76 && Math.abs(g.position[k * 3]) < .6 && Math.abs(g.position[k * 3 + 2]) < .6, `${kind} 第 ${k} 点跑出去了`); assert.ok(Math.abs(w - 63) <= 2, `骨头的轻重加起来 ${w}`); }
    });
  }
  assert.throws(() => readDress(buffer('open').slice(0, 9000)));
});

test('三张脸：只动头颈，动得不多，眼睛和嘴的位置不变', () => {
  for (const k of ['young', 'old']) { let most = 0; const b = fine[0]; for (let i = 0; i < b.position.length / 3; i++) { const d = Math.hypot(b[k][i * 6], b[k][i * 6 + 1], b[k][i * 6 + 2]); most = Math.max(most, d); if (b.position[i * 3 + 1] < 1.42) assert.equal(d, 0); } assert.ok(most > .002 && most < .014, `${k} ${most}`); }
});

test('衣盖着的皮肤可以不画，两只耳朵要画全', () => { // 删左肩时把左耳朝上的面也删过一次，露出耳背，看起来像破洞
  for (const kind of KINDS) for (const [dress, bodies] of [[readDress(buffer(kind + '-near')), fine], [readDress(buffer(kind)), small]]) dress.levels.forEach(({ see }, i) => {
    const { index, position } = bodies[i]; for (let t = 0; t < index.length / 3; t++) if ([0, 1, 2].every((k) => Math.abs(position[index[t * 3 + k] * 3]) > .068 && position[index[t * 3 + k] * 3 + 1] > 1.53)) assert.ok(see[t >> 3] >> (t & 7) & 1, `${kind} 第 ${i} 档第 ${t} 面`);
  });
});

test('转身：踩着的脚不动，转完两脚并拢', () => {
  let was = null; for (let u = 0; u <= 1.0001; u += .005) { const p = turnPose({ x: 1, z: 2, y: 0 }, 0, Math.PI, u); if (was) { const d = ['footL', 'footR'].map((f) => Math.hypot(...p[f].world.map((v, i) => v - was[f].world[i]))); assert.ok(Math.min(...d) < .002, `${u} 两脚一起动 ${d}`); } was = p; }
  assert.ok(Math.abs(was.yaw - Math.PI) < 1e-6); assert.ok(Math.abs(was.footL.world[0] - (1 - .075)) < .002 && Math.abs(was.footR.world[0] - (1 + .075)) < .002);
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
