// 静山寺 · 天人的离屏连拍（#785）：用网站自己的解档和动作算好每一格，交给 frames.py 画。node art/figures/deva/frames.mjs <出.json> <谁> <哪个动作> <近0中1远2> <几格> [从第几秒 到第几秒]
import { readFileSync, writeFileSync } from 'node:fs';
import { readDevas, person, KIND } from '../../../public/scene3d/deva-data.js';
import { beads, bowl, ewer, lotus, lute, tray } from '../../../public/scene3d/deva-props.js';
import { circling, devaRig, flow, front, trailing, offering, playing, strolling, discoursing, listening, seated, pearls, serving } from '../../../public/scene3d/deva-acts.js';
const { sin, cos } = Math;
const [out, who, act, lod_ = '1', count = '6', from, to] = process.argv.slice(2), lod = +lod_, sex = who.replace(/\d/, ''), file = (n) => { const b = readFileSync(new URL('../../../public/models/' + n, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const deck = readDevas(file(`figure-deva${sex}${lod ? '' : 'near'}.bin`)), g = person(deck, who, lod ? lod - 1 : 0), rig = devaRig(deck.head);
const acts = { circle: () => circling({ x: 0, z: 0, r: 2.4 }), offer: () => offering({ x: 0, z: 0 }, 0), stroll: () => strolling([[0, 0], [0, 3.2]]), play: () => playing({ x: 0, z: 0 }, 0), talk: () => discoursing({ x: 0, z: 0 }, 0), hear: () => listening({ x: 0, z: 0 }, 0), sit: () => seated({ x: 0, z: 0 }, 0), pearls: () => pearls({ x: 0, z: 0 }, 0), serve: () => serving([[0, 0], [0, 3.2]], 1.4) }, loop = acts[act](), n = +count, a = from ? +from : 0, b = to ? +to : loop.whole;
const D = deck.head.bones.indexOf('drapeL'), frames = [];
for (let f = 0; f < n; f++) {
  const t = a + (b - a) * f / n, pose = loop.at(t), m = new Float64Array(33 * 12); rig.solve(pose, m); const trail = trailing(loop, t); const P = [], N = [], V = g.position.length / 3;
  for (let i = 0; i < V; i++) {
    const p = [0, 0, 0], q = [0, 0, 0]; let drape = 0, skirt = 0; for (let c = 0; c < 4; c++) { const w = g.weight[i * 4 + c] / 63, o = g.bone[i * 4 + c] * 12; if (!w) continue; if (g.bone[i * 4 + c] >= D) drape += w; else if (g.bone[i * 4 + c] >= D - 4) skirt += w; for (let r = 0; r < 3; r++) { p[r] += w * (m[o + r * 4] * g.position[i * 3] + m[o + r * 4 + 1] * g.position[i * 3 + 1] + m[o + r * 4 + 2] * g.position[i * 3 + 2] + m[o + r * 4 + 3]); q[r] += w * (m[o + r * 4] * g.normal[i * 4] + m[o + r * 4 + 1] * g.normal[i * 4 + 1] + m[o + r * 4 + 2] * g.normal[i * 4 + 2]); } }
    const kind = g.parts[g.mark[i * 4]][0], y = g.position[i * 3 + 1], loose = kind === KIND.ribbon ? g.rest[i * 3] * .8 : kind === KIND.cloth ? drape * Math.min(1, Math.max(0, (1.05 - y) / .7)) : 0;
    if (loose > 0) { const [dx, dz] = flow(t, y, loose, g.position[i * 3] > 0 ? 1.3 : 4.1, trail); p[0] += dx; p[2] += dz; }
    if (kind !== KIND.cloth && kind !== KIND.shoe && kind !== KIND.skin && skirt > .02) { const out = front(y, rig.wide) * skirt; p[0] += sin(pose.yaw) * out; p[2] += cos(pose.yaw) * out; }
    if (kind === KIND.cloth && skirt + drape > 0) p[1] = Math.max(p[1], pose.y + .004);
    P.push(...p.map((v) => +v.toFixed(4))); N.push(...q.map((v) => Math.round(v)));
  }
  const rows = [...m].map((v) => +v.toFixed(5)); frames.push({ t, P, N, bones: rows, pose: { x: pose.x, z: pose.z, y: pose.y, yaw: pose.yaw }, hold: pose.hold ?? null });
}
const held = { offer: tray, play: lute, sit: lotus, pearls: beads, serve: process.argv[9] === 'ewer' ? ewer : bowl }[act], thing = held ? held(lod < 2) : null;
writeFileSync(out, JSON.stringify({ who, sex, act, lod, whole: loop.whole, head: { ...deck.head, levels: 0 }, parts: g.parts, index: [...g.index], rest: [...g.rest].map((v) => +v.toFixed(5)), mark: [...g.mark].filter((_, i) => i % 4 === 0), bone: [...g.bone], weight: [...g.weight], frames, thing: thing && { P: [...thing.position], N: [...thing.normal], C: [...thing.color], T: [...thing.index] } })); console.log(who, act, '一轮', loop.whole.toFixed(1), '秒');
