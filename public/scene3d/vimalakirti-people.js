// 静山寺 · 维摩丈室的人（白模阶段）。身体、衣服先借成年比丘的（MakeHuman CC0 底子，bhikkhu-*.bin，#785），用同一副骨架摆姿势；髻、须、冠、麈尾、花盘是占位的形体。
// 要换的：维摩诘的褒衣、菩萨和天女的衣冠（照 feat/scene-devas 的做法另做），比丘的僧衣照旧。不挂名字、不计人数、点不到。佛不画。
import * as T from '../vendor/three.module.min.js';
import { BED, FIGURES, FLOOR } from '../shared/vimalakirti.js';
import { readBody, readDress, wear } from './bhikkhu-data.js';
import { ANKLE, BONES, createRig, grounded, mul, rx, ry, rz, turnPose } from './bhikkhu-motion.js';
import { grip, hang, joined } from './bhikkhu-acts.js';
import { Mould } from './naga-parts.js';

const V = (x, y, z) => new T.Vector3(x, y, z), CLOTH = 0xe8e2d2, HAIR = 0x4a4038, WHITE = 0xe6e2da, GOLD = 0xd9a441, WOOD = 0x5a3626;
const load = async (name, signal) => { const r = await fetch(`/models/bhikkhu-${name}.bin`, { signal }); if (!r.ok) throw new Error(name); return r.arrayBuffer(); };
const stand = (p, y = FLOOR) => turnPose({ x: p.x, z: p.z, y }, p.yaw, p.yaw, 0, { bowed: .16 });
// 倚坐在床上：右膝立着，左腿盘着，左肘靠几，右手在膝上拿麈尾，身子往前探（103 窟的样子）
function leaning(p) {
  const y = FLOOR + BED.high + .02, turn = (x, z) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + x * c + z * s, z: p.z - x * s + z * c, y }; }, right = grounded({ ...turn(-.13, .30), yaw: p.yaw - .1 }, 0), left = grounded({ ...turn(.02, .22), yaw: p.yaw + 2.2 }, 0), hold = grip(-1, [-.17, .50, .42], [.35, .75, -.35], [-.7, .2, -.5], .85); left.world[1] = y + ANKLE * .8; hold.pole = [-.9, .1, -.3];
  return { x: p.x, y, z: p.z, yaw: p.yaw, sway: 0, drop: .945 - .13, fore: 0, pelvis: [.10, 0, -.05], spine: mul(rx(.20), rz(-.10)), chest: mul(rx(.16), rz(-.06)), neck: mul(ry(-.10), rx(-.02)), head: mul(ry(-.12), rx(-.04)), armR: hold, armL: { goal: [.40, .40, .02], hand: mul(rx(-1.3), ry(-.6)), pole: [.8, .2, -.7], fing: rz(-.3), tip: rz(-.4), thumb: rz(-.1) }, footL: left, footR: right, swing: [0, 0], cloth: .92, fall: 1 };
}
const raised = (p) => ({ ...p, armR: { goal: [-.21, 1.22, .30], hand: mul(ry(.25), rx(Math.PI + .1)), pole: [-.8, -.6, -.2], fing: rz(.25), tip: rz(.35), thumb: rz(.15) }, armL: { ...hang(1), goal: [.17, 1.02, .24], hand: mul(ry(-.5), rx(-1.9)), pole: [.8, -.5, -.3] } }); // 文殊：右手抬起问话
const strew = (p) => ({ ...p, armR: { goal: [-.42, 1.50, .36], hand: mul(rz(-.4), rx(Math.PI + .7)), pole: [-.8, -.3, -.4], fing: rz(.1), tip: rz(.1), thumb: rz(.1) }, armL: { goal: [.17, 1.10, .30], hand: mul(rx(-1.6), ry(-.4)), pole: [.8, -.5, -.3], fing: rz(-.1), tip: rz(-.1), thumb: rz(-.1) } });

const crown = (m, k) => { m.ink(HAIR).ball(0, 1.665, -.005, .098, 10, .95).ball(0, 1.80, -.01, .055, 8, 1.35); m.ink(GOLD).lathe(0, .005, [[.098, 1.655], [.106, 1.665], [.106, 1.695], [.097, 1.70]], 16); for (let i = -2; i <= 2; i++) { const a = i * .5, h = [.17, .12, .08][Math.abs(i)] * k, r = .104, P = (b, y) => [Math.sin(a + b) * r, y, .005 + Math.cos(a + b) * r]; m.quad(P(-.2, 1.69), P(.2, 1.69), P(.09, 1.69 + h * .65), P(-.09, 1.69 + h * .65)).tri(P(-.09, 1.69 + h * .65), P(.09, 1.69 + h * .65), P(0, 1.69 + h)); } for (const s of [-1, 1]) m.ink(CLOTH).quad([s * .10, 1.66, -.02], [s * .125, 1.66, -.03], [s * .16, 1.28, -.05], [s * .12, 1.28, -.04]).quad([s * .12, 1.28, -.04], [s * .16, 1.28, -.05], [s * .125, 1.66, -.03], [s * .10, 1.66, -.02]); };
const HEAD = {
  sage: (m) => { m.ink(HAIR).ball(0, 1.645, -.018, .093, 10, .9).ball(0, 1.765, -.035, .046, 8, 1.1).ink(WHITE).lathe(0, -.03, [[.055, 1.715], [.062, 1.735], [.05, 1.755]], 10).tube([V(.03, 1.74, -.06), V(.09, 1.77, -.09), V(.15, 1.72, -.10)], [.02, .028, .008], 6, .4); m.ink(WHITE).tube([V(0, 1.535, .098), V(0, 1.47, .125), V(0, 1.37, .128), V(0, 1.27, .115)], [.036, .046, .034, .006], 8, .5); for (const s of [-1, 1]) m.tube([V(s * .012, 1.552, .114), V(s * .034, 1.54, .108), V(s * .05, 1.50, .10)], [.008, .009, .003], 5).tube([V(s * .068, 1.60, .04), V(s * .06, 1.545, .07), V(s * .03, 1.50, .10)], [.012, .02, .016], 6); }, // 束发、巾、长须
  crown: (m) => crown(m, 1), low: (m) => crown(m, .7), deva: (m) => { m.ink(HAIR).ball(0, 1.66, -.01, .1, 10, .95); for (const s of [-1, 1]) m.ball(s * .055, 1.80, -.02, .05, 8, 1.5); m.ink(GOLD).lathe(0, .005, [[.1, 1.66], [.107, 1.672], [.1, 1.69]], 14); },
};
const HAND = { // 照右手（或左手）握着的那一点放
  whisk: (m) => { m.ink(WOOD).tube([V(0, -.16, 0), V(0, .12, 0)], [.011, .013], 6).tube([V(0, .12, 0), V(0, .44, 0)], [.013, .008], 6).ink(CLOTH); for (let i = 0; i < 26; i++) { const a = i / 25 * Math.PI * 1.36 - Math.PI * .18, r = .1, c = V(Math.cos(a) * .03, .30 + Math.sin(a) * .13, 0), e = V(Math.cos(a) * (.03 + r), .30 + Math.sin(a) * (.13 + r * .7), 0); m.quad([c.x, c.y, .006], [e.x, e.y, .002], [e.x + .02 * Math.sin(a), e.y - .02 * Math.cos(a), .002], [c.x + .012 * Math.sin(a), c.y - .012 * Math.cos(a), .006]).quad([c.x + .012 * Math.sin(a), c.y - .012 * Math.cos(a), -.006], [e.x + .02 * Math.sin(a), e.y - .02 * Math.cos(a), -.002], [e.x, e.y, -.002], [c.x, c.y, -.006]); } }, // 麈尾：扁的，两边一圈毛
  tray: (m) => { m.ink(GOLD).lathe(0, 0, [[.03, 0], [.13, .03], [.15, .055], [.13, .05], [.02, .03]], 14).ink(0xf0d9d4); for (let i = 0; i < 9; i++) m.ball(Math.cos(i * 2.4) * .03 * Math.sqrt(i), .065 + .02 * (1 - i / 9), Math.sin(i * 2.4) * .03 * Math.sqrt(i), .032, 6, .7); },
};
const plain = (m) => { const g = m.done(); g.deleteAttribute('mat'); return g; };

export async function people(low, signal) {
  const end = low ? '' : '-near', [body, cover, open] = await Promise.all(['body' + end, 'cover' + end, 'open' + end].map((n) => load(n, signal))), [small, coverLow, openLow] = low ? [body, cover, open] : await Promise.all(['body', 'cover', 'open'].map((n) => load(n, signal)));
  const kit = (b, d) => { const dress = readDress(d), bodies = readBody(b, BONES); return { rig: createRig(dress.head.joints, dress.head.bind), wear: (i) => wear(bodies[i], dress, i) }; };
  const fine = low ? null : kit(body, cover), mid = { cover: kit(small, coverLow), open: kit(small, openLow) }, meshes = [], tone = new T.Color(CLOTH), bones = new Float32Array(BONES.length * 12);
  const bake = (name, from, level, pose, { head, right, left, flip } = {}) => {
    const g = from.wear(level), n = g.position.length / 3, P = new Float32Array(n * 3), C = new Float32Array(n * 3); from.rig.solve(pose, bones);
    const move = (i, x, y, z, w = 1) => { const o = i * 12; return [0, 4, 8].map((r) => w * (bones[o + r] * x + bones[o + r + 1] * y + bones[o + r + 2] * z + bones[o + r + 3])); };
    for (let k = 0; k < n; k++) { const s = [0, 0, 0]; for (let c = 0; c < 4; c++) { const w = g.weight[k * 4 + c] / 63; if (w) move(g.bone[k * 4 + c], g.position[k * 3], g.position[k * 3 + 1], g.position[k * 3 + 2], w).forEach((v, i) => { s[i] += v; }); } P.set(s, k * 3); C.set([tone.r, tone.g, tone.b], k * 3); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.setIndex(new T.BufferAttribute(g.index, 1)); geo.computeVertexNormals(); const mesh = new T.Mesh(geo); mesh.name = name; meshes.push(mesh);
    const matrix = (b, off = [0, 0, 0]) => { const o = BONES.indexOf(b) * 12, q = move(BONES.indexOf(b), ...off); return new T.Matrix4().set(bones[o], bones[o + 1], bones[o + 2], q[0], bones[o + 4], bones[o + 5], bones[o + 6], q[1], bones[o + 8], bones[o + 9], bones[o + 10], q[2], 0, 0, 0, 1); };
    const extra = (what, m4) => { const m = new Mould(); what(m); const e = new T.Mesh(plain(m).applyMatrix4(m4)); e.name = name + '-with'; meshes.push(e); };
    if (head) extra(head, matrix('head'));
    for (const [s, what] of [['R', right], ['L', left]]) if (what) { const at = V(...from.rig.P[BONES.indexOf('fing' + s)]); extra(what, new T.Matrix4().makeRotationFromEuler(new T.Euler(...(flip || [0, pose.yaw, 0]))).setPosition(at)); }
    return mesh;
  };
  const F = FIGURES, main = fine || mid.cover;
  bake('vimalakirti', main, 0, leaning(F.vimalakirti), { head: HEAD.sage, right: HAND.whisk, flip: [2.5, F.vimalakirti.yaw, .35, 'YXZ'] });
  bake('manjusri', main, 0, raised(stand(F.manjusri)), { head: HEAD.crown });
  F.bodhisattvas.forEach((p, i) => bake(`bodhisattva${i}`, mid.cover, 0, joined(stand(p)), { head: HEAD.low }));
  F.disciples.forEach((p, i) => bake(`disciple${i}`, mid[i % 2 ? 'cover' : 'open'], 0, i ? joined(stand(p)) : stand(p)));
  const from = meshes.length, d = F.devi; bake('devi', mid.cover, 0, strew(stand(d, FLOOR + d.up)), { head: HEAD.deva, left: HAND.tray }); const devi = meshes.slice(from);
  { const m = new Mould(), c = Math.cos(d.yaw), s = Math.sin(d.yaw), y = FLOOR + d.up, W = (x, h, z) => V(d.x + x * c + z * s, y + h, d.z - x * s + z * c); m.ink(CLOTH); for (const q of [-1, 1]) m.tube([W(q * .08, 1.46, -.10), W(q * .22, 1.40, -.20), W(q * .27, 1.12, -.26), W(q * .24, .75, -.34), W(q * .34, .36, -.60), W(q * .30, .10, -1.0), W(q * .42, .02, -1.45)], [.03, .055, .06, .06, .055, .045, .01], 6, .25); const e = new T.Mesh(plain(m)); e.name = 'devi-scarf'; meshes.push(e); devi.push(e); } // 披帛
  return { meshes, devi };
}
