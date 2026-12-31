// 静山寺 · 刻高精度件的工具（#783，夜摩天佛塔、龙宫师子座）：线脚沿着圆或方走一圈、莲瓣、嵌在槽里的宝石、珠，和一套自己画的高度图。
// 只有数字，不碰画面，可以整个放在 worker 里算。每个点带：颜色、aKind =（哪一种料，花纹在第几层，凹处的暗，照不照得到日光）。
export const TAU = Math.PI * 2, KIND = { stone: 0, metal: 1, inlay: 2, pearl: 3, silk: 4, gem: 5, glow: 6, bright: 7 }; // inlay：石里嵌金花，花纹说哪里是金；metal 是铸出来的，bright 是磨过的
export const LAYER = { grain: 0, scroll: 1, diaper: 2, frieze: 3, petal: 4, brocade: 5 };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
export const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const line = (c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), hue = (h) => (Array.isArray(h) ? h : [line((h >> 16) / 255), line((h >> 8 & 255) / 255), line((h & 255) / 255)]);

// ---------- 线脚：从 (r, y) 起一段一段画。往上走，朝外的一面在外；bow 是鼓出（正）或凹进（负）的弧 ----------
export class Profile {
  constructor(r, y, ink = null) { this.at = [r, y]; this.ink = ink; this.segs = []; }
  as(ink) { this.ink = ink; return this; }
  to(r, y, ink) { if (ink) this.ink = ink; this.segs.push({ a: this.at, b: [r, y], ink: this.ink }); this.at = [r, y]; return this; }
  up(dr, dy, ink) { return this.to(this.at[0] + dr, this.at[1] + dy, ink); }
  bow(dr, dy, h, n = 4, ink) { // 弧
    const [r, y] = this.at, L = Math.hypot(dr, dy) || 1, nx = dy / L, ny = -dr / L, R = (L * L / 4 + h * h) / (2 * Math.abs(h) || 1e-9), half = Math.asin(clamp(L / 2 / R, 0, 1)) * (Math.abs(h) > L / 2 ? -1 : 1), H = Math.abs(h) > L / 2 ? Math.PI + half : half;
    for (let i = 1; i <= n; i++) { const a = -H + 2 * H * i / n, along = .5 + Math.sin(a) * R / L, out = (Math.cos(a) - Math.cos(H)) * R * Math.sign(h); this.to(r + dr * along + nx * out, y + dy * along + ny * out, ink); }
    return this;
  }
  // 每段两头的法线（折角大的分开，圆的连着）和凹处有多暗（在剖面上往外看，被自己挡掉多少）
  rows(sharp = .72, reach = .55) {
    const S = this.segs.filter((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 1e-6), N = S.map(({ a, b }) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), out = []; let v = 0;
    const open = (p, n) => { let sum = 0, all = 0; for (let k = -3; k <= 3; k++) { const a = k / 3.5 * 1.45, d = [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a)], w = Math.cos(a); let t = reach; for (const { a: q, b: e } of S) { const ex = e[0] - q[0], ey = e[1] - q[1], D = d[0] * ey - d[1] * ex; if (Math.abs(D) < 1e-9) continue; const wx = q[0] - p[0], wy = q[1] - p[1], s = (wx * ey - wy * ex) / D, u = (wx * d[1] - wy * d[0]) / D; if (s > .002 && s < t && u >= 0 && u <= 1) t = s; } sum += w * (1 - (1 - t / reach) ** 1.6); all += w; } return sum / all; };
    S.forEach((s, i) => {
      const n = N[i], L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), joint = (o) => { const q = N[o]; if (!q || q[0] * n[0] + q[1] * n[1] < sharp) return n; const x = n[0] + q[0], y = n[1] + q[1], l = Math.hypot(x, y); return [x / l, y / l]; };
      const ends = [joint(i - 1), joint(i + 1)], P = (t) => [mix(s.a[0], s.b[0], t), mix(s.a[1], s.b[1], t)], shade = (t, m) => { const p = P(clamp(t, .04, .96)); return open([p[0] + m[0] * .003, p[1] + m[1] * .003], m); };
      const cuts = L > .24 ? [0, Math.min(.3, .09 / L), 1 - Math.min(.3, .09 / L), 1] : [0, 1], dark = cuts.map((t) => shade(t, n)), keep = cuts.filter((t, k) => k === 0 || k === cuts.length - 1 || Math.abs(dark[k] - mix(dark[0], dark[cuts.length - 1], t)) > .12);
      for (let k = 1; k < keep.length; k++) { const q = (t, m) => ({ r: P(t)[0], y: P(t)[1], n: m, v: v + L * t, ao: dark[cuts.indexOf(t)] }); out.push({ a: q(keep[k - 1], k === 1 ? ends[0] : n), b: q(keep[k], k === keep.length - 1 ? ends[1] : n), ink: s.ink }); }
      v += L;
    });
    return out;
  }
}
// 走的路：一段一段的 { b 起点, d 往外, n 法线, s 走了多长 }
export const circle = (n, r = 1, a0 = 0, a1 = TAU) => [Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n), d = [Math.cos(a), 0, Math.sin(a)]; return { b: [0, 0, 0], d, n: d, s: a * r }; })];
export const facets = (n) => Array.from({ length: n }, (_, i) => { const p = [i, i + 1].map((k) => k / n * TAU), m = (p[0] + p[1]) / 2, w = [Math.cos(m), 0, Math.sin(m)]; return p.map((a) => ({ b: [0, 0, 0], d: [Math.cos(a), 0, Math.sin(a)], n: w, s: a })); }); // 切面
export function rect(w, d, n = 1) { // 半宽、半深；四个角是斜接的
  const c = [[w, -d], [w, d], [-w, d], [-w, -d]], out = [[1, 0], [0, 1], [-1, 0], [0, -1]]; let s = 0;
  return c.map((p, k) => { const q = c[(k + 1) % 4], m = out[k], e = out[(k + 3) % 4], f = out[(k + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), at = s; s += L; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, g = i ? i === n ? f : [0, 0] : e; return { b: [mix(p[0], q[0], t), 0, mix(p[1], q[1], t)], d: [m[0] + g[0], 0, m[1] + g[1]], n: [m[0], 0, m[1]], s: at + L * t }; }); });
}

export function rounded(w, d, r, n = 3) { // 圆角的方：整圈连着
  const out = []; let s = 0, last = null; for (const [k, [x, z]] of [[1, -1], [1, 1], [-1, 1], [-1, -1]].entries()) for (let i = 0; i <= n; i++) { const a = (k - 1 + i / n) * Math.PI / 2, u = [Math.cos(a), 0, Math.sin(a)], b = [x * (w - r) + u[0] * r, 0, z * (d - r) + u[2] * r]; if (last) s += Math.hypot(b[0] - last[0], b[2] - last[2]); last = b; out.push({ b, d: u, n: u, s }); }
  s += Math.hypot(out[0].b[0] - last[0], out[0].b[2] - last[2]); return [[...out, { ...out[0], s }]];
}

export class Shape {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.k = []; this.i = []; this.f = null; this.w = null; this.sun = 1; this.dim = 1; this.stats = {}; }
  // 之后画的都摆进这个架子：o 原点，x y z 三个方向（可以带大小）
  at(f, fn) { const was = this.f; this.f = was ? { o: this.#in(was, f.o, 1), x: this.#in(was, f.x, 0), y: this.#in(was, f.y, 0), z: this.#in(was, f.z, 0) } : f; fn(this); this.f = was; return this; }
  #in(f, p, w) { return [0, 1, 2].map((i) => f.x[i] * p[0] + f.y[i] * p[1] + f.z[i] * p[2] + (w ? f.o[i] : 0)); }
  v(p, n, u, v, ink, ao = 1, tint = 1) {
    const f = this.f; if (f) { p = this.#in(f, p, 1); n = [f.x, f.y, f.z].reduce((q, e, i) => add(q, e, n[i] / (dot(e, e) || 1)), [0, 0, 0]); }
    if (this.w) [p, n] = this.w(p, n); n = unit(n); const c = ink.rgb ??= hue(ink.c), rep = ink.rep ?? 1; this.p.push(...p); this.n.push(...n); this.t.push(u * rep, v * rep); for (const q of c) this.c.push(clamp(Math.sqrt(clamp(q * tint * (ink.lift ?? 1)))));
    this.k.push(KIND[ink.k ?? 'metal'] / 8, LAYER[ink.map ?? 'grain'] / 8, clamp(ao * this.dim), this.sun); return this.p.length / 3 - 1;
  }
  tri(a, b, c) { const f = this.f; if (f && dot(cross(f.x, f.y), f.z) < 0) this.i.push(a, c, b); else this.i.push(a, b, c); return this; }
  tag(name, fn) { const n = this.i.length; fn(); this.stats[name] = (this.stats[name] ?? 0) + (this.i.length - n) / 3; return this; }
  // 线脚沿着路走一圈。uv 照米数；u 可以另外指定一圈几格（turns）
  sweep(profile, path, { turns = 0, uv = 1, sharp } = {}) {
    const rows = profile.rows(sharp), end = path.at(-1).at(-1).s, start = path[0][0].s;
    for (const strip of path) for (const { a, b, ink } of rows) {
      const put = (q) => strip.map((e) => this.v([e.b[0] + e.d[0] * q.r, e.b[1] + q.y, e.b[2] + e.d[2] * q.r], [e.n[0] * q.n[0], q.n[1], e.n[2] * q.n[0]], (turns || ink.turns) ? (e.s - start) / (end - start) * (ink.turns || turns) / (ink.rep ?? 1) : e.s * uv, ink.fit ? (q === a ? 0 : 1) / (ink.rep ?? 1) : q.v * uv, ink, q.ao)), A = put(a), B = put(b);
      for (let i = 0; i + 1 < A.length; i++) { if (b.r !== 0 || strip.length < 3) this.tri(A[i], B[i], B[i + 1]); if (a.r !== 0 || strip.length < 3) this.tri(A[i], B[i + 1], A[i + 1]); }
    }
    return this;
  }
  // 弯过去：之后画的先照平的画，再照 w(点, 法线) → [点, 法线] 弯到圆墙上
  bend(w, fn) { const was = this.w; this.w = w; fn(this); this.w = was; return this; }
  // 一张面：f(u, v) → { p, n?, uv?, ink?, ao?, tint? }；没有给法线就从点算
  sheet(nu, nv, f, { ink, flip = false, wrap = false } = {}) {
    const G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push(f(i / nu, j / nv)); const w = nu + 1, g = (i, j) => G[clamp(j, 0, nv) * w + (wrap ? (i + nu) % nu : clamp(i, 0, nu))].p, id = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      let n = cross(sub(g(i, j + 1), g(i, j - 1)), sub(g(i + 1, j), g(i - 1, j))); if (Math.hypot(...n) < 1e-9) n = cross(sub(g(i, j + 1 > nv ? j - 1 : j + 1), g(i, j)), sub(g(i + 1, j + 1 > nv ? j - 1 : j + 1), g(i - 1, j + 1 > nv ? j - 1 : j + 1))), n = j + 1 > nv ? mul(n, -1) : n; if (flip) n = mul(n, -1);
      const q = G[j * w + i]; if (q.n) n = q.n; const [u, v] = q.uv ?? [i / nu, j / nv]; id.push(this.v(q.p, n, u, v, q.ink ?? ink, q.ao ?? 1, q.tint ?? 1));
    }
    const same = (a, b) => G[a].p.every((x, k) => Math.abs(x - G[b].p[k]) < 1e-7);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; const T = (x, y, z) => { if (!same(x, y) && !same(y, z) && !same(x, z)) flip ? this.tri(id[x], id[z], id[y]) : this.tri(id[x], id[y], id[z]); }; T(a, c, d); T(a, d, b); }
    return this;
  }
  // 莲瓣：根在原点，往 y 长 L，宽 2w，朝 +z 鼓；curl 瓣尖往外翻多少，cup 两边往里收多少
  petal({ w, L, curl = 0, cup = .2, belly = .1, ink, rim = null, nu = 4, nv = 6, ao = .45, thick = 0 }) {
    const wide = (v) => w * Math.abs(Math.sin(Math.PI * clamp(.24 + .76 * v ** 1.12))) ** .88 * (v >= 1 ? 0 : 1);
    const face = (dz, flip) => this.sheet(nu, nv, (a, v) => { const u = a * 2 - 1, x = wide(v) * u; return { p: [x, L * v, belly * Math.sin(Math.PI * Math.min(1, v * 1.08)) + curl * v ** 3.2 - cup * w * u * u * (1 - .5 * v) + dz], uv: [a, v], ao: mix(ao, 1, smooth(0, .5, v)), ink: rim && v > .82 ? rim : ink }; }, { ink, flip });
    face(0, true); if (thick) face(-thick, false); return this;
  }
  // 嵌在槽里的宝：金的围边从面上起，里面一圈暗槽，宝从槽里鼓出来。架子的 y 朝外
  gem({ rx = .1, ry = rx, h = .05, c, n = 12, k = 'gem', gold, seat = 0, dome = 3, cut = false }) {
    this.at({ o: [0, seat, 0], x: [rx, 0, 0], y: [0, 1, 0], z: [0, 0, ry] }, () => {
      const t = h * .42, P = new Profile(1.32, 0, gold).to(1.27, t * .8).to(1.13, t).to(1.03, t * .35); this.sweep(P, circle(n));
      const D = new Profile(1.05, t * .2, { k, c }); for (let i = 1; i <= dome; i++) { const a = i / dome * Math.PI / 2; D.to(i === dome ? 0 : Math.cos(a) * .99 + .01, t * .2 + (h - t * .2) * Math.sin(a)); } cut ? this.sweep(D, facets(n), { sharp: 2 }) : this.sweep(D, circle(n));
    }); return this;
  }
  // 圆雕：f 是到表面多远（负的在里面），在格子上描出面来，再贴回真正的表面，法线从 f 算；skin(点) → { ink, tint }
  solid(f, [lo, hi], h, skin) {
    const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), id = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]), V = new Int32Array(F.length).fill(-1), at = (i, j, k) => [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h];
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[id(i, j, k)] = f(at(i, j, k));
    const e = h * .16, grad = (p) => { const a = f([p[0] + e, p[1] - e, p[2] - e]), b = f([p[0] - e, p[1] - e, p[2] + e]), c = f([p[0] - e, p[1] + e, p[2] - e]), d = f([p[0] + e, p[1] + e, p[2] + e]); return [a - b - c + d, c + d - a - b, b + d - a - c].map((v) => v / (4 * e)); };
    for (let k = 0; k + 1 < n[2]; k++) for (let j = 0; j + 1 < n[1]; j++) for (let i = 0; i + 1 < n[0]; i++) {
      const c = []; for (let q = 0; q < 8; q++) c.push(F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let m = 0, s = [0, 0, 0]; for (let a = 0; a < 8; a++) for (const w of [1, 2, 4]) if (!(a & w) && (c[a] < 0) !== (c[a | w] < 0)) { const t = c[a] / (c[a] - c[a | w]), b = [a & 1, a >> 1 & 1, a >> 2]; b[w >> 1] += t; s = add(s, b); m++; }
      if (!m) continue; let p = at(i, j, k).map((v, q) => v + s[q] / m * h), g; for (let t = 0; t < 3; t++) { g = grad(p); const d = f(p), l = dot(g, g) || 1; p = add(p, g, -clamp(d / l, -h * .3, h * .3)); }
      g = unit(grad(p)); let ao = 0; for (const [d, w] of [[.02, .3], [.05, .3], [.11, .4]]) ao += w * clamp(f(add(p, g, d)) / d); const { ink, tint } = skin(p, g); V[id(i, j, k)] = this.v(p, g, p[0] + p[2] * .6, p[1], ink, .22 + .78 * ao, tint);
    }
    for (let k = 1; k + 1 < n[2]; k++) for (let j = 1; j + 1 < n[1]; j++) for (let i = 1; i + 1 < n[0]; i++) { const a = F[id(i, j, k)] < 0; for (const [d, u, w] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) if (a !== F[id(i + d[0], j + d[1], k + d[2])] < 0) { const g = (x, y) => V[id(i - x * u[0] - y * w[0], j - x * u[1] - y * w[1], k - x * u[2] - y * w[2])], q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (q.every((x) => x >= 0)) this.tri(q[0], q[1], q[2]).tri(q[0], q[2], q[3]); } }
    return this;
  }
  ball(r, ink, n = 8, m = 6, { half = false, ao = 1 } = {}) { return this.sheet(n, m, (u, v) => { const a = u * TAU, b = (half ? v * .5 : v) * Math.PI; const n = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; return { p: mul(n, r), n, uv: [u, v], ao: ao * (half ? mix(1, .55, v) : 1) }; }, { ink, wrap: true, flip: true }); }
  tube(points, radii, ink, n = 6, { ao = 1, flat = 1 } = {}) { // 管：沿着点走，头尾收口靠半径
    const fr = []; let side = null; points.forEach((p, i) => { const d = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)])); side = unit(cross(d, side ? cross(side, d) : Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); fr.push([side, cross(side, d)]); });
    let s = 0; const S = points.map((p, i) => (s += i ? Math.hypot(...sub(p, points[i - 1])) : 0)), m = points.length - 1;
    return this.sheet(n, m, (u, v) => { const i = Math.round(v * m), a = u * TAU, [x, y] = fr[i], r = radii[Math.min(i, radii.length - 1)]; return { p: add(add(points[i], x, Math.cos(a) * r), y, Math.sin(a) * r * flat), uv: [u, S[i]], ao }; }, { ink, wrap: true, flip: false });
  }
  // 倒了角的方块；面的花纹照米数
  block(x0, y0, z0, x1, y1, z1, ink, { b = .03, face = null, skip = '' } = {}) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]; b = Math.min(b, ...h.map((v) => v * .6)); const names = ['x', 'y', 'z'];
    const q = (s, inset) => s.map((e, i) => c[i] + e * (h[i] - (inset === i ? 0 : b)));
    for (let d = 0; d < 3; d++) for (const s of [-1, 1]) {
      const e = (d + 1) % 3, f = (d + 2) % 3; if (!skip.includes((s < 0 ? '-' : '+') + names[d])) { const n = [0, 0, 0]; n[d] = s; const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, g]) => { const w = [0, 0, 0]; w[d] = s; w[e] = a; w[f] = g; const p = q(w, d), [U, V] = d === 1 ? [p[2], p[0]] : d === 0 ? [p[2], p[1]] : [p[0], p[1]]; return this.v(p, n, U - (d === 2 ? 0 : 0), V - y0, face ?? ink); }); if (s > 0) this.tri(id[0], id[1], id[2]).tri(id[0], id[2], id[3]); else this.tri(id[0], id[2], id[1]).tri(id[0], id[3], id[2]); }
      for (const t of [-1, 1]) { // 倒角：每条边一条
        const n = [0, 0, 0]; n[d] = s; n[e] = t; const id = []; for (const g of [-1, 1]) for (const w of [d, e]) { const o = [0, 0, 0]; o[d] = s; o[e] = t; o[f] = g; const p = q(o, w); id.push(this.v(p, n, p[f], p[d] * .3 + p[e] * .3, ink)); } const m = cross(sub(this.#p(id[1]), this.#p(id[0])), sub(this.#p(id[2]), this.#p(id[0]))), w = this.f ? 1 : dot(m, n) > 0; if (this.f ? s * t > 0 : w) this.tri(id[0], id[1], id[2]).tri(id[1], id[3], id[2]); else this.tri(id[0], id[2], id[1]).tri(id[1], id[2], id[3]);
      }
    }
    for (const a of [-1, 1]) for (const g of [-1, 1]) for (const e of [-1, 1]) { const o = [a, g, e], id = [0, 1, 2].map((w) => this.v(q(o, w), o, 0, 0, ink)); if (a * g * e > 0) this.tri(...id); else this.tri(id[0], id[2], id[1]); }
    return this;
  }
  #p(i) { return this.p.slice(i * 3, i * 3 + 3); }
  get faces() { return this.i.length / 3; }
  // 每个三角形的正面照法线转对（弯过去、镜像、给定法线的都在这里统一）
  done() { const g = this.i, at = (i) => this.#p(g[i]), nm = (i) => this.n.slice(g[i] * 3, g[i] * 3 + 3); for (let i = 0; i < g.length; i += 3) { const a = at(i); if (dot(cross(sub(at(i + 1), a), sub(at(i + 2), a)), add(add(nm(i), nm(i + 1)), nm(i + 2))) < 0) [g[i + 1], g[i + 2]] = [g[i + 2], g[i + 1]]; }
    const b = new Int16Array(this.n.length); this.n.forEach((v, i) => { b[i] = Math.round(v * 32767); }); const u8 = (a) => Uint8Array.from(a, (v) => Math.round(v * 255)); return { position: new Float32Array(this.p), normal: b, uv: new Float32Array(this.t), color: u8(this.c), kind: Uint8Array.from(this.k, (v, i) => Math.round(i % 4 < 2 ? v * 8 : v * 255)), index: this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) };
  }
}

// ---------- 花纹：每层先画高低（0 最深，1 最高）和哪里是金，再算成法线、凹处、金 ----------
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const dice = new Map(), table = (m) => { if (!dice.has(m)) dice.set(m, Float64Array.from({ length: m * m }, (_, i) => hash(i % m, Math.floor(i / m)))); return dice.get(m); }; // 每个格点的乱数只算一次
const noise = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), t = table(m), h = (a, b) => t[(b % m + m) % m * m + (a % m + m) % m]; return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v); };
const round = (d, w) => (!(d < w) ? 0 : Math.sqrt(1 - (d / w) ** 2)), fr = (x) => x - Math.floor(x), away = (x, y) => { const d = Math.abs(fr(x) - y); return Math.min(d, 1 - d); };
const flower = (x, y, r, n, turn = 0) => { // 团花：n 瓣，当中一粒
  const d = Math.hypot(x, y) / r; if (d > 1) return 0; const a = Math.atan2(y, x) + turn, k = Math.abs(fr(a / TAU * n) - .5) * 2, edge = .58 + .42 * Math.sqrt(1 - k * k), body = d < edge ? .35 + .5 * Math.sin(Math.PI * clamp(d / edge)) * (1 - .55 * smooth(.75, 1, k)) : 0; return d < .22 ? .55 + .45 * round(d, .22) : Math.max(body, 0);
};
const ground = (u, v, n = 64) => { const j = Math.floor(v * n), x = fr(u * n + (j & 1) * .5) - .5, y = fr(v * n) - .5; return .12 * smooth(.42, .2, Math.abs(Math.hypot(x, y) - .24) + .1); }; // 鱼子地：一圈一圈细小的錾点
const LEAVES = []; for (let i = 0; i < 9; i++) for (const side of [1, -1]) { if (side < 0 && (i < 3 || i & 1)) continue; const t = .07 + i * .1, b = .5 - t * TAU, r = .25 - .1 * t, dir = b - Math.PI / 2 + side * .8, L = side < 0 ? .06 : .15 - .04 * t; LEAVES.push([Math.cos(b) * r, Math.sin(b) * r, Math.cos(dir), Math.sin(dir), side, L, side < 0 ? .55 : 1]); } // 卷草的叶：根在哪里、往哪边长、弯向哪边、多长、多宽
const DRAW = {
  grain(u, v) { return [.6 + .10 * (noise(u * 20, v * 20, 20) - .5) + .07 * (noise(u * 80, v * 80, 80) - .5) + .07 * (noise(u * 30, v * 300, 300) - .5) - .3 * smooth(.93, 1, noise(v * 57 + 9.37, u * 57 + 3.11, 57)), 1]; },
  // 卷草：一条波动的茎，每个弯里卷一圈，圈里一朵花，茎上出叶
  scroll(u, v) {
    let h = 0; const stem = .5 + .2 * Math.sin(TAU * u), slope = Math.hypot(1, .2 * TAU * Math.cos(TAU * u)); h = Math.max(h, .8 * round(Math.abs(v - stem) / slope, .026));
    for (const [cx, cy, s] of [[.25, .42, 1], [.75, .58, -1]]) { // 从茎上分出来，顺着往里卷
      const x = ((u - cx + 1.5) % 1) - .5, y = (v - cy) * s, d = Math.hypot(x, y), a = Math.atan2(y, x), turn = fr((.5 - a) / TAU), R = .25 - .1 * turn; h = Math.max(h, flower(x, y, .118, 8) * .95, .78 * round(Math.abs(d - R), .021 * (1.1 - .5 * turn)));
      if (d < .42) for (const [ox, oy, c, e, side, L, wide] of LEAVES) { const px = x - ox, py = y - oy, l = px * c + py * e; if (l <= 0 || l >= L) continue; const w = Math.abs(-px * e + py * c + side * l * l * 2.4); if (w >= .0522) continue; const q = .042 * Math.sin(Math.PI * (l / L) ** .7) * (1 + .24 * Math.cos(l / L * 19)) * wide; h = Math.max(h, .72 * round(w, q + 1e-4) * (1 - .4 * round(w, .006))); } // 叶：边上有缺刻，中间一道筋
    }
    const edge = Math.max(round(away(v, .03), .022), round(away(v, .97), .022)); h = Math.max(h, edge); return [h > .06 ? .3 + .7 * h : ground(u, v) + .12, smooth(.05, .1, h)];
  },
  // 菱格：斜的双线，交点一粒珠，格里一朵四出的宝相花
  diaper(u, v) { const a = (u + v) * 3, b = (u - v) * 3, x = fr(a) - .5, y = fr(b) - .5, g = Math.min(.5 - Math.abs(x), .5 - Math.abs(y)); let h = .75 * Math.max(round(Math.abs(g - .055), .026), 0); const kx = fr(a + .5) - .5, ky = fr(b + .5) - .5; h = Math.max(h, round(Math.hypot(kx, ky), .115)); h = Math.max(h, .92 * flower(x, y, .33, 4, Math.PI / 4), .6 * flower(x, y, .37, 4)); return [h > .06 ? .3 + .7 * h : ground(u, v, 72) + .1, smooth(.05, .1, h)]; },
  // 一圈一圈的边饰：下面联珠，中间仰莲瓣，上面一道弦
  frieze(u, v) {
    let h = 0; h = Math.max(h, round(Math.hypot((fr(u * 16) - .5) / 16, v - .1) * 1, .029), .55 * round(Math.abs(v - .035), .018), .55 * round(Math.abs(v - .165), .018), .7 * round(Math.abs(v - .95), .03));
    for (const [o, k] of [[.5, .55], [0, 1]]) { const x = (fr(u * 6 + o) - .5) * 2, y = (v - .2) / .68, w = .94 * Math.sin(Math.PI * clamp(.27 + .73 * y)) ** .6; if (y > 0 && y < 1 && Math.abs(x) < w) { const e = Math.abs(x) / w, q = Math.min(1 - e, (1 - y) * 2.4), body = .35 + .35 * Math.sin(Math.PI * y) * (1 - e * e) + .3 * smooth(.16, .06, q) * smooth(.0, .05, q) + .12 * round(Math.abs(x), .06) * smooth(.85, .4, y); h = Math.max(h, k * body); if (k === 1) h = body; } }
    return [h > .05 ? .2 + .8 * h : ground(u, v) * .8 + .06, smooth(.05, .1, h)];
  },
  // 一片莲瓣：边上一道棱，里面的筋从根往外散
  petal(u, v) { const x = Math.abs(u - .5) * 2, rib = Math.sin((x * (6 + 5 * v)) * Math.PI) * (1 - x) * smooth(0, .15, v) * smooth(.95, .6, v), rim = smooth(.8, .9, x) + smooth(.88, .94, v); return [.45 + .1 * rib + .3 * Math.min(1, rim) + .12 * round(x, .07) * smooth(.9, .5, v) + .05 * (noise(u * 64, v * 64, 64) - .5), Math.min(1, rim)]; },
  // 天缯：斜纹的地，联珠团窠里一朵莲花，窠和窠之间是十样花；金线织的地方高一点
  brocade(u, v) {
    let h = 0, g = 0; for (const [cx, cy] of [[.5, .5], [0, 0], [1, 0], [0, 1], [1, 1]]) { const x = u - cx, y = v - cy, d = Math.hypot(x, y), a = Math.atan2(y, x); g = Math.max(g, cx === .5 ? 0 : flower(x, y, .2, 4, Math.PI / 4)); if (cx === .5) { g = Math.max(g, flower(x, y, .19, 8), .7 * round(Math.abs(d - .235), .012), .7 * round(Math.abs(d - .335), .012)); const k = fr(a / TAU * 22) - .5; g = Math.max(g, round(Math.hypot(k * TAU * .285 / 22, d - .285), .029)); } }
    const twill = .5 + .5 * Math.sin((u * 2 + v) * 128 * Math.PI); h = .35 + .1 * twill + .35 * Math.min(1, g * 1.4) + .06 * Math.sin(v * 256 * Math.PI) * (g > .1); return [h, smooth(.05, .3, g)];
  },
};
const DEPTH = { grain: .0022, scroll: .02, diaper: .013, frieze: .022, petal: .03, brocade: .0035 }; // 起伏多高（一格的几分之几）
export function maps(size, names = Object.keys(LAYER)) { // → { size, layers, data }：R G 法线，B 凹（低）凸（高），A 金
  const n = size, data = new Uint8Array(n * n * 4 * names.length), H = new Float32Array(n * n), A = new Float32Array(n * n), B = new Float32Array(n * n), W = new Float32Array(n * n);
  names.forEach((name, layer) => {
    const f = DRAW[name], o = layer * n * n * 4; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = f((i + .5) / n, (j + .5) / n); H[j * n + i] = q[0]; A[j * n + i] = q[1]; }
    B.set(H); const r = Math.max(2, Math.round(n / 90)); for (let pass = 0; pass < 2; pass++) for (const [s, t] of [[1, n], [n, 1]]) { for (let l = 0; l < n; l++) { let sum = 0; for (let k = -r; k <= r; k++) sum += B[l * t + (k + n) % n * s]; for (let k = 0; k < n; k++) { W[l * t + k * s] = sum / (2 * r + 1); sum += B[l * t + (k + r + 1) % n * s] - B[l * t + (k - r + n) % n * s]; } } B.set(W); }
    const k = DEPTH[name] * n / 2 / (name === 'petal' ? 2 : 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = j * n + i, dx = (H[j * n + (i + 1) % n] - H[j * n + (i + n - 1) % n]) * k, dy = (H[(j + 1) % n * n + i] - H[(j + n - 1) % n * n + i]) * k, l = 1 / Math.sqrt(1 + dx * dx + dy * dy), d = o + e * 4; data[d] = 127.5 - dx * l * 127.5; data[d + 1] = 127.5 - dy * l * 127.5; data[d + 2] = clamp(.12 + .62 * H[e] + 1.5 * (H[e] - B[e])) * 255; data[d + 3] = A[e] * 255; }
  });
  return { size, layers: names.length, data };
}
