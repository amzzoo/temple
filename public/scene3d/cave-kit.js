// 静山寺 · 石窟的共用工具：一张张圆滑的面（Skin）、在面上挖洞（pierced）、顺着洞口往里推（tunnel）、分段画壁画的笔（Brush）。莫高窟、阿旃陀用。
import * as T from '../vendor/three.module.min.js';

const { abs, min, max, sin, cos, PI, hypot, floor, sqrt } = Math;
export const PLAIN = [-1, 0]; // 没有画的灰泥（uv.x < 0）

export class Skin { // 一张张圆滑的面拼成一个几何体：同一张里的法线是连着的，两张之间是棱
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
  add(p, u, c) { this.p.push(...p); this.u.push(...u); this.c.push(...c); return this.p.length / 3 - 1; }
  // 一排三角形，照 toward(中点) → 应该朝的方向 翻正
  faces(list, toward) {
    let k = 0; const P = this.p, v = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (let i = 0; i < list.length; i += 3) { const [a, b, c] = [v(list[i]), v(list[i + 1]), v(list[i + 2])], e = b.map((q, j) => q - a[j]), f = c.map((q, j) => q - a[j]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], t = toward(a.map((q, j) => (q + b[j] + c[j]) / 3)); k += n[0] * t[0] + n[1] * t[1] + n[2] * t[2]; }
    for (let i = 0; i < list.length; i += 3) this.i.push(list[i], ...(k < 0 ? [list[i + 2], list[i + 1]] : [list[i + 1], list[i + 2]]));
  }
  quad(pts, uvs, c, toward) { const k = pts.map((p, i) => this.add(p, uvs[i] || uvs[0], Array.isArray(c[0]) ? c[i] : c)); this.faces([k[0], k[1], k[2], k[0], k[2], k[3]], () => toward); return this; }
  get tris() { return this.i.length / 3; }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); this.p = this.u = this.c = this.i = null; return g; }
}
export const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// 洞口的轮廓：从左下角起逆时针；m = [底边、右边、上边、左边] 各几段；rise 是上面拱起多高（0 是方的）
function outline(h, m) {
  const { u0, u1, v0, v1, rise = 0 } = h, cu = (u0 + u1) / 2, hw = (u1 - u0) / 2, out = []; for (let i = 0; i < m[0]; i++) out.push([u0 + (u1 - u0) * i / m[0], v0]);
  if (!rise) { for (let i = 0; i < m[1]; i++) out.push([u1, v0 + (v1 - v0) * i / m[1]]); for (let i = 0; i < m[2]; i++) out.push([u1 - (u1 - u0) * i / m[2], v1]); for (let i = 0; i < m[3]; i++) out.push([u0, v1 - (v1 - v0) * i / m[3]]); return out; }
  const side = v1 - rise - v0, arc = PI * (hw + rise) / 2, all = side * 2 + arc, n = m[1] + m[2] + m[3]; for (let i = 0; i < n; i++) { const s = all * i / n; if (s < side) out.push([u1, v0 + s]); else if (s > side + arc) out.push([u0, v0 + all - s]); else { const a = (s - side) / arc * PI; out.push([cu + cos(a) * hw, v1 - rise + sin(a) * rise]); } } return out;
}
const nearest = (l, v) => l.reduce((b, q, i) => (abs(q - v) < abs(l[b] - v) ? i : b), 0);
// 一张带洞的面。at(u, v) → 位置，uv(u, v)、tint(u, v)；回传每个洞口的一圈点（u, v 和位置）
export function pierced(skin, { us, vs, holes = [], at, uv, tint, toward }) {
  const nu = us.length, nv = vs.length, U = [], cut = new Uint8Array(nu * nv), K = (i, j) => j * nu + i; for (const v of vs) for (const u of us) U.push([u, v]);
  const loops = holes.map((h) => {
    let i0 = nearest(us, h.u0), i1 = nearest(us, h.u1), j0 = nearest(vs, h.v0), j1 = nearest(vs, h.v1); if (i1 <= i0) i1 = i0 + 1; if (j1 <= j0) j1 = j0 + 1; const m = [i1 - i0, j1 - j0, i1 - i0, j1 - j0], line = outline(h, m), ring = [];
    for (let i = i0; i < i1; i++) ring.push(K(i, j0)); for (let j = j0; j < j1; j++) ring.push(K(i1, j)); for (let i = i1; i > i0; i--) ring.push(K(i, j1)); for (let j = j1; j > j0; j--) ring.push(K(i0, j)); ring.forEach((k, i) => { U[k] = line[i]; });
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) cut[K(i, j)] = 1; return { ...h, line, base: m[0] };
  });
  const base = skin.p.length / 3; for (const [u, v] of U) skin.add(at(u, v), uv(u, v), tint(u, v));
  const list = []; for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { if (cut[K(i, j)]) continue; const a = base + K(i, j), b = a + 1, c = a + nu, d = c + 1; if ((i + j) % 2) list.push(a, b, c, b, d, c); else list.push(a, b, d, a, d, c); }
  skin.faces(list, () => toward); for (const l of loops) l.pts = l.line.map(([u, v]) => at(u, v)); return loops;
}
// 顺着洞口往里推：rings = [{ d 深, s 缩到多少, t 高度缩多少, k 明暗 }]，pivot 往哪一点缩；place(u, v, d) → 位置；back 封底。
// 同一个深度里 s 变大，是里面的房间比门宽。uv(u, v, d, 是不是地面)：地面和四周分开，各用各的贴图，中间是一道棱
export function tunnel(skin, loop, { rings, place, pivot, uv = () => PLAIN, tint = (k) => [k, k, k], back = true, first = 1, crisp = false }) {
  const n = loop.line.length, base = loop.base, [pu, pv] = pivot || [(loop.u0 + loop.u1) / 2, loop.v0], sill = Array.from({ length: base + 1 }, (_, i) => i), rest = Array.from({ length: n - base + 1 }, (_, i) => (base + i) % n);
  const row = (ids, r, floor, pts) => { const s = r.s ?? 1, t = r.t ?? s; return ids.map((i) => { const a = pu + (loop.line[i][0] - pu) * s, b = pv + (loop.line[i][1] - pv) * t; return skin.add(pts ? pts[i] : place(a, b, r.d), uv(a, b, r.d, floor), tint(r.k ?? 1, b)); }); };
  const mid = pv + (loop.v1 - loop.v0) * .4, axis = place(pu, mid, 0), deep = place(pu, mid, 1), dir = axis.map((v, i) => deep[i] - v), out = () => dir.map((v) => -v), aim = (p) => { const t = p.reduce((q, v, i) => q + (v - axis[i]) * dir[i], 0); return p.map((v, i) => axis[i] + dir[i] * t - v); };
  for (const [ids, floor] of [[sill, true], [rest, false]]) {
    let prev = row(ids, { d: 0, k: first }, floor, loop.pts); for (const [j, r] of rings.entries()) { if (crisp && j) prev = row(ids, rings[j - 1], floor); const next = row(ids, r, floor), list = []; for (let i = 0; i < ids.length - 1; i++) list.push(prev[i], prev[i + 1], next[i + 1], prev[i], next[i + 1], next[i]); skin.faces(list, abs((rings[j - 1]?.d ?? 0) - r.d) < .01 ? ((r.s ?? 1) > (rings[j - 1]?.s ?? 1) ? () => dir : out) : aim); prev = next; }
  }
  if (back) { const r = rings[rings.length - 1], t = r.t ?? r.s ?? 1, rim = row(loop.line.map((_, i) => i), r, false), b = pv + (loop.v1 - loop.v0) * .5 * t, c = skin.add(place(pu, b, r.d), uv(pu, b, r.d, false), tint(r.k ?? 1, b)); skin.faces(rim.flatMap((k, i) => [c, k, rim[(i + 1) % n]]), out); }
  return skin;
}

export class Brush { // 一块地方，座标是米，y 朝上；形状都用「离边多远」画，边是柔的。每一笔先排进 q，由 wallPainter 一点一点画
  constructor(px, W, spot, k, q) { this.q = q; const [a, b, w, h, mw, mh] = spot; Object.assign(this, { px, W, x0: Math.round(a * k), y0: Math.round(b * k), w: Math.round(w * k), h: Math.round(h * k), mw, mh }); this.kx = this.w / mw; this.ky = this.h / mh; }
  fill(c, y0 = 0, y1 = this.mh) { const { px, W } = this, j0 = max(0, Math.round(y0 * this.ky)), j1 = min(this.h, Math.round(y1 * this.ky)); this.q.push(() => { for (let j = j0; j < j1; j++) for (let i = 0, o = ((this.y0 + j) * W + this.x0) * 4; i < this.w; i++, o += 4) { px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; } }); return this; }
  draw(...a) { this.q.push(() => this.stroke(...a)); return this; }
  stroke(x0, y0, x1, y1, far, c, a = 1) { // far(x, y)：里面是负的
    const { px, W, kx, ky } = this, i0 = max(0, floor(x0 * kx) - 1), i1 = min(this.w - 1, Math.ceil(x1 * kx) + 1), j0 = max(0, floor(y0 * ky) - 1), j1 = min(this.h - 1, Math.ceil(y1 * ky) + 1);
    for (let j = j0; j <= j1; j++) { const y = (j + .5) / ky; for (let i = i0; i <= i1; i++) { const q = .5 - far((i + .5) / kx, y) * kx; if (q <= 0) continue; const t = (q < 1 ? q : 1) * a, o = ((this.y0 + j) * W + this.x0 + i) * 4; px[o] += (c[0] - px[o]) * t; px[o + 1] += (c[1] - px[o + 1]) * t; px[o + 2] += (c[2] - px[o + 2]) * t; } }
  }
  disc(x, y, r, c, a) { return this.draw(x - r, y - r, x + r, y + r, (u, v) => hypot(u - x, v - y) - r, c, a); }
  oval(x, y, rx, ry, c, a) { const m = min(rx, ry); return this.draw(x - rx, y - ry, x + rx, y + ry, (u, v) => (hypot((u - x) / rx, (v - y) / ry) - 1) * m, c, a); }
  ring(x, y, r, t, c, a) { const q = r + t; return this.draw(x - q, y - q, x + q, y + q, (u, v) => abs(hypot(u - x, v - y) - r) - t, c, a); }
  box(x, y, hw, hh, c, a) { return this.draw(x - hw, y - hh, x + hw, y + hh, (u, v) => max(abs(u - x) - hw, abs(v - y) - hh), c, a); }
  poly(p, c, a) { // 凸多边形
    let s = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; s += q[0] * r[1] - r[0] * q[1]; }); const e = p.map((q, i) => { const r = p[(i + 1) % p.length], l = hypot(r[0] - q[0], r[1] - q[1]) || 1, g = s < 0 ? -1 : 1; return [(r[1] - q[1]) / l * g, -(r[0] - q[0]) / l * g, q]; }), X = p.map((q) => q[0]), Y = p.map((q) => q[1]);
    return this.draw(min(...X), min(...Y), max(...X), max(...Y), (u, v) => { let d = -9; for (const [nx, ny, q] of e) d = max(d, (u - q[0]) * nx + (v - q[1]) * ny); return d; }, c, a);
  }
  // 一笔：点连成线，w 是半宽（数字或随 t 变）
  line(p, w, c, a) {
    const f = typeof w === 'number' ? () => w : w, n = p.length - 1;
    for (let i = 0; i < n; i++) { const [ax, ay] = p[i], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l = dx * dx + dy * dy || 1e-9, r0 = f(i / n), r1 = f((i + 1) / n), r = max(r0, r1); this.draw(min(ax, ax + dx) - r, min(ay, ay + dy) - r, max(ax, ax + dx) + r, max(ay, ay + dy) + r, (u, v) => { const t = max(0, min(1, ((u - ax) * dx + (v - ay) * dy) / l)); return hypot(u - ax - dx * t, v - ay - dy * t) - r0 - (r1 - r0) * t; }, c, a); }
    return this;
  }
  curve(f, n, w, c, a) { return this.line(Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, c, a); }
  // 一瓣：从 (x, y) 朝 ang 长 l、最宽 w
  petal(x, y, ang, l, w, c, a, tip = .6) { const s = sin(ang), q = cos(ang), ex = x + q * l, ey = y + s * l; return this.draw(min(x, ex) - w, min(y, ey) - w, max(x, ex) + w, max(y, ey) + w, (u, v) => { const t = ((u - x) * q + (v - y) * s) / l, o = abs((v - y) * q - (u - x) * s); return t < 0 || t > 1 ? .02 : o - w * sin(PI * t ** tip) ** .8; }, c, a); }
}
