// 静山寺 · 极乐世界的化鸟（#794）：白鹤、孔雀、鹦鹉。「是諸眾鳥，皆是阿彌陀佛欲令法音宣流，變化所作」（佛说阿弥陀经，T0366）。
// 「白鵠」大正藏底本如此，宋、元、明三本作「白鶴」；这里照白鹤画。舍利、迦陵频伽、共命鸟等造型查清再做。大小、停在哪里是设计（shared/sukhavati.js 的 BIRDS）。
// 局部坐标：头朝 +x，脚在 y = 0，单位米。flex：大于 0 的跟着头颈轻轻动，小于 0 的是翅膀（数值是离身体多远）。
import * as T from '../vendor/three.module.min.js';
import { Mould, TAU, rgb } from './yama-forms.js';

const { sin, cos, abs, max, min, hypot, PI } = Math, SOFT = .1, WHITE = 0xfffaf2, BLACK = 0x23242c, RED = 0xd43a2c, ROSE = 0xe8786a;
class Bird extends Mould {
  flexed = () => 0;
  // 圆滑过的几何上补一个 flex（照位置算，和顶点的次序无关）
  flex(g) { const p = g.attributes.position, f = new Float32Array(p.count); for (let i = 0; i < p.count; i++) f[i] = this.flexed([p.getX(i), p.getY(i), p.getZ(i)]); return g.setAttribute('flex', new T.BufferAttribute(f, 1)); }
  // 沿着一条线走的椭圆身段：rows = [[x, y, 半宽, 半高, 颜色]]
  loft(rows, n = 10, z0 = 0) {
    const ring = rows.map(([x, y, w, h, hex], i) => { const a = rows[max(0, i - 1)], b = rows[min(rows.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, ux = -dy / l, uy = dx / l, c = rgb(hex); return Array.from({ length: n + 1 }, (_, k) => { const t = k / n * TAU, q = cos(t), s = sin(t); return [[x + ux * q * h, y + uy * q * h, z0 + s * w], [ux * q, uy * q, s], c]; }); });
    for (let i = 1; i < ring.length; i++) for (let k = 0; k < n; k++) { const A = ring[i - 1][k], B = ring[i - 1][k + 1], C = ring[i][k + 1], D = ring[i][k]; for (const v of [A, C, B, A, D, C]) this.vert(...v, SOFT); } return this;
  }
  // 一片羽：从 a 到 b，side 是横着的方向；中间一道梗，尖是圆的
  feather(a, b, side, w, lo, hi, lift = .10) {
    const at = (t, q, up = 0) => a.map((v, i) => v + (b[i] - v) * t + side[i] * q * w + (i === 1 ? up * w : 0)), c0 = rgb(lo), c1 = rgb(hi), m = rgb(hi, 1.12), L = [at(0, -.35), at(.45, -1), at(.85, -.72)], R = [at(0, .35), at(.45, 1), at(.85, .72)], M = [at(0, 0, lift), at(.45, 0, lift * 2), at(.85, 0, lift)], E = at(1, 0);
    for (const S of [L, R]) { this.quad(S[0], S[1], M[1], M[0], c0, m, SOFT); this.quad(S[1], S[2], M[2], M[1], c1, m, SOFT); this.tri(S[2], E, M[2], c1, c1, m, SOFT); } return this;
  }
  eyes(x, y, z, r = .012) { for (const s of [-1, 1]) this.lathe(x, y - r, s * z, [[.001, 0, BLACK], [r, r * .6, BLACK], [r, r * 1.4, BLACK], [.001, r * 2, BLACK]], 6, .5); return this; }
  legs(x, y, dz, r, hex, back = .05) { for (const s of [-1, 1]) { const o = s < 0 ? back : 0; this.pipe([[x, y, s * dz], [x - .05 - o, y * .52, s * dz], [x + .02 - o, .03, s * dz]], r, hex); for (const a of [-.5, 0, .5, PI]) this.pipe([[x + .02 - o, .03, s * dz], [x + .02 - o + cos(a) * r * (a > 3 ? 5 : 9), .012, s * dz + sin(a) * r * 9]], r * .7, hex); } return this; }
  pipe(pts, r, hex, n = 5) { const c = rgb(hex); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = b.map((v, k) => v - a[k]), l = hypot(...d) || 1, u = d.map((v) => v / l), q = abs(u[1]) > .8 ? [1, 0, 0] : [0, 1, 0], e = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]], L = hypot(...e), E = e.map((v) => v / L), F = [u[1] * E[2] - u[2] * E[1], u[2] * E[0] - u[0] * E[2], u[0] * E[1] - u[1] * E[0]], P = (o, k) => { const t = k / n * TAU, m = E.map((v, j) => v * cos(t) + F[j] * sin(t)); return [o.map((v, j) => v + m[j] * r), m]; }; for (let k = 0; k < n; k++) for (const [o, j] of [[a, k], [b, k + 1], [a, k + 1], [a, k], [b, k], [b, k + 1]]) this.vert(...P(o, j), c, .5); } return this; }
}
// 立着的白鹤：全身白，脸和嘴是红的，初级飞羽黑，藏在背后只露出尖；脚淡红
export function crane(low) {
  const m = new Bird(), n = low ? 7 : 12; m.flexed = ([x, y]) => (x > .3 && y > 1.12 ? min(1, (y - 1.12) / .5) : 0);
  m.loft([[-.62, .90, .01, .01, WHITE], [-.44, .96, .10, .07, WHITE], [-.20, 1.0, .18, .15, WHITE], [.06, 1.02, .21, .19, WHITE], [.27, 1.06, .17, .16, WHITE], [.40, 1.15, .095, .10, WHITE], [.47, 1.27, .055, .062, WHITE], [.47, 1.42, .040, .044, WHITE], [.43, 1.56, .037, .040, WHITE], [.44, 1.69, .040, .043, WHITE], [.50, 1.775, .052, .052, WHITE], [.57, 1.785, .044, .044, WHITE], [.62, 1.775, .030, .032, RED], [.68, 1.765, .018, .020, RED], [.88, 1.735, .003, .004, ROSE]], n);
  m.loft([[.535, 1.815, .02, .012, RED], [.58, 1.822, .034, .016, RED], [.63, 1.80, .022, .012, RED]], 6); m.eyes(.565, 1.79, .043, .011);
  const rows = low ? 3 : 5, K = low ? 4 : 7; for (const s of [-1, 1]) for (let j = 0; j < rows; j++) for (let k = 0; k < K; k++) { const f = k / (K - 1), q = j / (rows - 1), x = .28 - q * .42 - f * .08, y = 1.15 - f * .21 - q * .02, z = s * (.10 + .11 * sin(PI * (.25 + f * .6))), len = .26 + q * .16, dark = q > .95 && f > .5; m.feather([x, y, z], [x - len, y - .05 - q * .06, z * (1 - q * .45) + s * .02], [0, .72, s * .5], .045, dark ? 0x5a5860 : 0xf1ece6, dark ? BLACK : WHITE); }
  for (let k = 0; k < (low ? 5 : 9); k++) { const a = (k / (low ? 4 : 8) - .5) * .9; m.feather([-.38, .99, a * .12], [-.74, .86 - abs(a) * .05, a * .34], [0, .2, 1], .055, 0xf1ece6, WHITE); }
  return m.legs(.02, .90, .075, .013, ROSE, .10);
}
// 飞着的白鹤：颈往前伸、脚往后拖，初级飞羽全黑
export function craneFly(low) {
  const m = new Bird(), n = low ? 6 : 10; m.flexed = ([, , z]) => (abs(z) > .14 ? -(abs(z) - .14) : 0);
  m.loft([[-.55, 0, .01, .01, WHITE], [-.38, .01, .09, .05, WHITE], [-.12, .02, .16, .12, WHITE], [.14, .02, .17, .14, WHITE], [.34, .03, .10, .09, WHITE], [.50, .05, .045, .05, WHITE], [.78, .08, .036, .038, WHITE], [.92, .10, .046, .046, WHITE], [1.0, .10, .032, .034, RED], [1.08, .095, .018, .02, RED], [1.26, .08, .003, .004, ROSE]], n); m.eyes(.955, .115, .042, .011);
  for (const s of [-1, 1]) { m.pipe([[-.30, -.05, s * .05], [-.95, -.02, s * .04]], .013, ROSE); const K = low ? 8 : 12; for (let k = 0; k < K; k++) { const f = k / (K - 1), z = .12 + f * 1.02, x = .20 - (f > .55 ? (f - .55) * .28 : -.02 * f), tip = f > .62, len = tip ? .50 - (f - .62) * .35 : .40; const a = tip ? (f - .62) * 1.9 : 0; m.feather([x, .07, s * z], [x - len * cos(a), .05, s * (z + len * sin(a) + .03)], [sin(a), 0, s * cos(a)], low ? .10 : .062, tip ? BLACK : 0xf3eee8, tip ? BLACK : WHITE); m.feather([x + .04, .085, s * z], [x - .17, .085, s * (z + .02)], [0, 0, 1], low ? .10 : .06, WHITE, WHITE); } m.feather([.23, .08, s * .10], [.22, .08, s * 1.12], [1, 0, 0], .05, WHITE, WHITE); }
  for (let k = 0; k < 7; k++) { const a = (k / 6 - .5); m.feather([-.36, .01, a * .12], [-.74, .0, a * .42], [0, 0, 1], .06, WHITE, WHITE); } return m;
}
const EYE = [[1, 0x9a6b1e], [.80, 0xe6b63c], [.62, 0x2fb39a], [.42, 0x1c4fc0], [.22, 0x141a4c]];
// 尾屏上的一只「眼」：一圈套一圈
function eye(m, c, right, up, r, front, low) { EYE.slice(low ? 2 : 0).forEach(([k, hex], j) => { const n = low ? 5 : 9, o = c.map((v, i) => v + front[i] * .004 * (j + 1)), P = (q) => { const a = q / n * TAU, R = r * k; return o.map((v, i) => v + right[i] * cos(a) * R * .82 + up[i] * sin(a) * R); }, h = rgb(hex, 1.06); for (let q = 0; q < n; q++) m.tri(o, P(q), P(q + 1), h, h, h, SOFT); }); }
// 孔雀：fan 是开屏
export function peacock(low, fan = false) {
  const m = new Bird(), n = low ? 7 : 12, blue = 0x1f5fd0, deep = 0x173f9c, teal = 0x1d8f8a, green = 0x2f9c58, gold = 0xc9a03a; m.flexed = ([x, y]) => (x > .2 && y > .78 ? min(1, (y - .78) / .5) : 0);
  m.loft([[-.46, .60, .04, .04, green], [-.30, .63, .13, .11, teal], [-.08, .63, .19, .17, teal], [.12, .66, .19, .18, deep], [.27, .76, .13, .14, blue], [.34, .90, .080, .088, blue], [.35, 1.05, .055, .060, blue], [.35, 1.17, .046, .050, blue], [.38, 1.255, .052, .050, blue], [.44, 1.26, .036, .036, blue], [.48, 1.25, .017, .018, 0xe9dcc0], [.56, 1.225, .003, .004, 0xb79a6a]], n); m.eyes(.42, 1.268, .041, .010);
  for (const s of [-1, 1]) for (const [x, y, L] of [[.405, 1.285, .05], [.40, 1.245, .06]]) m.feather([x + .03, y, s * .044], [x - L * .5, y - .004, s * .050], [0, 1, 0], .010, 0xffffff, 0xffffff); // 眼上眼下两道白
  for (let k = 0; k < (low ? 5 : 9); k++) { const a = (k / (low ? 4 : 8) - .5) * 1.1, T = [.36 + sin(a) * .13 - .03, 1.30 + cos(a) * .15, 0]; m.pipe([[.37, 1.295, 0], T], .003, 0x2a7f8c, 3); m.lathe(T[0], T[1] - .012, T[2], [[.001, 0, 0x2fb3a8], [.017, .014, 0x2fb3a8], [.001, .034, blue]], 6, .5); } // 冠
  const K = low ? 4 : 7, R = low ? 3 : 5; for (const s of [-1, 1]) for (let j = 0; j < R; j++) for (let k = 0; k < K; k++) { const f = k / (K - 1), q = j / (R - 1), x = .16 - q * .34, y = .78 - f * .19, z = s * (.10 + .10 * sin(PI * (.25 + f * .6))), light = (j + k) % 2; m.feather([x, y, z], [x - .24, y - .05, z * .9], [0, .8, s * .4], .042, q > .7 ? 0xa65a2c : light ? 0xd9c9a4 : 0x5d5344, q > .7 ? 0xc77a3e : light ? 0xefe2c2 : 0x3f3a34); }
  if (fan) { const tiers = low ? [[1.0, 11], [1.55, 15]] : [[.78, 13], [1.12, 19], [1.45, 25], [1.78, 31]]; tiers.forEach(([L, c], j) => { for (let i = 0; i < c; i++) { const a = (i / (c - 1) - .5) * 3.5, b = [-.24 - j * .02, .66, 0], up = [-.12, cos(a), sin(a)], right = [0, -sin(a), cos(a)], e = b.map((v, q) => v + up[q] * L); m.feather(b, e, right, L * (low ? .11 : .062), green, j % 2 ? 0x57b45c : gold, .02); eye(m, e.map((v, q) => v - up[q] * L * .06 + (q ? 0 : .02)), right, up, .10 + j * .012, [1, 0, 0], low); } }); }
  else { const rows = low ? [[.9, 5], [1.6, 7]] : [[.62, 7], [.98, 9], [1.34, 11], [1.70, 11], [2.0, 9]]; rows.forEach(([L, c], j) => { for (let i = 0; i < c; i++) { const q = i / (c - 1) - .5, z = q * (.36 + L * .30), y0 = .70 - abs(q) * .12, y1 = max(.06 + (rows.length - j) * .016, .50 - L * .26) - abs(q) * .03, e = [-.30 - L * (1 - abs(q) * .18), y1, z]; m.feather([-.24, y0, q * .20], e, [0, .1, 1], low ? .085 : .058, green, j % 2 ? 0x4fae58 : gold, .06); eye(m, [e[0] + .09, y1 + .032, z * .96], [0, 0, 1], [-1, 0, 0], .070 + j * .008, [0, 1, 0], low); } }); }
  return m.legs(.02, .50, .075, .014, 0x8d8270, .06);
}
// 鹦鹉：绿身、红嘴、颈上一圈淡红，长尾
export function parrot(low) {
  const m = new Bird(), n = low ? 7 : 11, G = 0x4fb548, H = 0x7ccc55; m.flexed = ([x, y]) => (y > .36 && x > .02 ? min(1, (y - .36) / .14) * .5 : 0);
  m.loft([[-.14, .10, .02, .02, G], [-.09, .17, .062, .058, G], [-.01, .27, .088, .085, H], [.05, .37, .078, .080, H], [.085, .435, .064, .066, H], [.095, .462, .066, .068, 0xe8707e], [.105, .49, .066, .067, H], [.125, .54, .066, .064, H], [.16, .575, .046, .046, H], [.185, .58, .02, .02, H]], n); m.eyes(.155, .555, .058, .011);
  m.loft([[.165, .578, .032, .030, RED], [.205, .565, .028, .030, RED], [.232, .53, .015, .020, RED], [.226, .497, .003, .004, RED]], 7);
  const K = low ? 3 : 5; for (const s of [-1, 1]) for (let j = 0; j < 4; j++) for (let k = 0; k < K; k++) { const f = k / (K - 1), q = j / 3; m.feather([.05 - q * .10 - f * .035, .39 - q * .13, s * (.064 + .030 * sin(PI * (.2 + f * .6)))], [-.05 - q * .13 - f * .03, .25 - q * .13, s * .058], [.75, .25, s * .3], .026, q > .8 ? 0x2c7f9a : 0x3b9a3e, q > .8 ? 0x3fa9c4 : 0x5dbf4c); }
  for (let k = 0; k < 5; k++) { const a = k - 2; m.feather([-.11, .14, a * .012], [-.33 + abs(a) * .05, -.16 + abs(a) * .06, a * .022], [0, .1, 1], .022, 0x3b9a3e, k === 2 ? 0x3f9fd0 : 0x74c850); }
  for (const s of [-1, 1]) m.pipe([[.0, .16, s * .035], [.02, .0, s * .035], [.06, .0, s * .038]], .010, 0xb9a48e); return m;
}
