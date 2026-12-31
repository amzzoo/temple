// 静山寺 · 九色鹿本生的河谷（#794）：地面、河床、山。位置只从 shared/deerking.js 读。山头的剪影照莫高 257 窟（一座高峰带一两级矮肩、圆尖顶、斜着一排排），做成有厚度、有沟的真山；颜色在材质那一步上。
import * as T from '../vendor/three.module.min.js';
import { KNOLLS, bank, land, midstream, RIVER } from '../shared/deerking.js';
import { fbm, noise, smooth } from './foguang-kit.js';

const { sin, cos, hypot, max, min, PI, abs, exp } = Math;
// 走得到的以外，地慢慢起伏上去，接到山脚
export function ground(x, z) { const y = land(x, z), out = max(0, abs(x) - 52, z - 18, midstream(x) - 27 - z); return y + (z < midstream(x) - RIVER.half * 2 ? .3 : 0) + smooth(0, 60, out) * 5 * fbm(x * .03 + 9, z * .03 + 4) * (abs(z - midstream(x)) < 16 ? 0 : 1); }
export function terrain(low = false) {
  const line = (lo, hi, a, b, fine) => { const o = [a]; for (let v = a; v < b;) { v += v < lo ? min(lo - v, 2 + (lo - v) * .2) : v < hi ? fine : 2 + (v - hi) * .2; o.push(min(b, v)); } return o; }, xs = line(-54, 54, -210, 210, low ? 1.6 : 1.1), zs = line(-34, 24, -190, 120, low ? 1.4 : .95), p = [], ix = [], n = xs.length;
  for (const z of zs) for (const x of xs) p.push(x, ground(x, z), z); for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const water = () => { const p = [], ix = [], N = 60; for (let i = 0; i <= N; i++) { const x = -210 + 420 * i / N; for (const s of [-1, 1]) p.push(x, RIVER.water, midstream(x) + s * (RIVER.half + .6)); } for (let i = 0; i < N; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };

// 一座山：主峰和几级肩，连成一片高度，再取成一圈圈的面。峰头圆、两侧陡、脚下散开；沟和岩棱顺着坡往下，肩往一边斜
export function peak({ r, h, seed = 1, lean = 1, detail = 1 }) {
  const q = (i) => noise(seed * 3.7 + i * 1.3, i * 2.1 + seed), wide = .8 + .5 * q(9), subs = [[0, 0, .92, 1], [lean * r * (.40 + .14 * q(1)), r * .16, .60, .60 + .14 * q(2)], [lean * r * (.74 + .14 * q(3)), r * .26, .50, .32 + .12 * q(4)], [-lean * r * (.44 + .16 * q(5)), r * .10, .50, .30 + .26 * q(6)], [lean * r * .16, r * .52, .42, .26 + .16 * q(7)]];
  const high = (x, z) => { let y = 0, w = 0; const u = x + r * .13 * (fbm(x / r * 2 + seed, z / r * 2) - .5) * 2, v = z + r * .13 * (fbm(x / r * 2 + 7, z / r * 2 + seed) - .5) * 2; for (const [sx, sz, sr, sh] of subs) { const X = u - sx, Z = v - sz, d = hypot(X / wide, Z * 1.1) / (r * sr), a = Math.atan2(Z, X), rib = 1 + min(1, d * 1.6) * (.13 * abs(sin(a * 2.5 + seed)) + .07 * sin(a * 6 + seed * 2.3)), k = sh * max(0, 1.07 / (1 + (d * rib * 1.72) ** 2.45) - .07); w = max(w, min(y, k)); y = max(y, k); } y += .16 * w; const t = y * 7 + seed, step = (t - Math.floor(t)); return h * (y + .030 * (smooth(.15, .85, step) - step) * min(1, y * 5) + .05 * (fbm(x / r * 4.5 + seed, z / r * 4.5) - .5) * min(1, y * 4)); };
  const A = Math.round(34 * detail), R = Math.round(17 * detail), p = [0, high(0, 0), 0], ix = []; for (let j = 1; j <= R; j++) for (let i = 0; i < A; i++) { const a = i / A * PI * 2, d = r * 1.55 * (j / R) ** 1.25, x = cos(a) * d, z = sin(a) * d * .85; p.push(x, high(x, z) * smooth(1.55, 1.1, d / r) - (j === R ? h * .06 + .4 : 0), z); }
  for (let i = 0; i < A; i++) { const b = (i + 1) % A; ix.push(0, 1 + b, 1 + i); for (let j = 0; j < R - 1; j++) { const o = 1 + j * A; ix.push(o + i, o + b, o + A + i, o + b, o + A + b, o + A + i); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// 山的排法：[x, z, 半径, 高, 编号, 朝哪边斜]。对岸三层，一层比一层高，斜着错开；东西两头收口；南冈后面一排挡住来处
export function hills() {
  const out = [], row = (n, x0, x1, z, r, h, seed, slant) => { for (let i = 0; i < n; i++) { const k = i / (n - 1), w = (s) => noise(i * 1.7 + seed, s), x = x0 + (x1 - x0) * k + (w(1) - .5) * 7; out.push([x, z(x) + (w(2) - .5) * 7 + slant * ((i % 3) - 1), r * (.75 + .55 * w(3)), h * (.62 + .72 * w(4)), seed * 10 + i, i % 3 === 1 ? -1 : 1]); } };
  row(14, -80, 86, (x) => midstream(x) - 28, 6.2, 7.4, 3, 4); row(12, -112, 118, (x) => midstream(x) - 48, 12, 19, 5, 8); row(10, -160, 168, () => -124, 24, 36, 8, 10); row(10, -70, 74, () => 33, 8.5, 9.5, 11, 4);
  out.push([-72, 4, 12, 15, 131, 1], [-84, -16, 10, 11, 132, -1], [60, 8, 11, 14, 133, -1], [55, -17.5, 5, 5.5, 134, 1], [70, -9, 10, 13, 135, 1], [-60, 18, 9, 10, 136, 1], [52, 22, 8, 9, 137, -1]); return out;
}
export const knolls = () => KNOLLS.map((k, i) => [k.x, k.z, k.r, k.h, 200 + i, i % 2 ? -1 : 1]);
// 一丛草：几片弯的叶子，不用贴图
export function tuft() { const p = [], n = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .05 + .02 * (i % 4), h = .30 + .22 * noise(i * 1.7, 3), c = cos(a), s = sin(a), w = .014, o = .10 + .16 * noise(i, 8), q = [[c * d - s * w, 0, s * d + c * w], [c * d + s * w, 0, s * d - c * w], [c * (d + o * .45) - s * w * .7, h * .62, s * (d + o * .45) + c * w * .7], [c * (d + o * .45) + s * w * .7, h * .62, s * (d + o * .45) - c * w * .7], [c * (d + o), h, s * (d + o)]]; for (const k of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { p.push(...q[k]); n.push(c * .3, .95, s * .3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g; }
export { bank };
