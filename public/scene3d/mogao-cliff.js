// 静山寺 · 莫高窟的崖：一整张砂砾岩的面（层理、冲沟、崖脚的流沙、崖顶的沙山），上面照真的位置挖出一个个窟口。
// 窟口怎么挖：把格子的边对到洞口的轮廓上，中间的格子拿掉，再顺着轮廓往里推出窟壁（tunnel）。两座窟的四壁、禅室、龛也用这一套。
import * as T from '../vendor/three.module.min.js';
import { C285, C45, DECK, VIEW, FLIGHTS } from '../shared/mogao.js';
import { fbm, noise, smooth } from './foguang-kit.js';
import { uvOf } from './mogao-paint.js';

const { abs, min, max, sin, cos, PI, hypot } = Math;
export const TOP = 28, PLAIN = [-1, 0]; // PLAIN：没有画的灰泥（uv.x < 0）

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
// uv(u, v, d, 是不是地面)：地面和四周分开，各用各的贴图，中间是一道棱
export function tunnel(skin, loop, { rings, place, pivot, uv = () => PLAIN, tint = (k) => [k, k, k], back = true, first = 1, crisp = false }) {
  const n = loop.line.length, base = loop.base, [pu, pv] = pivot || [(loop.u0 + loop.u1) / 2, loop.v0], sill = Array.from({ length: base + 1 }, (_, i) => i), rest = Array.from({ length: n - base + 1 }, (_, i) => (base + i) % n);
  const row = (ids, r, floor, pts) => { const s = r.s ?? 1, t = r.t ?? s; return ids.map((i) => { const a = pu + (loop.line[i][0] - pu) * s, b = pv + (loop.line[i][1] - pv) * t; return skin.add(pts ? pts[i] : place(a, b, r.d), uv(a, b, r.d, floor), tint(r.k ?? 1, b)); }); };
  const mid = pv + (loop.v1 - loop.v0) * .4, axis = place(pu, mid, 0), deep = place(pu, mid, 1), dir = axis.map((v, i) => deep[i] - v), out = () => dir.map((v) => -v), aim = (p) => { const t = p.reduce((q, v, i) => q + (v - axis[i]) * dir[i], 0); return p.map((v, i) => axis[i] + dir[i] * t - v); };
  for (const [ids, floor] of [[sill, true], [rest, false]]) {
    let prev = row(ids, { d: 0, k: first }, floor, loop.pts); for (const [j, r] of rings.entries()) { if (crisp && j) prev = row(ids, rings[j - 1], floor); const next = row(ids, r, floor), list = []; for (let i = 0; i < ids.length - 1; i++) list.push(prev[i], prev[i + 1], next[i + 1], prev[i], next[i + 1], next[i]); skin.faces(list, abs((rings[j - 1]?.d ?? 0) - r.d) < .01 ? out : aim); prev = next; }
  }
  if (back) { const r = rings[rings.length - 1], t = r.t ?? r.s ?? 1, rim = row(loop.line.map((_, i) => i), r, false), b = pv + (loop.v1 - loop.v0) * .5 * t, c = skin.add(place(pu, b, r.d), uv(pu, b, r.d, false), tint(r.k ?? 1, b)); skin.faces(rim.flatMap((k, i) => [c, k, rim[(i + 1) % n]]), out); }
  return skin;
}

// ---------- 崖面 ----------
const crest = (z) => (fbm(z * .021 + 3, 7) - .45) * 9;
const deckTop = (z) => { for (const f of FLIGHTS) { if (z > f.from) return f.y0; if (z >= f.to) return f.y0 + (f.y1 - f.y0) * (z - f.from) / (f.to - f.from); } return 8; };
export function rockX(z, y) { // 崖面在 (z, y) 的 x
  const near = smooth(-55, -50.5, z) * (1 - smooth(22.8, 27, z)) * (1 - smooth(11.2, 14.5, y)), free = 1 - near, far = smooth(62, 130, abs(z));
  const bay = (fbm(z * .045 + 9, y * .012 + 2) - .5) * 6.5 * free, gully = -max(0, fbm(z * .21 + 40, y * .035) - .5) * 6 * free, warp = y + (fbm(z * .035, 5) - .5) * 5;
  const ledge = (noise(warp * .95, 1.5) - .5) * (.28 + .5 * free) + (noise(warp * 2.3 + 40, z * .05) - .5) * .2, lump = (fbm(z * .55 + 20, y * .8 + 60) - .5) * (.22 + .75 * free);
  const lean = max(0, y - 11) * .1 + smooth(12.4, 14, y) * .7 + smooth(18.2, 19.4, y) * .8 + smooth(23, 24.5, y) * .7 + smooth(24, 28.5, y) ** 2 * 3.2;
  let x = -50.05 - lean + bay + gully + ledge * (1 - .4 * near) + lump - 14 * far; if (near > .5) x = min(x, -49.82);
  const heap = max(smooth(24, 31, z) * (1 - .75 * smooth(33, 38, z) * (1 - smooth(41, 47, z))), 1 - smooth(-56, -47, z), .3 * smooth(-49, -44, z) * (1 - smooth(-12, -9, z))) * (.7 + .6 * fbm(z * .13, 3)), h = 1.2 + 3.6 * heap, drift = heap * 4.2 * max(0, 1 - y / h) ** 1.5; // 崖脚堆的流沙
  return max(x, min(-46, x + drift));
}
const sandy = (z, y) => { const a = rockX(z, y + .35), b = rockX(z, y - .35); return smooth(.55, 1.5, (b - a) / .7); }; // 平的地方积沙

// 装饰的窟口：不进去；[z, 底, 宽, 高, 深, 样子]。样子：a 拱顶、有背光的龛；d 前室塌了、露出里面一扇小门；h 只有洞；r 拱顶的洞
export const MOUTHS = (() => {
  const out = [[-6.6, 5.4, 1.9, 2.1, 1.5, 'a'], [-15.9, 8, 1.5, 2, 1.6, 'd'], [-33.4, 8, 1.8, 2.3, 1.7, 'd'], [-37.6, 8.35, 1.4, 1.75, 1, 'a'], [-41.3, 8, 1.7, 2.2, 1.9, 'd'], [-46.6, 8, 2, 2.35, 1.4, 'a'], // 栈道边上看得很清楚的几个
    [28.6, .9, 1.7, 2.2, 1.6, 'd'], [36, .25, 2.2, 2.5, 1.8, 'd'], [41.2, .3, 1.5, 2, 1.5, 'r'], [52, 1.4, 1.6, 2, 1.5, 'h'], [-20.5, .4, 1.6, 2.1, 1.5, 'd'], [-28.6, .2, 1.4, 1.9, 1.5, 'h'], [-36, .4, 2.1, 2.4, 1.6, 'd'], [-44, .3, 1.3, 1.8, 1.4, 'r'], [-24.4, 4.3, 1.8, 2.1, 1.4, 'a'], [-32.6, 4.1, 1.5, 1.9, 1.5, 'd'], [-39.8, 4.5, 1.7, 2, 1.4, 'a'], [-52.5, 5.2, 1.6, 2, 1.4, 'd'],
    [27.2, 4.9, 1.6, 2.1, 1.5, 'a'], [33.6, 4.6, 2, 2.3, 1.8, 'd'], [40, 5, 1.5, 1.9, 1.4, 'a'], [46.6, 4.4, 1.9, 2.2, 1.6, 'd'], [53.4, 5.2, 1.5, 1.8, 1.4, 'h'], [13.4, 8.4, 1.7, 2.1, 1.5, 'd'], [18.6, 8.1, 2.3, 2.6, 1.8, 'a'], [24, 8.7, 1.5, 2, 1.5, 'd'], [30.2, 9, 1.7, 2.1, 1.5, 'd'], [36.6, 8.6, 1.5, 1.9, 1.4, 'a'], [43, 9.1, 2, 2.3, 1.6, 'd'], [50, 8.8, 1.5, 1.9, 1.4, 'r']];
  for (const [y, a, b, gap, k] of [[14.4, -55, 57, 5.1, 1], [19.7, -53, 56, 6.3, .9], [24, -46, 50, 11.5, .6]]) for (let z = a, i = 0; z < b; i++) { const r = noise(z * 1.7, y), w = (1.2 + 1.2 * r) * k; out.push([z, y + (noise(z * .6, y + 3) - .5) * 1.1, w, w * (1 + .3 * noise(z, 9)) + .25, 1.2 + .8 * r, 'adrdhad'[(i * 3 + Math.floor(y)) % 7]]); z += gap * (.72 + .6 * noise(z * .9, y + 8)); }
  return out;
})();

export async function cliff(low, breathe) {
  const rock = new Skin(), wall = new Skin(), dz = low ? .8 : .5, dy = low ? .7 : .45, zs = [], ys = steps(-1.4, TOP, Math.round((TOP + 1.4) / dy)); for (let z = 59, g = 1.4; z < 230; g *= low ? 1.42 : 1.26, z += g) { zs.push(z); zs.unshift(-z); } zs.splice(zs.length / 2, 0, ...steps(-59, 59, Math.round(118 / dz)).slice(1, -1));
  const back = [1.2, 3, 6, 10, 16, 24, 34, 48, 66, 90, 125], vs = [...ys, ...back.map((d) => TOP + d)];
  const X = new Map(), at = (z, v) => { const y = min(v, TOP), d = v - y, up = smooth(19, TOP, y) * crest(z), x = rockX(z, y); if (!d) return [x, y + up, z]; const q = smooth(3, 26, d), dune = 3 + 27 * smooth(8, 82, d) * (.55 + .75 * fbm(z * .012 + d * .004, 21)) - 26 * smooth(90, 125, d); return [x - d, TOP + up * (1 - .5 * q) + .5 * smooth(0, 4, d) + q * dune, z]; };
  const tint = (z, v) => { const y = min(v, TOP), s = v > TOP + 2 ? 1 : max(sandy(z, y), v > TOP ? .7 : 0), hole = holes.reduce((m, h) => { const du = max(0, h.u0 - z, z - h.u1), dv = max(0, h.v0 - y, y - h.v1); return max(m, 1 - hypot(du, dv) / .9); }, 0); return [s, max(0, hole), 1]; }; // r 流沙、g 离洞口多近（灰泥残片、烟熏）
  const mouth = (z, y, w, h, rise) => ({ u0: z - w / 2, u1: z + w / 2, v0: y, v1: y + h, rise }), doors = [C285, C45].map((c) => mouth(c.z, c.y, c.fore.half * 2, c.fore.h, 0)), holes = [...doors, ...MOUTHS.map(([z, y, w, h, , k]) => mouth(z, y, w, h, 'ar'.includes(k) ? w * .42 : 0))];
  // 先把每一点算好（分段），再一次拼起来
  const cache = new Map(); for (const [j, v] of vs.entries()) { await breathe(); for (const z of zs) cache.set(z + ',' + j, at(z, v)); } const row = new Map(vs.map((v, j) => [v, j])), quick = (z, v) => cache.get(z + ',' + row.get(v)) || at(z, v);
  const spec = { us: zs, vs, holes, at: quick, uv: (z, v) => [z, v], tint, toward: [1, .5, 0] }; await breathe(); const loops = pierced(rock, spec); await breathe();
  loops.slice(2).forEach((l, i) => {
    const [z, y, w, h, d, k] = MOUTHS[i], face = min(...l.pts.map((p) => p[0])), place = (u, v, q) => [face - q, v, u], mid = (v) => (v - y) / h;
    if (k === 'a') tunnel(wall, l, { place, rings: [{ d: d * .35, s: 1, k: .8 }, { d: d * .7, s: .94, t: .97, k: .66 }, { d: d * .93, s: .78, t: .9, k: .58 }, { d, s: .45, t: .7, k: .55 }], uv: (u, v, q, floor) => (floor ? PLAIN : uvOf('niche285', .95 + max(-.94, min(.94, (u - z) / w * 1.8)), .06 + 2 * max(0, min(1, mid(v))))), first: .95 });
    else if (k === 'd') tunnel(wall, l, { place, crisp: true, rings: [{ d, k: .6 }, { d, s: .46, t: .74, k: .55 }, { d: d + 1.3, s: .44, t: .74, k: .05 }], uv: (u, v, q, floor) => (i % 3 || floor || q < d - .01 ? PLAIN : uvOf('west45', 2.75 + (u - z) / w * 5.2, .1 + 2.9 * mid(v))), first: .95 });
    else tunnel(wall, l, { place, rings: [{ d: .5, s: .97, k: .7 }, { d: d + .8, s: .9, t: .96, k: .06 }], uv: () => [-2, 0], first: 1 });
  });
  return { rock, wall, doors: loops.slice(0, 2) };
}
export { deckTop, DECK, VIEW };
