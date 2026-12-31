// 婆罗浮屠的石狮（#733 B4，第二版）：先用「离表面多远」的式子揉出细的，再减到几千面，写成 public/scene3d/borobudur-lion.js。
//   node scripts/borobudur-lion.mjs            重算、写文件（约半分钟，几百 MB）
// 依据 Leemans p.14–15：蹲坐、张口，头后、颈、胸前都是浓密的卷鬃，尾巴贴着脊背一直升到头；「狮、虎合起来，也有一点牛」。别的细部是设计。
// 左右一样，只算 z ≥ 0 的一半。y = 0 是座面，朝 +x。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const { PI, cos, sin, abs, min, max, hypot, sqrt, atan2, exp } = Math;

// ---- 形 ----
const join = (a, b, k) => { const h = max(0, min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
const dig = (a, b, k) => -join(-a, b, k);
const ell = (x, y, z, a, b, c, r, s, t) => { const u = (x - a) / r, v = (y - b) / s, w = (z - c) / t, k = hypot(u, v, w), g = hypot(u / r, v / s, w / t); return g < 1e-9 ? -min(r, s, t) : k * (k - 1) / g; };
const box = (x, y, z, a, b, c, r, s, t, e) => { const u = abs(x - a) - r + e, v = abs(y - b) - s + e, w = abs(z - c) - t + e; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(0, max(u, v, w)) - e; };
const cap = (x, y, z, A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], u = x - A[0], v = y - A[1], w = z - A[2], t = max(0, min(1, (u * dx + v * dy + w * dz) / (dx * dx + dy * dy + dz * dz))); return hypot(u - dx * t, v - dy * t, w - dz * t) - A[3] - (B[3] - A[3]) * t; };
const rope = (x, y, z, P, k = .02) => { let d = 9; for (let i = 1; i < P.length; i++) d = join(d, cap(x, y, z, P[i - 1], P[i]), k); return d; };
const unit = (v) => { const l = hypot(...v); return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// 一个螺卷：鼓起来的圆饼，面上一道螺旋的沟
const snail = (c, n, R, hand = 1, h = .62, from = 0) => { n = unit(n); const u = unit(cross([0, 1, .001], n)), v = cross(n, u); return { c, n, u, v, R, hand, h: R * h, from }; };
const curl = (x, y, z, s) => { const a = x - s.c[0], b = y - s.c[1], c = z - s.c[2], l = hypot(a, b, c); if (l > s.R * 1.9) return l - s.R * 1.05; const u = a * s.u[0] + b * s.u[1] + c * s.u[2], v = a * s.v[0] + b * s.v[1] + c * s.v[2], w = a * s.n[0] + b * s.n[1] + c * s.n[2], r = hypot(u, v), q = r / s.R; return ell(u, v, w, 0, 0, 0, s.R, s.R, s.h) - s.R * .10 * cos(2 * PI * (q * 1.55 - s.hand * atan2(v, u) / (2 * PI) + s.from)) * min(1, q * 4) * (w > 0 ? 1 : 0) * max(0, 1 - max(0, q - .9) * 5); };

const MANE = [];
const ring = (n, t0, t1, x, y, ry, rz, R, lean, back = 0) => { for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * i / (n - 1), s = sin(t), c = cos(t); MANE.push(snail([x - back * (1 - s) * .5, y + ry * s, max(0, rz * c)], [lean, s, c], R, i % 2 ? 1 : 1, .62, i * .13)); } };
ring(6, 1.12, -.95, .135, .925, .235, .245, .068, .75);   // 贴着脸的一圈
ring(6, 1.40, -.95, .015, .915, .270, .265, .080, .10);  // 第二圈
ring(5, 1.25, -.90, -.115, .885, .225, .215, .082, -.75); // 脑后
MANE.push(snail([-.17, .86, .075], [-1, .15, .25], .080), snail([-.165, .70, .095], [-1, -.1, .45], .078));
for (const [y, x, list, R] of [[.625, .275, [.062, .172], .064], [.515, .285, [0, .112], .060], [.415, .275, [.052], .052]]) for (const a of list) MANE.push(snail([x - a * a * 2.0, y, a], [1, -.05, a * 3.2], R, 1, .60, .2)); // 胸前一层层往下收
MANE.push(snail([.115, .60, .235], [.35, -.1, 1], .070), snail([-.03, .625, .240], [-.1, -.1, 1], .072));

function body(x, y, z) {
  let d = ell(x, y, z, -.20, .27, 0, .27, .27, .225); d = join(d, cap(x, y, z, [-.12, .40, 0, .205], [.08, .66, 0, .20]), .10); d = join(d, ell(x, y, z, .13, .53, 0, .165, .22, .205), .06);
  d = join(d, ell(x, y, z, -.155, .215, .185, .215, .190, .105), .025); d = join(d, rope(x, y, z, [[-.02, .055, .240, .052], [.15, .048, .250, .046]]), .02); // 盘着的后腿
  for (let i = 0; i < 3; i++) d = join(d, ell(x, y, z, .195, .036, .212 + i * .040, .040, .036, .022), .006);
  d = join(d, ell(x, y, z, .095, .50, .165, .125, .150, .085), .03); // 肩
  d = join(d, rope(x, y, z, [[.205, .46, .150, .092], [.235, .28, .155, .080], [.255, .10, .155, .078]]), .03); // 前腿：粗、直
  d = join(d, box(x, y, z, .315, .048, .155, .110, .052, .092, .045), .02); for (let i = 0; i < 4; i++) { const c = .086 + i * .046, u = .398 - abs(i - 1.5) * .010; d = join(d, ell(x, y, z, u, .046, c, .058, .050, .0245), .005); d = join(d, rope(x, y, z, [[u + .040, .050, c, .013], [u + .066, .018, c, .006]]), .004); } // 四趾、爪
  // 尾：贴着脊背往上，梢是一朵火焰
  d = join(d, rope(x, y, z, [[-.40, .07, 0, .045], [-.475, .17, 0, .044], [-.470, .32, 0, .042], [-.395, .47, 0, .042], [-.320, .56, 0, .044]], .03), .014);
  d = join(d, ell(x, y, z, -.315, .665, 0, .055, .125, .058), .01); d = join(d, rope(x, y, z, [[-.34, .60, .035, .034], [-.335, .70, .070, .028], [-.30, .77, .072, .014]]), .006); return d;
}
function head(x, y, z) {
  let d = box(x, y, z, .165, .955, 0, .165, .185, .205, .085); // 方阔的头
  d = join(d, box(x, y, z, .335, .935, 0, .130, .068, .150, .050), .035); // 上颚、吻
  d = join(d, ell(x, y, z, .285, .925, .160, .085, .070, .060), .02); // 颊
  d = join(d, rope(x, y, z, [[.345, 1.075, 0, .045], [.415, 1.025, 0, .046], [.455, .995, 0, .046]]), .02); d = join(d, ell(x, y, z, .462, .985, .048, .042, .036, .040), .010); d = dig(d, ell(x, y, z, .505, .972, .050, .022, .016, .020), .006); // 阔鼻
  for (const [u, v] of [[.400, 1.052], [.372, 1.082]]) d = join(d, rope(x, y, z, [[u + .012, v, 0, .014], [u, v + .006, .045, .010]]), .006); // 鼻梁上的皱
  // 下颚
  let j = box(x, y, z, .285, .735, 0, .155, .038, .125, .034); j = join(j, rope(x, y, z, [[.440, .760, 0, .026], [.425, .762, .070, .026], [.370, .770, .120, .024], [.250, .800, .150, .024]]), .008); j = join(j, box(x, y, z, .17, .80, 0, .10, .10, .165, .05), .03);
  d = min(d, j);
  // 张开的口
  d = dig(d, (() => { const t = (x - .20) / .28, half = .030 + .040 * max(0, min(1, t)); return max(abs(y - (.828 + .012 * t)) - half, .215 - x, z - .132 - .02 * (1 - t)); })(), .010);
  d = join(d, rope(x, y, z, [[.20, .775, 0, .045], [.33, .782, 0, .044], [.405, .800, 0, .032]]), .008); // 舌
  // 上唇：中间压低，往两边翻卷上去
  d = join(d, rope(x, y, z, [[.488, .918, 0, .024], [.474, .905, .055, .026], [.432, .902, .112, .027], [.355, .905, .158, .027], [.285, .880, .188, .026], [.262, .925, .222, .024], [.292, .958, .222, .017]], .012), .006);
  // 牙：上下各一排，两根獠牙
  for (const [u, c] of [[.466, .022], [.455, .062]]) { d = min(d, box(x, y, z, u, .872, c, .014, .026, .017, .007)); d = min(d, box(x, y, z, u - .034, .788, c * .95, .012, .024, .016, .007)); }
  d = min(d, rope(x, y, z, [[.428, .890, .104, .023], [.430, .835, .106, .016], [.434, .800, .104, .004]], .006)); d = min(d, rope(x, y, z, [[.385, .775, .095, .020], [.388, .825, .096, .013], [.386, .850, .095, .004]], .006)); for (const [u, v] of [[.372, .132], [.325, .150]]) d = min(d, box(x, y, z, u, .872, v, .018, .022, .013, .007));
  // 圆凸的眼
  d = dig(d, ell(x, y, z, .392, 1.052, .118, .060, .066, .072), .012); d = min(d, ell(x, y, z, .335, 1.050, .118, .068, .058, .060)); { const l = hypot(y - 1.050, z - .118); d = dig(d, max(abs(l - .024) - .0045, .385 - x), .004); d = join(d, hypot(l - .064, x - .352 + .10 * max(0, z - .118)) - .014, .006); }
  // 眉脊：从鼻根起，挑上去，梢是火焰，接到鬃里
  d = join(d, rope(x, y, z, [[.418, 1.070, .022, .026], [.402, 1.122, .072, .035], [.365, 1.142, .135, .036], [.290, 1.130, .200, .032], [.215, 1.165, .245, .024], [.185, 1.225, .252, .010]], .015), .010);
  d = join(d, rope(x, y, z, [[.375, 1.150, .060, .030], [.320, 1.185, .110, .030], [.245, 1.215, .150, .022], [.205, 1.265, .150, .009]], .015), .010); d = join(d, rope(x, y, z, [[.365, 1.125, 0, .034], [.300, 1.190, 0, .038], [.230, 1.235, .0, .028], [.195, 1.290, 0, .010]], .015), .010);
  // 颊后、颌下的火焰须
  d = join(d, rope(x, y, z, [[.270, .860, .205, .026], [.215, .800, .238, .028], [.165, .765, .255, .010]]), .008); d = join(d, rope(x, y, z, [[.33, .705, .045, .030], [.335, .655, .050, .024], [.355, .615, .055, .008]]), .010); d = join(d, rope(x, y, z, [[.25, .710, .115, .030], [.25, .665, .125, .024], [.265, .625, .130, .008]]), .010);
  // 小圆耳
  d = join(d, ell(x, y, z, .125, 1.120, .262, .030, .058, .046), .008); d = dig(d, ell(x, y, z, .158, 1.120, .268, .018, .036, .026), .005); return d;
}
export function lionShape(x, y, z, rough = false) {
  z = abs(z); let d = y < .92 ? body(x, y, z) : 9; if (y < .28) return d; d = join(d, ell(x, y, z, -.01, .905, 0, .175, .265, .235), .05); d = join(d, ell(x, y, z, .10, .66, 0, .185, .15, .215), .04);
  if (rough) for (const s of MANE) d = join(d, ell(x, y, z, ...s.c, s.R, s.R, s.R), .05); else for (const s of MANE) d = join(d, curl(x, y, z, s), .006); return x > -.05 && y > .5 ? join(d, head(x, y, z), .006) : d;
}

// ---- 铺网 ----
function net(f, c, lo, hi) {
  const nx = Math.ceil((hi[0] - lo[0]) / c), ny = Math.ceil((hi[1] - lo[1]) / c), nz = Math.ceil(hi[2] / c) + 1, K = (i, j, k) => (k * ny + j) * nx + i, X = (i) => lo[0] + i * c, Y = (j) => lo[1] + j * c, Z = (k) => (k - .5) * c, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), P = [], T = [];
  for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[K(i, j, k)] = f(X(i), Y(j), Z(k)); for (let q = 0; q < nx * ny; q++) F[q] = F[q + nx * ny];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = []; let neg = 0; for (let q = 0; q < 8; q++) { v[q] = F[K(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) neg++; } if (!neg || neg === 8) continue; const s = [0, 0, 0]; let m = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) s[q] += (a >> q & 1) + ((b >> q & 1) - (a >> q & 1)) * t; m++; } id[K(i, j, k)] = P.length; P.push([X(i) + s[0] / m * c, Y(j) + s[1] / m * c, k ? Z(k) + s[2] / m * c : 0]); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const me = F[K(i, j, k)] < 0; for (let a = 0; a < 3; a++) { const o = [K(i + 1, j, k), K(i, j + 1, k), K(i, j, k + 1)][a]; if (me === (F[o] < 0)) continue; const q = a === 0 ? [K(i, j - 1, k - 1), K(i, j, k - 1), K(i, j, k), K(i, j - 1, k)] : a === 1 ? [K(i - 1, j, k - 1), K(i - 1, j, k), K(i, j, k), K(i, j, k - 1)] : [K(i - 1, j - 1, k), K(i, j - 1, k), K(i, j, k), K(i - 1, j, k)], v = q.map((z) => id[z]); if (v.some((z) => z < 0)) continue; if (!me) v.reverse(); T.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]); } }
  return { P, T: T.filter((t) => t.some((v) => P[v][1] > 0)) };
}

// ---- 减面（二次误差）；每一点记着并进来的那一片原来的法线和明暗 ----
export function reduce({ P, T }, weight, goals, shade) {
  const n = P.length, V = P.map((p) => p.slice()), Q = Array.from({ length: n }, () => new Float64Array(10)), N = Array.from({ length: n }, () => [0, 0, 0]), A = new Float64Array(n), S = new Float64Array(n), at = Array.from({ length: n }, () => new Set()), tris = T.map((t) => t.slice()), live = new Uint8Array(T.length).fill(1), dead = new Uint8Array(n), ver = new Uint32Array(n);
  const plane = (q, a, b, c, d, w) => { q[0] += w * a * a; q[1] += w * a * b; q[2] += w * a * c; q[3] += w * a * d; q[4] += w * b * b; q[5] += w * b * c; q[6] += w * b * d; q[7] += w * c * c; q[8] += w * c * d; q[9] += w * d * d; }, err = (q, x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const face = (a, b, c) => cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), edge = new Map(), ek = (a, b) => (a < b ? a * n + b : b * n + a);
  tris.forEach((t, i) => { const g = face(...t.map((v) => V[v])), l = hypot(...g); for (const v of t) { at[v].add(i); for (let q = 0; q < 3; q++) N[v][q] += g[q]; A[v] += l; S[v] += l * shade[v]; } if (l > 1e-14) { const u = g.map((q) => q / l), d = -(u[0] * V[t[0]][0] + u[1] * V[t[0]][1] + u[2] * V[t[0]][2]), w = l * weight((V[t[0]][0] + V[t[1]][0] + V[t[2]][0]) / 3, (V[t[0]][1] + V[t[1]][1] + V[t[2]][1]) / 3, (V[t[0]][2] + V[t[1]][2] + V[t[2]][2]) / 3); for (const v of t) plane(Q[v], ...u, d, w); } for (let e = 0; e < 3; e++) { const k = ek(t[e], t[(e + 1) % 3]); edge.set(k, (edge.get(k) ?? 0) + 1); } });
  const rim = new Uint8Array(n); for (const [k, c] of edge) if (c === 1) { const a = Math.floor(k / n), b = k % n, mid = abs(V[a][2]) < 1e-9 && abs(V[b][2]) < 1e-9; for (const v of [a, b]) { rim[v] |= mid ? 1 : 2; if (!mid) plane(Q[v], 0, 1, 0, -V[v][1], .0004); } const d = [V[b][0] - V[a][0], V[b][1] - V[a][1], 0], l = hypot(...d) || 1; if (mid) { const u = [d[1] / l, -d[0] / l]; const z = l * l * 6; for (const v of [a, b]) plane(Q[v], u[0], u[1], 0, -(u[0] * V[a][0] + u[1] * V[a][1]), z); } }
  const heap = [], up = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, down = () => { const t = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return t; };
  const cost = (a, b) => { if ((rim[a] & 1) !== (rim[b] & 1) && (rim[a] | rim[b]) & 2 && !(rim[a] & rim[b])) return null; const q = Q[a].map((v, i) => v + Q[b][i]), mid = (rim[a] | rim[b]) & 1, one = (p) => [err(q, ...p) + 1e-10 * hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]), p], C = [V[a].slice(), V[b].slice(), V[a].map((v, i) => (v + V[b][i]) / 2)];
    const D = (m) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]); if (!mid) { const m = [q[0], q[1], q[2], q[1], q[4], q[5], q[2], q[5], q[7]], r = [-q[3], -q[6], -q[8]], det = D(m), s = (q[0] + q[4] + q[7]) / 3; if (abs(det) > 1e-4 * s * s * s) { const p = [0, 1, 2].map((c) => { const k = m.slice(); for (let i = 0; i < 3; i++) k[i * 3 + c] = r[i]; return D(k) / det; }); if (hypot(p[0] - C[2][0], p[1] - C[2][1], p[2] - C[2][2]) < 2 * hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]) && p[2] > 0) C.push(p); } } else { const det = q[0] * q[4] - q[1] * q[1], s = (q[0] + q[4]) / 2; for (const c of C) if (c[2]) c[2] = 0; C[0] = [V[a][0], V[a][1], 0]; C[1] = [V[b][0], V[b][1], 0]; if (rim[a] & 1 && !(rim[b] & 1)) C.length = 1; else if (rim[b] & 1 && !(rim[a] & 1)) C.splice(0, C.length, C[1]); else if (abs(det) > 1e-4 * s * s) { const p = [(-q[3] * q[4] + q[1] * q[6]) / det, (-q[0] * q[6] + q[1] * q[3]) / det, 0]; if (hypot(p[0] - C[2][0], p[1] - C[2][1]) < 2 * hypot(V[a][0] - V[b][0], V[a][1] - V[b][1])) C.push(p); } }
    return C.map(one).sort((x, y) => x[0] - y[0]); };
  let later = []; const put = (a, b) => { const c = cost(a, b); if (c) up([c[0][0], a, b, ver[a], ver[b], c, 0]); }, near = (v) => { const s = new Set(); for (const t of at[v]) for (const q of tris[t]) if (q !== v) s.add(q); return s; };
  for (const k of edge.keys()) put(Math.floor(k / n), k % n); let left = tris.length; const out = [];
  for (const goal of goals) {
    let since = 0; while (left > goal && (heap.length || (later.length && since))) { if (!heap.length || since > left / 25) { for (const e of later) if (!dead[e[1]] && !dead[e[2]] && ver[e[1]] === e[3] && ver[e[2]] === e[4]) up(e); later = []; since = 0; } if (!heap.length) break; const it = down(), [, a, b, va, vb, C, ci] = it, p = C[ci][1]; if (dead[a] || dead[b] || ver[a] !== va || ver[b] !== vb) continue; const na = near(a), nb = near(b), both = [...at[a]].filter((t) => at[b].has(t)), com = [...na].filter((v) => nb.has(v)); if (com.length !== both.length) continue; if (rim[a] & rim[b] && both.length === 2) continue;
      let bad = false; for (const [v, o] of [[a, b], [b, a]]) for (const t of at[v]) { if (at[o].has(t)) continue; const f = tris[t], was = face(...f.map((q) => V[q])), now = face(...f.map((q) => (q === v ? p : V[q]))), lw = hypot(...was), ln = hypot(...now); if (ln < 1e-9 || (lw > 1e-9 && was[0] * now[0] + was[1] * now[1] + was[2] * now[2] < .15 * lw * ln)) { bad = true; break; } const L = f.map((q, i) => { const c = f[(i + 1) % 3], A_ = q === v ? p : V[q], B_ = c === v ? p : V[c]; return hypot(A_[0] - B_[0], A_[1] - B_[1], A_[2] - B_[2]); }), lm = max(...L); if (ln / (lm * lm) < .05) { const o = f.map((q, i) => hypot(V[q][0] - V[f[(i + 1) % 3]][0], V[q][1] - V[f[(i + 1) % 3]][1], V[q][2] - V[f[(i + 1) % 3]][2])), om = max(...o); if (ln / (lm * lm) < lw / (om * om) + 1e-6) { bad = true; break; } } } if (bad) { if (C[ci + 1]) up([C[ci + 1][0], a, b, va, vb, C, ci + 1]); else later.push([C[0][0], a, b, va, vb, C, 0]); continue; } since++;
      for (const t of both) { live[t] = 0; left--; for (const v of tris[t]) at[v].delete(t); } for (const t of at[b]) { tris[t] = tris[t].map((v) => (v === b ? a : v)); at[a].add(t); } at[b].clear(); dead[b] = 1; V[a] = p; for (let i = 0; i < 10; i++) Q[a][i] += Q[b][i]; for (let i = 0; i < 3; i++) N[a][i] += N[b][i]; A[a] += A[b]; S[a] += S[b]; rim[a] |= rim[b]; ver[a]++; for (const v of near(a)) put(a, v); }
    const map = new Map(), r = { P: [], N: [], S: [], T: [] }; tris.forEach((t, i) => { if (!live[i]) return; r.T.push(t.map((v) => { if (!map.has(v)) { map.set(v, r.P.length); r.P.push(V[v].slice()); r.N.push(N[v].slice()); r.S.push(S[v] / A[v]); } return map.get(v); })); });
    r.G = r.P.map(() => [0, 0, 0]); for (const t of r.T) { const g = face(...t.map((v) => r.P[v])); for (const v of t) for (let q = 0; q < 3; q++) r.G[v][q] += g[q]; } r.N = r.N.map((v, i) => { const a = unit(v.every((q) => !q) ? [0, 1, 0] : v), b = unit(r.G[i]), m = [a[0] * .5 + b[0] * .5, a[1] * .5 + b[1] * .5, a[2] * .5 + b[2] * .5]; if (abs(r.P[i][2]) < 1e-9) m[2] = 0; return unit(m); }); out.push(r); }
  return out;
}
// 挡住多少天光：沿法线往外走，看离石头还有多远
export const sky = (f, { P, T }) => { const N = P.map(() => [0, 0, 0]); for (const t of T) { const [a, b, c] = t.map((v) => P[v]), g = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); for (const v of t) for (let q = 0; q < 3; q++) N[v][q] += g[q]; } return P.map((p, i) => { const l = hypot(...N[i]); if (!l) return 1; const n = N[i].map((q) => q / l); let o = 0, w = 0; for (const [h, k] of [[.012, .32], [.028, .28], [.06, .22], [.12, .18]]) { o += k * max(0, min(1, f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h) / h)); w += k; } return (.30 + .74 * (o / w)) * (.80 + .20 * min(1, p[1] / .5)) * (.90 + .12 * max(0, n[1])); }); };

export const LO = [-.62, -.03], HI = [.56, 1.34, .40];
export function sculpt(cell = .0085, goals = [1700]) {
  const f = (x, y, z) => lionShape(x, y, z), m = net(f, cell, LO, HI), s = sky(f, m), g = (x, y, z) => lionShape(x, y, z, true), far = net(g, .03, LO, HI), w = (x, y, z) => (y > .60 && x > .20 ? 3.2 : y > .55 ? 1.5 : x > .28 && y < .1 ? 1.3 : .8); return { full: m, shade: s, low: [...reduce(m, w, goals, s), ...reduce(far, () => 1, [52], sky(g, far))] };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { full, low } = sculpt(); console.log('细的', full.T.length * 2, '面；减到', low.map((r) => r.T.length * 2).join('、'));
  const pack = (r) => { const b = Buffer.alloc(r.P.length * 10), q = (v, s) => max(-32767, min(32767, Math.round(v * s))); r.P.forEach((p, i) => { for (let k = 0; k < 3; k++) b.writeInt16LE(q(p[k], 20000), i * 10 + k * 2); for (let k = 0; k < 3; k++) b.writeInt8(Math.round(r.N[i][k] * 127), i * 10 + 6 + k); b.writeUInt8(Math.round(max(0, min(1.27, r.S[i])) * 200), i * 10 + 9); }); const t = Buffer.alloc(r.T.length * 6); r.T.flat().forEach((v, i) => t.writeUInt16LE(v, i * 2)); return [b, t].map((x) => `'${x.toString('base64')}'`).join(', '); };
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/scene3d/borobudur-lion.js');
  fs.writeFileSync(file, `// 婆罗浮屠的石狮（#733 B4，第二版）：半边的点、法线、明暗和三角，scripts/borobudur-lion.mjs 算出来的，不要手改。\nexport const NEAR = [${pack(low[0])}];\nexport const FAR = [${pack(low[1])}];\n`); console.log(file, fs.statSync(file).size, '字节');
}
