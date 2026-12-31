// 静山寺 · 维摩丈室的人。不挂名字、不计人数、点不到；佛不画。身体都从 MakeHuman 的 CC0 底子来。
// 大弟子三位：成年比丘（bhikkhu.js，#785）。文殊、三位菩萨、天女：天人的身体和衣冠（deva.js，#785），换自己的颜色；人间大小，不放大。
// 维摩诘：身体和衣借比丘「通肩」那一套（素白的褒衣，设计），头是单做的（art/figures/vimalakirti/，vimalakirti-head.*）：老、清瘦、有神，束发戴巾，长须。倚床、凭几、拿麈尾照莫高 103 窟的气质，麈尾、巾、几都是设计。
import * as T from '../vendor/three.module.min.js';
import { BED, FIGURES, FLOOR } from '../shared/vimalakirti.js';
import { readBody, readDress, wear } from './bhikkhu-data.js';
import { ANKLE, BONES, SIDE, createRig, ease, mul, rx, ry, rz, turnPose } from './bhikkhu-motion.js';
import { blend, grip, hang, joined, put } from './bhikkhu-acts.js';
import { createBhikkhus } from './bhikkhu.js';
import { TALL, createDevas } from './deva.js';
import { ALSO } from './deva-looks.js';
import { tray } from './deva-props.js';
import { TIME } from './vimalakirti-grow.js';
import { sage } from './vimalakirti-head.js';

const { sin, cos, PI } = Math;
// 颜色（设计）：文殊青年、宝冠、石青石绿；三位菩萨各一套；天女轻的红和白
Object.assign(ALSO, {
  manjusri: { from: 'man', skin: [.74, .535, .405], top: [.045, .17, .24], over: [.40, .085, .055], skirt: [.72, .66, .54], shawl: [.12, .36, .25], sash: [.60, .30, .08], gem: [.03, .1, .42], jewel: [.10, .42, .28] },
  bodhisattva0: { from: 'man2', skin: [.66, .45, .325], top: [.44, .20, .07], over: [.09, .24, .19], skirt: [.66, .60, .48], shawl: [.42, .09, .08], sash: [.14, .32, .28], gem: [.5, .075, .055], jewel: [.03, .1, .42] },
  bodhisattva1: { from: 'man', skin: [.61, .40, .285], top: [.36, .30, .20], over: [.10, .14, .33], skirt: [.62, .54, .44], shawl: [.55, .36, .12], sash: [.16, .24, .42], gem: [.10, .42, .28], jewel: [.5, .075, .055] },
  bodhisattva2: { from: 'man2', skin: [.72, .51, .38], top: [.075, .22, .15], over: [.46, .22, .09], skirt: [.68, .62, .52], shawl: [.13, .24, .40], sash: [.50, .14, .10], gem: [.72, .34, .06], jewel: [.62, .74, .8] },
  devi: { from: 'woman2', skin: [.80, .61, .49], top: [.72, .62, .55], over: [.62, .20, .19], skirt: [.78, .70, .62], shawl: [.16, .40, .42], sash: [.62, .24, .24], gem: [.10, .42, .28], jewel: [.5, .075, .055] },
});
const F_STOOL = .15, app = (m, v) => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]);
const stand = (p, y = FLOOR) => turnPose({ x: p.x, z: p.z, y }, p.yaw, p.yaw, 0, { bowed: .14, t: 0 });
// 坐在床前沿，脚踏在承足上，身子往前探，右手拿麈尾，左手按膝（103 窟是倚坐着屈一条腿：比丘的衣屈得那么深会皱坏，所以垂足坐）
function leaning(p) {
  const at = { x: p.x - .16, z: p.z - .66, y: FLOOR, yaw: p.yaw - .42 }, foot = (m) => ({ world: [0, 1, 2].map((i) => [at.x, at.y, at.z][i] + app(ry(at.yaw), [m * (SIDE + .035), ANKLE + F_STOOL, m * .03])[i]), yaw: at.yaw + m * .16, pitch: 0 }), hold = grip(-1, [-.17, 1.01, .06], [.25, .85, -.2], [-.7, .2, -.5], .85); hold.pole = [-.9, -.2, -.3];
  return { ...at, sway: 0, drop: .315, fore: -.385, pelvis: [.05, 0, 0], spine: mul(rx(.16), ry(.05)), chest: mul(rx(.12), ry(.05)), neck: mul(ry(.10), rx(-.02)), head: mul(ry(.12), rx(-.06)), armR: hold, armL: { goal: [.175, .775, -.02], hand: mul(ry(.15), rx(-1.32), ry(-1.25)), pole: [.8, -.3, -.6], fing: rz(-.2), tip: rz(-.3), thumb: rz(-.1) }, footL: foot(1), footR: foot(-1), swing: [0, 0], cloth: .92, thin: .030 };
}
const breathe = (p, t, k = 0) => ({ ...p, chest: mul(p.chest ?? rx(0), rx(.012 * sin(t * .9 + k))) });
const HEADLESS = [0, 0, 0, 0, 0, 0, 0, 0, 0]; // 比丘的头收成一点，换上单做的
const plucking = (p) => ({ ...p, armR: { goal: [.13, 1.13, .27], hand: mul(ry(.7), rz(-1.0), rx(PI + .1)), pole: [-.8, -.7, -.1], fing: rz(.55), tip: rz(.7), thumb: rz(.3) }, armL: { goal: [.20, 1.00, .22], hand: mul(rx(-1.2), ry(-.4)), pole: [.8, -.5, -.3], fing: rz(-.2), tip: rz(-.25), thumb: rz(-.1) }, neck: mul(rx(.10), ry(.10)), head: mul(rx(.12), ry(.14)) }); // 舍利弗：去拈左臂上的花，拈不掉（「一切弟子神力去華，不能令去」）
const asking = (p, t) => ({ ...breathe(p, t), armR: { goal: [-.215, 1.20, .30], hand: mul(ry(.25), rx(PI + .1)), pole: [-.8, -.6, -.2], fing: rz(.18), tip: rz(.28), thumb: rz(.12) }, armL: { goal: [.12, 1.035, .235], hand: mul(ry(-.6), rx(-1.55)), pole: [.8, -.6, -.35], fing: rz(-.25), tip: rz(-.38), thumb: rz(-.1) }, head: mul(ry(.03 * sin(t * .23)), p.head ?? rx(0)) }); // 文殊：右手抬起问话
const loop = (at) => ({ whole: 3600, at });

// 天女：左手托着花盘，右手一把一把撒；慢慢地上下浮，衣带自己飘
export const CAST = 7, HAND = [-.44, 1.42, .38];
const strewing = (d) => (t) => {
  const s = Math.max(0, t - TIME.devi), down = 1 - ease(0, 5, s), y = t < TIME.devi ? -60 : FLOOR + d.up + .07 * sin(s * .55) + 2.6 * down, u = (s % CAST) / CAST, k = ease(.02, .30, u) * (1 - ease(.58, .95, u)), p = stand({ x: d.x + .5 * down, z: d.z, yaw: d.yaw }, y), w = sin(s * .55);
  const dip = { goal: [.03, 1.17, .36], hand: mul(ry(.5), rx(-1.9)), pole: [-.8, -.6, -.2], fing: rz(.5), tip: rz(.6), thumb: rz(.3) }, cast = { goal: HAND, hand: mul(rz(-.5), ry(.3), rx(-1.25)), pole: [-.8, -.5, -.3], fing: rz(.06), tip: rz(.06), thumb: rz(.05) };
  return { ...p, sway: .02 * w, pelvis: [.05, .03 * w, -.03], spine: mul(rx(.03), rz(.05 * k)), chest: mul(rx(.03), ry(-.20 * k + .08)), head: mul(rx(.12), ry(-.16 * k)), armR: blend(dip, cast, k), armL: { goal: [.16, 1.07, .30], hand: mul(rx(-PI / 2 - .1), ry(-.5)), pole: [.8, -.6, -.3], fing: rz(-.15), tip: rz(-.2), thumb: rz(-.1) }, swing: [.10 + .05 * sin(s * .7), .10 * sin(s * .43)], spread: .26, hold: put(ry(0), [.16, 1.10, .33]) };
};
export const handAt = () => { const d = FIGURES.devi, c = cos(d.yaw), s = sin(d.yaw), [x, y, z] = HAND; return [d.x + x * c + z * s, FLOOR + d.up + y + .03, d.z - x * s + z * c]; };

// 缩回人间大小：deva.js 是照天上放大的，里面的模型放回原来的大小，量远近的镜头跟着换
function human(group, camera, focus, lens) {
  lens.projectionMatrix.copy(camera.projectionMatrix); lens.matrixWorld.copy(camera.matrixWorld); for (const i of [12, 13, 14]) lens.matrixWorld.elements[i] *= TALL; lens.matrixWorldInverse.copy(lens.matrixWorld).invert();
  return { x: focus.x * TALL, y: focus.y * TALL, z: focus.z * TALL };
}
export function people({ root, scene, renderer, lowPower, now, signal }) {
  const F = FIGURES, group = new T.Group(); group.name = 'people'; root.add(group);
  const poses = F.disciples.map((p, i) => (i === 0 ? plucking(stand(p)) : i === 1 ? { ...stand(p), armL: hang(1), armR: hang(-1), head: mul(rx(-.05), ry(-.12)) } : { ...stand(p), armL: hang(1), armR: hang(-1), head: mul(rx(.10), ry(.10)) })), lay = leaning(F.vimalakirti);
  const tone = [[.40, .245, .16], [.33, .19, .12], [.45, .29, .19]], robe = [[.33, .115, .035], [.29, .095, .030], [.36, .135, .040]];
  const head = sage({ signal }); group.add(head.group); let moving = null; const living = (t) => ({ ...breathe(lay, t, 2), neck: mul(lay.neck, ry(.035 * sin(t * .21))) });
  const monks = createBhikkhus({ lowPower, now, flat: true, bounce: [.10, .075, .045], play: (t) => ({ monks: [...poses.map((pose, i) => ({ pose: i ? breathe(pose, t, i) : pose, seen: 1 })), { pose: { ...living(t), head: HEADLESS }, seen: head.ready ? 1 : 0, sit: 1 }], things: [] }),
    monks: [...F.disciples.map((_, i) => ({ kind: i === 0 ? 'open' : 'cover', face: [{ age: .75, old: .7, brow: .2 }, { age: .4, young: .3, brow: .3 }, { age: .55, old: .2, brow: 0 }][i], tone: tone[i], robe: robe[i], skirt: robe[i].map((v) => v * .7) })), { kind: 'cover', face: { age: 1, old: 1, brow: 1 }, tone: [.47, .31, .215], robe: [.60, .53, .42], skirt: [.16, .13, .11] }] });
  const saints = [{ who: 'manjusri', loop: loop((t) => asking(stand(F.manjusri), t)) }, ...F.bodhisattvas.map((p, i) => ({ who: 'bodhisattva' + i, loop: loop((t) => ({ ...joined(breathe(stand(p), t, i * 2)), spread: .12 })) }))];
  const host = createDevas({ devas: saints.slice(0, 1), lowPower, renderer, scene, now }), side = createDevas({ devas: saints.slice(1), lowPower: true, renderer, scene, now }), devi = createDevas({ devas: [{ who: 'devi', loop: loop(strewing(F.devi)), thing: 'tray' }], things: { tray }, lowPower, renderer, scene, now });
  for (const o of [host, side, devi]) { const [big, shade] = o.group.children; big.matrix.identity(); big.matrixWorldNeedsUpdate = true; o.group.remove(shade); group.add(o.group); } monks.group.name = 'monks'; group.add(monks.group);
  const lens = new T.PerspectiveCamera(); lens.matrixAutoUpdate = false;

  // 衣上粘花的地方：照大弟子摆好的姿势，在布面上挑点。维摩诘的头接在他自己的颈骨上
  const load = async (n) => { const r = await fetch(new URL('../models/bhikkhu-' + n, import.meta.url).href, { signal }); if (!r.ok) throw new Error(n); return r.arrayBuffer(); };
  const surfaces = (async () => {
    const [b, cover, open] = await Promise.all(['body.bin', 'cover.bin', 'open.bin'].map(load)), body = readBody(b, BONES)[0], out = [], M = new Float32Array(BONES.length * 12), dress = { cover: readDress(cover), open: readDress(open) }, rigs = Object.fromEntries(Object.entries(dress).map(([k, d]) => [k, createRig(d.head.joints, d.head.bind)]));
    poses.forEach((pose, who) => {
      const kind = who === 0 ? 'open' : 'cover', g = wear(body, dress[kind], 0), n = g.position.length / 3, P = new Float32Array(n * 3); rigs[kind].solve(pose, M);
      for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) { const w = g.weight[k * 4 + c] / 63; if (w) { const o = g.bone[k * 4 + c] * 12; for (let r = 0; r < 3; r++) P[k * 3 + r] += w * (M[o + r * 4] * g.position[k * 3] + M[o + r * 4 + 1] * g.position[k * 3 + 1] + M[o + r * 4 + 2] * g.position[k * 3 + 2] + M[o + r * 4 + 3]); } }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setIndex(new T.BufferAttribute(g.index, 1)); geo.computeVertexNormals(); const N = geo.attributes.normal.array, take = [];
      for (let t = 0; t < g.index.length; t += 3) { const q = [0, 1, 2].map((j) => g.index[t + j]); if (q.some((k) => g.mark[k * 4 + 1] < 1)) continue; const at = [0, 1, 2].map((c) => (P[q[0] * 3 + c] + P[q[1] * 3 + c] + P[q[2] * 3 + c]) / 3), nn = [0, 1, 2].map((c) => N[q[0] * 3 + c] + N[q[1] * 3 + c] + N[q[2] * 3 + c]), l = Math.hypot(...nn) || 1, y = at[1] - FLOOR, out_ = (at[0] - pose.x) * nn[0] + (at[2] - pose.z) * nn[2]; if (y < .45 || y > 1.47 || nn[1] / l < -.12 || out_ < 0) continue; take.push([...at, ...nn.map((v) => v / l)]); }
      const step = Math.max(1, take.length / 90); for (let i = 0; i < take.length; i += step) out.push(take[Math.floor(i)]);
    });
    const row = (a, name) => new T.Matrix4().set(...a.slice(BONES.indexOf(name) * 12, BONES.indexOf(name) * 12 + 12), 0, 0, 0, 1), bind = dress.cover.head.bind, at = (name) => row(M, name).multiply(row(bind, name));
    moving = (t) => { rigs.cover.solve(living(t), M); head.follow(at('head')); }; rigs.cover.solve(lay, M); const hold = new T.Vector3(...dress.cover.head.joints[BONES.indexOf('fingR')]).lerp(new T.Vector3(...dress.cover.head.joints[BONES.indexOf('thumbR')]), .45).applyMatrix4(row(M, 'handR'));
    head.attach(at('head'), at('neck'), hold, lay.yaw).catch((e) => { if (!signal?.aborted) console.warn('[vimalakirti] 头', e.message); }); return out;
  })();
  return {
    group, surfaces, sexes: [host, side, devi], monks,
    stands: [F.manjusri, ...F.bodhisattvas], feet: [...F.bodhisattvas, F.manjusri],
    update(tms, focus, camera, t) { if (!focus || !camera) return; const f = human(group, camera, focus, lens); monks.update(tms, focus); host.update(tms, f, lens); side.update(tms, f, lens); devi.group.visible = t > 0; devi.update(tms, f, lens); moving?.(now()); },
    dispose() { monks.dispose(); host.dispose(); side.dispose(); devi.dispose(); head.dispose(); group.removeFromParent(); },
  };
}
