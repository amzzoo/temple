// 静山寺 · 婆罗浮屠的石件怎么做（#778）：车出来的、砌出来的、揉出来的三种，小塔、栏上的小塔、中央大塔（实心，不开口）。走到跟前看的漏孔塔、门、龛、狮在 borobudur-carve.js。
// 顶点颜色是受到多少天光；cell 的第四个数是哪一种面，写在 borobudur-carve.js 开头。
import { Stone } from './borobudur-body.js';
import { BANDS } from './borobudur-relief.js';
import { MAIN } from '../shared/borobudur.js';

const PI = Math.PI;
// ---- 车出来的：侧面 [r, y, 亮, 花边]，相邻两段夹角小的接成圆滑的。花边 petal 是一圈莲瓣，bead 是一圈串珠（浮雕图上的，绕一圈 rep 张） ----
export function lathe(s, prof, seg, { x = 0, z = 0, flag = 0, sharp = .75, k = 1, uv = null, rep = 1, from = 0, to = 2 * PI } = {}) {
  const N = []; for (let i = 1; i < prof.length; i++) { const dr = prof[i][0] - prof[i - 1][0], dy = prof[i][1] - prof[i - 1][1], l = Math.hypot(dr, dy) || 1; N.push([dy / l, -dr / l]); }
  const mix = (i, j) => { if (!N[j]) return N[i]; const d = N[i][0] * N[j][0] + N[i][1] * N[j][1]; if (d < sharp) return N[i]; const a = N[i][0] + N[j][0], b = N[i][1] + N[j][1], l = Math.hypot(a, b); return [a / l, b / l]; };
  const wide = Math.max(...prof.map((p) => p[0])), run = [prof[0][1]]; for (let i = 1; i < prof.length; i++) run.push(run[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); // 石缝照侧面走过的长度排，肩上才不会挤在一起
  for (let i = 0; i < N.length; i++) { const a = prof[i], b = prof[i + 1], na = mix(i, i - 1), nb = mix(i, i + 1); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-5) continue;
    for (let j = 0; j < seg; j++) { const t = (q) => from + (to - from) * q / seg, V = ([r, y], q) => [x + r * Math.cos(t(q)), y, z + r * Math.sin(t(q))], M = (n, q) => [n[0] * Math.cos(t(q)), n[1], n[0] * Math.sin(t(q))], u = uv || ((p, q, m) => [-t(q) * wide, run[m]]); s.soft([V(a, j), V(a, j + 1), V(b, j + 1), V(b, j)], [M(na, j), M(na, j + 1), M(nb, j + 1), M(nb, j)], [u(a, j, i), u(a, j + 1, i), u(b, j + 1, i + 1), u(b, j, i + 1)], [(a[2] ?? 1) * k, (a[2] ?? 1) * k, (b[2] ?? 1) * k, (b[2] ?? 1) * k], flag, ...(b[3] ? [[[j, 0], [j + 1, 0], [j + 1, 1], [j, 1]].map(([q, v]) => [-(q / seg) * rep * (b[3] === 'bead' ? 4 : 1), v ? BANDS.petal.v1 : BANDS.petal.v0]), .7] : [])); } }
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

export function finial(far) { const s = new Stone(); block(s, 0, 0, .34, .34, 0, .14, { ao: [.85, 1.02], q: far ? 0 : .018 }); smallStupa(s, 0, 0, .14, .24, .96, far ? 4 : 10); return s.build(); }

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
export function blobs(s, f, lo, hi, cell, ao = null, whole = false) { // whole：整块石头刻的，没有石缝
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), at = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell], K = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]), id = new Map(), P = [], N = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[K(i, j, k)] = f(...at(i, j, k));
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], h = cell * .3;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => F[K(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]), c = [0, 0, 0]; let m = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) c[q] += (a >> q & 1) + ((b >> q & 1) - (a >> q & 1)) * t; m++; } if (!m) continue; let p = [lo[0] + (i + c[0] / m) * cell, lo[1] + (j + c[1] / m) * cell, lo[2] + (k + c[2] / m) * cell], g = [f(p[0] + h, p[1], p[2]) - f(p[0] - h, p[1], p[2]), f(p[0], p[1] + h, p[2]) - f(p[0], p[1] - h, p[2]), f(p[0], p[1], p[2] + h) - f(p[0], p[1], p[2] - h)], l = Math.hypot(...g); if (!(l > 1e-7)) { g[0] = 0; g[1] = l = 1; g[2] = 0; } id.set(K(i, j, k), P.length); P.push(p); N.push(g.map((q) => q / l)); }
  const shade = P.map((p, i) => { const q = p.map((v, a) => v + N[i][a] * cell * 2.2), o = Math.min(1, Math.max(0, f(...q) / (cell * 2.2))); return (.42 + .62 * o) * (ao ? ao(p) : 1); });
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (const [di, dj, dk, a, b] of [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [1, 0, 0], [0, 0, 1]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]]) { if ((F[K(i, j, k)] < 0) === (F[K(i + di, j + dj, k + dk)] < 0)) continue; const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => id.get(K(i - a[0] * u - b[0] * v, j - a[1] * u - b[1] * v, k - a[2] * u - b[2] * v))); if (q.some((v) => v === undefined)) continue; s.soft(q.map((v) => P[v]), q.map((v) => N[v]), q.map((v) => [P[v][2] + P[v][0], P[v][1]]), q.map((v) => shade[v]), whole ? .3 : 0, whole ? q.map(() => [.5, .5]) : null, 0, F[K(i, j, k)] < 0 ? [di, dj, dk] : [-di, -dj, -dk]); }
}
