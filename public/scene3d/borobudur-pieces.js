// 静山寺 · 婆罗浮屠重复的件（#778）：小龛、栏上的小塔、漏孔塔、门（Kala 的门楣）、石狮、中央大塔。每样近处一份细的、远处一份粗的，由 borobudur-cull.js 挑着画。
// 龛里、漏孔塔里都不放像，只留一小团暖白的光；中央大塔是封死的，不开口。尺寸照 docs/sutra/places/borobudur.md 第三节；龛、门、狮的样子是设计。
// 顶点颜色是受到多少天光；cell 的第四个数 lit：1 是里面的光（uv 是离光多远），2 是远处漏孔塔上画出来的孔（uv 是第几列、第几排）。
import * as T from '../vendor/three.module.min.js';
import { Stone } from './borobudur-body.js';
import { STUPA, MAIN, WAY } from '../shared/borobudur.js';

const PI = Math.PI;
// ---- 车出来的：侧面 [r, y, 亮]，相邻两段夹角小的接成圆滑的 ----
export function lathe(s, prof, seg, { x = 0, z = 0, flag = 0, sharp = .75, k = 1, uv = null, from = 0, to = 2 * PI } = {}) {
  const N = []; for (let i = 1; i < prof.length; i++) { const dr = prof[i][0] - prof[i - 1][0], dy = prof[i][1] - prof[i - 1][1], l = Math.hypot(dr, dy) || 1; N.push([dy / l, -dr / l]); }
  const mix = (i, j) => { if (!N[j]) return N[i]; const d = N[i][0] * N[j][0] + N[i][1] * N[j][1]; if (d < sharp) return N[i]; const a = N[i][0] + N[j][0], b = N[i][1] + N[j][1], l = Math.hypot(a, b); return [a / l, b / l]; };
  const wide = Math.max(...prof.map((p) => p[0])), run = [prof[0][1]]; for (let i = 1; i < prof.length; i++) run.push(run[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); // 石缝照侧面走过的长度排，肩上才不会挤在一起
  for (let i = 0; i < N.length; i++) { const a = prof[i], b = prof[i + 1], na = mix(i, i - 1), nb = mix(i, i + 1); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-5) continue;
    for (let j = 0; j < seg; j++) { const t = (q) => from + (to - from) * q / seg, V = ([r, y], q) => [x + r * Math.cos(t(q)), y, z + r * Math.sin(t(q))], M = (n, q) => [n[0] * Math.cos(t(q)), n[1], n[0] * Math.sin(t(q))], u = uv || ((p, q, m) => [-t(q) * wide, run[m]]); s.soft([V(a, j), V(a, j + 1), V(b, j + 1), V(b, j)], [M(na, j), M(na, j + 1), M(nb, j + 1), M(nb, j)], [u(a, j, i), u(a, j + 1, i), u(b, j + 1, i + 1), u(b, j, i + 1)], [(a[2] ?? 1) * k, (a[2] ?? 1) * k, (b[2] ?? 1) * k, (b[2] ?? 1) * k], flag); } }
}
// 方的一块：中心 x、z，底 y0、顶 y1，半宽 hx、hz；棱倒一点角
export function block(s, x, z, hx, hz, y0, y1, { ao = [.85, 1], q = .018, faces = 'nsewtb', flag = 0, under = false } = {}) {
  const V = (a, b, y) => [x + a, y, z + b], put = (P, n, w, A) => s.quad(P, n, [[-w, y0], [w, y0], [w, y1], [-w, y1]], A, null, 0), t = Math.min(q, (y1 - y0) * .4), A = [ao[0], ao[0], ao[1], ao[1]];
  for (const [f, nx, nz, w, d] of [['e', 1, 0, hz, hx], ['w', -1, 0, hz, hx], ['s', 0, 1, hx, hz], ['n', 0, -1, hx, hz]]) if (faces.includes(f)) { const P = (o, u, y) => (nx ? V(nx * o, u, y) : V(u, nz * o, y)); put([P(d, -w, y0), P(d, w, y0), P(d, w, y1 - t), P(d, -w, y1 - t)], [nx, 0, nz], w, A); if (t && faces.includes('t')) s.quad([P(d, -w, y1 - t), P(d, w, y1 - t), P(d - t, w - t, y1), P(d - t, -w + t, y1)], [nx * .7, .7, nz * .7], [[-w, 0], [w, 0], [w, .03], [-w, .03]], [ao[1] * 1.06, ao[1] * 1.06, ao[1] * 1.06, ao[1] * 1.06]); }
  if (faces.includes('b') && (t || under)) s.quad([V(-hx, -hz, y0), V(hx, -hz, y0), V(hx, hz, y0), V(-hx, hz, y0)], [0, -1, 0], [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], Array(4).fill(ao[0] * .6)); // 底：挑出来的檐，从下面看不能是空的
  if (faces.includes('t')) s.quad([V(-hx + t, -hz + t, y1), V(hx - t, -hz + t, y1), V(hx - t, hz - t, y1), V(-hx + t, hz - t, y1)], [0, 1, 0], [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], [ao[1], ao[1], ao[1], ao[1]]);
}

// 一座小塔（龛顶、栏上）：座、钟身、方座、收尖的刹
const bell = (r, h, a = .9) => [[r * 1.22, 0, a * .8], [r * 1.22, h * .07, a], [r * 1.05, h * .10, a * .9], [r * 1.05, h * .14, a * .9], [r * 1.12, h * .17, a], [r, h * .21, a * .9], [r * .985, h * .34, 1], [r * .90, h * .46, 1.02], [r * .66, h * .555, 1.03], [r * .30, h * .60, 1]];
export function smallStupa(s, x, z, y, r, h, seg) { const p = (l) => l.map(([a, b, c]) => [a, y + b, c]); if (seg > 6) lathe(s, p(bell(r, h)), seg, { x, z }); else lathe(s, p([[r * 1.2, 0, .8], [r * 1.15, h * .13, .92], [r, h * .22, .95], [r * .93, h * .42, 1], [r * .3, h * .6, 1.02]]), seg, { x, z }); block(s, x, z, r * .30, r * .30, y + h * .585, y + h * .68, { q: seg > 6 ? .01 : 0, ao: [.8, 1] }); lathe(s, p([[r * .20, h * .68, .9], [r * .15, h * .74, 1], [.004, h, 1.05]]), Math.max(4, seg - 4), { x, z }); }

// ---- 龛：原点在台面上、龛的正面，朝 +x，往里是 -x。宽约 2 米，连小塔高约 3.3 米 ----
export const NICHE = { w: .96, open: .50, h: 1.38, deep: .62 };
export function niche(far) {
  const s = new Stone(), { w, open: o, h, deep: D } = NICHE, y0 = .30, arch = h - o * .75, X = (x, y, z) => [x, y, z], n = far ? 3 : 8;
  block(s, -.45, 0, .55, w + .10, 0, .12, { ao: [.66, .85], faces: far ? 'enst' : 'enst' }); if (!far) { block(s, -.45, 0, .49, w + .04, .12, .20, { ao: [.7, .8] }); } block(s, -.45, 0, .53, w + .08, far ? .12 : .20, y0, { ao: [.8, .95] });
  // 正面的墙：中间开一个圆拱的口
  const arc = Array.from({ length: n + 1 }, (_, i) => { const a = PI * i / n; return [-o * Math.cos(a), y0 + arch + o * .75 * Math.sin(a)]; }), top = y0 + h + .36, N = [1, 0, 0], F = (pts, ao) => s.quad(pts.map(([z, y]) => X(0, y, z)), N, pts.map(([z, y]) => [-z, y]), ao || pts.map(([, y]) => .74 + .24 * (y - y0) / h));
  for (const g of [-1, 1]) F([[g * w, y0], [g * o, y0], [g * o, y0 + arch], [g * w, y0 + arch]]);
  for (let i = 0; i < n; i++) { const [z0, a0] = arc[i], [z1, a1] = arc[i + 1], e = (z) => (n === 3 ? z : z) / o * w; F([[z0, a0], [z1, a1], [i === n - 1 ? w : e(z1), top], [i ? e(z0) : -w, top]]); } F([[-w, y0 + arch], [-o, y0 + arch], [-w, top], [-w, top]]); F([[o, y0 + arch], [w, y0 + arch], [w, top], [w, top]]);
  // 龛里：左右、顶、底、后壁都被那团光照着
  const wall = [[-o, y0], ...arc, [o, y0]], glow = (p, x) => [Math.hypot(p[0], (p[1] - y0 - .42) * .8, (x + D * .62) * 1.1) * 1.15, 0];
  for (let i = 1; i < wall.length; i++) { const a = wall[i - 1], b = wall[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - y0 - .5, l = Math.hypot(mx, my) || 1, P = [X(0, a[1], a[0]), X(0, b[1], b[0]), X(-D, b[1], b[0]), X(-D, a[1], a[0])], n = [0, -my / l, -mx / l]; s.soft(P, [n, n, n, n], [glow(a, 0), glow(b, 0), glow(b, -D), glow(a, -D)], [.55, .55, .30, .30], 1); }
  { const P = [X(0, y0, -o), X(0, y0, o), X(-D, y0, o), X(-D, y0, -o)], u = [0, 1, 0]; s.soft(P, [u, u, u, u], [glow([-o, y0], 0), glow([o, y0], 0), glow([o, y0], -D), glow([-o, y0], -D)], [.6, .6, .35, .35], 1); }
  for (let i = 0; i < wall.length; i++) { const a = wall.at(i - 1), b = wall[i], c = [0, y0 + .42], P = [X(-D, a[1], a[0]), X(-D, b[1], b[0]), X(-D, c[1], c[0]), X(-D, c[1], c[0])]; s.soft(P, [N, N, N, N], [glow(a, -D), glow(b, -D), [.02, 0], [.02, 0]], [.4, .4, .5, .5], 1); }
  if (!far) { // 空着的莲座
    lathe(s, [[.30, y0, .5], [.36, y0 + .07, .7], [.30, y0 + .12, .7], [.38, y0 + .20, .9], [.36, y0 + .23, 1], [0, y0 + .235, 1]], 12, { x: -.33 });
    for (const g of [-1, 1]) { block(s, .045, g * (o + .15), .055, .085, y0, y0 + arch + .10, { ao: [.8, 1], faces: 'enst' }); block(s, .06, g * (o + .15), .075, .115, y0, y0 + .10, { ao: [.8, .95] }); block(s, .06, g * (o + .15), .08, .12, y0 + arch + .02, y0 + arch + .14, { ao: [.9, 1.03] }); block(s, .03, g * (w - .09), .05, .09, y0, top, { ao: [.8, 1], faces: 'enst' }); }
    for (let i = 0; i < n; i++) { const R = (q, r) => { const a = PI * q / n; return [-r * Math.cos(a), y0 + arch + .06 + r * .80 * Math.sin(a)]; }, a = R(i, o + .03), b = R(i + 1, o + .03), c = R(i + 1, o + .19), d = R(i, o + .19), x = .085, m = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2 - y0 - arch], l = Math.hypot(...m); s.quad([a, b, c, d].map(([z, y]) => X(x, y, z)), N, [a, b, c, d].map(([z, y]) => [-z, y]), [.9, .9, 1.02, 1.02]); s.quad([X(x, d[1], d[0]), X(x, c[1], c[0]), X(0, c[1], c[0]), X(0, d[1], d[0])], [0, m[1] / l, m[0] / l], [[0, 0], [.2, 0], [.2, .1], [0, .1]], [1.04, 1.04, .85, .85]); } // 拱上一圈起棱的边
    block(s, .10, 0, .07, .12, y0 + h + .10, y0 + h + .38, { ao: [.95, 1.05] }); block(s, .13, 0, .06, .055, y0 + h + .16, y0 + h + .30, { ao: [1, 1.05] });
  }
  for (const g of [-1, 1]) s.quad([X(0, y0, g * w), X(-.9, y0, g * w), X(-.9, top, g * w), X(0, top, g * w)], [0, 0, g], [[0, y0], [.9, y0], [.9, top], [0, top]], [.7, .7, .95, .95]);
  // 顶：三层收上去，正中一座小塔，两旁各一座小的
  let y = top; for (const [hx, hz, t] of far ? [[.56, w + .12, .16], [.40, w * .66, .26]] : [[.52, w + .06, .07], [.60, w + .14, .10], [.44, w * .78, .10], [.50, w * .84, .06], [.34, w * .52, .12], [.38, w * .56, .06]]) { block(s, -.42, 0, hx, hz, y, y + t, { ao: [.82, 1.02], q: far ? 0 : .018 }); y += t; }
  smallStupa(s, -.42, 0, y, .30, 1.08, far ? 6 : 12); if (!far) for (const g of [-1, 1]) smallStupa(s, -.42, g * w * .80, top + .27, .13, .52, 6);
  return s.build();
}
export function finial(far) { const s = new Stone(); block(s, 0, 0, .34, .34, 0, .14, { ao: [.85, 1.02], q: far ? 0 : .018 }); smallStupa(s, 0, 0, .14, .24, .96, far ? 4 : 10); return s.build(); }

// ---- 漏孔塔：莲座、钟身四排孔（下面三排菱形，最上一排方的）、方座、八角的刹。里面只有光 ----
const HOLES = { n: 16, rows: [[1.18, .42], [1.55, .42], [1.92, .40], [2.27, .34]] }; // 每排几个；每排的中线高、孔高
const shell = (y) => (y < 2.05 ? STUPA.bell : STUPA.bell * Math.sqrt(Math.max(0, 1 - ((y - 2.05) / .86) ** 2 * .93)));
export function lattice(far) {
  const s = new Stone(), f = STUPA.foot, S = far ? 12 : 32, foot = far ? [[f, 0, .66], [f, .18, .86], [f * .86, .30, .82], [f * .93, .52, .96], [f * .74, .62, .9], [f * .62, .86, .92], [STUPA.bell + .06, .92, .95]] : [[f, 0, .62], [f, .14, .86], [f - .05, .17, .88], [f - .12, .19, .78], [f - .16, .26, .80], [f - .03, .34, .92], [f + .0, .43, .98], [f - .06, .52, 1], [f - .28, .56, .86], [f - .34, .60, .80], [f - .34, .66, .84], [f - .44, .69, .92], [f - .52, .78, .96], [f - .70, .83, .86], [STUPA.bell + .12, .85, .82], [STUPA.bell + .12, .90, .92], [STUPA.bell + .04, .93, .95]];
  lathe(s, foot, S); const y0 = .93, y1 = 2.52;
  if (far) lathe(s, [[STUPA.bell, y0], [STUPA.bell, 1.36], [STUPA.bell, 1.74], [STUPA.bell, 2.09], [shell(2.44), 2.44]], 12, { flag: 2, uv: (p, q, i) => [q / 12 * HOLES.n, i] }); else {
    const n = HOLES.n, D = STUPA.bell - STUPA.inner - .12, edges = [y0, 1.365, 1.735, 2.10, 2.44], V = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
    HOLES.rows.forEach(([yc, h], k) => { for (let i = 0; i < n; i++) { // 一格：中间一个孔，四周的石条，孔的四壁
      const w = 2 * PI / n, a0 = (i + (k % 2) * .5) * w, am = a0 + w / 2, ya = edges[k], yb = edges[k + 1], sq = k === 3, hw = w * (sq ? .27 : .36), hole = sq ? [[am - hw, yc - h * .36], [am + hw, yc - h * .36], [am + hw, yc + h * .36], [am - hw, yc + h * .36]] : [[am, yc - h * .46], [am + hw, yc], [am, yc + h * .46], [am - hw, yc]];
      const box = sq ? [[a0, ya], [a0 + w, ya], [a0 + w, yb], [a0, yb]] : [[am, ya], [a0 + w, yc], [am, yb], [a0, yc]], nrm = (a, y) => { const t = y < 2.05 ? 0 : .55 * (y - 2.05); return [Math.cos(a), t, Math.sin(a)]; };
      const Q = (p, r = shell(p[1])) => V(r, p[0], p[1]), uv = (p) => [-p[0] * STUPA.bell, p[1]]; for (let j = 0; j < 4; j++) { const b = box[j], c = box[(j + 1) % 4], d = hole[(j + 1) % 4], e = hole[j]; s.soft([Q(b), Q(c), Q(d), Q(e)], [b, c, d, e].map((p) => nrm(...p)), [b, c, d, e].map(uv), [.92, .92, 1, 1]);
        const mx = (e[0] + d[0]) / 2 - am, my = (e[1] + d[1]) / 2 - yc, l = Math.hypot(mx * STUPA.bell, my), ns = [Math.sin(am) * mx * STUPA.bell / l, -my / l, -Math.cos(am) * mx * STUPA.bell / l]; s.soft([Q(e), Q(d), Q(d, shell(d[1]) - D), Q(e, shell(e[1]) - D)], [ns, ns, ns, ns], [[.35, 0], [.35, 0], [.20, 0], [.20, 0]], [.75, .75, .4, .4], 3); }
      if (!sq) for (const [p, q, r] of [[[a0, ya], [am, ya], [a0, yc]], [[am, ya], [a0 + w, ya], [a0 + w, yc]], [[a0, yb], [am, yb], [a0, yc]], [[am, yb], [a0 + w, yb], [a0 + w, yc]]]) s.soft([Q(p), Q(q), Q(r), Q(r)], [p, q, r, r].map((v) => nrm(...v)), [p, q, r, r].map(uv), [.92, .92, .92, .92]);
    } });
    for (let j = 0; j < 12; j++) for (let k = 0; k < 4; k++) { const r = STUPA.inner + .16, a = (q) => q / 12 * 2 * PI, y = (q) => y0 + (y1 - y0) * q / 4, u = (q) => [Math.abs(y(q) - 1.35) * .85, 0], P = [V(r, a(j), y(k)), V(r, a(j + 1), y(k)), V(r, a(j + 1), y(k + 1)), V(r, a(j), y(k + 1))], n = [Math.cos(a(j)), 0, Math.sin(a(j))]; s.soft(P, [n, n, n, n], [u(k), u(k), u(k + 1), u(k + 1)], [.4, .4, .3, .3], 1); } // 里面的光：下面亮，往上暗
  }
  lathe(s, far ? [[shell(2.44), 2.44, 1], [.62, 2.72, 1.03], [.34, 2.80, 1]] : [[shell(2.44), 2.44, 1], [.80, 2.62, 1.02], [.62, 2.74, 1.03], [.34, 2.80, .95]], far ? 12 : 32);
  if (far) { block(s, 0, 0, .32, .32, 2.74, 3.10, { q: 0 }); lathe(s, [[.20, 3.10, .9], [.15, 3.3, 1], [.03, STUPA.h, 1.05]], 6); } else { block(s, 0, 0, .29, .29, 2.76, 2.84, { ao: [.8, .9] }); block(s, 0, 0, .34, .34, 2.84, 3.02, { ao: [.9, 1] }); block(s, 0, 0, .38, .38, 3.02, 3.10, { ao: [.9, 1.03] }); lathe(s, [[.24, 3.10, .85], [.22, 3.20, .95], [.25, 3.24, 1], [.18, 3.29, .95], [.14, 3.62, 1], [.05, 3.96, 1.04], [.02, STUPA.h, 1.05]], 8, { sharp: .97 }); }
  return s.build();
}

// ---- 中央大塔：实心，不开口；一圈圈的座、莲瓣、钟身、方座、素的尖刹 ----
export function mainStupa(low) {
  const s = new Stone(), R = MAIN.r, S = low ? 40 : 72, B = MAIN.bell, p = [[R, 0, .62], [R, .42, .84], [R - .08, .48, .9], [R - .22, .52, .80], [R - .30, .72, .82], [R - .10, .98, .94], [R - .02, 1.22, 1], [R - .16, 1.44, 1.02], [R - .62, 1.56, .86], [R - .78, 1.62, .78], [R - .78, 1.80, .82], [R - .92, 1.86, .92], [R - 1.02, 2.10, .96], [R - 1.5, 2.22, .84], [R - 1.62, 2.28, .78], [R - 1.62, 2.44, .84], [R - 1.86, 2.62, .96], [R - 2.30, 2.82, 1], [B + .42, 2.92, .86], [B + .42, 3.10, .92], [B + .16, 3.18, .84], [B + .08, 3.30, .84]];
  lathe(s, p, S); lathe(s, [[B + .02, 3.30, .84], [B, 3.6, .94], [B + .02, 4.6, 1], [B - .02, 5.1, 1], [B - .02, 5.12, 1], [B + .09, 5.16, 1.02], [B + .09, 5.40, 1.02], [B - .03, 5.44, .96], [B - .10, 6.0, 1], [B * .945, 6.7, 1.01], [B * .86, 7.35, 1.02], [B * .72, 7.95, 1.03], [B * .52, 8.42, 1.04], [B * .30, 8.66, 1.02], [1.3, 8.70, .92]], S, { sharp: .8 });
  for (const [h, a, b] of [[1.18, 8.62, 8.86], [1.34, 8.86, 9.52], [1.52, 9.52, 9.74], [1.40, 9.74, 9.9]]) block(s, 0, 0, h, h, a, b, { ao: [.86, 1.02], q: .04 });
  lathe(s, [[1.12, 9.9, .82], [1.12, 10.2, .95], [.96, 10.28, .9], [.90, 10.6, 1], [.74, 11.9, 1.02], [.76, 11.98, 1.02], [.76, 12.12, 1.02], [.62, 12.2, .95], [.44, 13.9, 1.02], [.16, 15.7, 1.05], [.02, MAIN.top, 1.05]], low ? 10 : 16, { sharp: .97 });
  const petals = (r, y, h, n, w) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, c = Math.cos(a), d = Math.sin(a), V = (u, v, o) => [(r + o) * c - u * d, y + v * h, (r + o) * d + u * c], m = [c, .35, d]; const L = [[-.5, 0], [-.5, .55], [-.28, .85], [0, 1], [.28, .85], [.5, .55], [.5, 0]].map(([u, v]) => [u * w, v]); for (let j = 1; j < L.length; j++) { const [u0, v0] = L[j - 1], [u1, v1] = L[j]; s.soft([V(0, .4, .16), V(0, .4, .16), V(u1, v1, .02 + .05 * v1), V(u0, v0, .02 + .05 * v0)], [m, m, [c - d * u1 / w, .2, d + c * u1 / w], [c - d * u0 / w, .2, d + c * u0 / w]], [[0, 0], [0, 0], [u1, v1], [u0, v0]], [1.05, 1.05, .84, .84]); } } };
  petals(R - .13, .70, .62, low ? 36 : 60, .74); petals(R - 1.86, 2.50, .5, low ? 28 : 48, .70); return s.build();
}

// ---- 圆团团揉出来的形体：给一条「离表面多远」的式子，铺出网格（surface nets） ----
export function blobs(s, f, lo, hi, cell, ao = null) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), at = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell], K = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]), id = new Map(), P = [], N = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[K(i, j, k)] = f(...at(i, j, k));
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], h = cell * .3;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => F[K(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]), c = [0, 0, 0]; let m = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) c[q] += (a >> q & 1) + ((b >> q & 1) - (a >> q & 1)) * t; m++; } if (!m) continue; const p = [lo[0] + (i + c[0] / m) * cell, lo[1] + (j + c[1] / m) * cell, lo[2] + (k + c[2] / m) * cell], g = [f(p[0] + h, p[1], p[2]) - f(p[0] - h, p[1], p[2]), f(p[0], p[1] + h, p[2]) - f(p[0], p[1] - h, p[2]), f(p[0], p[1], p[2] + h) - f(p[0], p[1], p[2] - h)], l = Math.hypot(...g) || 1; id.set(K(i, j, k), P.length); P.push(p); N.push(g.map((q) => q / l)); }
  const shade = P.map((p, i) => { const q = p.map((v, a) => v + N[i][a] * cell * 2.2), o = Math.min(1, Math.max(0, f(...q) / (cell * 2.2))); return (.42 + .62 * o) * (ao ? ao(p) : 1); });
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (const [di, dj, dk, a, b] of [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [1, 0, 0], [0, 0, 1]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]]) { if ((F[K(i, j, k)] < 0) === (F[K(i + di, j + dj, k + dk)] < 0)) continue; const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => id.get(K(i - a[0] * u - b[0] * v, j - a[1] * u - b[1] * v, k - a[2] * u - b[2] * v))); if (q.some((v) => v === undefined)) continue; s.soft(q.map((v) => P[v]), q.map((v) => N[v]), q.map((v) => [P[v][2] + P[v][0], P[v][1]]), q.map((v) => shade[v])); }
}
const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], l = Math.hypot(x, y, z); return (l - 1) * Math.min(...r); };
const cap = (p, a, b, ra, rb) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = Math.max(0, Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - ra - (rb - ra) * t; };
const join = (a, b, k) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };

// 石狮：蹲坐，胸挺起，鬃一卷卷，张着口。朝 +x，高约 1.25 米，连座 1.5 米
const lionShape = (x, y, z) => { const p = [x, y, Math.abs(z)];
  let d = ell(p, [-.22, .30, 0], [.30, .27, .26]); d = join(d, ell(p, [-.02, .50, 0], [.24, .32, .22]), .14); d = join(d, ell(p, [.10, .66, 0], [.18, .22, .20]), .10); d = join(d, ell(p, [-.18, .20, .20], [.25, .19, .11]), .06); d = join(d, cap(p, [.02, .07, .24], [.20, .06, .24], .065, .06), .04);
  d = join(d, cap(p, [.17, .52, .13], [.25, .10, .15], .085, .068), .05); d = join(d, ell(p, [.30, .05, .15], [.11, .055, .075]), .03);
  let h = ell(p, [.17, .96, 0], [.20, .20, .19]); h = join(h, ell(p, [.33, .91, 0], [.11, .10, .115]), .05); h = Math.max(h, -ell(p, [.42, .855, 0], [.13, .032, .085])); h = join(h, ell(p, [.34, .81, 0], [.10, .035, .085]), .02); h = join(h, ell(p, [.415, .965, 0], [.045, .035, .05]), .02); h = join(h, ell(p, [.315, 1.03, .085], [.05, .045, .05]), .02); h = join(h, ell(p, [.10, 1.12, .15], [.045, .07, .04]), .03);
  for (let i = 0; i < 9; i++) { const a = -.5 + i * .46; h = join(h, ell(p, [.03 - .02 * (i % 2), .92 + Math.sin(a + .9) * .22, .02 + Math.max(0, Math.cos(a + .9)) * .20], [.09, .075, .075]), .02); } for (let i = 0; i < 6; i++) h = join(h, ell(p, [.13 - .02 * i, .80 - .055 * i, .15 + .012 * (i % 2)], [.075, .055, .06]), .02);
  d = join(d, h, .04); d = join(d, cap(p, [-.46, .20, 0], [-.52, .55, 0], .05, .045), .04); return join(d, ell(p, [-.50, .66, 0], [.075, .12, .075]), .03); };
export function lion(far) {
  const s = new Stone(); block(s, -.03, 0, .56, .42, 0, .16, { ao: [.7, 1] }); block(s, -.03, 0, .50, .37, .16, .25, { ao: [.8, 1] }); blobs(s, (x, y, z) => lionShape(x, y - .25, z), [-.70, .18, -.42], [.56, 1.52, .42], far ? .165 : .058, (p) => .72 + .3 * Math.min(1, (p[1] - .2) / .7)); return s.build();
}

// ---- 门：两边的门柱、门楣上一个 Kala 的兽面、三层收上去的顶。原点在外墙脚的正中，朝 +x；两边的 Makara 从门脚往外卷 ----
const kalaShape = (x, y, z) => { const a = Math.abs(z), p = [x, y, a]; let d = ell(p, [.04, .42, 0], [.20, .33, .46]); d = join(d, ell(p, [.17, .50, .20], [.13, .125, .13]), .03); d = join(d, ell(p, [.28, .50, .20], [.05, .055, .055]), .008); d = join(d, cap(p, [.20, .66, .07], [.16, .64, .36], .05, .035), .03); d = join(d, ell(p, [.24, .36, 0], [.12, .10, .12]), .03); d = join(d, ell(p, [.24, .32, .10], [.075, .06, .065]), .02); d = join(d, cap(p, [.17, .20, 0], [.12, .24, .42], .07, .06), .03);
  for (let i = 0; i < 4; i++) d = Math.min(d, cap(p, [.21 - .012 * i, .17, .045 + i * .09], [.20 - .012 * i, .055, .045 + i * .09], .036, .008)); d = Math.min(d, cap(p, [.16, .22, .40], [.18, .0, .44], .045, .012));
  for (let i = 0; i < 6; i++) { const t = .12 + i * .29, c = Math.cos(t), q = Math.sin(t); d = join(d, cap(p, [.05, .40 + q * .30, c * .42], [.10, .42 + q * .50, c * .64], .075, .02), .025); } d = join(d, ell(p, [.18, .78, 0], [.07, .12, .07]), .03); d = join(d, cap(p, [.08, .22, .44], [.10, .10, .66], .07, .05), .04); return join(d, cap(p, [.10, .10, .66], [.12, .30, .76], .05, .025), .03); };
const makaraShape = (x, y, z) => { const p = [x, y, z]; let d = cap(p, [-.30, .30, 0], [.05, .34, 0], .20, .19); d = join(d, ell(p, [.16, .42, 0], [.21, .19, .18]), .06); d = Math.max(d, -ell(p, [.42, .34, 0], [.24, .055, .13])); d = join(d, cap(p, [.20, .24, 0], [.42, .22, 0], .085, .05), .03); d = join(d, cap(p, [.30, .46, 0], [.50, .60, 0], .09, .065), .03); d = join(d, cap(p, [.50, .60, 0], [.46, .80, 0], .065, .035), .03); d = join(d, ell([x, y, Math.abs(z)], [.20, .54, .12], [.055, .055, .05]), .02); d = join(d, ell([x, y, Math.abs(z)], [.0, .58, .10], [.10, .06, .04]), .02); for (let i = 0; i < 4; i++) d = join(d, ell([x, y, Math.abs(z)], [-.28 + i * .12, .30, .17], [.075, .10, .05]), .015); return d; };
export const GATE = { depth: 1.16, open: 2.86 };
export function gate(far) {
  const s = new Stone(), W = WAY.half + .035, w = 1.96, D = GATE.depth, H = GATE.open, X = .20, q = far ? 0 : .02;
  for (const g of [-1, 1]) { const c = g * (W + w) / 2, hw = (w - W) / 2; block(s, X - D / 2, c, D / 2, hw, 0, .34, { ao: [.5, .62], q }); if (!far) block(s, X - D / 2, c, D / 2 - .04, hw - .04, .34, .46, { ao: [.6, .66], q }); block(s, X - D / 2 - .05, c, D / 2 - .05, hw - .02, .34, H, { ao: [.6, .95], q, faces: 'nsew' }); block(s, X - D / 2, c, D / 2, hw + .02, H - .30, H, { ao: [.9, 1], q });
    if (!far) { block(s, X - .07, g * (W + .22), .10, .10, .46, H - .30, { ao: [.62, .95], faces: 'nse' }); block(s, X - .07, g * (w - .22), .10, .10, .46, H - .30, { ao: [.62, .95], faces: 'nse' }); for (const y of [.46, 1.55, H - .44]) for (const t of [W + .22, w - .22]) block(s, X - .06, g * t, .13, .14, y, y + .12, { ao: [.7, .98] }); } }
  block(s, X - D / 2, 0, D / 2 + .02, w + .04, H, H + .20, { ao: [.62, 1], q, faces: 'nsewt' }); s.quad([[X, H, -W], [X, H, W], [X - D, H, W], [X - D, H, -W]], [0, -1, 0], [[0, 0], [1.6, 0], [1.6, 1.1], [0, 1.1]], [.5, .5, .4, .4]); block(s, X - D / 2, 0, D / 2 + .08, w + .10, H + .20, H + .32, { ao: [.9, 1], q });
  let y = H + .32; for (const [hx, hz, t] of [[.50, 1.72, .34], [.58, 1.80, .10], [.40, 1.22, .30], [.48, 1.30, .09], [.30, .72, .24], [.37, .79, .08]]) { block(s, X - D / 2, 0, hx, hz, y, y + t, { ao: [.8, 1.02], q, under: true }); y += t; } smallStupa(s, X - D / 2, 0, y, .34, 1.20, far ? 6 : 12);
  for (const g of [-1, 1]) { smallStupa(s, X - D / 2, g * 1.50, H + .76, .16, .62, far ? 5 : 8); smallStupa(s, X - D / 2, g * .98, H + 1.15, .13, .52, far ? 5 : 8); }
  blobs(s, (x, y, z) => kalaShape((x - X - .02) / 1.18, (y - H + .16) / 1.18, z / 1.18) * 1.18, [X - .06, H - .30, -1.08], [X + .46, H + 1.02, 1.08], far ? .16 : .062, (p) => .96); return s.build();
}
export function makara(far) { const s = new Stone(); blobs(s, (x, y, z) => makaraShape(x, y, z), [-.56, .06, -.28], [.64, .92, .28], far ? .13 : .06, () => .95); return s.build(); }
