// 静山寺 · 佛光寺的构件工具：把一块块木、石拼成一个几何体，贴图坐标以米计，木纹顺着长边走。
import * as T from '../vendor/three.module.min.js';
import { beveledBox } from './bevel.js';

let seed = 7; export const reseed = (n) => { seed = n; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const span = (a, b) => a + (b - a) * rnd();
export const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const DICE = Float32Array.from({ length: 65536 }, (_, i) => { const s = Math.sin((i & 255) * 127.1 + (i >> 8) * 311.7) * 43758.5453; return s - Math.floor(s); }), hash = (x, y) => DICE[(x & 255) | (y & 255) << 8];
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 5, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 9) * .17;

// 封闭的形体：体积是负的就把正反翻过来，面一律朝外
function outward(g) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); let v = 0;
  for (let i = 0; i < n; i += 3) { const [q, r, s] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); a.fromBufferAttribute(p, q); b.fromBufferAttribute(p, r); c.fromBufferAttribute(p, s); v += a.dot(b.cross(c)); }
  if (v < 0) turnOver(g); return g;
}
function turnOver(g) {
  const swap = (get, set, n) => { for (let i = 0; i < n; i += 3) { const x = get(i + 1); set(i + 1, get(i + 2)); set(i + 2, x); } };
  if (g.index) swap((i) => g.index.getX(i), (i, v) => g.index.setX(i, v), g.index.count);
  else for (const a of Object.values(g.attributes)) swap((i) => Array.from({ length: a.itemSize }, (_, k) => a.array[i * a.itemSize + k]), (i, v) => v.forEach((q, k) => { a.array[i * a.itemSize + k] = q; }), a.count);
  const m = g.attributes.normal; for (let i = 0; i < m.array.length; i++) m.array[i] *= -1;
}
const cache = new Map();
export const flat = { on: false }; // 手机、看不清的地方：不倒角
export const bx = (w, h, d, r = .012) => { if (flat.on) r = 0; const k = [w, h, d, r].join(); if (!cache.has(k)) cache.set(k, r ? beveledBox(w, h, d, r) : new T.BoxGeometry(w, h, d)); return cache.get(k); };
// 一层层收放的方块：levels = [[y, 半宽 x, 半宽 z], …]，斗、础、台座都用它
export function stack(levels, sides = 4) {
  const pos = [], P = (l, i) => { const [y, a, b = a] = l; if (sides === 4) { const [sx, sz] = [[1, 1], [1, -1], [-1, -1], [-1, 1]][i % 4]; return [sx * a, y, sz * b]; } const t = -(i + .5) / sides * Math.PI * 2, R = a / Math.cos(Math.PI / sides); return [Math.sin(t) * -R, y, Math.cos(t) * R]; };
  for (let k = 0; k < levels.length - 1; k++) for (let i = 0; i < sides; i++) { const a = P(levels[k], i), b = P(levels[k], i + 1), c = P(levels[k + 1], i + 1), d = P(levels[k + 1], i); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const top = levels[levels.length - 1]; for (let i = 1; i < sides - 1; i++) pos.push(...P(top, 0), ...P(top, i), ...P(top, i + 1), ...P(levels[0], 0), ...P(levels[0], i + 1), ...P(levels[0], i));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return outward(g);
}
export const round = (pts, seg = 16) => outward(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg));
// 侧面轮廓（x、y）拉出厚度，居中
export function slab(pts, w, bevel = .008, holes = []) {
  if (flat.on) bevel = 0;
  const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); for (const h of holes) s.holes.push(h);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, w - 2 * bevel), steps: 1, bevelEnabled: bevel > 0, bevelSegments: 1, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, curveSegments: 8 });
  return g.translate(0, 0, -(w - 2 * bevel) / 2);
}
// 参数曲面：f(u, v) → [x, y, z]，法线圆滑；uv 以米计由 size 给；toward 是这张面大致朝哪边
export function sheet(f, nu, nv, size = [1, 1], toward = [0, 1, 0]) {
  const pos = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu * size[0], j / nv * size[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  let k = 0; g.attributes.normal.array.forEach((v, i) => { k += v * toward[i % 3]; }); if (k < 0) turnOver(g); return g;
}

const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), N3 = new T.Matrix3(), C = new T.Color();
export const place = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => new T.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? S.set(...s) : S.setScalar(s));

export class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.stack = [new T.Matrix4()]; }
  // 在一个坐标系里拼：within(矩阵, () => {…})
  within(m, f) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); f(); this.stack.pop(); return this; }
  // color：十六进制，或 (x, y, z) → 十六进制与明暗；keepUv：几何体自己的贴图坐标已经以米计
  put(geometry, color, m = null, { keepUv = false, shade = null, wobble = .06 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; if (!g.boundingBox) g.computeBoundingBox();
    const size = g.boundingBox.getSize(new T.Vector3()), ax = [size.x, size.y, size.z], long = ax.indexOf(Math.max(...ax)), top = this.stack[this.stack.length - 1];
    M.copy(top); if (m) M.multiply(m); N3.getNormalMatrix(M); const du = rnd() * 7, dv = rnd() * 7, k = 1 + (rnd() - .5) * 2 * wobble; C.setHex(color); const flip = M.determinant() < 0;
    for (let i = 0; i < p.count; i++) {
      const q = flip ? i - i % 3 + [0, 2, 1][i % 3] : i, l = [p.getX(q), p.getY(q), p.getZ(q)], a = [Math.abs(n.getX(q)), Math.abs(n.getY(q)), Math.abs(n.getZ(q))];
      if (keepUv) this.u.push(uv.getX(q), uv.getY(q));
      else { const f = a.indexOf(Math.max(...a)), rest = [0, 1, 2].filter((j) => j !== f), v = rest.includes(long) ? long : rest[1], u = rest.find((j) => j !== v); this.u.push(l[u] + du, l[v] + dv); }
      V.fromBufferAttribute(p, q).applyMatrix4(M); this.p.push(V.x, V.y, V.z); const s = k * (shade ? shade(...l) : 1);
      V.fromBufferAttribute(n, q).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r * s, C.g * s, C.b * s);
    }
    if (g !== geometry) g.dispose(); return this;
  }
  // 把另一个做好的几何体原样接进来（已经压过暗的）
  join(g) { for (const [k, a] of [['p', 'position'], ['n', 'normal'], ['u', 'uv'], ['c', 'color']]) for (const v of g.attributes[a].array) this[k].push(v); g.dispose(); return this; }
  get tris() { return this.p.length / 9; }
  // bend：(x, y, z) → 往上抬多少（檐柱生起）
  build(bend) {
    if (bend) for (let i = 0; i < this.p.length; i += 3) this.p[i + 1] += bend(this.p[i], this.p[i + 1], this.p[i + 2]);
    const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3));
    this.p = this.n = this.u = this.c = []; g.computeBoundingSphere(); return g;
  }
}

// 屋面的瓦：pts 是由檐口往上的一条线，side 是横着的方向（单位向量），一垄弧形的瓦；uv.y 从檐口算起，以米计
export function tileRow(b, pts, side, w = .155, color = 0x6d6f6b, segs = 4) {
  const k = 1 + (rnd() - .5) * .22, id = rnd() * 40; C.setHex(color); const ring = [], sd = new T.Vector3(...side), len = [0];
  for (let i = 0; i < pts.length; i++) {
    const a = new T.Vector3(...pts[Math.max(0, i - 1)]), c = new T.Vector3(...pts[Math.min(pts.length - 1, i + 1)]), t = c.sub(a).normalize(), up = new T.Vector3().crossVectors(t, sd).normalize(); if (up.y < 0) up.negate();
    if (i) len.push(len[i - 1] + new T.Vector3(...pts[i]).distanceTo(new T.Vector3(...pts[i - 1])));
    ring.push(Array.from({ length: segs + 1 }, (_, j) => { const q = (j / segs - .5) * Math.PI, n = sd.clone().multiplyScalar(Math.sin(q)).addScaledVector(up, Math.cos(q)); return { p: new T.Vector3(...pts[i]).addScaledVector(n, w).addScaledVector(up, -w * .25), n }; }));
  }
  const out = (v, i, j) => { b.p.push(v.p.x, v.p.y, v.p.z); b.n.push(v.n.x, v.n.y, v.n.z); b.u.push(id + j / segs * .8, len[i]); b.c.push(C.r * k, C.g * k, C.b * k); };
  const way = new T.Vector3().crossVectors(new T.Vector3().subVectors(ring[1][0].p, ring[0][0].p), sd).dot(ring[0][segs / 2].n) > 0; // 三角形的正反
  for (let j = 1; j < segs; j++) for (const c of [0, j, j + 1]) { const v = ring[0][c].p, a = new T.Vector3(...pts[0]).sub(new T.Vector3(...pts[1])).normalize(); b.p.push(v.x, v.y, v.z); b.n.push(a.x, a.y, a.z); b.u.push(id, .2); b.c.push(C.r * k, C.g * k, C.b * k); } // 檐头的瓦当
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < segs; j++) { const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]]; for (const t of [0, 3]) for (const o of way ? [0, 2, 1] : [0, 1, 2]) { const [a, c] = q[t + o]; out(ring[a][c], a, c); } }
}

// 沿一条线推出一个断面：section = [[横, 上], …]（逆时针，从线的前进方向看过去），断面的横向保持水平；capped 封两头
export function sweep(pts, section, capped = true) {
  const pos = [], P = pts.map((p) => new T.Vector3(...p)), rings = P.map((p, i) => {
    const t = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), side = new T.Vector3(-t.z, 0, t.x).normalize(), up = new T.Vector3().crossVectors(side, t); if (up.y < 0) up.negate();
    return section.map(([a, b]) => p.clone().addScaledVector(side, a).addScaledVector(up, b));
  }), n = section.length, tri = (...v) => v.forEach((q) => pos.push(q.x, q.y, q.z));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][(j + 1) % n], d = rings[i + 1][j]; tri(a, b, c); tri(a, c, d); }
  if (capped) for (let j = 1; j < n - 1; j++) { tri(rings[0][0], rings[0][j + 1], rings[0][j]); const r = rings[rings.length - 1]; tri(r[0], r[j], r[j + 1]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return outward(g);
}
export const ngon = (r, n = 8) => Array.from({ length: n }, (_, i) => { const a = -(i + .5) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
export const rect = (w, h) => [[-w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2]];

// 凹处压暗：把形体填进小格子，从每个角往外看几个方向有没有东西挡着，写进顶点颜色。斗拱、柱头这种层层相叠的构件用
export function shadeIn(g, cell = .07, strength = .75) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.array.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p.array[i]); hi[i % 3] = Math.max(hi[i % 3], p.array[i]); }
  const pad = 8 * cell, nx = Math.ceil((hi[0] - lo[0] + 2 * pad) / cell) + 1, ny = Math.ceil((hi[1] - lo[1] + 2 * pad) / cell) + 1, nz = Math.ceil((hi[2] - lo[2] + 2 * pad) / cell) + 1, full = new Uint8Array(nx * ny * nz), K = (x, y, z) => Math.floor((x - lo[0] + pad) / cell) + nx * (Math.floor((y - lo[1] + pad) / cell) + ny * Math.floor((z - lo[2] + pad) / cell));
  for (let t = 0; t < p.count; t += 3) {
    const [a, b, d] = [0, 1, 2].map((i) => new T.Vector3().fromBufferAttribute(p, t + i)), m = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d), b.distanceTo(d)) / cell * 1.3));
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v; full[K(a.x * w + b.x * u + d.x * v, a.y * w + b.y * u + d.y * v, a.z * w + b.z * u + d.z * v)] = 1; }
  }
  const ways = Array.from({ length: 16 }, (_, i) => { const y = 1 - (i + .5) / 8, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  for (let i = 0; i < p.count; i++) {
    const N = [n.getX(i), n.getY(i), n.getZ(i)], x = p.getX(i) + N[0] * cell * 1.1, y = p.getY(i) + N[1] * cell * 1.1, z = p.getZ(i) + N[2] * cell * 1.1; let shut = 0, all = 0;
    for (const w of ways) { const d = w[0] * N[0] + w[1] * N[1] + w[2] * N[2]; if (d < .15) continue; all += d; for (const s of [1.4, 2.6, 4, 6]) if (full[K(x + w[0] * s * cell, y + w[1] * s * cell, z + w[2] * s * cell)]) { shut += d * (1 - s / 9); break; } }
    const k = 1 - strength * Math.min(1, shut / all * 1.5); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}
