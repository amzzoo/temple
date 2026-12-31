// 静山寺 · 唐式比丘摆好披单要的姿势（#785）：node pose.mjs <出.json>。写下摆好的点、法线、骨头的轻重、每根骨的 3×4；wool.py 在上面垂布
import fs from 'node:fs';
import { readWhole } from '../../../public/scene3d/bhikkhu-data.js';
import { BONES, createRig, walkPose } from '../../../public/scene3d/bhikkhu-motion.js';
import { clasped } from '../../../public/scene3d/bhikkhu-acts.js';
const b = fs.readFileSync(new URL('../../../public/models/bhikkhu-tang-near.bin', import.meta.url)), { head, levels: [g] } = readWhole(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), rig = createRig(head.joints, head.bind, head.skirt), M = new Float64Array(BONES.length * 12), p = clasped(walkPose((d) => ({ x: 0, z: d, yaw: 0, y: 0 }), 0, 100, {}), 1);
rig.solve(p, M); const n = g.position.length / 3, V = [], W = [];
for (let i = 0; i < n; i++) { const q = [0, 0, 0], v = [0, 1, 2].map((c) => g.position[i * 3 + c]); for (let k = 0; k < 4; k++) { const w = g.weight[i * 4 + k] / 63, o = g.bone[i * 4 + k] * 12; if (w) for (let r = 0; r < 3; r++) q[r] += w * (M[o + r * 4] * v[0] + M[o + r * 4 + 1] * v[1] + M[o + r * 4 + 2] * v[2] + M[o + r * 4 + 3]); } V.push(...q); }
fs.writeFileSync(process.argv[2], JSON.stringify({ bones: BONES, V, F: [...g.index], share: [...g.share], bone: [...g.bone], weight: [...g.weight], M: [...M], joint: rig.P }));
