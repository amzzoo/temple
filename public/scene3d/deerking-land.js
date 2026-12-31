// 静山寺 · 九色鹿本生的河谷（#794）：地面、河床、山。位置只从 shared/deerking.js 读。山头的剪影照莫高 257 窟（一座高峰带一两级矮肩、圆尖顶、斜着一排排），做成有厚度、有沟的真山；颜色在材质那一步上。
import * as T from '../vendor/three.module.min.js';
import { KNOLLS, STONES, STROLL, DRINK, RIVER, bank, land, midstream } from '../shared/deerking.js';
import { Batch, fbm, noise, smooth } from './foguang-kit.js';
import { boulder } from './sanchi-hill.js';

const lin = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255].map((v) => (v / 255) ** 2.2), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
const SAND = lin(0xc9ab7d), RED = lin(0x9c7350), MEADOW = lin(0x6f8a4c), LUSH = lin(0x55793c), SILT = lin(0x6d6a4e);
// 地的颜色：水边细沙，往里是草坡，露出土红的地（257 窟这幅画的底子就是土红）
export function soil(x, z) { const d = Math.abs(z - midstream(x)) - RIVER.half, a = fbm(x * .11 + 3, z * .11 + 8), b = fbm(x * .34 + 11, z * .34), path = Math.exp(-(((d - 3.2 - 1.2 * Math.sin(x * .13)) / 1.5) ** 2)) * (z > midstream(x) ? 1 : 0); if (d < 0) return mix(SAND, SILT, -d * .5); let c = mix(SAND, mix(MEADOW, LUSH, smooth(.40, .66, a)), smooth(1.0, 4.2, d + (b - .5) * 3)); c = mix(c, RED, smooth(.52, .70, b * .6 + a * .4) * .34 * smooth(2, 5, d)); return mix(c, mix(SAND, RED, .45), path * .72); }
const { sin, cos, hypot, max, min, PI, abs, exp } = Math;
// 走得到的以外，地慢慢起伏上去，接到山脚
export function ground(x, z) { const y = land(x, z), out = max(0, abs(x) - 52, z - 18, midstream(x) - 27 - z); return y + (z < midstream(x) - RIVER.half * 2 ? .3 : 0) + smooth(0, 60, out) * 5 * fbm(x * .03 + 9, z * .03 + 4) * (abs(z - midstream(x)) < 16 ? 0 : 1); }
export function terrain(low = false) {
  const line = (lo, hi, a, b, fine) => { const o = [a]; for (let v = a; v < b;) { v += v < lo ? min(lo - v, 2 + (lo - v) * .2) : v < hi ? fine : 2 + (v - hi) * .2; o.push(min(b, v)); } return o; }, xs = line(-54, 54, -210, 210, low ? 1.6 : 1.1), zs = line(-34, 24, -190, 120, low ? 1.4 : .95), p = [], ix = [], c = [], n = xs.length;
  for (const z of zs) for (const x of xs) { p.push(x, ground(x, z), z); c.push(...soil(x, z)); } for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// 水面：顺流一格格，横过来密一点；flow = [顺流多少米, 横 −1…1, 水多深]
export function water(low = false) {
  const p = [], w = [], ix = [], N = low ? 90 : 150, M = low ? 14 : 22, X = (i) => { const u = i / N * 2 - 1; return 210 * (.30 * u + .70 * u ** 3); };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const x = X(i), v = sin((j / M - .5) * PI), z = midstream(x) + v * (RIVER.half + .7); p.push(x, RIVER.water, z); w.push(x, v, RIVER.water - ground(x, z)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; ix.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('flow', new T.Float32BufferAttribute(w, 3)); g.setIndex(ix); return g;
}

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
// 山的颜色：一座一个主色（石绿、石青、赭、深一点的青绿），峰顶浓，往脚下化成粉白带暖，照壁画的晕染
const PIGMENT = [0x3f8f78, 0x35719c, 0xa5623c, 0x2f7f86, 0x5a9b7c, 0x4a6f92].map(lin), PALE = lin(0xdcc7a2);
export function range(list, low) {
  const P = [], N = [], C = [], ix = []; for (const [x, z, r, h, seed, lean, d] of list) { const g = peak({ r, h, seed, lean, detail: d ?? (seed >= 200 ? (low ? .55 : .66) : seed < 60 ? (low ? .62 : .78) : (low ? .5 : .58)) }), p = g.attributes.position, n = g.attributes.normal, o = P.length / 3, y0 = ground(x, z) - .25, k = PIGMENT[(seed * 7 + (seed / 10 | 0)) % 6], k2 = PIGMENT[(seed * 7 + 2 + (seed / 10 | 0)) % 6];
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), t = Y / h, e = noise(X / r * 5 + seed, Z / r * 5); let c = mix(PALE, k, smooth(.02, .62, t + (e - .5) * .30)); c = mix(c, k2, smooth(.45, .75, noise(X / r * 2.2 + 9, t * 3 + seed)) * .45); c = mix(c, c.map((q) => q * .62), smooth(.72, 1.02, t)); P.push(X + x, Y + y0, Z + z); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...c); } for (const i of g.index.array) ix.push(i + o); g.dispose(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g;
}
export function* stones(low) { const b = new Batch(), D = low ? 1 : 2; for (const [i, s] of STONES.entries()) { boulder(b, s.x, ground(s.x, s.z) + s.r * .16, s.z, s.r, i + 6, [1.25, .8, 1.05], D, [0x9a8f7c, 0x8c8a78, 0xa08468][i % 3]); boulder(b, s.x + s.r * 1.2, ground(s.x + s.r * 1.2, s.z + .4) + s.r * .05, s.z + .4, s.r * .42, i + 40, [1.2, .7, 1], 1, 0x958872); yield; } boulder(b, DRINK.crow.x, ground(DRINK.crow.x, DRINK.crow.z) + .10, DRINK.crow.z, .62, 3, [1, .82, .9], D, 0x9a8f7c);
  for (let i = 0; i < (low ? 26 : 60); i++) { const x = -52 + 104 * noise(i * 1.7, 3), s = .10 + .22 * noise(i, 7) ** 2, z = bank(x) + .1 + 1.5 * noise(i * 2.3, 9) - .5; if (hypot(x - STROLL.x, z - STROLL.z) < STROLL.r + .55) continue; boulder(b, x, ground(x, z) + s * .1, z, s, i + 70, [1.3, .6, 1], low ? 0 : 1, [0xa89a84, 0x8f8b7c, 0xb09a78][i % 3]); if (i % 8 === 7) yield; } return b.build(); }
export const knolls = () => KNOLLS.map((k, i) => [k.x, k.z, k.r, k.h, 200 + i, i % 2 ? -1 : 1]);
// 一丛草：几片弯的叶子，不用贴图
export function tuft() { const p = [], n = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .05 + .02 * (i % 4), h = .30 + .22 * noise(i * 1.7, 3), c = cos(a), s = sin(a), w = .014, o = .10 + .16 * noise(i, 8), q = [[c * d - s * w, 0, s * d + c * w], [c * d + s * w, 0, s * d - c * w], [c * (d + o * .45) - s * w * .7, h * .62, s * (d + o * .45) + c * w * .7], [c * (d + o * .45) + s * w * .7, h * .62, s * (d + o * .45) - c * w * .7], [c * (d + o), h, s * (d + o)]]; for (const k of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { p.push(...q[k]); n.push(c * .3, .95, s * .3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g; }
export { bank };
