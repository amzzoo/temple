// 静山寺 · 九色鹿的造型工具：用圆锥段、椭球拼出距离场，圆滑地并在一起，取出表面，再减面。只在做模型档时用（build.mjs），网页不载入。
// 每一块形体跟着一根骨头，同一套骨架摆不同姿势都从距离场重新取面，弯折的地方不会塌；顶点同时算回站立时的位置（rest），斑纹在各个姿势里都长在同一处。
const { hypot, min, max, abs, floor, ceil, sqrt } = Math;
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: (a) => hypot(...a), unit: (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t) };

// ---- 刚体：[3×3 转动按行, 平移] ----
export const I = { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
export const apply = (m, p) => [m.r[0] * p[0] + m.r[1] * p[1] + m.r[2] * p[2] + m.t[0], m.r[3] * p[0] + m.r[4] * p[1] + m.r[5] * p[2] + m.t[1], m.r[6] * p[0] + m.r[7] * p[1] + m.r[8] * p[2] + m.t[2]];
export const turn = (m, p) => [m.r[0] * p[0] + m.r[1] * p[1] + m.r[2] * p[2], m.r[3] * p[0] + m.r[4] * p[1] + m.r[5] * p[2], m.r[6] * p[0] + m.r[7] * p[1] + m.r[8] * p[2]];
const undo = (m, p) => { const q = [p[0] - m.t[0], p[1] - m.t[1], p[2] - m.t[2]]; return [m.r[0] * q[0] + m.r[3] * q[1] + m.r[6] * q[2], m.r[1] * q[0] + m.r[4] * q[1] + m.r[7] * q[2], m.r[2] * q[0] + m.r[5] * q[1] + m.r[8] * q[2]]; };
export const mul = (a, b) => ({ r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a.r[i * 3] * b.r[j] + a.r[i * 3 + 1] * b.r[3 + j] + a.r[i * 3 + 2] * b.r[6 + j])), t: apply(a, b.t) });
const D = Math.PI / 180;
export const rot = (rx = 0, ry = 0, rz = 0) => { const [a, b, c] = [rx * D, ry * D, rz * D], [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]; const X = { r: [1, 0, 0, 0, ca, -sa, 0, sa, ca], t: [0, 0, 0] }, Y = { r: [cb, 0, sb, 0, 1, 0, -sb, 0, cb], t: [0, 0, 0] }, Z = { r: [cc, -sc, 0, sc, cc, 0, 0, 0, 1], t: [0, 0, 0] }; return mul(Y, mul(X, Z)); };
// 绕 pivot 转：骨架都写在站立时的坐标里，一根骨头的动作就是绕它的关节转
export const about = (p, m) => ({ r: m.r, t: V.sub(p, turn(m, p)) });

// ---- 形体：都写在站立时的坐标里，bone 是跟着哪根骨头 ----
export const cone = (bone, a, b, ra, rb, k = .03, o = {}) => ({ bone, kind: 0, a, b, ra, rb, k, ...o });
export const ball = (bone, c, r, k = .03, o = {}) => ({ bone, kind: 1, c, rad: Array.isArray(r) ? r : [r, r, r], m: rot(...(o.rot || [0, 0, 0])), k, ...o });
// 叶片（耳朵）：从 c 沿 u 长出去，两边窄尖，横着弯成勺，越靠根越卷
export const leaf = (bone, c, { u, n, w }, o) => ({ bone, kind: 2, c, m: { r: [u[0], n[0], w[0], u[1], n[1], w[1], u[2], n[2], w[2]], t: [0, 0, 0] }, rad: [o.long, o.wide, o.wide], ...o });
// 3×3 的反矩阵乘一个方向（几根骨头混过的转动）
export const back = (r, v) => { const [a, b, c, d, e, f, g, h, i] = r, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, t = a * A + b * B + c * C; if (Math.abs(t) < .15) return [0, 0, 0]; return [(A * v[0] + (c * h - b * i) * v[1] + (b * f - c * e) * v[2]) / t, (B * v[0] + (a * i - c * g) * v[1] + (c * d - a * f) * v[2]) / t, (C * v[0] + (b * g - a * h) * v[1] + (a * e - b * d) * v[2]) / t]; };
export const cut = (p) => ({ ...p, cut: true });
export const mirror = (list) => list.flatMap((p) => [p, { ...p, bone: p.bone.replace(/L$/, 'R'), ...(p.kind ? { c: [p.c[0], p.c[1], -p.c[2]], m: flip(p.m) } : { a: [p.a[0], p.a[1], -p.a[2]], b: [p.b[0], p.b[1], -p.b[2]] }) }]);
const flip = (m) => ({ r: [m.r[0], m.r[1], -m.r[2], m.r[3], m.r[4], -m.r[5], -m.r[6], -m.r[7], m.r[8]], t: [0, 0, 0] });

// 摆好姿势的一块：把两端、中心、方向搬过去
function posed(p, B) {
  const m = B[p.bone] || I; if (!p.kind) { const a = apply(m, p.a), b = apply(m, p.b), d = V.sub(b, a), l2 = V.dot(d, d) || 1e-12; return { ...p, a, d, l2, dr: p.rb - p.ra, bm: m, R: max(p.ra, p.rb), mid: V.add(a, V.mul(d, .5)), half: sqrt(l2) / 2 }; }
  const q = mul({ r: m.r, t: apply(m, p.c) }, p.m); return { ...p, q, bm: m, mid: q.t, half: 0, R: max(...p.rad), least: min(...p.rad) };
}
function dist(p, x, y, z) {
  if (!p.kind) { const X = x - p.a[0], Y = y - p.a[1], Z = z - p.a[2], t = max(0, min(1, (X * p.d[0] + Y * p.d[1] + Z * p.d[2]) / p.l2)); const q = p.flat ? 1 : 0; let ex = X - p.d[0] * t, ey = Y - p.d[1] * t, ez = Z - p.d[2] * t; if (q) { const f = p.fn, h = ex * f[0] + ey * f[1] + ez * f[2], g = h * (1 / p.flat - 1); ex += f[0] * g; ey += f[1] * g; ez += f[2] * g; return (sqrt(ex * ex + ey * ey + ez * ez) - p.ra - p.dr * t) * (abs(h) > 1e-6 ? max(p.flat, .5) : 1); } return sqrt(ex * ex + ey * ey + ez * ez) - p.ra - p.dr * t; }
  if (p.kind === 2) { const m = p.q.r, X = x - p.q.t[0], Y = y - p.q.t[1], Z = z - p.q.t[2], u = m[0] * X + m[3] * Y + m[6] * Z, v = m[1] * X + m[4] * Y + m[7] * Z, w = m[2] * X + m[5] * Y + m[8] * Z, t = max(0, min(1, u / p.long)), W = p.wide * (.30 * (1 - t) ** 3 + 1.0 * Math.sin(Math.PI * t ** .72) ** .85) + 1e-4, q = w / W, over = max(0, abs(q) - 1) * W, end = max(-u, u - p.long, 0), lift = p.cup * (1.35 - .8 * t) * (min(q * q, 1.6) - .35) * min(1, W / p.wide + .25) - .020 * t * t; return hypot((v - lift) * .80, over * .9, end) - p.thick * (1 - .35 * t); }
  const m = p.q.r, X = x - p.q.t[0], Y = y - p.q.t[1], Z = z - p.q.t[2], u = m[0] * X + m[3] * Y + m[6] * Z, v = m[1] * X + m[4] * Y + m[7] * Z, w = m[2] * X + m[5] * Y + m[8] * Z, [a, b, c] = p.rad, k0 = sqrt(u * u / a / a + v * v / b / b + w * w / c / c); if (k0 < 1e-6) return -p.least; const k1 = sqrt(u * u / a ** 4 + v * v / b ** 4 + w * w / c ** 4); return k0 * (k0 - 1) / k1;
}
const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export function field(prims, bones = {}) {
  const list = prims.map((p) => { const q = posed(p, bones); if (p.flat) q.fn = turn(q.bm, V.unit(p.fn)); return q; }), solid = list.filter((p) => !p.cut), cuts = list.filter((p) => p.cut);
  const at = (x, y, z, S = solid, C = cuts) => { let d = 1e3; for (const p of S) d = smin(d, dist(p, x, y, z), p.k); for (const p of C) d = -smin(-d, dist(p, x, y, z), p.k); return d; };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of solid) for (let i = 0; i < 3; i++) { const e = p.R + p.half; lo[i] = min(lo[i], p.mid[i] - e); hi[i] = max(hi[i], p.mid[i] + e); }
  // 顶点属于哪几根骨头：近的形体占得多。回传站立时的位置和骨头的份量
  const bind = (x, y, z, soft = .035) => { const w = new Map(); let sum = 0; for (const p of solid) { const d = max(0, dist(p, x, y, z)), k = Math.exp(-d / soft); if (k < .002) continue; const o = w.get(p.bone) || { k: 0, m: p.bm }; o.k = max(o.k, k ** 2); w.set(p.bone, o); } const rest = [0, 0, 0], bone = []; for (const o of w.values()) sum += o.k; for (const [name, o] of w) { const q = undo(o.m, [x, y, z]), f = o.k / sum; for (let i = 0; i < 3; i++) rest[i] += q[i] * f; bone.push([name, f]); } return { rest, bone: bone.sort((a, b) => b[1] - a[1]).slice(0, 4) }; };
  return { at, solid, cuts, lo, hi, bind, tag: (x, y, z) => { let b = null, d = 1e9; for (const p of solid) { const e = dist(p, x, y, z); if (e < d) { d = e; b = p; } } return b; } };
}

// ---- 取面（surface nets）：先看一大格里有没有表面，没有就跳过 ----
export function mesh(F, h, size = null) {
  const pad = 3 * h, lo = F.lo.map((v) => v - pad), n = F.hi.map((v, i) => ceil((v + pad - lo[i]) / h) + 1), [nx, ny, nz] = n, B = 8, val = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => i + nx * (j + ny * k), rb = h * B * .5 * sqrt(3);
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let Q = 0; Q < nx; Q += B) {
    const c = [lo[0] + (Q + B / 2) * h, lo[1] + (J + B / 2) * h, lo[2] + (K + B / 2) * h], ds = F.solid.map((p) => dist(p, ...c)); let m = 1e9; for (const d of ds) m = min(m, d); if (m > rb * 1.6 + .08) continue;
    const S = F.solid.filter((p, i) => ds[i] < max(m, 0) + 2 * rb * 1.4 + p.k + .06), C = F.cuts.filter((p) => dist(p, ...c) < rb * 1.5 + p.k + .02);
    for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = Q; i < min(nx, Q + B); i++) val[id(i, j, k)] = F.at(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h, S, C);
  }
  const P = [], ix = [], cell = new Map(); const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => val[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let s = 0; for (const v of c) if (v < 0) s++; if (!s || s === 8) continue; const o = [0, 0, 0]; let m = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); for (let q = 0; q < 3; q++) o[q] += (a >> q & 1) + t * ((b >> q & 1) - (a >> q & 1)); m++; }
    cell.set(id(i, j, k), P.length / 3); P.push(lo[0] + (i + o[0] / m) * h, lo[1] + (j + o[1] / m) * h, lo[2] + (k + o[2] / m) * h);
  }
  const step = [1, nx, nx * ny]; for (const key of cell.keys()) for (let a = 0; a < 3; a++) { const v0 = val[key], v1 = val[key + step[a]]; if (v0 < 0 === v1 < 0) continue; const u = step[(a + 1) % 3], w = step[(a + 2) % 3], q = [cell.get(key), cell.get(key - u), cell.get(key - u - w), cell.get(key - w)]; if (q.includes(undefined)) continue; if (v0 < 0) ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); else ix.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  return { p: P, ix };
}
// 一小格里只算碰得到的形体
function local(F) { const G = .07, m = new Map(), r = G * .9; return (x, y, z) => { const c = [x, y, z].map((v) => floor(v / G)), key = (c[0] + 500) * 1e6 + (c[1] + 500) * 1e3 + c[2] + 500; let o = m.get(key); if (!o) { const q = c.map((v) => (v + .5) * G), ds = F.solid.map((p) => dist(p, ...q)), n = min(...ds); m.set(key, o = [F.solid.filter((p, i) => ds[i] < max(0, n) + 2.6 * r + p.k + .03), F.cuts.filter((p) => dist(p, ...q) < 2 * r + p.k + .02)]); } return F.at(x, y, z, o[0], o[1]); }; }
const grad = (at, x, y, z, e = .002) => V.unit([at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)]);
// 顶点贴回真正的表面，法线直接由距离场算
export function settle(F, m, steps = 2) { const n = [], at = local(F); for (let i = 0; i < m.p.length; i += 3) { let q = m.p.slice(i, i + 3), g; for (let s = 0; s < steps; s++) { g = grad(at, ...q); const d = max(-.01, min(.01, at(...q))); q = V.sub(q, V.mul(g, d)); } g = grad(at, ...q); m.p[i] = q[0]; m.p[i + 1] = q[1]; m.p[i + 2] = q[2]; n.push(...g); } m.n = n; return m; }

// ---- 减面（二次误差）：keep(顶点) 越大越舍不得减，脸、角、蹄留得细 ----
export function reduce(m, target, keep = () => 1) {
  const nv = m.p.length / 3, P = Float64Array.from(m.p), Q = new Float64Array(nv * 10), T = Int32Array.from(m.ix), nt = T.length / 3, dead = new Uint8Array(nt), at = Array.from({ length: nv }, () => []), ver = new Int32Array(nv), gone = new Uint8Array(nv), W = Float64Array.from({ length: nv }, (_, i) => keep(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
  const nrm = (a, b, c) => { const u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]]; return V.cross(u, v); };
  for (let t = 0; t < nt; t++) { const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], N = nrm(...v), A = hypot(...N); if (!A) continue; const [a, b, c] = V.mul(N, 1 / A), d = -(a * P[v[0] * 3] + b * P[v[0] * 3 + 1] + c * P[v[0] * 3 + 2]), q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (const i of v) { at[i].push(t); for (let k = 0; k < 10; k++) Q[i * 10 + k] += q[k] * A * W[i]; } }
  { const seen = new Map(); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = T[t * 3 + k], b = T[t * 3 + (k + 1) % 3], q = a < b ? a * nv + b : b * nv + a; seen.set(q, seen.has(q) ? null : [a, b, t]); } // 敞着的边（衣脚、巾边）：竖一面墙守住，不咬出缺口
    for (const e of seen.values()) { if (!e) continue; const [a, b, t] = e, N = nrm(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]), d = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), w = V.unit(V.cross(d, N)), D = -(w[0] * P[a * 3] + w[1] * P[a * 3 + 1] + w[2] * P[a * 3 + 2]), l = V.dot(d, d) * 14, q = [w[0] * w[0], w[0] * w[1], w[0] * w[2], w[0] * D, w[1] * w[1], w[1] * w[2], w[1] * D, w[2] * w[2], w[2] * D, D * D]; for (const i of [a, b]) for (let k = 0; k < 10; k++) Q[i * 10 + k] += q[k] * l * W[i]; } }
  const heap = []; const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  const cost = (a, b) => { const q = []; for (let k = 0; k < 10; k++) q.push(Q[a * 10 + k] + Q[b * 10 + k]); let best = null; for (const t of [.5, 0, 1]) { const x = P[a * 3] + (P[b * 3] - P[a * 3]) * t, y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t, z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * t, e = q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]; if (!best || e < best[0] - 1e-15) best = [e, x, y, z]; } const l = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2; best[0] += l * l * 2e-3 * (W[a] + W[b]); return best; };
  const near = (a) => { const s = new Set(); for (const t of at[a]) if (!dead[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (v !== a) s.add(v); } return s; }; const offer = (a, b) => { const c = cost(a, b); push([c[0], a, b, ver[a], ver[b], c]); };
  for (let a = 0; a < nv; a++) for (const b of near(a)) if (a < b) offer(a, b);
  let left = nt; while (left > target && heap.length) {
    const [, a, b, va, vb, c] = pop(); if (gone[a] || gone[b] || ver[a] !== va || ver[b] !== vb) continue; const na = near(a), nb = near(b); let common = 0; for (const v of na) if (nb.has(v)) common++; if (common !== 2) continue;
    let bad = false; for (const [v, o] of [[a, b], [b, a]]) for (const t of at[v]) { if (dead[t]) continue; const k = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]; if (k.includes(o)) continue; const n0 = nrm(...k), s = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; P[v * 3] = c[1]; P[v * 3 + 1] = c[2]; P[v * 3 + 2] = c[3]; const n1 = nrm(...k); [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]] = s; if (V.dot(n0, n1) < .3 * hypot(...n0) * hypot(...n1)) { bad = true; break; } } if (bad) continue;
    P[a * 3] = c[1]; P[a * 3 + 1] = c[2]; P[a * 3 + 2] = c[3]; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; W[a] = max(W[a], W[b]); gone[b] = 1; ver[a]++;
    for (const t of at[b]) { if (dead[t]) continue; const o = t * 3; if (T[o] === a || T[o + 1] === a || T[o + 2] === a) { dead[t] = 1; left--; continue; } for (let k = 0; k < 3; k++) if (T[o + k] === b) T[o + k] = a; at[a].push(t); } at[a] = at[a].filter((t) => !dead[t]); for (const v of near(a)) offer(a, v);
  }
  const to = new Int32Array(nv).fill(-1), p = [], ix = []; for (let t = 0; t < nt; t++) if (!dead[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (to[v] < 0) { to[v] = p.length / 3; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } ix.push(to[v]); } return { p, ix };
}
