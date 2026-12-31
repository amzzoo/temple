// 静山寺 · 桑耶寺拼构件用的工具：直接写进数字阵列的几何、收分的厚墙、平顶、柱和弓木。建筑见 samye-hall.js、samye-yard.js。
import * as T from '../vendor/three.module.min.js';
import { chamferBox } from './finish.js';

export const PI = Math.PI;
export const COL = { lime: 0xf1e7d4, cream: 0xe6d3b0, red: 0x8e3a2a, deepRed: 0x6e2a22, ochre: 0xcf9a45, blue: 0x5d7f95, stone: 0x9b8b75, paleStone: 0xb5a58c, slate: 0x6f675d, mud: 0xb79a74, black: 0x211c1a, wood: 0x7c4a30, oldWood: 0x6b5140, boxRed: 0x9c3a28, bema: 0x6b2622, copper: 0xa06a3c, white: 0xf4ecdc, tile: 0x7c5a47, green: 0x4d7a62, ink: 0x2b2728, gold: 0xc18a3a, gilt: 0xe2a03a, dark: 0x120e0c };
const tone = new T.Color(), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const table = Float32Array.from({ length: 65536 }, (_, i) => { const v = Math.sin((i & 255) * 127.1 + (i >> 8) * 311.7) * 43758.5453; return v - Math.floor(v); });
export const TABLE = table;
export function cloud(x, z) { let s = 0, w = .55; for (let o = 0; o < 3; o++) { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), i = a & 255, j = (a + 1) & 255, k = (b & 255) << 8, l = ((b + 1) & 255) << 8; s += w * ((table[i + k] * (1 - p) + table[j + k] * p) * (1 - q) + (table[i + l] * (1 - p) + table[j + l] * p) * q); x = x * 2.1 + 7; z = z * 2.1 + 3; w = o ? .15 : .3; } return s; }

export class Form { // 不共用顶点：位置、法线、颜色、贴图座标（米）
  constructor() { this.n = 0; this.cap = 4096; this.buf = [3, 3, 3, 2].map((k) => new Float32Array(this.cap * k)); this.M = null; this.col = [1, 1, 1]; }
  ink(key, k = 1) { tone.setHex(typeof key === 'string' ? COL[key] : key); this.col = [tone.r * k, tone.g * k, tone.b * k]; return this; }
  vert(p, q, s, shade = 1) {
    if (this.n === this.cap) { this.cap *= 2; this.buf = this.buf.map((o) => { const b = new Float32Array(o.length * 2); b.set(o); return b; }); }
    const [P, N, C, S] = this.buf, i = this.n * 3, j = this.n++ * 2; let [x, y, z] = p, [a, b, c] = q;
    if (this.M) { const m = this.M.elements, X = x, Y = y, A = a, B = b; x = m[0] * X + m[4] * Y + m[8] * z + m[12]; y = m[1] * X + m[5] * Y + m[9] * z + m[13]; z = m[2] * X + m[6] * Y + m[10] * z + m[14]; a = m[0] * A + m[4] * B + m[8] * c; b = m[1] * A + m[5] * B + m[9] * c; c = m[2] * A + m[6] * B + m[10] * c; }
    const l = Math.hypot(a, b, c) || 1; P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; for (let k = 0; k < 3; k++) C[i + k] = this.col[k] * shade; S[j] = s[0]; S[j + 1] = s[1];
  }
  // 一片：out 是朝外的方向（自己排好正反）；法线、贴图座标、深浅可以每点给
  face(p, out, { n, uv, sh } = {}) {
    let k = cross(sub(p[1], p[0]), sub(p[2], p[0])); if (Math.abs(k[0]) + Math.abs(k[1]) + Math.abs(k[2]) < 1e-9 && p[3]) k = cross(sub(p[2], p[0]), sub(p[3], p[0])); if (Math.abs(k[0]) + Math.abs(k[1]) + Math.abs(k[2]) < 1e-9) return this;
    const turn = dot(k, out) < 0, m = turn ? k.map((v) => -v) : k, w = m.map(Math.abs), ax = w[1] >= Math.max(w[0], w[2]) ? 1 : w[0] > w[2] ? 0 : 2;
    const put = (i) => this.vert(p[i], n ? n[i] : m, uv ? uv[i] : ax === 1 ? [p[i][0], p[i][2]] : [p[i][ax ? 0 : 2], p[i][1]], sh ? sh[i] : 1);
    for (const t of p[3] ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) for (const i of turn ? [t[2], t[1], t[0]] : t) put(i);
    return this;
  }
  box(x0, y0, z0, x1, y1, z1, r = .02, under = false) { for (const q of chamferBox(x0, y0, z0, x1, y1, z1, this.low ? 0 : r, under)) { const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], m = [0, 1, 2].map((i) => (q[0][i] + q[2][i]) / 2 - c[i]); this.face(q[2] === q[3] ? q.slice(0, 3) : q, m); } return this; }
  // 贴在墙上的小木条：背面不画
  stick(x0, y0, z0, x1, y1, z1, under = true) { const P = (x, y, z) => [x, y, z]; this.face([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], [0, 0, 1]); for (const [x, s] of [[x0, -1], [x1, 1]]) this.face([P(x, y0, z0), P(x, y0, z1), P(x, y1, z1), P(x, y1, z0)], [s, 0, 0]); this.face([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], [0, 1, 0]); if (under) this.face([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], [0, -1, 0]); return this; }
  // 旋转体：rows = [[半径, 高, 颜色?, 深浅?], …] 由下往上；square > 0 让截面往方里走
  lathe(x, z, rows, n = 16, { square = 0, turn = 0, uv = 1 } = {}) {
    const at = (i) => { const a = i / n * PI * 2 + turn, c = Math.cos(a), s = Math.sin(a), k = 1 + square * (1 / Math.max(Math.abs(c), Math.abs(s)) - 1); return [c * k, s * k, c, s]; };
    let run = 0; for (let j = 1; j < rows.length; j++) {
      const [r0, y0] = rows[j - 1], [r1, y1, key, sh = 1] = rows[j]; if (key !== undefined) this.ink(key, sh); const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l, w = Math.max(r0, r1) * PI * 2 * uv;
      for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), P = (q, r, y) => [x + q[0] * r, y, z + q[1] * r], m = (q) => [q[2] * nr, ny, q[3] * nr], u0 = i / n * w, u1 = (i + 1) / n * w; this.face([P(b, r0, y0), P(a, r0, y0), P(a, r1, y1), P(b, r1, y1)], [(a[2] + b[2]) * nr, ny * 2, (a[3] + b[3]) * nr], { n: [m(b), m(a), m(a), m(b)], uv: [[u1, run], [u0, run], [u0, run + l], [u1, run + l]] }); }
      run += l;
    }
    return this;
  }
  tube(pts, radii, n = 8, twist = null) { // 顺着一串点的圆管；twist(a, k) 让表面起棱
    const V = pts.map((p) => new T.Vector3(...p)), rings = []; let side = new T.Vector3(1, 0, .3);
    V.forEach((p, i) => { const d = (V[i + 1] || p).clone().sub(V[i - 1] || p).normalize(); side = side.clone().addScaledVector(d, -side.dot(d)).normalize(); const up = d.clone().cross(side); rings.push(Array.from({ length: n + 1 }, (_, j) => { const a = j / n * PI * 2, r = radii[i] * (twist ? twist(a, i / (V.length - 1)) : 1), o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); return [p.clone().addScaledVector(o, r).toArray(), o.toArray()]; })); });
    let run = 0; for (let i = 1; i < V.length; i++) { const l = V[i].distanceTo(V[i - 1]); for (let j = 0; j < n; j++) { const q = [rings[i - 1][j], rings[i - 1][j + 1], rings[i][j + 1], rings[i][j]], u = (k) => k / n * 2; this.face(q.map((v) => v[0]), [0, 1, 2].map((k) => q[0][1][k] + q[1][1][k]), { n: q.map((v) => v[1]), uv: [[u(j), run], [u(j + 1), run], [u(j + 1), run + l], [u(j), run + l]] }); } run += l; }
    return this;
  }
  done() { const g = new T.BufferGeometry(); ['position', 'normal', 'color', 'uv'].forEach((k, i) => { const w = i < 3 ? 3 : 2; g.setAttribute(k, new T.BufferAttribute(this.buf[i].slice(0, this.n * w), w)); }); g.computeBoundingSphere(); this.buf = null; return g; }
}

// ---- 平面的外形 ----
// 一圈点：[x, z, 法线 x, 法线 z, 沿墙走了多远]。corners 逆时针或顺时针都行，round 是墙角的圆
export function outline(corners, round = .22, seg = 3) {
  const n = corners.length, cx = corners.reduce((s, p) => s + p[0], 0) / n, cz = corners.reduce((s, p) => s + p[1], 0) / n, out = [];
  const nor = (a, b) => { const d = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...d) || 1, s = (d[0] * ((a[0] + b[0]) / 2 - cx) + d[1] * ((a[1] + b[1]) / 2 - cz)) < 0 ? -1 : 1; return [d[0] / l * s, d[1] / l * s]; };
  corners.forEach((p, i) => {
    const a = corners[(i + n - 1) % n], b = corners[(i + 1) % n], m = nor(a, p), q = nor(p, b), bend = m[0] * q[0] + m[1] * q[1];
    if (bend > .8) { const l = Math.hypot(m[0] + q[0], m[1] + q[1]); out.push([p[0], p[1], (m[0] + q[0]) / l, (m[1] + q[1]) / l]); return; } // 弯的墙：一片接一片
    const half = Math.sqrt((1 - bend) / 2) / Math.sqrt((1 + bend) / 2), r = Math.min(round, Math.hypot(a[0] - p[0], a[1] - p[1]) / 3 / half, Math.hypot(b[0] - p[0], b[1] - p[1]) / 3 / half), k = r / ((1 + bend) / 2); // 圆心在角平分线上
    const c = [p[0] - (m[0] + q[0]) / 2 * k, p[1] - (m[1] + q[1]) / 2 * k];
    for (let j = 0; j <= seg; j++) { const t = j / seg, v = [m[0] * (1 - t) + q[0] * t, m[1] * (1 - t) + q[1] * t], l = Math.hypot(...v); out.push([c[0] + v[0] / l * r, c[1] + v[1] / l * r, v[0] / l, v[1] / l]); }
  });
  out.push([...out[0]]); let s = 0; out.forEach((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); p[4] = s; }); return out;
}
export const rect = (hx, hz, x = 0, z = 0) => [[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]];
export const circle = (r, n = 24, x = 0, z = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * PI * 2) * r, z + Math.sin(i / n * PI * 2) * r]);

export const BUCKETS = ['lime', 'stone', 'wood', 'paint', 'bema', 'earth', 'metal'];
export class Yard { // 七个桶，每个桶最后只画一次；at 里面的座标是那一处自己的
  constructor(low = false) { this.low = low; for (const k of BUCKETS) { this[k] = new Form(); this[k].low = low; } }
  at(x, y, z, ry, fn) { const m = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z), kept = this[BUCKETS[0]].M, now = kept ? kept.clone().multiply(m) : m; for (const b of BUCKETS) this[b].M = now; fn(this); for (const b of BUCKETS) this[b].M = kept; return this; }

  // 沿着一圈往上的面：rows = [[往里缩多少, 高, 深浅], …]
  skirt(form, ring, rows, { from = 0, to = ring.length - 1 } = {}) {
    for (let j = 1; j < rows.length; j++) { const [d0, y0, s0 = 1] = rows[j - 1], [d1, y1, s1 = 1] = rows[j], l = Math.hypot(d1 - d0, y1 - y0) || 1, up = (d1 - d0) / l, side = (y1 - y0) / l;
      for (let i = from; i < to; i++) { const a = ring[i], b = ring[i + 1], P = (p, d, y) => [p[0] - p[2] * d, y, p[1] - p[3] * d], m = (p) => [p[2] * side, up, p[3] * side]; form.face([P(a, d0, y0), P(b, d0, y0), P(b, d1, y1), P(a, d1, y1)], [(a[2] + b[2]) * side, up * 2, (a[3] + b[3]) * side], { n: [m(a), m(b), m(b), m(a)], uv: [[a[4], y0], [b[4], y0], [b[4], y1], [a[4], y1]], sh: [s0, s0, s1, s1] }); } }
    return this;
  }
  lid(form, ring, d, y, up = 1) { const c = [0, 0]; ring.slice(1).forEach((p) => { c[0] += p[0] / (ring.length - 1); c[1] += p[1] / (ring.length - 1); }); for (let i = 1; i < ring.length; i++) { const a = ring[i - 1], b = ring[i]; form.face([[c[0], y, c[1]], [a[0] - a[2] * d, y, a[1] - a[3] * d], [b[0] - b[2] * d, y, b[1] - b[3] * d]], [0, up, 0]); } return this; }
  // 收分的石墙：下面宽上面窄；edge 是墙顶到边玛檐下沿
  wall(ring, y0, y1, taper, key = 'lime', part = {}) { const k = (y) => taper * (y - y0) / (y1 - y0), h = y1 - y0; this.lime.ink(key); return this.skirt(this.lime, ring, [[0, y0, .72], [k(y0 + h * .08), y0 + h * .08, .9], [k(y0 + h * .3), y0 + h * .3, 1], [k(y1 - .5), y1 - .5, 1], [taper, y1, .7]], part); }
  // 一排出头的椽：白点子
  ends(ring, d, y, size, gap, form = this.wood, key = 'white', part = {}) {
    const from = ring[part.from ?? 0][4], to = ring[part.to ?? ring.length - 1][4], n = Math.max(2, Math.round((to - from) / (gap * (this.low ? 2 : 1.35)))); let i = part.from ?? 0;
    for (let j = 0; j < n; j++) { const s = from + (j + .5) * (to - from) / n; while (ring[i + 1][4] < s) i++; const a = ring[i], b = ring[i + 1], t = (s - a[4]) / (b[4] - a[4] || 1), nx = a[2] + (b[2] - a[2]) * t, nz = a[3] + (b[3] - a[3]) * t, x = a[0] + (b[0] - a[0]) * t - nx * d, z = a[1] + (b[1] - a[1]) * t - nz * d, tx = -nz * size / 2, tz = nx * size / 2, o = size * .9, P = (u, v, w) => [x + tx * u + nx * w * o, y + v * size, z + tz * u + nz * w * o];
      form.ink(key, .86 + .2 * table[(j * 131 + i * 7) & 65535]); form.face([P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1)], [nx, 0, nz]); for (const u of [-1, 1]) form.face([P(u, 0, 0), P(u, 0, 1), P(u, 1, 1), P(u, 1, 0)], [tx * u, 0, tz * u]); form.face([P(-1, 0, 0), P(1, 0, 0), P(1, 0, 1), P(-1, 0, 1)], [0, -1, 0]); }
    return this;
  }
  // 边玛檐：一排椽头、一段赭红的柽柳枝、再一排椽头、石板压顶；h 是整段的高
  eave(ring, d, y, h, { roof = 'mud', roofAt = h * .62 + .1, part = {}, lid = true } = {}) {
    const b = h * .62, c = y + .3 + b; this.wood.ink('deepRed', .8); this.skirt(this.wood, ring, [[d, y - .02], [d - .08, y, 1], [d - .08, y + .1, 1], [d - .02, y + .1]], part); this.ends(ring, d - .02, y + .12, .13, .34, this.wood, 'white', part);
    this.bema.ink('bema'); this.skirt(this.bema, ring, [[d + .02, y + .26, .6], [d - .02, y + .32, .95], [d - .02, c - .1, 1], [d, c, .7]], part); this.wood.ink('deepRed', .75); this.skirt(this.wood, ring, [[d - .02, c], [d - .12, c + .02], [d - .12, c + .1], [d, c + .1]], part); this.ends(ring, d - .06, c + .12, .13, .34, this.wood, 'white', part);
    const top = c + .28; this.stone.ink('slate'); this.skirt(this.stone, ring, [[d + .1, top - .02, .5], [d - .34, top, .7], [d - .36, top + .07, 1], [d - .1, top + .13, 1.05]], part); this.earth.ink('mud', .95); this.skirt(this.earth, ring, [[d - .1, top + .12], [d + .12, top + .3], [d + .42, top + .3], [d + .6, top + .1], [d + .62, y + roofAt - .02, .6]], part); // 里面是女儿墙
    if (lid && roof) { this.earth.ink(roof, .96); this.lid(this.earth, ring, d + .6, y + roofAt); } return top + .3;
  }
  // 梯形黑窗套的木窗，画在朝 +z 的墙上：w 窗洞宽、h 高；style 0 直棂 1 方格
  window(x, y, z, w, h, { style = 0, lean = 0, hood = true, trim = 'boxRed' } = {}) {
    const f = this.wood, L = this.lime, b = w / 2 + .3, t = w / 2 + .16, zz = (v) => z - lean * (v - y), quad = (x0, y0, x1, y1, x2, y2, x3, y3, d) => [[x + x0, y0, zz(y0) + d], [x + x1, y1, zz(y1) + d], [x + x2, y2, zz(y2) + d], [x + x3, y3, zz(y3) + d]];
    L.ink('black', 1.25); for (const s of [-1, 1]) { const q = quad(s * w / 2, y - .02, s * b, y - .34, s * t, y + h + .1, s * w / 2, y + h + .1, .045); L.face(q, [0, 0, 1]); L.face([q[1], q[2], [q[2][0], q[2][1], q[2][2] - .1], [q[1][0], q[1][1], q[1][2] - .1]], [s, 0, 0]); }
    L.face(quad(-w / 2, y - .02, w / 2, y - .02, b, y - .34, -b, y - .34, .045), [0, 0, 1]); f.ink('dark', .7).face(quad(-w / 2, y, w / 2, y, w / 2, y + h, -w / 2, y + h, .02), [0, 0, 1]);
    const bar = (x0, y0, x1, y1, d) => f.stick(x + x0, y0, zz(y0) - .02, x + x1, y1, zz(y0) + d), slat = (x0, y0, x1, y1, d) => f.face([[x + x0, y0, zz(y0) + d], [x + x1, y0, zz(y0) + d], [x + x1, y1, zz(y1) + d], [x + x0, y1, zz(y1) + d]], [0, 0, 1]); f.ink(trim); for (const s of [-1, 1]) bar(s > 0 ? w / 2 - .09 : -w / 2, y, s > 0 ? w / 2 : -w / 2 + .09, y + h, .14); bar(-w / 2 - .06, y - .1, w / 2 + .06, y, .2); bar(-w / 2, y + h - .09, w / 2, y + h, .14);
    f.ink('oldWood', 1.1); const n = this.low ? 2 : style ? Math.max(2, Math.round(w / .26)) : Math.max(2, Math.round(w / .2)); for (let i = 1; i < n; i++) { const u = -w / 2 + w * i / n; slat(u - .025, y, u + .025, y + h, .07); } const m = style ? Math.max(2, Math.round(h / .3)) : 2; for (let i = 1; i < m; i++) { const v = y + h * i / m; slat(-w / 2, v - .022, w / 2, v + .022, .08); }
    if (hood) { const top = y + h, k = this.low ? 3 : Math.max(4, Math.round(w / .3)); f.ink(trim, .9); f.stick(x - t - .05, top + .02, zz(top) - .05, x + t + .05, top + .13, zz(top) + .2); for (let r = 0; r < (this.low ? 1 : 2); r++) for (let i = 0; i <= k; i++) { const u = -t + (2 * t) * i / k; f.ink(r ? 'green' : 'white', r ? .9 : .95).stick(x + u - .05, top + .14 + r * .16, zz(top) - .05, x + u + .05, top + .25 + r * .16, zz(top) + .26 + r * .12); }
      const e = top + (this.low ? .26 : .43); f.ink('deepRed').stick(x - t - .12, e - .15, zz(top) - .05, x + t + .12, e - .1, zz(top) + .3); this.stone.ink('slate', 1.05).stick(x - t - .2, e, zz(top) - .05, x + t + .2, e + .06, zz(top) + .5); this.earth.ink('mud').stick(x - t - .12, e + .06, zz(top) - .05, x + t + .12, e + .13, zz(top) + .38, false); }
    return this;
  }
  // 折角的方柱、斗、两层弓木；along：弓木顺着 z
  post(x, z, y0, y1, r = .24, along = true) {
    const P = this.paint, W = this.wood, low = this.low, cut = r * .28, ring = outline([[-r, -r + cut], [-r + cut, -r + cut], [-r + cut, -r], [r - cut, -r], [r - cut, -r + cut], [r, -r + cut], [r, r - cut], [r - cut, r - cut], [r - cut, r], [-r + cut, r], [-r + cut, r - cut], [-r, r - cut]].map(([a, b]) => [a, b]), 0, 1), cap = y1 - .86;
    this.stone.ink('paleStone').box(x - r * 1.9, y0, z - r * 1.9, x + r * 1.9, y0 + .16, z + r * 1.9, .04); this.stone.ink('stone').lathe(x, z, [[r * 1.7, y0 + .15], [r * 1.72, y0 + .22], [r * 1.3, y0 + .32], [.01, y0 + .32]], low ? 8 : 14, { square: .7 });
    this.at(x, 0, z, 0, () => {
      if (low) W.ink('boxRed').lathe(0, 0, [[r, y0 + .3], [r * .88, cap]], 4, { square: 1, turn: PI / 4 }); else this.skirt(W.ink('boxRed'), ring, [[0, y0 + .3, .8], [.01, y0 + .8, 1], [r * .1, cap, .92]]);
      const band = (a, b, k, row) => { for (let s = 0; s < 4; s++) { const c = Math.cos(s * PI / 2), n = Math.sin(s * PI / 2), q = (u, y) => [c * k - n * u * k, y, n * k + c * u * k]; P.ink(0xffffff).face([q(-1, a), q(1, a), q(1, b), q(-1, b)], [c, 0, n], { uv: [[0, row / 4 + .01], [.5, row / 4 + .01], [.5, row / 4 + .24], [0, row / 4 + .24]] }); } };
      band(cap - .62, cap - .3, r * 1.02, 0); band(cap - .28, cap - .02, r * 1.02, 3); W.ink('gold', .8); for (const y of [cap - .64, cap - .29]) W.box(-r * 1.06, y - .02, -r * 1.06, r * 1.06, y + .02, r * 1.06, 0, true);
      W.ink('deepRed').box(-r * .95, cap - .02, -r * .95, r * .95, cap + .06, r * .95, 0, true); W.ink('green', .9).box(-r * 1.35, cap + .06, -r * 1.35, r * 1.35, cap + .26, r * 1.35, .03, true); // 斗
      this.at(0, 0, 0, along ? PI / 2 : 0, () => { this.bow(.62, cap + .26, .24, r * 1.02, 2); this.bow(1.25, cap + .5, .36, r * .9, 2); });
    });
    return this;
  }
  // 弓木：一根横木，两头卷上去；画着卷草。half 一半长，t 一半厚
  bow(half, y, h, t, row) {
    const P = this.paint, n = this.low ? 6 : 12, low = (u) => { const a = Math.abs(u); return y + h * (a < .35 ? 0 : .06 + .72 * ((a - .35) / .65) ** 1.4 + .1 * Math.sin((a - .35) * 19)); }; P.ink(0xffffff);
    for (let i = 0; i < n; i++) { const a = -1 + 2 * i / n, b = a + 2 / n, X = [a * half, b * half], Y = [Math.min(y + h * .94, low(a)), Math.min(y + h * .94, low(b))], v = (q) => row / 4 + .015 + .22 * (q - y) / h; for (const s of [-1, 1]) P.face([[X[0], Y[0], s * t], [X[1], Y[1], s * t], [X[1], y + h, s * t], [X[0], y + h, s * t]], [0, 0, s], { uv: [[(a + 1) / 2, v(Y[0])], [(b + 1) / 2, v(Y[1])], [(b + 1) / 2, v(y + h)], [(a + 1) / 2, v(y + h)]] });
      this.wood.ink('deepRed', .75).face([[X[0], Y[0], -t], [X[1], Y[1], -t], [X[1], Y[1], t], [X[0], Y[0], t]], [0, -1, 0]); if (!this.low) this.wood.ink('gold', .8).face([[X[0], Y[0], t + .012], [X[1], Y[1], t + .012], [X[1], Y[1] + .035, t + .012], [X[0], Y[0] + .035, t + .012]], [0, 0, 1]).face([[X[0], Y[0], -t - .012], [X[1], Y[1], -t - .012], [X[1], Y[1] + .035, -t - .012], [X[0], Y[0] + .035, -t - .012]], [0, 0, -1]); }
    for (const s of [-1, 1]) this.wood.ink('boxRed').face([[s * half, Math.min(y + h * .94, low(1)), -t], [s * half, Math.min(y + h * .94, low(1)), t], [s * half, y + h, t], [s * half, y + h, -t]], [s, 0, 0]);
    return this;
  }
  // 画着花的横梁：两面是彩绘，row 是哪一排花样；从 (x0, z0) 到 (x1, z1)
  beam(x0, z0, x1, z1, y, h, t, row = 0) {
    const l = Math.hypot(x1 - x0, z1 - z0); this.at((x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), () => { this.wood.ink('boxRed', .8).box(-l / 2, y, -t, l / 2, y + h, t, 0, true); const k = l / (h * 4); for (const s of [-1, 1]) this.paint.ink(0xffffff).face([[-l / 2, y + .02, s * (t + .006)], [l / 2, y + .02, s * (t + .006)], [l / 2, y + h - .02, s * (t + .006)], [-l / 2, y + h - .02, s * (t + .006)]], [0, 0, s], { uv: [[0, row / 4 + .01], [k, row / 4 + .01], [k, row / 4 + .24], [0, row / 4 + .24]] }); }); return this;
  }
  // 攒尖的瓦顶：四坡略凹，翼角翘起；e 檐口的一半，to 收到多小；under 檐底的板往里铺到几成（要够到下面的墙，不然从下往上看穿到天）
  peak(ex, ez, y, h, { to = 0, over = 3, form = this.earth, key = 'tile', under = .8 } = {}) {
    const n = this.low ? 6 : Math.min(12, Math.max(4, Math.round(ex * 2.2))), m = this.low ? 3 : ex > 3 ? 6 : 4, P = (s, u, v) => { const k = 1 - v * (1 - to), a = u * 2 - 1, lift = Math.abs(a) ** over * .34 * (1 - v) ** 2, q = [a * ex * k, y + h * (v * .62 + v * v * .38) + lift, ez * k], r = [ex * k, q[1], -a * ez * k]; return s === 0 ? q : s === 1 ? r : s === 2 ? [-q[0], q[1], -q[2]] : [-r[0], r[1], -r[2]]; };
    for (let s = 0; s < 4; s++) { const o = [[0, .6, 1], [1, .6, 0], [0, .6, -1], [-1, .6, 0]][s]; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = [P(s, i / n, j / m), P(s, (i + 1) / n, j / m), P(s, (i + 1) / n, (j + 1) / m), P(s, i / n, (j + 1) / m)], w = s % 2 ? ez : ex; form.ink(key, .82 + .3 * cloud(i * .9 + s * 7, j * 1.3 + y)).face(q, o, { uv: [[i / n * w * 2, j / m * h * 1.6], [(i + 1) / n * w * 2, j / m * h * 1.6], [(i + 1) / n * w * 2, (j + 1) / m * h * 1.6], [i / n * w * 2, (j + 1) / m * h * 1.6]].map(([a, b]) => [a, b]) }); }
      if (!this.low) for (let i = 0; i <= n * 2; i++) { const u = i / n / 2, pts = Array.from({ length: 3 }, (_, j) => { const p = P(s, u, j / 2); p[1] += .03; return p; }); form.ink(key, .72 + .2 * (i % 3) / 3).tube(pts, [.085, .075, .05 * (to ? 1 : .4)], 4); } // 筒瓦
      const ridge = Array.from({ length: 5 }, (_, j) => { const p = P(s, 1, j / 4); p[1] += .07; return p; }); form.ink(key, .66).tube(ridge, [.12, .13, .13, .11, .1], this.low ? 4 : 6);
      for (let i = 0; i < n; i++) { const a = P(s, i / n, 0), b = P(s, (i + 1) / n, 0), d = (p) => [p[0], p[1] - .16, p[2]], c = (p) => [p[0] * under, p[1] - .1, p[2] * under]; (form === this.metal ? form.ink(key, .8) : this.wood.ink('deepRed', .9)).face([d(a), d(b), b, a], o); this.wood.ink('boxRed', .55).face([d(a), d(b), c(b), c(a)], [0, -1, 0]); } }
    return this;
  }
  finial(x, y, z, k = 1, key = 'copper') { this.metal.ink(key).lathe(x, z, [[.34, 0], [.4, .08], [.18, .2], [.14, .3], [.3, .42], [.34, .6], [.2, .78], [.08, .86], [.12, .95], [.05, 1.1], [.012, 1.45]].map(([r, h]) => [r * k, y + h * k]), this.low ? 8 : 14); return this; }
}
