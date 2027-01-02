// 静山寺 · 泰国森林道场的草木（#782）：干旱龙脑香林，雨季叶子满。干直、二十多米，近处的干有板根；树冠是一枝一枝的叶，不是一团。
// 树种照资料：娑罗属（Shorea obtusa）、大叶龙脑香（Dipterocarpus tuberculatus）、榄仁属，底下是小棕榈（Phoenix acaulis）、细竹、白茅。树形、大小、疏密是设计。
// 全部是实例：每样一份几何；离访客近的画细的，远的换粗的，由近到远排好再画，被挡住的叶子不用算。
import * as T from '../vendor/three.module.min.js';
import { reseed, rnd, span, noise, smooth } from './foguang-kit.js';
import { BAND } from './near-far.js';
import { atOnce } from './warm.js';
import { CELL, KIND, SUN } from './thaiforest-look.js';
import { TREES, BOUND, GATE, LATRINES, KUTIS, land, toSand, toTrail, toLocal } from '../shared/thaiforest.js';

const { sin, cos, PI, abs, min, max, hypot, floor, atan2 } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);

// ---------- 拼几何 ----------
class Mesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.e = []; this.ix = []; }
  v(p, n, u, v, c, e) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(...c); this.e.push(e); return this.p.length / 3 - 1; }
  get tris() { return this.ix.length / 3; }
  build(extra) { const g = new T.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f(extra, this.e, 1); g.setIndex(this.ix); g.computeBoundingSphere(); return g; }
}
// 一根管：line 是一串 [点, 半径]；swell(角度, 第几圈) 让断面不圆
function tube(m, line, seg, color, kind, { swell = null, tile = 1, cap = false } = {}) {
  let len = 0, side = V(1, 0, 0); const rows = [];
  for (let i = 0; i < line.length; i++) {
    const [p, r] = line[i], t = line[min(line.length - 1, i + 1)][0].clone().sub(line[max(0, i - 1)][0]).normalize(); if (i) len += p.distanceTo(line[i - 1][0]);
    if (abs(t.dot(side)) > .9) side.set(0, 0, 1); const a = side.clone().addScaledVector(t, -side.dot(t)).normalize(), b = V().crossVectors(t, a), row = [], q = i ? (line[i - 1][1] - r) / max(.01, p.distanceTo(line[i - 1][0])) : 0;
    for (let k = 0; k <= seg; k++) { const w = k / seg * 2 * PI, R = r * (swell ? swell(w, p.y) : 1), dw = .05, dR = swell ? r * (swell(w + dw, p.y) - swell(w - dw, p.y)) / (2 * dw) : 0, out = a.clone().multiplyScalar(cos(w)).addScaledVector(b, sin(w)), along = a.clone().multiplyScalar(-sin(w)).addScaledVector(b, cos(w)), n = out.clone().multiplyScalar(R).addScaledVector(along, -dR).normalize().addScaledVector(t, q).normalize(); row.push(m.v(p.clone().addScaledVector(out, R), n, k / seg * tile, len, typeof color === 'function' ? color(p.y, w) : color, kind)); }
    rows.push(row);
  }
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < seg; k++) { const a = rows[i - 1][k], b = rows[i - 1][k + 1], c = rows[i][k], d = rows[i][k + 1]; m.ix.push(a, b, c, b, d, c); }
  if (cap) { const r = rows[rows.length - 1]; for (let k = 1; k < seg - 1; k++) m.ix.push(r[0], r[k], r[k + 1]); }
}
// 一片枝叶：贴图里的一格，底边正中在 at，朝 dir 伸出 size，面朝 face；folds 片数（弯的）。c：[深浅, 冷暖, 迎光]
function card(m, cell, at, dir, face, size, wide, c, { folds = 1, droop = 0, flex = 1, normal = null, crop = 1, root = 0 } = {}) {
  const u0 = (cell & 3) / 4 + .004, v0 = (cell >> 2) / 2 + .006, du = .242, dv = .488 * crop, side = V().crossVectors(dir, face).normalize(), out = V().crossVectors(side, dir).normalize(), rows = [];
  for (let i = 0; i <= folds; i++) { const t = i / folds, p = at.clone().addScaledVector(dir, size * t).addScaledVector(UP, -droop * size * t * t), n = normal || out; rows.push([-1, 1].map((s) => m.v(p.clone().addScaledVector(side, s * wide / 2), n, u0 + (s + 1) / 2 * du, v0 + t * dv, root ? [c[0] * (root + (1 - root) * t), c[1] * (.4 + .6 * t), c[2] * t] : [c[0] * (.72 + .28 * t), c[1], c[2]], flex * (.35 + .65 * t)))); }
  for (let i = 1; i <= folds; i++) { const [a, b] = rows[i - 1], [d, e] = rows[i]; m.ix.push(a, b, d, b, e, d); }
}

// ---------- 树 ----------
const SPEC = [ // r、h：几何照这个粗细高矮做，实例再各自放大缩小。free：枝下高。spread：冠半径
  { r: .42, h: 25, free: .56, spread: 4.3, lobes: 5, root: 1.05, bark: [.205, .150, .100], cell: CELL.shorea, card: 2.05, hue: .42 },
  { r: .46, h: 26, free: .60, spread: 4.7, lobes: 6, root: 1.35, bark: [.260, .205, .145], cell: CELL.dipt, card: 2.35, hue: .60 },
  { r: .20, h: 14, free: .46, spread: 2.9, lobes: 0, root: .3, bark: [.165, .125, .090], cell: CELL.fine, card: 1.75, hue: .26 },
];
const wander = (s, y) => V(.20 * sin(y * .23 + s.h) * (y / s.h) ** .7 * 1.6, y, .22 * sin(y * .19 + s.r * 9) * (y / s.h) ** .7 * 1.6);
function limbs(s) { // 大枝从哪里出去、到哪里：近、远两份都照这张单子
  reseed(300 + s.lobes * 7); const n = s.h > 20 ? 13 : 9, out = [];
  for (let i = 0; i < n; i++) { const t = (i + .4) / n, y = s.h * (s.free + (.93 - s.free) * t), a = i * 2.39996 + span(-.3, .3), reach = s.spread * (.55 + .75 * sin(PI * (.18 + .66 * t))) * span(.8, 1.1), rise = span(.9, 2.2) * (1 - .3 * t), from = wander(s, y), to = from.clone().add(V(cos(a) * reach, rise + .16 * reach, sin(a) * reach)); out.push({ from, to, mid: from.clone().lerp(to, .5).add(V(0, .35 * rise, 0)), t, a, reach }); }
  out.push({ from: wander(s, s.h * .9), to: wander(s, s.h * 1.01), mid: wander(s, s.h * .95), t: 1, a: 0, reach: 1.4 }); return out;
}
export function trunk(kind, near, low = false) {
  const s = SPEC[kind], m = new Mesh(), ys = near ? [-.25, .0, .22, .5, .9, 1.5, 2.4, 4.2, 7.5, 12, 17, 21.5, 24.4] : [-.2, .5, 1.8, 9, 19, 24.4], seg = near ? (s.lobes ? (low ? 15 : 22) : 9) : 6;
  const lobe = (w, y) => { if (!s.lobes) return 1 + .3 * Math.exp(-max(0, y) / .4); const k = w * s.lobes / 2 + .7 * sin(w * 2 + 1), f = abs(cos(k)) ** 5, h = (.75 + .5 * sin(w * 1.5 + 2)); return 1 + (near ? 1.25 * f * h * Math.exp(-max(0, y) / (s.root * (.45 + .4 * h))) : .5 * Math.exp(-max(0, y) / s.root)) + .16 * Math.exp(-max(0, y) / 1.6) + (near ? .035 * sin(w * 3 + y * .8) : 0); };
  tube(m, ys.map((y) => y * s.h / 25).map((y) => [wander(s, max(0, y)).setY(y), s.r * (1 - .62 * (max(0, y) / s.h) ** 1.15)]), seg, (y) => { const k = .52 + .48 * smooth(0, 1.4, y); return s.bark.map((v) => v * k); }, KIND.bark, { swell: lobe, tile: near ? (s.lobes ? 3 : 1) : 2 });
  for (const [i, l] of limbs(s).entries()) { if (!near && i % 2) continue; const r = s.r * (.30 - .12 * l.t); tube(m, near ? [[l.from, r], [l.mid, r * .75], [l.to, r * .22]] : [[l.from, r], [l.to, r * .3]], near ? 5 : 3, s.bark.map((v) => v * .72), KIND.bark); }
  return m.build('kind');
}
export function crown(kind, near, low = false) {
  const s = SPEC[kind], m = new Mesh(), mid = V(0, s.h * (s.free + 1.02) / 2, 0), tall = s.h * (1.04 - s.free) / 2;
  // 两档从同一组枝叶取样。远档只保留子集；仍抽完本枝的参数，下一枝的位置才一致。
  const per = low ? 15 : 24, keep = low ? 7 : 9, size = s.card * (low ? 1.2 : 1);
  const ratio = near ? 1 : (low ? 1.6 : 1.56) * s.card / size;
  for (const l of limbs(s)) for (let i = 0; i < per; i++) {
    const at = l.mid.clone().lerp(l.to, span(-.15, 1.05)), a = rnd() * 2 * PI, q = span(-.35, .95), ball = V(cos(a) * (1 - .3 * abs(q)), q, sin(a) * (1 - .3 * abs(q))); at.addScaledVector(ball, span(.15, 1.15) * (s.h > 20 ? 1 : .7));
    const dir = V(cos(l.a) * .55, .1, sin(l.a) * .55).add(ball).add(V(span(-.4, .4), span(-.55, .35), span(-.4, .4))).normalize(), face = V(span(-.7, .7), 1, span(-.7, .7)).normalize(); // 叶大致是平铺着接光的
    const o = at.clone().sub(mid), out = V(o.x / s.spread, o.y / tall, o.z / s.spread), r = min(1.2, out.length()), n = out.clone().normalize().lerp(face, .45).normalize(), sunny = smooth(-.35, .75, out.dot(SUN)) * smooth(.35, .95, r);
    const length = size * span(.8, 1.15), width = size * span(.8, 1.1);
    const hue = s.hue + span(-.22, .30) + .16 * sunny, droop = span(.05, .3);
    if (!near && i >= keep) continue;
    // 从中段向两边扩展，避免远处叶片沿枝梢向外跳。叶轴中点含下垂量。
    if (!near) {
      at.addScaledVector(dir, (1 - ratio) * length * .5);
      at.y += (ratio * .5 - (low ? .5 : .25)) * droop * length;
    }
    card(m, s.cell, at, dir, face, length * ratio, width * ratio,
      [.30 + .62 * smooth(.2, 1.05, r) * (.55 + .45 * smooth(-.8, .8, out.y)), hue, sunny],
      { folds: near && !low ? 2 : 1, droop, normal: n });
  }
  return m.build('flex');
}
// 小树苗：一根细干，几层大叶
export function sapling() {
  const m = new Mesh(), w = new Mesh(); reseed(61); const line = [[V(0, -.1, 0), .032], [V(.05, 1.4, .03), .026], [V(-.04, 2.9, .10), .018], [V(.06, 4.2, .05), .006]]; tube(w, line, 5, [.19, .14, .09], KIND.bark);
  for (let i = 0; i < 26; i++) { const t = i / 26, y = 1.1 + 3.1 * t, a = i * 2.39996, d = V(cos(a), span(-.05, .5), sin(a)).normalize(), l = 1.12 * (1.05 - .45 * t); card(m, i % 3 ? CELL.shorea : CELL.dipt, V(0, y, .06), d, V(span(-.3, .3), 1, span(-.3, .3)).normalize(), l, l * .95, [.45 + .5 * t, .5 + span(-.2, .25), 1], { folds: 2, droop: .28 }); }
  return { stem: w.build('kind'), leaf: m.build('flex') };
}
export function shrub() { const m = new Mesh(); reseed(62); for (let i = 0; i < 15; i++) { const a = i * 2.39996, up = span(.35, 1.4), d = V(cos(a), up, sin(a)).normalize(), l = span(.62, .95); card(m, i % 4 === 3 ? CELL.shorea : CELL.shrub, V(cos(a) * .12, i % 3 * .16, sin(a) * .12), d, V(-cos(a) * up, 1, -sin(a) * up).normalize(), l, l, [.5 + .4 * (up / 1.4), .42 + span(-.2, .25), 1], { folds: 2, droop: .22 }); } return m.build('flex'); }
// 小棕榈：没有干，羽片从地面张开、弯下来
export function palm() { const m = new Mesh(); reseed(63); for (let i = 0; i < 13; i++) { const a = i * 2.39996, up = .55 + 1.5 * (1 - i / 13), d = V(cos(a), up, sin(a)).normalize(), l = span(1.15, 1.6); card(m, CELL.palm, V(cos(a) * .05, .02, sin(a) * .05), d, V(-cos(a) * up, 1, -sin(a) * up).normalize(), l, l * .62, [.6 + .3 * (up / 2), .42 + span(-.12, .22), 1], { folds: 4, droop: .55 }); } return m.build('flex'); }
// 草：一片一片错开长，有高有矮，不聚在一个点上；草脚暗、照不到太阳，草尖才亮
export function grass(cell, blades, h, w, hue, wide) {
  const m = new Mesh(); reseed(64 + cell);
  for (let i = 0; i < blades; i++) { const a = i * 2.39996 + span(-.3, .3), r = wide * ((i + .3) / blades) ** .6, b = i * 1.9 + span(-.3, .3), d = V(cos(a) * r * .35 + span(-.12, .12), 1, sin(a) * r * .35 + span(-.12, .12)).normalize(), f = V(sin(b), .1, cos(b)); card(m, cell, V(cos(a) * r, -.06, sin(a) * r), d, f, h * span(.72, 1.1) * (1 - .35 * r / wide), w * span(.85, 1.1), [.72, hue + span(-.12, .14), 1], { normal: V(f.x * .4, .9, f.z * .4).normalize(), flex: 1.4, root: .22 }); }
  return m.build('flex');
}
// 草脚的几片落叶：平贴着地，枯的（flex 是负的）。贴图上取一小块不透明的，叶形是几何
export function fallen(n) {
  const m = new Mesh(); reseed(77); const u = .5 / 4, v = .5 + .02;
  for (let i = 0; i < n; i++) { const a = i * 2.39996, r = .22 + .62 * ((i + .5) / n) ** .5, b = rnd() * 6.28, l = span(.07, .12), w = l * span(.34, .5), at = V(cos(a) * r, .045 + span(0, .02), sin(a) * r), d = V(cos(b), span(-.1, .2), sin(b)), e = V(-sin(b), span(-.25, .25), cos(b)), c = [span(.5, .95), rnd(), 1], N = V(span(-.2, .2), 1, span(-.2, .2)).normalize(), k = [[-l, 0], [0, -w], [l, 0], [0, w]].map(([p, q]) => m.v(at.clone().addScaledVector(d, p).addScaledVector(e, q), N, u, v, c, -1)); m.ix.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  return m.build('flex');
}
// 细竹：一丛十几根，往外弯，叶在上半截
export function bamboo(near) {
  const m = new Mesh(), w = new Mesh(); reseed(65); const n = near ? 14 : 7;
  for (let i = 0; i < n; i++) { const a = i * 2.39996, r = .12 + .42 * ((i + .5) / n) ** .5, h = span(5.2, 8.2), lean = span(.5, 1.7), P = (t) => V(cos(a) * (r + lean * t ** 2.3), h * t * (1 - .10 * t * t), sin(a) * (r + lean * t ** 2.3)), hue = span(.75, 1.15);
    tube(w, [0, .3, .6, .82, 1].map((t) => [P(t), .032 * (1 - .8 * t) + .003]).filter((_, j) => near || j !== 1 && j !== 3), near ? 5 : 3, [.20 * hue, .23 * hue, .075 * hue], KIND.bamboo);
    for (let k = 0; k < (near ? 11 : 8); k++) { const t = span(.34, 1.02), b = rnd() * 2 * PI, d = V(cos(a) * .5 + cos(b), span(-.35, .5), sin(a) * .5 + sin(b)).normalize(), l = span(.95, 1.5) * (near ? 1 : 1.45); card(m, CELL.bamboo, P(min(1, t)), d, V(span(-.6, .6), 1, span(-.6, .6)).normalize(), l, l * .9, [.45 + .5 * t, .62 + span(-.2, .3), 1], { folds: near ? 2 : 1, droop: .4 }); } }
  return { stem: w.build('kind'), leaf: m.build('flex') };
}

// ---------- 长在哪里 ----------
const inHut = (x, z) => KUTIS.some((k) => { const [u, v] = toLocal(k, x, z); return abs(u) < 2.1 && v > -3.2 && v < 4; }) || LATRINES.some((p) => hypot(x - p.x, z - p.z) < 2);
export const plan = (low) => atOnce(planting(low));
export function* planting(low) {
  reseed(9091); const rand = rnd, out = { trees: TREES.map((t) => ({ ...t, y: land(t.x, t.z) })), sapling: [], shrub: [], palm: [], grass: [], turf: [], bamboo: [] };
  for (let i = 0; i < 9000 && out.trees.length < (low ? 270 : 352); i++) { const x = (rand() * 2 - 1) * 96, z = (rand() * 2 - 1) * 90; if (abs(x) < BOUND.x + 1.6 && z > BOUND.z0 - 1.6 && z < BOUND.z1 + 1.6 || abs(x - GATE.x) < 4 && z > 0) continue; if (out.trees.some((t) => hypot(t.x - x, t.z - z) < 5)) continue; const a = rand(), kind = a < .52 ? 0 : a < .78 ? 1 : 2, big = rand(); out.trees.push({ x, z, y: land(x, z), kind, r: kind === 2 ? .15 + .1 * big : .27 + .2 * big, h: kind === 2 ? 11 + 6 * big : 20 + 8 * big, turn: rand() * 6.28 }); }
  const spot = function* (n, key, room, f, tries = 14) { for (let i = 0, k = 0; i < n * tries && k < n; i++) { if (i % 200 === 199) yield; const x = (rand() * 2 - 1) * 80, z = (rand() * 2 - 1) * 74, s = toSand(x, z), t = toTrail(x, z); if (s < room || t < room + .7 || abs(x - GATE.x) < room + 1.4 && z > 44 || inHut(x, z)) continue; const q = f(x, z, min(s, t), rand); if (!q) continue; out[key].push({ x, z, y: land(x, z) - .02, s: q, turn: rand() * 6.28, tone: rand() }); k++; } };
  const edge = (x, z) => max(abs(x) - BOUND.x, z - BOUND.z1, BOUND.z0 - z); // 走得到的范围外面：正
  const k = low ? .55 : 1, patch = (x, z) => noise(x * .09 + 3, z * .09 + 8);
  yield* spot(96 * k, 'bamboo', 3.4, (x, z, _d, r) => { const e = edge(x, z); return (e > .8 && e < 12 && r() < .9) || (e < -4 && patch(x, z) > .74) ? .72 + .45 * r() : 0; }, 40);
  yield* spot(190 * k, 'sapling', 1.0, (x, z, _d, r) => (patch(x + 40, z) > .42 ? .45 + .85 * r() * r() : 0));
  yield* spot(430 * k, 'shrub', .9, (x, z, _d, r) => { const e = edge(x, z); return e > -1 || patch(x, z + 60) > .45 ? (.6 + .7 * r()) * (e > -2 ? 1.6 : 1) : 0; });
  yield* spot(230 * k, 'palm', .75, (x, z, _d, r) => (patch(x + 90, z + 20) > .40 ? .55 + .6 * r() : 0));
  // 禾草连成片：同一片里中间密而高、边上疏而矮，矮草从边上漫出去；片和片之间就是落叶地
  const drift = (x, z) => .72 * noise(x * .085 + 9, z * .085 + 38) + .28 * noise(x * .27 + 4, z * .27);
  let c = 0; for (const [key, n, a, b, room] of [['grass', 1, .5, 1.0, .5], ['turf', 3, .5, 1.5, .3]]) for (const q of [...out.shrub, ...out.palm]) { // 灌木、棕榈脚边也有草，不是一棵一棵站在空地上
    for (let i = 0; i < n * (low ? .7 : 1); i++) { const w = rand() * 6.28, d = (a + (b - a) * rand()) * q.s, x = q.x + cos(w) * d, z = q.z + sin(w) * d; if (toSand(x, z) < room || toTrail(x, z) < room + .7 || inHut(x, z)) continue; out[key].push({ x, z, y: land(x, z) - .02, s: .45 + .45 * rand(), turn: rand() * 6.28, tone: rand() }); }
    if (++c % 40 === 39) yield;
  }
  yield* spot(2900 * k, 'grass', .7, (x, z, _d, r) => { const d = smooth(.41, .56, drift(x, z)); return r() < d ? .42 + .55 * d * (.55 + .6 * r()) : 0; }, 40);
  yield* spot(3000 * k, 'turf', .3, (x, z, d, r) => { const e = smooth(.35, .50, drift(x, z)); return r() < e * .8 || d < 1.6 && r() < .12 ? .6 + .6 * r() : 0; }, 30);
  return out;
}

// ---------- 排好：近的先画，近细远粗 ----------
export function createStand(root) {
  const kinds = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), C = new T.Color(); let at = null;
  // meshes：[{ geometry, material, side }]，side -1 近、1 远、0 一直画
  const add = (name, list, meshes, radius, { scale, hue, lean = 0, late = 0 }) => {
    const n = list.length; if (!n) return; const m = new Float32Array(n * 16), c = new Float32Array(n * 3);
    list.forEach((q, i) => { M.compose(V(q.x, q.y, q.z), Q.setFromEuler(E.set(lean * sin(i * 3.7), q.turn, lean * cos(i * 5.1), 'YXZ')), V(...scale(q))).toArray(m, i * 16); hue(C, q, i); c.set([C.r, C.g, C.b], i * 3); });
    const made = meshes.map(({ geometry, material, side = 0, tint = true }, j) => { const o = new T.InstancedMesh(geometry, material, n); o.name = name + (j ? '-' + j : ''); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.setColorAt(0, C); o.instanceColor.setUsage(T.DynamicDrawUsage); geometry.setAttribute('swap', new T.InstancedBufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? side : radius)), 2)); o.frustumCulled = false; if (late) o.userData.late = late; o.matrixAutoUpdate = false; o.renderOrder = /leaf|crown|grass|turf|shrub|palm/.test(o.name) ? 1 : 0; root.add(o); return { o, side, tint }; });
    kinds.push({ made, radius, list, m, c, d: new Float32Array(n), order: Array.from({ length: n }, (_, i) => i) });
  };
  const sort = (k) => { const { list, d, order, made, m, c, radius } = k; for (let i = 0; i < list.length; i++) d[i] = hypot(list[i].x - at.x, list[i].z - at.z); order.sort((a, b) => d[a] - d[b]);
    for (const { o, side, tint } of made) { let n = 0; const A = o.instanceMatrix.array, B = o.instanceColor.array; for (const i of order) { if (side < 0 && d[i] > radius + BAND + 3) break; if (side > 0 && d[i] < radius - 3) continue; for (let j = 0; j < 16; j++) A[n * 16 + j] = m[i * 16 + j]; for (let j = 0; j < 3; j++) B[n * 3 + j] = tint ? c[i * 3 + j] : 1; n++; } o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; } };
  return { add, kinds, update(f, all = false) { if (!f || !all && at && hypot(f.x - at.x, f.z - at.z) < 2.4) return; at = { x: f.x, z: f.z }; for (const k of kinds) sort(k); } };
}
const TONE = [[.96, 1.0, .92], [1.10, 1.02, .78], [.78, .96, 1.02]];
export function* grow(stand, mat, low, p) {
  const refs = SPEC, scale = (q) => { const s = refs[q.kind]; return [q.r / s.r, q.h / s.h, q.r / s.r]; };
  for (let k = 0; k < 3; k++) {
    const list = p.trees.filter((t) => t.kind === k), opt = { scale, lean: .012, hue: (c, q, i) => { const v = .78 + .44 * ((i * .618) % 1); c.setRGB(v * (.94 + .14 * ((i * .37) % 1)), v, v * (1.04 - .16 * ((i * .37) % 1))); } };
    stand.add(`trunk${k}`, list, [{ geometry: trunk(k, true, low), material: mat.solid, side: -1 }, { geometry: trunk(k, false, low), material: mat.solid, side: 1 }], low ? 14 : 18, { ...opt, late: 60 }); yield;
    stand.add(`crown${k}`, list, [{ geometry: crown(k, true, low), material: mat.leaf, side: -1 }, { geometry: crown(k, false, low), material: mat.leaf, side: 1 }], low ? 12 : 18.5, { ...opt, scale: (q) => { const [a, b] = scale(q), w = .55 + .45 * a; return [w, b, w]; }, late: 200, hue: (c, q, i) => { const v = .70 + .55 * ((i * .618 + .2) % 1), t = TONE[k], w = (i * .755) % 1; c.setRGB(v * t[0] * (.86 + .34 * w), v * t[1], v * t[2] * (1.12 - .3 * w)); } }); yield;
  }
  const even = (q) => [q.s, q.s, q.s], green = (a, b) => (c, q) => { const v = .72 + .5 * q.tone, w = (q.tone * 7.3) % 1; c.setRGB(v * (a + .3 * w), v, v * (b - .25 * w)); };
  const b = bamboo(true), f = bamboo(false), reach = low ? 10 : 18; yield; stand.add('bamboo', p.bamboo, [{ geometry: b.stem, material: mat.solid, side: -1 }, { geometry: f.stem, material: mat.solid, side: 1 }], reach, { scale: even, hue: green(.9, 1), late: 260 }); stand.add('bamboo-leaf', p.bamboo, [{ geometry: b.leaf, material: mat.leaf, side: -1 }, { geometry: f.leaf, material: mat.leaf, side: 1 }], reach, { scale: even, hue: green(.95, .95), late: 260 }); yield;
  const s = sapling(); stand.add('sapling', p.sapling, [{ geometry: s.stem, material: mat.solid, side: -1 }], low ? 24 : 46, { scale: even, hue: green(.9, 1), late: 320 }); stand.add('sapling-leaf', p.sapling, [{ geometry: s.leaf, material: mat.leaf, side: -1 }], low ? 30 : 50, { scale: even, hue: green(.9, 1), late: 320 }); yield;
  const straw = (c, q) => { const v = .74 + .34 * q.tone, w = (q.tone * 7.3) % 1; c.setRGB(v * (1.06 + .34 * w), v, v * (1.25 - .4 * w)); }, soft = (f) => (c, q) => { f(c, q); const g = (c.r + c.g + c.b) / 3; c.setRGB(.82 * (c.r * .8 + g * .2), .82 * (c.g * .8 + g * .2), .82 * (c.b * .8 + g * .2) * 1.15); }; // 禾草：灰一点的橄榄绿
  stand.add('shrub', p.shrub, [{ geometry: shrub(), material: mat.leaf, side: -1 }], low ? 34 : 54, { scale: even, hue: soft(green(.8, 1.1)), late: 360 }); stand.add('palm', p.palm, [{ geometry: palm(), material: mat.leaf, side: -1 }], low ? 26 : 46, { scale: even, hue: soft(green(.88, .95)), late: 360 }); yield;
  stand.add('grass', p.grass, [{ geometry: grass(CELL.grass, low ? 4 : 5, .92, .85, .40, .48), material: mat.leaf, side: -1 }], low ? 20 : 34, { scale: even, hue: straw, late: 400 }); stand.add('turf', p.turf, [{ geometry: grass(CELL.turf, low ? 3 : 4, .44, .78, .40, .44), material: mat.leaf, side: -1 }], low ? 13 : 22, { scale: even, hue: straw, late: 400 });
  stand.add('grass-fallen', p.grass, [{ geometry: fallen(low ? 4 : 6), material: mat.leaf, side: -1 }], low ? 9 : 13, { scale: even, hue: straw, late: 420 });
}
