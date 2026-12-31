// 静山寺 · 祇树给孤独园的形体：草顶、泥壁、砖基、木柱的房舍，栏、墙、井、车，都在程序里拼，不用下载。
// 摆在哪里见 jeta-scene.js；依据和哪些是设计见 docs/sutra/places/jeta.md。
// 一处处拼进五个桶（砖、木、泥、草、杂），每个桶最后只是一个 Mesh：房舍再多也只画五次。
import * as T from '../vendor/three.module.min.js';
import { Mould } from './naga-parts.js';
import { cloud } from './jeta-light.js';
import { GATE, GANDHA, GANDHA_POSTS, HALL, SEAT, POND, BATH, WELL, WALKWAY, PARK, WALL, MOAT } from '../shared/jeta.js';

const PI = Math.PI, clamp = (v) => Math.min(1, Math.max(0, v)), wob = (x, z) => cloud(x * .7 + 31, z * .7 + 17) - .5;
const V = (x, y, z) => new T.Vector3(x, y, z), cross = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const C = { brick: 0xb27a5a, oldBrick: 0x9d715a, wood: 0x94683f, darkWood: 0x744f33, pale: 0xb7966c, lime: 0xe9dfc8, mud: 0xc7a57c, ochre: 0xa9603a, straw: 0xc3a468, oldStraw: 0x96835f, moss: 0x74784a, dark: 0x1d1611, clay: 0xa8704e, mat: 0xc9b27a, cloth: 0xc8792c, white: 0xf3ead6 };

export class Form extends Mould {
  constructor() { super(); this.uvs = null; this.size = 0; this.room = 4096; this.buf = [3, 3, 3, 2].map((n) => new Float32Array(this.room * n)); } // 位置、法线、颜色、贴图座标：不够就加倍
  ink(key, k = 1) { return super.ink(typeof key === 'string' ? C[key] : key, k); }
  v(a, n) { // 和 Mould 的一样，只是直接写进数字阵列：这里有二十几万个点
    if (this.size === this.room) { this.room *= 2; this.buf = this.buf.map((o) => { const b = new Float32Array(o.length * 2); b.set(o); return b; }); }
    const [P, N, K, S] = this.buf, i = this.size * 3, j = this.size++ * 2, c = this.col; let x = a[0], y = a[1], z = a[2], p = n[0], q = n[1], r = n[2];
    if (this.M) { const m = this.M.elements, k = this.N.elements, X = x, Y = y, O = p, Q = q; x = m[0] * X + m[4] * Y + m[8] * z + m[12]; y = m[1] * X + m[5] * Y + m[9] * z + m[13]; z = m[2] * X + m[6] * Y + m[10] * z + m[14]; p = k[0] * O + k[3] * Q + k[6] * r; q = k[1] * O + k[4] * Q + k[7] * r; r = k[2] * O + k[5] * Q + k[8] * r; }
    const l = Math.sqrt(p * p + q * q + r * r) || 1; P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = p / l; N[i + 1] = q / l; N[i + 2] = r / l; K[i] = c[0]; K[i + 1] = c[1]; K[i + 2] = c[2];
    if (this.uvs) { const w = this.uvs[this.uvAt++]; S[j] = w[0]; S[j + 1] = w[1]; } else { S[j] = this.ax ? a[0] : a[2]; S[j + 1] = this.ax === 1 ? a[2] : a[1]; }
  }
  tri(a, b, c, n) { const w = cross(sub(b, a), sub(c, a)), k = w.map(Math.abs); if (this.front && w[2] < 0 && k[2] > k[0] && k[2] > k[1]) return this; this.ax = k[1] >= Math.max(k[0], k[2]) ? 1 : k[0] > k[2] ? 0 : 2; return super.tri(a, b, c, n); }
  // 一片面，自己认朝外的方向
  face(p, n) {
    const k = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    if (n.reduce((q, m) => q + m[0] * k[0] + m[1] * k[1] + m[2] * k[2], 0) < 0) { p = [...p].reverse(); n = [...n].reverse(); }
    this.tri(p[0], p[1], p[2], n.slice(0, 3)); if (p[3]) this.tri(p[0], p[2], p[3], [n[0], n[2], n[3]]); return this;
  }
  // 倒角的方块：棱上的法线从一面圆滑地转到另一面。under：要不要底
  slab(x0, y0, z0, x1, y1, z1, r = .035, under = false) {
    if (r <= (this.low ? .03 : .012)) return this.box(x0, y0, z0, x1, y1, z1, under); // 看不出倒角的小件
    const lo = [x0, y0, z0], hi = [x1, y1, z1], S = [-1, 1]; r = Math.min(r, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3);
    const at = (s, ax) => s.map((v, i) => (v > 0 ? hi[i] - (i === ax ? 0 : r) : lo[i] + (i === ax ? 0 : r))), nor = (s, ax) => s.map((v, i) => (i === ax ? v : 0)), set = (o) => [0, 1, 2].map((i) => o[i]);
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      for (const s of S) {
        if (a !== 1 || s > 0 || under) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => set({ [a]: s, [b]: m, [c]: n })); this.face(q.map((v) => at(v, a)), q.map((v) => nor(v, a))); }
        for (const m of S) {
          if (!under && (a === 1 && s < 0 || b === 1 && m < 0)) continue;
          const p = set({ [a]: s, [b]: m, [c]: -1 }), q = set({ [a]: s, [b]: m, [c]: 1 }); this.face([at(p, a), at(q, a), at(q, b), at(p, b)], [nor(p, a), nor(q, a), nor(q, b), nor(p, b)]);
        }
      }
    }
    for (const a of S) for (const b of under ? S : [1]) for (const c of S) { const s = [a, b, c]; this.face([0, 1, 2].map((i) => at(s, i)), [0, 1, 2].map((i) => nor(s, i))); }
    return this;
  }
  // 一张起伏的皮：f(u, v) → 点；法线照格子算，圆滑。uv(u, v)；tint(u, v) → [颜色, 深浅]；flip 换朝向；wrap 首尾相接
  skin(nu, nv, f, { uv, tint, flip = false, wrap = false } = {}) {
    const P = [], N = [], at = (i, j) => P[j * (nu + 1) + i], id = (i) => (wrap ? (i + nu) % nu : Math.min(nu, Math.max(0, i)));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const n = cross(sub(at(id(i + 1), j), at(id(i - 1), j)), sub(at(i, Math.min(nv, j + 1)), at(i, Math.max(0, j - 1)))); N.push(flip ? [-n[0], -n[1], -n[2]] : n); }
    const w = nu + 1, nil = (n) => Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) < 1e-9, same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; for (let i = 0; i < N.length; i++) if (nil(N[i])) N[i] = N[i + w] && !nil(N[i + w]) ? N[i + w] : N[i - w] || [0, 1, 0]; // 收成一点的地方没有方向，借隔壁一圈的
    const ink = tint && P.map((_, i) => this.ink(...tint(i % w / nu, Math.floor(i / w) / nv)).col), spot = uv && P.map((_, i) => uv(i % w / nu, Math.floor(i / w) / nv)), order = flip ? [2, 1, 0, 3, 2, 0] : [0, 1, 2, 0, 2, 3];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (let t = 0; t < 6; t += 3) {
      const o = j * w + i, q = [o, o + 1, o + 1 + w, o + w], a = q[order[t]], b = q[order[t + 1]], c = q[order[t + 2]]; if (same(P[a], P[b]) || same(P[b], P[c]) || same(P[a], P[c])) continue;
      if (uv) { this.uvs = [spot[a], spot[b], spot[c]]; this.uvAt = 0; }
      if (!tint) this.tri(P[a], P[b], P[c], [N[a], N[b], N[c]]); else { this.ax = 1; for (const k of [a, b, c]) { this.col = ink[k]; this.v(P[k], N[k]); } }
      this.uvs = null;
    }
    return this;
  }
  done() { const g = new T.BufferGeometry(); ['position', 'normal', 'color', 'uv'].forEach((k, i) => { const n = i < 3 ? 3 : 2; g.setAttribute(k, new T.BufferAttribute(this.buf[i].slice(0, this.size * n), n)); }); g.computeBoundingSphere(); this.buf = null; return g; }
}

export const BUCKETS = ['brick', 'wood', 'earth', 'thatch', 'plain'];
export class Yard { // 五个桶；at 里面的坐标都是那一处自己的
  constructor(low = false) { for (const k of BUCKETS) { this[k] = new Form(); this[k].low = low; } }
  at(x, y, z, ry, fn) {
    const m = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z), kept = BUCKETS.map((b) => [this[b], this[b].M, this[b].N]);
    for (const [f, M] of kept) { f.M = M ? M.clone().multiply(m) : m; f.N = new T.Matrix3().getNormalMatrix(f.M); }
    fn(this); for (const [f, M, N] of kept) { f.M = M; f.N = N; } return this;
  }

  // ---- 草顶 ----
  straw(k, edge, x, z) { // 新草、旧草、苔的颜色混着
    const old = clamp(.35 + wob(x * .4, z * .4) * 1.6 + (1 - edge) * .2), a = new T.Color(C.straw).lerp(new T.Color(C.oldStraw), old).lerp(new T.Color(C.moss), clamp(wob(x * .6 + 9, z * .6) * 1.5 - .12)); return [a.getHex(), .72 + .34 * k];
  }
  // 筒形的草顶，脊朝 x：长 L、半宽 W、高 H、檐口在 y；一层层压着；gables 两头要不要山墙和马蹄窗
  vault(L, W, H, y, { thick = .3, gables = true, finials = 3, courses = 3, wall = 'lime' } = {}) {
    const f = this.thatch, o = wob(L, y) * 40, up = (u) => .3 * Math.abs(u * 2 - 1) ** 5, prof = (t, d) => [(W - d * .5) * t, y + (H - d) * (1 - Math.abs(t) ** 2.05)];
    const top = (u, v) => { const t = v * 2 - 1, k = Math.abs(t) * courses % 1, x = (u - .5) * (L + .25 * (1 - Math.abs(t))), [z, h] = prof(t, 0), lip = .075 * k + wob(x + o, z) * .1; return [x, h + lip + up(u), z + Math.sign(t) * lip * .7]; };
    const under = (u, v) => { const [z, h] = prof(v * 2 - 1, thick); return [(u - .5) * (L - .1), h + up(u), z]; };
    const nu = Math.max(6, Math.round(L / .9)), nv = courses * 6;
    f.skin(nu, nv, top, { flip: true, uv: (u, v) => [u * L, Math.abs(v * 2 - 1) * W * 1.35], tint: (u, v) => this.straw(Math.abs(v * 2 - 1) * courses % 1 < .2 ? .35 : 1, Math.abs(v * 2 - 1), u * L + o, v * W * 2) });
    f.ink('darkWood', 1.05).skin(4, 10, under);
    for (const u of [0, 1]) f.ink('straw', .8).skin(18, 1, (s, k) => (k ? top(u, s) : under(u, s)), { flip: u > 0 });
    for (const v of [0, 1]) f.ink('oldStraw', .75).skin(nu, 1, (s, k) => (k ? top(s, v) : under(s, v)), { flip: v < 1 });
    for (const s of [-1, 1]) for (let i = 0, n = Math.round(L / .075); i < n; i++) { // 檐口垂下来的草，长短不齐
      const p = top((i + .5) / n, s > 0 ? 1 : 0), d = .05 + .2 * ((i * 37 + 11) % 23) / 23, m = [0, .5, s];
      f.ink('straw', .62 + .3 * ((i * 7) % 5) / 5).face([[p[0] - .06, p[1] + .02, p[2]], [p[0] + .06, p[1] + .02, p[2]], [p[0] + ((i * 13) % 7 - 3) * .015, p[1] - d, p[2] + s * .03]], [m, m, m]);
    }
    const line = (s, d) => Array.from({ length: 13 }, (_, i) => { const p = top(i / 12, .5 + s * .1); return V(p[0], p[1] + d, p[2]); });
    f.ink('straw', .8).tube(line(0, .02), Array(13).fill(.17), 8); for (const s of [-1, 1]) this.wood.ink('pale', .75).tube(line(s, .05), Array(13).fill(.035), 5);
    for (let i = 0; i < finials; i++) { const p = top(finials === 1 ? .5 : .08 + .84 * i / (finials - 1), .5); this.pot(p[0], p[1] + .1, p[2], .2); }
    if (gables) for (const s of [-1, 1]) {
      const x = s * (L / 2 - .62); this.earth.ink(wall, .92).skin(16, 1, (u, k) => { const [z, h] = prof(u * 2 - 1, thick); return [x, k ? h + .1 : y - .06, z * .97]; }, { flip: s > 0 }); this.wood.ink('darkWood', 1.2).slab(Math.min(x, x + s * .12), y - .02, -W * .93, Math.max(x, x + s * .12), y + .13, W * .93, .03, true); this.arch(x, y + H * .1, s, W * .34, H * .56);
    }
    return this;
  }
  // 山面的马蹄形窗：木框、暗的里面、一排直棂。朝 x 的 s 边
  arch(x, y, s, r, h) {
    const m = [s, 0, 0], pts = Array.from({ length: 15 }, (_, i) => { const a = -.42 + (PI + .84) * i / 14; return V(x + s * .06, y + h * .28 + Math.sin(a) * h * .72, Math.cos(a) * r * (1 + .12 * Math.max(0, .5 - Math.sin(a)))); }), flat = (p) => [x + s * .03, p.y, p.z];
    this.wood.ink('darkWood', 1.2).tube(pts, pts.map(() => .075), 6); this.plain.ink('dark'); for (let i = 1; i < 15; i++) this.plain.face([[x + s * .03, y + h * .28, 0], flat(pts[i - 1]), flat(pts[i])], [m, m, m]);
    this.plain.face([[x + s * .03, y + h * .28, 0], flat(pts[0]), flat(pts[14])], [m, m, m]);
    for (let i = -3; i <= 3; i++) { const z = i / 4 * r, e = y + h * .28 + Math.sqrt(1 - (i / 4) ** 2) * h * .7; this.wood.ink('wood').slab(x + s * .06 - .03, y + .02, z - .03, x + s * .06 + .03, e, z + .03, .01); }
  }
  // 圆或方的草顶：半宽 hx、hz。to < 1：只到半路（下面一重的裙檐，或屋顶开的孔）
  cap(hx, hz, H, y, { round = false, to = 1, thick = .24, courses = 2, finial = .24 } = {}) {
    const f = this.thatch, o = wob(hx * 3, H) * 30, e = round ? 1 : .42, se = (v) => Math.sign(v) * Math.abs(v) ** e, n = 48; // 草纹朝顶上收拢，格子太宽会折成锯齿
   
    const at = (u, v, d) => { const a = u * PI * 2 + PI / n, q = v * to, r = 1 - q, k = (r * courses) % 1, lip = d ? -d * (r > .1 ? 1 : .5) : .07 * k + wob(Math.cos(a) * hx + o, Math.sin(a) * hz + q * 3) * .09; return [se(Math.cos(a)) * (hx + lip * .7) * r, y + H * (1 - r ** 1.75) + lip, se(Math.sin(a)) * (hz + lip * .7) * r]; };
    f.skin(n, courses * 4, (u, v) => at(u, v), { wrap: true, flip: true, uv: (u, v) => [u * (hx + hz) * 4, v * Math.hypot(hx, H)], tint: (u, v) => this.straw(((1 - v * to) * courses) % 1 < .2 ? .35 : 1, 1 - v, u * 9 + o, v * 4) });
    f.ink('darkWood', .95).skin(n, 3, (u, v) => at(u, v, thick), { wrap: true }).ink('oldStraw', .72).skin(n, 1, (u, v) => at(u, 0, v ? 0 : thick), { wrap: true, flip: true });
    for (let i = 0, m = Math.round((hx + hz) * 3.6 / .085); i < m; i++) { const p = at(i / m, 0), a = i / m * PI * 2, w = [Math.cos(a), .4, Math.sin(a)], b = [-Math.sin(a) * .065, Math.cos(a) * .065]; f.ink('straw', .6 + .3 * (i * 7 % 5) / 5).face([[p[0] - b[0], p[1], p[2] - b[1]], [p[0] + b[0], p[1], p[2] + b[1]], [p[0] * 1.01, p[1] - .04 - .19 * ((i * 37 + 5) % 23) / 23, p[2] * 1.01]], [w, w, w]); }
    if (to === 1 && finial) { f.ink('straw', .8).lathe(0, 0, [[finial * 1.3, y + H - .12], [finial * 1.35, y + H], [finial * .8, y + H + .1]], 12); this.pot(0, y + H + .06, 0, finial); }
    return this;
  }
  dormer(r, h, l) { // 檐上的马蹄形小窗，朝 +x
    const P = (u, v, g) => { const a = PI * v; return [-l * u + .25 * Math.sin(a) * (1 - u), h * .15 + Math.sin(a) * (h + g), Math.cos(a) * (r + g) * (1 + .1 * Math.max(0, .4 - Math.sin(a)))]; };
    this.thatch.skin(5, 14, (u, v) => P(u, v, .16), { flip: true, uv: (u, v) => [v * r * 3, u * l], tint: (u, v) => this.straw(1, 1 - u, v * 5, u * 3) }).ink('darkWood').skin(5, 14, (u, v) => P(u, v, 0)).ink('straw', .85).skin(1, 14, (u, v) => P(0, v, u * .16), { flip: true }); this.arch(-.32, 0, 1, r * .86, h * .95);
  }
  pot(x, y, z, r) { this.plain.ink('clay').lathe(x, z, [[r * .7, y], [r * 1.05, y + r * .5], [r * .95, y + r * 1.1], [r * .42, y + r * 1.5], [r * .55, y + r * 1.75], [r * .2, y + r * 2.1], [.01, y + r * 3]], 10); }
  jar(x, y, z, r = .26) { this.plain.ink('clay', .95).lathe(x, z, [[r * .5, y], [r * .95, y + r * .6], [r, y + r * 1.1], [r * .8, y + r * 1.6], [r * .5, y + r * 1.85], [r * .62, y + r * 2.05]], 14).ink('dark').lathe(x, z, [[r * .55, y + r * 2], [.01, y + r * 1.9]], 14); }

  // ---- 木、砖、泥 ----
  post(x, y0, y1, z, r = .16) { this.wood.ink('wood', .95).lathe(x, z, [[r * 1.7, y0], [r * 1.75, y0 + .16], [r * 1.25, y0 + .26], [r * 1.05, y0 + .34], [r * .92, y1 - .62], [r * 1.3, y1 - .5, 'darkWood'], [r * .95, y1 - .4], [r * 1.5, y1 - .2, 'pale'], [r * 1.6, y1 - .12]], 10).ink('darkWood').slab(x - r * 2.6, y1 - .13, z - r * 1.3, x + r * 2.6, y1 + .02, z + r * 1.3, .03, true); }
  beam(x0, y, z0, x1, z1, r = .1) { const w = Math.abs(x1 - x0) > Math.abs(z1 - z0), a = w ? .25 : r, b = w ? r : .25; this.wood.ink('darkWood', 1.15).slab(Math.min(x0, x1) - a, y, Math.min(z0, z1) - b, Math.max(x0, x1) + a, y + .2, Math.max(z0, z1) + b, .03, true); }
  // 一段栏：方柱、三道扁圆的横木
  rail(x0, z0, x1, z1, { y0 = 0, y1 = y0, h = 1, gap = 1.25 } = {}) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / gap)), w = this.wood;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t; w.ink('pale', .8 + .08 * (i * 5 % 3)).slab(x - .075, y - .05, z - .075, x + .075, y + h, z + .075, .025); }
    for (const [k, r] of [[.3, .06], [.58, .06], [.9, .075]]) w.ink('pale', .92).tube([V(x0, y0 + h * k, z0), V(x1, y1 + h * k, z1)], [r, r], 6, .6);
  }
  plinth(x0, z0, x1, z1, y, top = 'mud') { // 砖基：下面放出一脚、上面收一圈，面上是泥地
    this.brick.ink('brick', .82).slab(x0 - .12, -.1, z0 - .12, x1 + .12, y * .3, z1 + .12, .05).ink('brick').slab(x0, y * .28, z0, x1, y * .8, z1, .03).ink('brick', .92).slab(x0 - .07, y * .78, z0 - .07, x1 + .07, y - .015, z1 + .07, .045); this.earth.ink(top, .95).slab(x0 + .02, y - .06, z0 + .02, x1 - .02, y, z1 - .02, .02);
  }
  steps(x0, x1, z0, run, rise, n) { for (let i = 0; i < n; i++) this.brick.ink('brick', .86 + .1 * (i % 2)).slab(x0, -.1, z0 - .02, x1, rise * (n - i - .5) / n, z0 + run * (i + 1) / n, .035); } // 朝 +z 走下来
  room(x0, z0, x1, z1, y0, y1, { door = 1, windows = 2, side = true, wall = 'lime', open = false } = {}) { // 泥壁一座：壁脚一圈赭色；朝 +z 开门，直棂窗
    const m = y0 + (y1 - y0) * .24, c = (x0 + x1) / 2, w = (x1 - x0) / 2;
    this.earth.ink(wall).slab(x0, y0, z0, x1, y1, z1, .09).ink('ochre').slab(x0 - .05, y0, z0 - .05, x1 + .05, m, z1 + .05, .06); this.wood.ink('darkWood', 1.1).slab(x0 - .07, y1 - .16, z0 - .07, x1 + .07, y1 + .02, z1 + .07, .03);
    if (door) this.door(c, y0, z1 + .06, door, open); if (windows) for (const s of [-1, 1]) this.window(c + s * (w + door * .5) * .56, m + .22, z1 + .02, .8, .8);
    if (side) for (const s of [-1, 1]) this.at(s > 0 ? x1 : x0, 0, (z0 + z1) / 2, s * PI / 2, (q) => q.window(0, m + .25, .02, .8, .75));
  }
  door(x, y, z, w, open) { // 门窗贴着墙，背面不做：镜头退进墙里时不会留一块黑板
    this.wood.front = true; const h = 2.02, f = this.wood; this.wood.ink('dark').slab(x - w / 2, y, z - .05, x + w / 2, y + h, z, .005); f.ink('darkWood', 1.25).slab(x - w / 2 - .22, y + h, z - .06, x + w / 2 + .22, y + h + .17, z + .1, .03, true);
    for (const s of [-1, 1]) f.slab(x + s * w / 2 - .07, y, z - .06, x + s * w / 2 + .07, y + h + .1, z + .07, .025);
    if (!open) { f.ink('wood', .9); const a = x - w / 2 + .07, d = (w - .14) / 5; for (let i = 0; i < 5; i++) f.slab(a + i * d, y + .05, z - .02, a + (i + 1) * d - .015, y + h, z + .02, .012); }
    this.wood.front = false;
  }
  window(x, y, z, w, h) {
    this.wood.front = true; const f = this.wood; this.wood.ink('dark').slab(x - w / 2, y, z - .04, x + w / 2, y + h, z, .005); f.ink('darkWood', 1.3); for (const e of [y - .08, y + h]) f.slab(x - w / 2 - .08, e, z - .03, x + w / 2 + .08, e + .08, z + .07, .02, true);
    f.ink('wood'); for (let i = 0; i <= 5; i++) f.box(x - w / 2 + i * w / 5 - .025, y, z - .01, x - w / 2 + i * w / 5 + .025, y + h, z + .04, false);
    this.wood.front = false;
  }
  mat(x, y, z, w, d, k = 1) { this.thatch.ink('mat', k).slab(x - w / 2, y - .01, z - d / 2, x + w / 2, y + .025, z + d / 2, .01); }
  flowers(x, y, z) { // 一盘供花
    const f = this.plain; f.ink('clay', .8).lathe(x, z, [[.3, y], [.42, y + .06], [.4, y + .09]], 16).ink(0x5d7a3a).lathe(x, z, [[.38, y + .08], [.01, y + .12]], 12);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .34 * Math.sqrt(i / 16); f.ink([0xfff3e2, 0xf6c34a, 0xf0a0b4][i % 3]).ball(x + Math.cos(a) * r, y + .15, z + Math.sin(a) * r, .065, 6, .7); }
  }

  // ---- 一处处：原点在那一处的中心、地面 ----
  gate() { // 祇陀王子的门屋：两边砖墩，上面一层有房；东面有三个马蹄窗
    const d = (GATE.x1 - GATE.x0) / 2 - .3, h = GATE.half, o = h + 2.7, W = this.wood;
    for (const s of [-1, 1]) {
      const a = Math.min(s * h, s * o), b = Math.max(s * h, s * o); this.brick.ink('brick', .82).slab(-d - .152, -.2, a - .03, d + .152, .5, b + .03, .06).ink('brick').slab(-d, .4, a, d, 3.5, b, .06).ink('brick', .9).slab(-d - .1, 3.3, a - .015, d + .1, 3.62, b + .015, .05, true);
      for (const e of [-1, 1]) { this.at(e * d, 0, (a + b) / 2, e * PI / 2, (q) => { q.earth.ink('lime', .96).slab(-.85, .75, -.03, .85, 2.95, .06, .05); q.window(0, 1.35, .09, .8, 1); }); W.ink('darkWood', 1.2).slab(e * d - .14, 0, s * (h + .12) - .1, e * d + .14, 3.3, s * (h + .12) + .1, .04); }
    }
    for (const s of [-1, 1]) this.earth.ink('lime', 1.12).slab(-d + .3, .5, Math.min(s * h, s * (h - .03)), d - .3, 3.2, Math.max(s * h, s * (h - .03)), .01, true); // 门洞两边抹白灰，洞里亮一点
    W.ink('darkWood', 1.1); for (let i = 0; i < 5; i++) { const x = -d + .2 + i * (2 * d - .4) / 4; W.slab(x - .13, 3.28, -h - .3, x + .13, 3.6, h + .3, .04, true); } W.ink('wood').slab(-d - .55, 3.6, -o - .4, d + .55, 3.76, o + .4, .04, true);
    this.at(0, 0, 0, PI / 2, (q) => { // 上层：四面有廊；这里 +z 是东
      q.room(-o + .9, -d + .5, o - .9, d - .5, 3.74, 5.9); q.at(0, 0, 0, PI, (r) => { r.door(0, 3.74, d - .44, 1); for (const s of [-1, 1]) r.window(s * 2.2, 4.5, d - .48, .8, .8); });
      for (const s of [-1, 1]) {
        q.rail(-o - .2, s * (d + .4), o + .2, s * (d + .4), { y0: 3.76, h: .8, gap: 1.05 }); q.rail(s * (o + .2), -d - .4, s * (o + .2), d + .4, { y0: 3.76, h: .8, gap: 1.05 });
        for (let i = 0; i < 4; i++) q.post((i / 3 * 2 - 1) * (o - .1), 3.76, 6, s * (d + .3), .1); q.beam(-o, 5.98, s * (d + .3), o, s * (d + .3), .09);
      }
      q.vault(2 * o + 1.7, d + 1.05, 2.5, 6.05, { finials: 5 });
    });
    for (const z of [-2.7, 0, 2.7]) this.at(d + 1, 6.02, z, 0, (q) => q.dormer(z ? .8 : 1.15, z ? 1.1 : 1.65, 1.9));
  }
  gandhakuti() { // 香室：砖台、前廊、白壁，两重草顶，山面朝东。这里 +z 是东
    const g = GANDHA, y = g.rise, L = g.hw, W = g.hd, a = g.room.x0 - g.x + .1, b = g.room.x1 - g.x - .25, m = (a + b) / 2, R = g.room.hd - .2; this.plinth(-W, -L, W, L, y); this.steps(-g.steps, g.steps, L, g.run, y, 5);
    this.room(-R, a, R, b, y, y + 3.1, { door: 1.35, open: true }); for (const s of [-1, 1]) for (const q of [-2.6, 2.6]) this.at(s * R, 0, m + q, s * PI / 2, (r) => r.window(0, y + 1.05, .02, .75, .75));
    this.plain.ink('cloth').skin(8, 6, (u, v) => [-.66 + u * (.5 + .12 * v), y + 2 - v * 1.75, b + .09 + .035 * Math.sin(u * 22)], { flip: true }).ink(0xffc266, 1).slab(.18, y + .75, b, .3, y + .87, b + .08, .02); // 半掀的帘，门里一点灯光
    for (const p of GANDHA_POSTS) this.post(-(p.z - g.z), y, y + 2.75, p.x - g.x, .17); this.beam(-W + .5, y + 2.72, L - .95, W - .5, L - .95, .13); for (const s of [-1, 1]) this.beam(s * 4.2, y + 2.72, b, s * 4.2, L - .95, .1);
    for (const s of [-1, 1]) { this.rail(s * W, -L, s * W, L, { y0: y, h: .85 }); this.rail(s * (g.steps + .12), L, s * W, L, { y0: y, h: .85, gap: 1.1 }); this.rail(s * (g.steps + .22), L, s * (g.steps + .22), L + g.run, { y0: y, y1: .05, h: .85, gap: .9 }); } this.rail(-W, -L, W, -L, { y0: y, h: .85 });
    this.at(0, 0, (a + L) / 2, 0, (q) => q.cap(5.9, (L - a) / 2 + .75, 3.4, y + 2.72, { to: .42, courses: 4 }));
    this.earth.ink('lime', .97).slab(-3.25, y + 4.1, a + 1.1, 3.25, y + 6.05, b - .1, .08); for (const s of [-1, 1]) this.at(s * 3.25, 0, m + .5, s * PI / 2, (q) => { for (let i = -2; i <= 2; i++) q.window(i * 1.5, y + 5.05, .03, .7, .55); });
    this.at(0, 0, m + .6, PI / 2, (q) => q.vault(b - a + 2.3, 4.5, 3, y + 5.75, { finials: 5 })); for (const s of [-1, 1]) this.jar(s * 1.35, y, b + .5, .24); this.flowers(0, y, b + 1.1);
  }
  hall(h, posts, long) { // 讲堂、食堂：砖基、三面半高的泥壁、木柱、大草顶；南面开
    const y = h.rise, x = h.hw, z = h.hd, top = long ? 3.5 : 3, P = posts.map((p) => [p.x - h.x, p.z - h.z]); this.plinth(-x, -z, x, z, y); this.steps(-x, x, z, h.run, y, 3);
    const low = (x0, z0, x1, z1) => { this.earth.ink('lime', .97).slab(x0, y - .1, z0, x1, y + 1.02, z1, .08).ink('ochre').slab(x0 - .03, y - .1, z0 - .03, x1 + .03, y + .32, z1 + .03, .05); this.wood.ink('darkWood', 1.2).slab(x0 - .05, y + 1, z0 - .05, x1 + .05, y + 1.1, z1 + .05, .03); };
    low(-x - .1, -z - .1, x + .1, -z + .22); for (const s of [-1, 1]) { low(s * x - .16, -z, s * x + .16, z); this.brick.ink('brick').slab(s * x - .2, -.1, z, s * x + .2, y + .35, z + h.run, .06); for (const k of [-z, -z / 3, z / 3, z]) this.post(s * x, y + 1.05, y + top, k, .12); this.beam(s * x, y + top, -z, s * x, z, .12); }
    for (let i = 1, n = long ? 6 : 5; i < n; i++) this.post(-x + 2 * x * i / n, y + 1.05, y + top, -z, .12); for (const [a, b] of P) this.post(a, y, y + top, b, .18);
    for (const k of new Set(P.map((p) => p[1]))) this.beam(-x, y + top, k, x, k, .13); this.beam(-x, y + top, -z, x, -z, .12); this.vault(2 * x + 2.2, z + 1.5, long ? 4.6 : 3.4, y + top + .02, { finials: long ? 7 : 5, courses: long ? 4 : 3 });
    if (long) for (const s of [-1, 0, 1]) this.at(s * 6, y + top + .15, z + 1.2, -PI / 2, (q) => q.dormer(1.05, 1.5, 2.6));
  }
  seat() { // 讲堂里佛的座：木座、草褥、赭色的坐垫，背后一幅素布。空着
    const y = HALL.rise, { hw, hd } = SEAT, w = this.wood; w.ink('darkWood', 1.2).slab(-hw, y, -hd, hw, y + .2, hd, .04).ink('wood').slab(-hw + .15, y + .18, -hd + .15, hw - .15, y + .56, hd - .3, .05).ink('darkWood', 1.2).slab(-hw + .08, y + .54, -hd + .1, hw - .08, y + .64, hd - .22, .04); this.mat(0, y + .655, -.08, 2, 1.4); this.plain.ink('cloth', .92).slab(-.62, y + .66, -.62, .62, y + .78, .42, .055);
    for (const s of [-1, 1]) { w.ink('darkWood', 1.2).lathe(s * .95, -hd + .1, [[.05, y + .6], [.045, y + 1.75], [.08, y + 1.8], [.01, y + 1.92]], 8); this.flowers(s * .95, y + .2, hd - .02); } w.tube([V(-1.05, y + 1.7, -hd + .1), V(1.05, y + 1.7, -hd + .1)], [.035, .035], 6); this.plain.ink('white', .92).skin(12, 6, (u, v) => [(u - .5) * 1.7, y + 1.7 - v, -hd + .14 + .02 * Math.sin(u * 30) * v], { flip: true });
  }
  hut(p) { // 窟屋：一人住的小泥屋，圆的或方的，朝 +z
    const r = p.r - .32;
    if (p.round) {
      this.brick.ink('oldBrick').lathe(0, 0, [[r + .42, -.1], [r + .42, .16], [r + .34, .22], [.01, .22]], 20); this.earth.ink('mud', .95).lathe(0, 0, [[r + .06, .2], [r + .06, .7, 'ochre'], [r, .74, 'mud'], [r - .04, 2.3, 'mud'], [r - .1, 2.36]], 20);
      this.at(0, .2, r - .02, 0, (q) => q.door(0, 0, .06, .85)); for (const s of [-1, 1]) this.at(s * r * .8, 0, r * .6, s * .93, (q) => q.window(0, 1.15, .02, .5, .5)); this.cap(r + .95, r + .95, 2.3, 2.32, { round: true });
    } else { this.plinth(-r - .25, -r - .2, r + .25, r + .3, .22); this.room(-r, -r, r, r, .22, 2.4, { door: .9, windows: 0, wall: 'mud' }); this.cap(r + .95, r + .95, 2.1, 2.36); }
    this.jar(r * .72, .1, r + .16, .17); this.mat(-.05, .02, r + .95, .8, .5);
  }
  small(hw, hd, { door = 1, wall = 'mud', H = 2.2, round = false } = {}) { this.plinth(-hw, -hd, hw, hd, .22); this.room(-hw + .3, -hd + .3, hw - .3, hd - .4, .22, 2.6, { door, wall }); if (round) this.cap(hw + .75, hd + .75, H, 2.4); else this.vault(2 * hw + 1.3, hd + .75, H, 2.42, { finials: 3, wall }); } // 小屋一间
  tower(p) { // 重阁：下层砖脚白壁、一圈裙檐，上层小一号，外面有廊；朝 +z
    const x = p.hd - .2, z = p.hw - .3; this.plinth(-x - .1, -z - .1, x + .1, z + .1, .35); this.room(-x + .25, -z + .2, x - .25, z - .5, .35, 3.1, { door: 1.1 }); this.cap(x + .75, z + .75, 3, 2.75, { to: .34, courses: 4 }); this.wood.ink('wood').slab(-x + .1, 3.85, -z + .1, x - .1, 4, z - .1, .04, true); this.room(-x + .75, -z + .75, x - .75, z - 1, 4, 6.05, { door: .95 });
    for (const s of [-1, 1]) { this.rail(s * (x - .15), -z + .15, s * (x - .15), z - .15, { y0: 4, h: .75, gap: 1 }); this.rail(-x + .15, s * (z - .15), x - .15, s * (z - .15), { y0: 4, h: .75, gap: 1 }); for (const k of [-1, 1]) this.post(s * (x - .3), 4, 6.05, k * (z - .3), .085); } this.at(0, 0, 0, PI / 2, (q) => q.vault(2 * z + 1, x + .45, 2.3, 6.05));
  }
  bath() { // 浴室：八角，有门有窗，屋顶上开孔出烟
    const r = BATH.r - .3, n = 8, ring = (q, y) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * PI * 2; return [Math.cos(a) * q, y, Math.sin(a) * q]; });
    const wall = (f, q, y0, y1) => { const a = ring(q, y0), b = ring(q, y1); for (let i = 0; i < n; i++) { const j = (i + 1) % n, m = [a[i][0] + a[j][0], 0, a[i][2] + a[j][2]]; f.face([a[i], a[j], b[j], b[i]], [m, m, m, m]); } }, turn = (i, fn) => this.at(Math.cos(i * PI / 4) * r * .924, 0, Math.sin(i * PI / 4) * r * .924, PI / 2 - i * PI / 4, fn);
    wall(this.brick.ink('brick'), r + .1, -.1, 1.05); wall(this.brick.ink('brick', .85), r + .2, -.1, .3); wall(this.earth.ink('lime', .95), r, 1, 2.9); this.wood.ink('darkWood', 1.2); for (const [x, , z] of ring(r + .04, 0)) this.wood.lathe(x, z, [[.13, 0], [.11, 2.95]], 8);
    turn(4, (q) => q.door(0, 0, .14, .95)); for (let i = 0; i < 8; i++) if (i !== 4) turn(i, (q) => q.window(0, 1.5, .03, .7, .6)); this.cap(r + 1, r + 1, 3.2, 2.7, { round: true, to: .72, courses: 3 });
    this.wood.ink('wood'); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; this.wood.lathe(Math.cos(a) * .85, Math.sin(a) * .85, [[.06, 5.3], [.06, 6.35]], 6); } this.cap(1.5, 1.5, .95, 6.2, { round: true, courses: 1, thick: .14, finial: .18 });
  }
  well() { // 井屋：砖井栏、转轮、汲水的绳和瓦瓶，四柱上有屋
    const h = WELL.half, w = this.wood, cir = Array.from({ length: 17 }, (_, i) => V(0, 1.85 + Math.cos(i / 8 * PI) * .42, Math.sin(i / 8 * PI) * .42)); this.brick.ink('oldBrick', .9).slab(-h - .5, -.1, -h - .5, h + .5, .03, h + .5, .02).ink('brick').lathe(0, 0, [[1.1, 0], [1.1, .62], [1.13, .66], [1.13, .8], [.78, .8], [.78, -.6]], 20); this.plain.ink('dark').lathe(0, 0, [[.8, .3], [.01, .3]], 16);
    for (const s of [-1, 1]) { for (const t of [-1, 1]) this.post(s * h, 0, 2.75, t * h, .13); this.beam(-h, 2.72, s * h, h, s * h, .1); this.beam(s * h, 2.72, -h, s * h, h, .1); w.ink('wood').slab(s * .98 - .07, 0, -.09, s * .98 + .07, 2, .09, .03); } this.cap(h + 1.1, h + 1.1, 2.3, 2.75);
    w.ink('pale').tube([V(-1.05, 1.85, 0), V(1.05, 1.85, 0)], [.05, .05], 8).tube(cir, Array(17).fill(.05), 6); for (let i = 0; i < 3; i++) { const a = i / 3 * PI, c = Math.cos(a) * .42, s = Math.sin(a) * .42; w.tube([V(0, 1.85 + c, s), V(0, 1.85 - c, -s)], [.03, .03], 5); }
    this.thatch.ink('mat', .8).tube([V(0, 1.85, .46), V(0, .95, .44)], [.018, .018], 5).tube([V(0, 1.85, -.46), V(0, .4, -.42)], [.018, .018], 5); this.jar(0, .62, .44, .17); this.jar(-.9, 0, .92, .2); this.jar(.86, 0, .95, .17);
  }
  walkway() { // 悬经行处：下竖柱，上安木板；有屋覆、有栏；两头缓坡
    const w = WALKWAY, y = w.rise, W = this.wood; W.ink('darkWood', .7).slab(-w.hw, y - .12, -w.hd, w.hw, y - .05, w.hd, .01); for (let i = 0, k = Math.round(w.hw * 2 / .3); i < k; i++) W.ink('pale', .8 + .22 * ((i * 7) % 5) / 5).slab(-w.hw + i * .3 + .012, y - .07, -w.hd, -w.hw + (i + 1) * .3 - .012, y, w.hd, .012, true);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) { const a = (i + .5) / 7, x = s * (w.hw + w.run * a), h = y * (1 - a); W.ink('pale', .85 + .1 * (i % 2)).slab(x - .15, h - .06, -w.hd, x + .15, h, w.hd, .012, true); }
      for (const t of [-1, 1]) { this.rail(s * w.hw, t * (w.hd + .08), s * (w.hw + w.run), t * (w.hd + .08), { y0: y, y1: .02, h: .8, gap: 1.1 }); }
      W.ink('darkWood').slab(-w.hw, y - .25, s * w.hd - .08, w.hw, y - .06, s * w.hd + .08, .03, true); this.rail(-w.hw, s * (w.hd + .08), w.hw, s * (w.hd + .08), { y0: y, h: .8, gap: 1.5 }); for (let i = 0; i <= 8; i++) this.post((i / 4 - 1) * (w.hw - .1), 0, y + 2.55, s * (w.hd + .1), .1); this.beam(-w.hw, y + 2.52, s * (w.hd + .1), w.hw, s * (w.hd + .1), .08);
    }
    this.vault(2 * w.hw + 1.1, w.hd + .95, 1.55, y + 2.6, { finials: 5, gables: false, courses: 2, thick: .2 });
  }
  pond() { // 水池：砖砌四边，一级级下去，外面有栏
    const { hw: x, hd: z } = POND, b = this.brick;
    for (let i = 0; i < 4; i++) { const o = i * .42, y = -.04 - i * .24; b.ink('oldBrick', .95 - .1 * i); for (const s of [-1, 1]) { const e = s * (x - o - .25), k = s * (z - o - .25); b.slab(e - .25, y - .5, -z + o, e + .25, y, z - o, .04).slab(-x + o, y - .5, k - .25, x - o, y, k + .25, .04); } }
    for (const s of [-1, 1]) { this.rail(-x + .15, s * (z - .15), x - .15, s * (z - .15), { h: .85, gap: 1.5 }); this.rail(s * (x - .15), -z + .15, s * (x - .15), z - .15, { h: .85, gap: 1.5 }); }
    const p = this.plain; for (let i = 0; i < 58; i++) { // 莲叶、莲花，浮在水面上
      const a = i * 2.4, q = Math.sqrt((i + .5) / 58), e = (Math.cos(a) * q * .5 + Math.sign(Math.cos(a)) * .42) * (x - 2.4), k = Math.sin(a) * q * (z - 2.4), r = .3 + .34 * ((i * 7) % 11) / 11, y = -.705 + .008 * (i % 3);
      p.ink([0x5f8a48, 0x769a4e, 0x4d7a48][i % 3], .9).skin(9, 1, (u, v) => { const t = a + .3 + u * 5.9; return [e + Math.cos(t) * r * v, y + .05 * v * v, k + Math.sin(t) * r * v]; });
      if (i % 4 === 0) { p.ink(0x5d7a3a).lathe(e, k + r * .5, [[.02, y - .1], [.02, y + .32]], 5); for (const [n, l, h, c] of [[7, .26, .12, i % 8 ? 0xf3b8c4 : 0xfdf3ea], [6, .18, .2, i % 8 ? 0xf8d3d6 : 0xfffaf0]]) for (let j = 0; j < n; j++) { const t = j / n * PI * 2, w = .36, A = (g, d, m) => [e + Math.cos(t + d) * g, y + .3 + m, k + r * .5 + Math.sin(t + d) * g], U = [Math.cos(t) * .3, 1, Math.sin(t) * .3]; p.ink(c).face([A(.02, 0, 0), A(l * .6, w, h * .5), A(l, 0, h), A(l * .6, -w, h * .5)], [U, U, U, U]).face([A(.02, 0, -.005), A(l * .6, -w, h * .5 - .005), A(l, 0, h - .005), A(l * .6, w, h * .5 - .005)], [U, U, U, U].map((v) => v.map((c) => -c))); } p.ink(0xf2c04a).ball(e, y + .34, k + r * .5, .05, 6); }
    }
  }
  bridge() { // 堑上的桥：木板，两边有栏
    const a = MOAT.x0 - 1, b = MOAT.x1 + .7, h = GATE.half, W = this.wood; for (let i = 0, n = Math.round((b - a) / .28); i < n; i++) W.ink('pale', .74 + .24 * ((i * 7) % 5) / 5).slab(a + i * .28 + .012, -.09, -h - .3, a + (i + 1) * .28 - .012, .015, h + .3, .015, true);
    for (const s of [-1, 1]) { W.ink('darkWood').slab(a, -.36, s * (h - .3) - .12, b, -.08, s * (h - .3) + .12, .04, true); this.rail(a, s * (h + .2), b, s * (h + .2), { h: .95, gap: 1.1 }); for (const x of [MOAT.x0 + 1, MOAT.x1 - 1]) W.ink('darkWood').lathe(x, s * (h - .3), [[.16, -2], [.15, -.3]], 8); }
  }
  wall() { // 擣泥的墙，草顶压着
    const o = WALL, { x0, z0, z1 } = PARK, X = GATE.x, g = GATE.half + 2.4, body = [[.42, -.2], [.4, .5], [.33, 1.2], [.28, 1.9], [0, 2], [-.28, 1.9], [-.33, 1.2], [-.4, .5], [-.42, -.2]], roof = [[.62, 1.78], [.36, 2.08], [0, 2.3], [-.36, 2.08], [-.62, 1.78]];
    const run = (ax, az, bx, bz) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 2.4), dx = (bx - ax) / l, dz = (bz - az) / l;
      const at = (u, v, P) => { const [w, y] = P[Math.round(v * (P.length - 1))], x = ax + dx * l * u, z = az + dz * l * u, e = wob(x * .5, z * .5) * .12 * (y > 0 ? 1 : 0), k = w + Math.sign(w) * e * .4; return [x - dz * k, y + e * 1.4, z + dx * k]; };
      this.earth.skin(n, 8, (u, v) => at(u, v, body), { uv: (u, v) => [u * l, v * 4.4], tint: (u, v) => { const p = at(u, v, body), foot = p[1] < .35; return [foot ? 0x9a8058 : 0xc09a6c, .86 + wob(p[0], p[2] + p[1]) * .5 - (foot ? .08 : 0)]; } });
      this.thatch.skin(n, 4, (u, v) => at(u, v, roof), { uv: (u, v) => [u * l, v * 1.5], tint: (u, v) => { const p = at(u, v, roof); return this.straw(.55 + .5 * Math.sin(v * PI), 0, p[0], p[2]); } });
    };
    run(X, -g, X, z0 - o); run(X, z0 - o, x0 - o, z0 - o); run(x0 - o, z0 - o, x0 - o, z1 + o); run(x0 - o, z1 + o, X, z1 + o); run(X, z1 + o, X, g);
  }
  cart() { // 运金的牛车；辕落在地上，牛不在
    const W = this.wood, R = .74, ax = -.05; W.ink('wood').slab(-1.5, .82, -.62, 1.35, .94, .62, .03, true).tube([V(1.3, .86, 0), V(1.72, .5, 0), V(1.74, .04, 0)], [.07, .06, .05], 7); this.thatch.ink('mat', .9).slab(-1.3, .92, -.5, 1.1, 1, .5, .03);
    for (const s of [-1, 1]) {
      const z = s * .86, c = Array.from({ length: 25 }, (_, i) => V(Math.cos(i / 12 * PI) * R + ax, .76 + Math.sin(i / 12 * PI) * R, z)); W.ink('pale'); for (let i = 0; i < 6; i++) W.slab(-1.42 + i * .54, .92, s * .6 - .035, -1.35 + i * .54, 1.42, s * .6 + .035, .015); W.slab(-1.5, 1.38, s * .6 - .05, 1.35, 1.48, s * .6 + .05, .02, true);
      W.ink('darkWood', 1.3).tube(c, Array(25).fill(.075), 7); W.ink('wood'); for (let i = 0; i < 6; i++) { const a = i / 6 * PI, p = Math.cos(a) * R, q = Math.sin(a) * R; W.tube([V(p + ax, .76 + q, z), V(-p + ax, .76 - q, z)], [.035, .035], 5); } W.ink('darkWood').tube([V(ax, .76, z - .14), V(ax, .76, z + .14)], [.13, .11], 10);
    }
  }
  lamp() { this.plain.ink('clay', .85).lathe(0, 0, [[.24, 0], [.26, .06], [.1, .16], [.075, .62], [.1, .8], [.25, .92], [.27, 1], [.2, .97], [.01, .95]], 14).ink('dark').lathe(0, 0, [[.03, .95], [.02, 1.06], [.001, 1.07]], 5); } // 陶灯，白天不点
  fence(r) { for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2, b = (i + 1.5) / 8 * PI * 2; this.rail(Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r, { h: .95, gap: 1 }); } }
  stoneSeat() { this.plain.ink(0xa8a08e).slab(-.85, 0, -.4, .85, .44, .4, .07); }
  logs() { for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) { const x = (i - (5 - r) / 2) * .19, y = .1 + r * .165; this.wood.ink('wood', .7 + .3 * ((i * 3 + r) % 4) / 4).tube([V(x, y, -.45), V(x + .02, y, .45)], [.09, .085], 7); } }
  city() { // 北边远处的舍卫城：只看得见影子
    const p = this.plain, k = 0xb39a86; for (let i = 0; i < 17; i++) { const x = -70 + i * 15; p.ink(k, .9 + .05 * (i % 3)).slab(x, -1, -2, x + 15, 11, 2, .3); if (i % 2) (i === 9 ? p.ink(k, .98) : p.ink(k, .98).slab(x - 3, -1, -4, x + 3, 16, 4, .4)).slab( /* i=9 的墩整个藏在大门楼里，两个面叠着会闪 */ x - 3.6, 15.5, -4.6, x + 3.6, 17, 4.6, .4); }
    for (const s of [-1, 1]) p.ink(k, 1.02).slab(57 + s * 9 - 4, -1, -4, 57 + s * 9 + 4, 24, 6, .5); p.slab(47, 17, -3, 67, 25, 4, .5); for (let i = 0; i < 9; i++) p.ink(0xa58d7a, .95).slab(-60 + i * 27, -1, -50, -46 + i * 27, 14 + (i * 7 % 5) * 2.4, -34, .5);
  }
}
