// 静山寺 · 婆罗浮屠走到跟前看的石构件（#778、#733 的 B1–B4，第一版）：漏孔塔（菱形孔、方形孔两款）、阶梯上的拱门（Kala 兽面、Makara）、小龛、石狮、滴水兽。
// 尺寸照 docs/sutra/places/borobudur.md 第三节；刻成什么样是设计。没有像、没有人脸；龛里、塔里只有一点光。每件近处一份、远处一份；原点在底面中心（龛、门在正面的脚下），朝 +x。
// 别人做的件要换上来比，写在 borobudur-kit.js。cell 的第四个数：.3 自己排石缝（cell 前两个数是第几块、第几层），1 里面的光，2 远处画出来的菱形孔（2.3 方形孔），3 孔的四壁，4 塔里面的后壁。
import { Stone } from './borobudur-body.js';
import { BANDS, CELLS } from './borobudur-relief.js';
import { blobs, block, lathe, smallStupa } from './borobudur-pieces.js';
import { STUPA, WAY } from '../shared/borobudur.js';

const { PI, cos, sin, abs, min, max, hypot, sqrt } = Math;
const unit = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };

// ---- B1 漏孔塔：莲座、串珠、四排孔（壁厚照测绘 .39 米）、方座、八角的刹 ----
const N = 12, ROWS = [.935, 1.335, 1.715, 2.085, 2.43]; // 一圈几个孔；四排的分界
const shell = (y) => (y < 2.05 ? STUPA.bell : STUPA.bell * sqrt(max(0, 1 - ((y - 2.05) / .86) ** 2 * .93))), inner = (y) => min(STUPA.inner, shell(y) - .24);
export function lattice(far, square = false) {
  const s = new Stone(), f = STUPA.foot, B = STUPA.bell, w = 2 * PI / N, V = (r, a, y) => [r * cos(a), y, r * sin(a)], spire = (r, y0, y1, n) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, q = (t) => [cos(t), .2, sin(t)]; s.tri([V(r, a, y0), V(r, b, y0), [0, y1, 0]], [q(a), q(b), q((a + b) / 2)], [[-a * r, y0], [-b * r, y0], [-(a + b) / 2 * r, y1]], [.9, .9, 1.05]); } };
  if (far) {
    lathe(s, [[f, 0, .66], [f - .05, .38, .92], [f - .55, .80, .92], [B, ROWS[0], .9]], 12); lathe(s, [[B, ROWS[0]], [B, ROWS[3]], [shell(ROWS[4]), ROWS[4]]], 12, { flag: square ? 2.3 : 2, uv: (p, q, i) => [q / 12 * N, [0, 3, 4][i]] }); lathe(s, [[shell(ROWS[4]), ROWS[4], 1], [.34, 2.80, 1.02]], 12);
    block(s, 0, 0, .33, .33, 2.72, 3.10, { q: 0, faces: 'nsew' }); spire(.24, 3.10, STUPA.h, 4); return s.build();
  }
  lathe(s, [[f, 0, .60], [f, .15, .86], [f - .14, .20, .76], [f - .03, .32, .92], [f - .03, .40, .98], [f - .19, .58, .92, 'petal'], [f - .36, .60, .82], [f - .36, .66, .84], [f - .50, .81, .94, 'petal'], [B + .17, .83, .82], [B + .17, .90, .95, 'bead'], [B + .02, ROWS[0], .92]], 24);
  const out = (a, y) => unit([cos(a), y < 2.05 ? 0 : .62 * (y - 2.05), sin(a)]);
  for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { // 一格：中间一个孔，四周的石条，孔口磨圆的棱，孔的四壁
    const a0 = (i + (k % 2) * .5) * w, am = a0 + w / 2, a1 = a0 + w, ya = ROWS[k], yb = ROWS[k + 1], yc = (ya + yb) / 2, h = yb - ya, hw = w * (square ? .285 : .372), hh = h * (square ? .40 : .455), ring = (e) => (square ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [am + u * (hw + e / B), yc + v * (hh + e)]) : [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([u, v]) => [am + u * (hw + e * 1.4 / B), yc + v * (hh + e * 1.4)]));
    const box = square ? [[a0, ya], [a1, ya], [a1, yb], [a0, yb]] : [[am, ya], [a1, yc], [am, yb], [a0, yc]], P = (p, r = shell(p[1])) => V(r, p[0], p[1]), uv = (p) => [-p[0] * B, p[1]], joint = (p) => [i + (square ? 0 : .5) + (p[0] - a0) / w + k * 5, k * 2 + 2 * (p[1] - ya) / h], lip = ring(.024), rim = ring(0), dim = (p) => .94 + .06 * (p[1] - ROWS[0]);
    for (let j = 0; j < 4; j++) { const e = (j + 1) % 4, mid = [(rim[j][0] + rim[e][0]) / 2, (rim[j][1] + rim[e][1]) / 2], in_ = unit([sin(am) * (mid[0] - am) * B, yc - mid[1], -cos(am) * (mid[0] - am) * B]), four = [box[j], box[e], lip[e], lip[j]];
      s.soft(four.map((p) => P(p)), four.map((p) => out(...p)), four.map(uv), four.map(dim), .3, four.map(joint));
      const b4 = [lip[j], lip[e], rim[e], rim[j]], n = (p) => unit(out(...p).map((v, q) => v + in_[q])); s.soft([P(lip[j]), P(lip[e]), P(rim[e], shell(rim[e][1]) - .02), P(rim[j], shell(rim[j][1]) - .02)], b4.map(n), b4.map(uv), [1.05, 1.05, 1, 1], .3, b4.map(() => [i + .5, k * 2 + .5]));
      s.soft([P(rim[j], shell(rim[j][1]) - .02), P(rim[e], shell(rim[e][1]) - .02), P(rim[e], inner(rim[e][1])), P(rim[j], inner(rim[j][1]))], [in_, in_, in_, in_], [[.37, 0], [.37, 0], [.17, 0], [.17, 0]], [.85, .85, .4, .4], 3); }
    if (!square) for (const t of [[[a0, ya], [am, ya], [a0, yc]], [[am, ya], [a1, ya], [a1, yc]], [[a0, yb], [am, yb], [a0, yc]], [[am, yb], [a1, yb], [a1, yc]]]) s.tri(t.map((p) => P(p)), t.map((p) => out(...p)), t.map(uv), t.map(dim), .3, t.map(joint));
  }
  for (let j = 0; j < N; j++) { // 里面：看得到对面那一面壁、壁上的孔，脚下一团光
    const a = j * w, b = a + w, m = (a + b) / 2, n = [-cos(m), 0, -sin(m)], q = [n, n, n, n]; for (let k = 0; k < 4; k++) { const y0 = ROWS[k], y1 = ROWS[k + 1]; s.soft([V(inner(y0), a, y0), V(inner(y0), b, y0), V(inner(y1), b, y1), V(inner(y1), a, y1)], q, [[j, k], [j + 1, k], [j + 1, k + 1], [j, k + 1]], [.5, .5, .5, .5], square ? 4.3 : 4); }
    const y = ROWS[0] + .01, r = STUPA.inner, t = ROWS[4], up = [0, 1, 0], dn = [0, -1, 0]; s.tri([V(r, a, y), V(r, b, y), [0, y, 0]], [up, up, up], [[.5, 0], [.5, 0], [.03, 0]], [.5, .5, .5], 1); s.tri([V(inner(t), a, t), V(inner(t), b, t), [0, t + .16, 0]], [dn, dn, dn], [[0, 4.2], [1, 4.2], [.5, 4.3]], [.4, .4, .3], 4);
  }
  lathe(s, [[shell(ROWS[4]), ROWS[4], 1], [.82, 2.60, 1.02], [.60, 2.75, 1.02], [.34, 2.80, .92]], 24);
  block(s, 0, 0, .30, .30, 2.76, 2.85, { ao: [.8, .9] }); block(s, 0, 0, .35, .35, 2.85, 3.02, { ao: [.9, 1] }); block(s, 0, 0, .39, .39, 3.02, 3.10, { ao: [.9, 1.03] });
  lathe(s, [[.25, 3.10, .85], [.25, 3.21, .98], [.19, 3.25, .92], [.15, 3.60, 1], [.075, 3.94, 1.04]], 8, { sharp: .97 }); spire(.075, 3.94, STUPA.h, 8); return s.build();
}

// ---- 揉出来的石雕用的几样形 ----
const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; return (hypot(x, y, z) - 1) * min(...r); };
const cap = (p, a, b, ra, rb) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = max(0, min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - ra - (rb - ra) * t; };
const hoop = (p, c, R, r) => hypot(hypot(p[1] - c[1], p[2] - c[2]) - R, p[0] - c[0]) - r; // 朝 +x 的一个圈
const join = (a, b, k) => { const h = max(0, min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
const dig = (a, b, k) => -join(-a, b, k); // 从 a 里挖掉 b
// 一条弯的：依次连过去，粗细跟着变
const rope = (p, pts, k = .02) => { let d = 9; for (let i = 1; i < pts.length; i++) d = join(d, cap(p, pts[i - 1], pts[i], pts[i - 1][3], pts[i][3]), k); return d; };

// ---- B2 拱门：Kala 的兽面。原点在门楣的下沿、墙面上；a 是离正中多远 ----
const MANE = Array.from({ length: 8 }, (_, i) => { const t = -.10 + i * .222, c = cos(t), q = sin(t), l = .27 + .05 * (i % 2) + .10 * q; const x = .60 * c, y = .60 + .42 * q; return [[.05, y, x, .085], [.13, y + q * l * .55 + .02, x + c * l * .55, .066], [.17, y + q * l + .07, x + c * l * .86, .036], [.21, y + q * l + .06, x + c * l * .62, .024]]; }); // 一绺绺的鬃，梢往回卷
function kala(x, y, z) {
  const a = abs(z), p = [x, y, a]; let d = ell(p, [.0, .60, 0], [.22, .46, .62]);
  d = join(d, ell(p, [.12, .38, .42], [.16, .15, .19]), .05); // 颊
  d = join(d, rope(p, [[.27, .74, .045, .07], [.29, .87, .20, .085], [.22, .88, .38, .07], [.13, .74, .54, .045]], .03), .025); // 竖起来的眉
  d = dig(d, ell(p, [.29, .645, .235], [.10, .135, .145]), .03); // 眼窝
  d = join(d, ell(p, [.205, .645, .235], [.115, .112, .118]), .008); d = join(d, hoop(p, [.265, .645, .235], .125, .020), .008); d = dig(d, hoop(p, [.318, .645, .235], .045, .010), .008); // 圆睁的眼、眼眶、眼珠
  d = join(d, rope(p, [[.24, .80, 0, .055], [.31, .62, 0, .06], [.37, .50, 0, .085]], .03), .03); d = join(d, ell(p, [.32, .455, .125], [.085, .075, .085]), .025); d = dig(d, ell(p, [.415, .425, .10], [.05, .035, .035]), .012); // 鼻
  d = join(d, rope(p, [[.33, .325, 0, .062], [.29, .30, .22, .062], [.20, .33, .46, .058], [.10, .47, .70, .045], [.10, .58, .78, .030]], .03), .015); d = dig(d, rope(p, [[.395, .325, 0, .010], [.352, .30, .22, .010], [.258, .33, .46, .010]], .005), .008); // 上唇，往两边翘
  for (let i = 0; i < 3; i++) { const c = .070 + i * .142, r = .315 - .10 * (c / .42) ** 2; d = min(d, max(cap(p, [r - .03, .27, c], [r - .03, .12, c], .066, .056), .115 - y)); } d = min(d, rope(p, [[.22, .28, .475, .055], [.25, .12, .505, .045], [.26, -.02, .555, .014]], .02)); // 一排平牙、两根獠牙：只有上颚
  d = min(d, max(ell(p, [.06, .22, 0], [.17, .12, .50]), y - .30)); // 口里
  for (const m of MANE) d = join(d, rope(p, m, .02), .018);
  d = join(d, rope(p, [[.08, .30, .62, .075], [.10, .12, .84, .062], [.12, .02, 1.00, .05], [.14, .10, 1.10, .04], [.16, .19, 1.05, .028]], .02), .03); // 两边垂下来、往外卷
  d = join(d, ell(p, [.12, 1.13, 0], [.085, .20, .115]), .03); d = join(d, ell(p, [.20, 1.08, 0], [.045, .11, .05]), .012); d = join(d, rope(p, [[.10, 1.00, .10, .06], [.13, 1.16, .20, .04], [.15, 1.23, .15, .022]], .02), .02); return d; // 顶上一片火焰叶
}
const FACE = CELLS.kala, faceUV = (u, v) => [FACE.u0 + (FACE.u1 - FACE.u0) * (.10 + .80 * u), FACE.v0 + (FACE.v1 - FACE.v0) * v];
// 浮雕图上的兽面贴在微微鼓起来的一片石上：远处的门楣、小龛的楣
function mask(s, x, y, hw, h, out, n, ao = 1) { for (let i = 0; i < n; i++) { const V = (u, v) => [x + out * (v ? .8 : 1) * (1 - (2 * u - 1) ** 2 * .8), y + h * v, hw * (1 - 2 * u)], u0 = i / n, u1 = (i + 1) / n, nz = (u) => unit([1, .12, (1 - 2 * u) * out / hw * 1.6]), c = [faceUV(u0, 0), faceUV(u1, 0), faceUV(u1, 1), faceUV(u0, 1)]; s.soft([V(u0, 0), V(u1, 0), V(u1, 1), V(u0, 1)], [nz(u0), nz(u1), nz(u1), nz(u0)], [[u0, 0], [u1, 0], [u1, h], [u0, h]], [ao, ao, ao, ao], 0, c, 1); } }

export const GATE = { depth: 1.16, open: 2.86 };
export function gate(far) {
  const s = new Stone(), W = WAY.half + .035, w = 1.96, D = GATE.depth, H = GATE.open, X = .20, q = far ? 0 : .02, mid = X - D / 2;
  if (far) {
    for (const g of [-1, 1]) { block(s, mid, g * (W + w) / 2, D / 2, (w - W) / 2, 0, H, { ao: [.55, .98], q, faces: 'nsew' }); smallStupa(s, mid, g * 1.50, H + .76, .16, .62, 4); }
    block(s, mid, 0, D / 2 + .07, w + .08, H, H + .32, { ao: [.7, 1], q, under: true }); let y = H + .32; for (const [hx, hz, t] of [[.54, 1.76, .44], [.44, 1.26, .39], [.34, .76, .32]]) { block(s, mid, 0, hx, hz, y, y + t, { ao: [.85, 1.02], q, faces: 'nsewt' }); y += t; }
    smallStupa(s, mid, 0, y, .34, 1.20, 5); mask(s, X + .08, H - .10, 1.12, 1.34, .30, 8); return s.build();
  }
  for (const g of [-1, 1]) {
    const c = g * (W + w) / 2, hw = (w - W) / 2; block(s, mid, c, D / 2, hw, 0, .34, { ao: [.5, .62], q }); block(s, mid, c, D / 2 - .04, hw - .04, .34, .46, { ao: [.6, .66], q }); block(s, mid - .05, c, D / 2 - .05, hw - .02, .34, H, { ao: [.6, .95], q, faces: 'nsew' }); block(s, mid, c, D / 2, hw + .02, H - .30, H, { ao: [.9, 1], q });
    for (const t of [W + .20, w - .20]) { block(s, X - .07, g * t, .10, .10, .46, H - .30, { ao: [.62, .95], faces: 'nse' }); for (const y of [.46, 1.55, H - .44]) block(s, X - .06, g * t, .13, .14, y, y + .12, { ao: [.7, .98] }); }
    for (const [y, r] of [[H - .46, .10], [H - .31, .22], [H - .16, .36]]) block(s, mid, g * (W - r / 2 + .02), D / 2 - .03, r / 2 + .02, y, y + .155, { ao: [.86, .92], q: .014, under: true }); // 洞顶一层层挑出来
  }
  block(s, mid, 0, D / 2 + .02, w + .04, H, H + .20, { ao: [.62, 1], q, faces: 'nsewt', under: true }); block(s, mid, 0, D / 2 + .08, w + .10, H + .20, H + .32, { ao: [.9, 1], q });
  let y = H + .32; for (const [hx, hz, t] of [[.50, 1.72, .34], [.58, 1.80, .10], [.40, 1.22, .30], [.48, 1.30, .09], [.30, .72, .24], [.37, .79, .08]]) { block(s, mid, 0, hx, hz, y, y + t, { ao: [.8, 1.02], q, under: true }); y += t; } smallStupa(s, mid, 0, y, .34, 1.20, 12);
  for (const g of [-1, 1]) { smallStupa(s, mid, g * 1.50, H + .76, .16, .62, 8); smallStupa(s, mid, g * .98, H + 1.15, .13, .52, 6); }
  blobs(s, (x, y, z) => kala(x - X - .02, y - H + .12, z), [X - .06, H - .24, -1.20], [X + .52, H + 1.30, 1.20], .0575, () => .98); return s.build();
}
// Makara：张着口、鼻子往上卷的水兽，朝 +x。阶梯矮墙的头上、门柱的脚下
function makaraShape(x, y, z) {
  const a = abs(z), p = [x, y, a]; let d = cap([x, y, z], [-.30, .30, 0], [.04, .35, 0], .20, .19); d = join(d, ell(p, [.14, .43, 0], [.21, .18, .17]), .05); d = dig(d, ell(p, [.44, .355, 0], [.27, .060, .125]), .02);
  d = join(d, rope([x, y, z], [[.14, .25, 0, .10], [.38, .235, 0, .075], [.50, .27, 0, .040]]), .03); d = join(d, rope([x, y, z], [[.26, .47, 0, .10], [.44, .53, 0, .075], [.555, .65, 0, .060], [.55, .79, 0, .048], [.45, .835, 0, .036], [.40, .765, 0, .024]]), .03); // 下颚；鼻子卷上去
  d = join(d, ell(p, [.19, .535, .115], [.055, .055, .050]), .01); d = join(d, rope(p, [[.27, .575, .09, .025], [.18, .615, .125, .030], [.07, .575, .15, .02]]), .012); d = min(d, max(cap(p, [.33, .43, .075], [.35, .325, .080], .026, .010), -9)); d = min(d, cap(p, [.42, .455, .05], [.44, .36, .052], .022, .008));
  d = join(d, rope(p, [[.06, .60, .09, .045], [-.05, .70, .11, .035], [-.14, .69, .11, .02]]), .02); for (let i = 0; i < 4; i++) d = join(d, rope(p, [[.02 - i * .11, .44, .14, .035], [-.05 - i * .11, .32, .205, .045], [-.02 - i * .11, .19, .19, .025]]), .014); return d;
}
export function makara(far) { const s = new Stone(); blobs(s, makaraShape, [-.56, .06, -.28], [.64, .92, .28], far ? .17 : .054, () => .96, true); return s.build(); }

// ---- B3 小龛：圆拱的口，楣上一张小兽面，顶上三层、正中一座小塔 ----
export const NICHE = { w: .96, open: .50, h: 1.38, deep: .62 };
export function niche(far) {
  const s = new Stone(), { w, open: o, h, deep: D } = NICHE, y0 = .30, arch = h - o * .75, X = (x, y, z) => [x, y, z], n = far ? 2 : 8, NX = [1, 0, 0], top = y0 + h + .36;
  const arc = far ? [[-o, y0 + arch], [-o * .62, y0 + h - .06], [o * .62, y0 + h - .06], [o, y0 + arch]] : Array.from({ length: n + 1 }, (_, i) => { const a = PI * i / n; return [-o * cos(a), y0 + arch + o * .75 * sin(a)]; }), m = arc.length - 1, shade = (y) => .74 + .24 * (y - y0) / h, F = (pts) => (pts.length === 3 ? s.tri.bind(s) : s.quad.bind(s))(pts.map(([z, y]) => X(0, y, z)), pts.length === 3 ? [NX, NX, NX] : NX, pts.map(([z, y]) => [-z, y]), pts.map(([, y]) => shade(y)));
  const glow = (p, x) => [hypot(p[0], (p[1] - y0 - .42) * .8, (x + D * .62) * 1.1) * 1.15, 0], wall = [[-o, y0], ...arc, [o, y0]];
  if (far) {
    block(s, -.45, 0, .54, w + .09, 0, y0, { ao: [.7, .9], q: 0, faces: 'et' }); for (const g of [-1, 1]) { const i = g < 0 ? 0 : m, j = g < 0 ? 1 : m - 1; F([[g * w, y0], [g * o, y0], [g * o, y0 + arch], [g * w, top]]); F([arc[i], arc[j], [g * w, top]]); s.quad([X(0, y0, g * w), X(-.9, y0, g * w), X(-.9, top, g * w), X(0, top, g * w)], [0, 0, g], [[0, y0], [.9, y0], [.9, top], [0, top]], [.7, .7, .95, .95]); } F([arc[1], arc[2], [w, top], [-w, top]]);
    { const P = [[-o, y0], [o, y0], [o, y0 + arch], [-o, y0 + arch]], x = -.16; s.soft(P.map(([z, y]) => X(x, y, z)), [NX, NX, NX, NX], P.map((p) => glow(p, -D * .62)), [.4, .4, .4, .4], 1); const Q = [arc[0], arc[3], arc[2], arc[1]]; s.soft(Q.map(([z, y]) => X(x, y, z)), [NX, NX, NX, NX], Q.map((p) => glow(p, -D * .62)), [.4, .4, .4, .4], 1); }
    let y = top; for (const [hx, hz, t] of [[.56, w + .12, .16], [.40, w * .66, .26]]) { block(s, -.42, 0, hx, hz, y, y + t, { ao: [.82, 1.02], q: 0, faces: 'nsewt' }); y += t; }
    lathe(s, [[.34, y, .85], [.28, y + .46, 1], [.09, y + .64, 1.02]], 4, { x: -.42 }); for (let i = 0; i < 3; i++) { const a = i * 2.0944, b = a + 2.0944, q = (t) => [cos(t), .15, sin(t)]; s.tri([[-.42 + .11 * cos(a), y + .62, .11 * sin(a)], [-.42 + .11 * cos(b), y + .62, .11 * sin(b)], [-.42, y + 1.08, 0]], [q(a), q(b), q(a + 1.05)], [[0, 0], [.1, 0], [.05, .5]], [.95, .95, 1.05]); } return s.build();
  }
  block(s, -.45, 0, .55, w + .10, 0, .12, { ao: [.66, .85], faces: 'enst' }); block(s, -.45, 0, .53, w + .08, .12, y0, { ao: [.74, .95], faces: 'enst' });
  for (const g of [-1, 1]) F([[g * w, y0], [g * o, y0], [g * o, y0 + arch], [g * w, y0 + arch]]);
  for (let i = 0; i < n; i++) { const e = (z) => z / o * w, [z0, a0] = arc[i], [z1, a1] = arc[i + 1]; F([[z0, a0], [z1, a1], [i === n - 1 ? w : e(z1), top], [i ? e(z0) : -w, top]]); } F([[-w, y0 + arch], [-o, y0 + arch], [-w, top]]); F([[o, y0 + arch], [w, y0 + arch], [w, top]]);
  // 龛里：左右、顶、底、后壁都被那团光照着
  for (let i = 1; i < wall.length; i++) { const a = wall[i - 1], b = wall[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - y0 - .5, l = hypot(mx, my) || 1, k = [0, -my / l, -mx / l]; s.soft([X(0, a[1], a[0]), X(0, b[1], b[0]), X(-D, b[1], b[0]), X(-D, a[1], a[0])], [k, k, k, k], [glow(a, 0), glow(b, 0), glow(b, -D), glow(a, -D)], [.55, .55, .30, .30], 1); }
  { const u = [0, 1, 0]; s.soft([X(0, y0, -o), X(0, y0, o), X(-D, y0, o), X(-D, y0, -o)], [u, u, u, u], [glow([-o, y0], 0), glow([o, y0], 0), glow([o, y0], -D), glow([-o, y0], -D)], [.6, .6, .35, .35], 1); }
  for (let i = 0; i < wall.length; i++) { const a = wall.at(i - 1), b = wall[i], c = [0, y0 + .42]; s.tri([X(-D, a[1], a[0]), X(-D, b[1], b[0]), X(-D, c[1], c[0])], [NX, NX, NX], [glow(a, -D), glow(b, -D), [.02, 0]], [.4, .4, .5], 1); }
  lathe(s, [[.30, y0, .5], [.37, y0 + .09, .75, 'petal'], [.33, y0 + .13, .8], [.38, y0 + .21, .95, 'petal'], [.36, y0 + .23, 1], [.02, y0 + .235, 1]], 10, { x: -.33, rep: 1 / 3 }); // 空着的莲座
  for (const g of [-1, 1]) { block(s, .045, g * (o + .15), .055, .085, y0, y0 + arch + .10, { ao: [.8, 1], faces: 'ens' }); block(s, .06, g * (o + .15), .075, .115, y0, y0 + .10, { ao: [.8, .95], faces: 'enst' }); block(s, .06, g * (o + .15), .08, .12, y0 + arch + .02, y0 + arch + .14, { ao: [.9, 1.03], faces: 'enstb' }); block(s, .03, g * (w - .09), .05, .09, y0, top, { ao: [.8, 1], faces: 'ens', q: 0 }); }
  for (let i = 0; i < n; i++) { const R = (q, r) => { const a = PI * q / n; return [-r * cos(a), y0 + arch + .06 + r * .80 * sin(a)]; }, a = R(i, o + .03), b = R(i + 1, o + .03), c = R(i + 1, o + .19), d = R(i, o + .19), x = .085, k = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2 - y0 - arch], l = hypot(...k); s.quad([a, b, c, d].map(([z, y]) => X(x, y, z)), NX, [a, b, c, d].map(([z, y]) => [-z, y]), [.9, .9, 1.02, 1.02]); s.quad([X(x, d[1], d[0]), X(x, c[1], c[0]), X(0, c[1], c[0]), X(0, d[1], d[0])], [0, k[1] / l, k[0] / l], [[0, 0], [.2, 0], [.2, .1], [0, .1]], [1.04, 1.04, .85, .85]); } // 拱上一圈起棱的边
  mask(s, .09, y0 + h - .06, .37, .46, .10, 6, 1.02);
  for (const g of [-1, 1]) s.quad([X(0, y0, g * w), X(-.9, y0, g * w), X(-.9, top, g * w), X(0, top, g * w)], [0, 0, g], [[0, y0], [.9, y0], [.9, top], [0, top]], [.7, .7, .95, .95]);
  let y = top; for (const [hx, hz, t] of [[.52, w + .06, .07], [.60, w + .14, .10], [.44, w * .78, .10], [.50, w * .84, .06], [.34, w * .52, .12], [.38, w * .56, .06]]) { block(s, -.42, 0, hx, hz, y, y + t, { ao: [.82, 1.02] }); y += t; }
  smallStupa(s, -.42, 0, y, .30, 1.08, 10); for (const g of [-1, 1]) smallStupa(s, -.42, g * w * .80, top + .27, .13, .52, 5); return s.build();
}

// ---- B4 石狮：蹲坐，胸挺起，圆眼、张口，鬃一卷卷。连座高 1.457 米 ----
const CURLS = [...Array.from({ length: 8 }, (_, i) => { const t = -1.1 + i * .38; return [.13, .95 + sin(t) * .225, .045 + max(0, cos(t)) * .20, .056]; }), ...Array.from({ length: 8 }, (_, i) => { const t = -.95 + i * .37; return [.0, .94 + sin(t) * .25, .06 + max(0, cos(t)) * .22, .064]; })], CHEST = Array.from({ length: 9 }, (_, i) => [.21 - .012 * (i % 3) ** 2 - .035 * Math.floor(i / 3), .68 - .10 * Math.floor(i / 3), .035 + .085 * (i % 3), .056]);
function lionBody(p) { // 身子：蹲着，前腿撑直，爪分三趾，尾巴贴着背往上
  let d = ell(p, [-.22, .30, 0], [.30, .27, .25]); d = join(d, ell(p, [-.02, .50, 0], [.24, .32, .22]), .14); d = join(d, ell(p, [.08, .68, 0], [.19, .24, .22]), .08); d = join(d, ell(p, [-.18, .20, .20], [.25, .19, .10]), .04); d = join(d, cap(p, [.02, .07, .24], [.20, .06, .24], .065, .06), .03);
  d = join(d, cap(p, [.17, .54, .14], [.25, .10, .16], .092, .072), .04); d = join(d, ell(p, [.30, .05, .16], [.12, .062, .085]), .02); for (const [a, b, c, r] of CHEST) d = join(d, ell(p, [a, b, c], [r, r, r]), .006); return join(d, rope(p, [[-.46, .16, 0, .05], [-.52, .45, 0, .045], [-.44, .68, 0, .065], [-.36, .84, 0, .03]]), .03);
}
function lionHead(p) { // 头：一圈圈的卷鬃，脸从里面探出来；圆眼、张口、上牙
  let d = ell(p, [.02, .94, 0], [.17, .26, .25]); for (const [a, b, c, r] of CURLS) d = join(d, ell(p, [a, b, c], [r, r, r]), .006);
  let h = ell(p, [.21, .97, 0], [.155, .17, .165]); h = join(h, ell(p, [.35, .925, 0], [.105, .075, .110]), .03); h = join(h, ell(p, [.445, .960, 0], [.036, .036, .058]), .008); h = join(h, ell(p, [.32, .785, 0], [.125, .042, .095]), .015); h = dig(h, ell(p, [.42, .848, 0], [.17, .034, .125]), .008);
  for (const [a, c] of [[.435, .025], [.425, .066], [.39, .10]]) h = min(h, cap(p, [a, .885, c], [a, .838, c], .019, .008)); h = join(h, ell(p, [.325, 1.045, .088], [.058, .056, .056]), .006); h = join(h, rope(p, [[.37, 1.075, .012, .026], [.335, 1.125, .085, .032], [.23, 1.11, .175, .024]]), .008); return join(d, h, .008);
}
export function lion(far) {
  const s = new Stone(), tone = (p) => .74 + .28 * min(1, (p[1] - .2) / .7), P = (x, y, z) => [x, y - .25, abs(z)]; block(s, -.03, 0, .56, .42, 0, far ? .25 : .16, { ao: [.7, 1], q: far ? 0 : .018, faces: 'nsewt' });
  if (far) { blobs(s, (x, y, z) => { const p = P(x, y, z); return min(lionBody(p), lionHead(p)); }, [-.70, .18, -.42], [.56, 1.52, .42], .225, tone, true); return s.build(); }
  block(s, -.03, 0, .50, .37, .16, .25, { ao: [.8, 1], faces: 'nsewt' }); blobs(s, (x, y, z) => lionBody(P(x, y, z)), [-.70, .18, -.42], [.56, 1.30, .42], .088, tone, true); blobs(s, (x, y, z) => lionHead(P(x, y, z)), [-.26, .84, -.36], [.56, 1.56, .36], .0505, tone, true); return s.build();
}

// 滴水兽：墙角上挑出来的一头 Makara，口里是出水的槽。原点在墙角、檐下，朝 +x 挑出 .8 米
export function spout(far) {
  const s = new Stone(); if (!far) block(s, -.10, 0, .22, .20, -.20, .20, { ao: [.75, 1], faces: 'nsewt', under: true });
  blobs(s, (x, y, z) => { const a = abs(z), p = [x, y, a]; let d = cap([x, y, z], [-.15, -.02, 0], [.30, .03, 0], .18, .165); d = join(d, ell(p, [.42, .07, 0], [.20, .16, .155]), .05); d = dig(d, cap([x, y, z], [.52, -.02, 0], [.85, -.03, 0], .055, .075), .015); d = join(d, rope([x, y, z], [[.42, -.09, 0, .085], [.66, -.105, 0, .065], [.76, -.07, 0, .035]]), .02); d = join(d, rope([x, y, z], [[.52, .09, 0, .095], [.67, .13, 0, .072], [.755, .23, 0, .052], [.70, .325, 0, .035], [.63, .29, 0, .022]]), .025); d = join(d, ell(p, [.47, .165, .105], [.05, .05, .045]), .008); d = join(d, rope(p, [[.40, .24, .06, .045], [.27, .30, .09, .035], [.20, .27, .10, .02]]), .02); for (let i = 0; i < 3; i++) d = join(d, rope(p, [[.28 - i * .13, .12, .12, .035], [.20 - i * .13, .0, .175, .042], [.24 - i * .13, -.13, .15, .024]]), .014); return d; }, [-.36, -.24, -.26], [.84, .42, .26], far ? .17 : .059, () => .92, true); return s.build();
}
