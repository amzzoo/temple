// 静山寺 · 莫高窟崖前的地：戈壁沙地、宕泉河和踏脚石、白杨、红柳、崖上滚下来的石头、崖脚的水瓮。位置从 shared/mogao.js 读，长相是设计。
import * as T from '../vendor/three.module.min.js';
import { ground, streamX, FORD, WATER, ROCKS, JARS, TREES } from '../shared/mogao.js';
import { Batch, stack, round, sheet, bx, place, fbm, noise, smooth, reseed, rnd, span } from './foguang-kit.js';
import { steps } from './mogao-cliff.js';

const { abs, min, max, hypot, cos, sin, PI } = Math;
export const land = (x, z) => ground(x, z) + smooth(62, 150, x) * (1 + 13 * fbm(x * .018 + 4, z * .018) ** 1.6) + smooth(64, 120, abs(z)) * 3.4 * fbm(x * .03, z * .02 + 8);
const PATHS = [[[60, 31], [36, 31.5], [9, 33.4]], [[-13, 33.4], [-27, 26], [-44, 18]], [[-27, 26], [-40, 13], [-46.5, 10.5]], [[-40, 13], [-43, -4], [-37, -22], [-29, -29], [-27.6, -44], [-30, -62]]];
const far = ([ax, az], [cx, cz], x, z) => { const dx = cx - ax, dz = cz - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return hypot(x - ax - dx * t, z - az - dz * t); };
export const trodden = (x, z) => { let d = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) d = min(d, far(p[i - 1], p[i], x, z)); return 1 - smooth(.7, 2.3, d + (noise(x * .7, z * .7) - .5) * 1.4); };
const grow = (from, to, g, k) => { const out = []; for (let v = from + g; v < to; v += g *= k) out.push(v); return [...out, to]; };

export function terrain(low) { // 近处一米一格，越远越疏；颜色：r 踩出来的路、g 河滩、b 墙脚树下的暗
  const d = low ? 1.7 : 1.1, k = low ? 1.5 : 1.3, xs = [-110, -84, ...steps(-64, 62, Math.round(126 / d)), ...grow(62, 330, d * 1.4, k)], out = grow(60, 260, d * 1.4, k), zs = [...out.map((v) => -v).reverse(), ...steps(-60, 60, Math.round(120 / d)), ...out], p = [], c = [], ix = [];
  for (const z of zs) for (const x_ of xs) { // 河边的格子跟着河弯，水线才顺
    const x = x_ + (streamX(z) + 3.5) * smooth(23, 9, abs(x_ + 3.5)), s = abs(x - streamX(z)); let o = 1 - .4 * smooth(-41, -49, x) * smooth(64, 50, abs(z)); for (const t of TREES) o *= 1 - .3 * (1 - smooth(.3, 2.2, hypot(x - t.x, z - t.z)));
    p.push(x, land(x, z), z); c.push(abs(z) < 60 && x < 62 ? trodden(x, z) : 0, 1 - smooth(5, 12.5, s + (fbm(x * .3, z * .3) - .5) * 4), o);
  }
  const n = xs.length; for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
export function stream() {
  const p = [], ix = []; steps(-240, 240, 96).forEach((z, i) => { const x = streamX(z); p.push(x - 7, WATER, z, x + 7, WATER, z); if (i) { const a = i * 2; ix.push(a - 2, a, a - 1, a - 1, a, a + 1); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// 一块石头：球面上推推拉拉，削出几个平面；法线照位置平均，不露三角
const balls = new Map();
function ball(kind, detail) {
  const key = kind + ':' + detail; if (balls.has(key)) return balls.get(key);
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), cuts = Array.from({ length: 7 }, (_, i) => new T.Vector3(cos(i * 2.4 + kind), sin(i * 1.7 + kind * 3) * .8, sin(i * 2.4 + kind)).normalize());
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let k = 1 + (fbm(v.x * 1.6 + kind * 7, v.y * 1.6 + v.z * 1.9 + 5) - .5) * .5; for (const [j, c] of cuts.entries()) { const d = v.dot(c) * k, lim = .74 + .05 * (j % 4); if (d > lim) k *= lim / d; } p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals(); const sum = new Map(), at = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(3)).join(); for (let i = 0; i < p.count; i++) { const k = at(i); if (!sum.has(k)) sum.set(k, new T.Vector3()); sum.get(k).add(v.fromBufferAttribute(n, i)); } for (let i = 0; i < p.count; i++) { v.copy(sum.get(at(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  balls.set(key, g); return g;
}
const boulder = (b, x, y, z, sx, sy, sz, color, seed, detail = 2) => b.put(ball(seed % 5, detail), color, place(x, y, z, seed, 0, 0, [sx, sy, sz]), { shade: (u, v) => .7 + .3 * smooth(-.5, .5, v) });

export function stones(b, low) { // 过河的踏脚石、滚石、河滩的大卵石、水瓮和土坯
  reseed(433); const sx = streamX(FORD.z), n = 14;
b.put(sheet((u, v) => { const x = (u - .5) * 2, z = (v - .5) * 2, X = x * (FORD.reach + 1.4), w = FORD.half + .45 + .45 * noise(X * .8 + 9, z > 0 ? 3 : 7), e = Math.max(smooth(.62, 1, abs(z)), smooth(.86, 1, abs(x))); return [X, -.06 - .95 * e + (noise(X * 2.3, z * 4 + 20) - .5) * .07, z * (w + .7 * e)]; }, low ? 20 : 34, low ? 8 : 14, [FORD.reach * 2, 4]), 0x7d6d58, place(sx, FORD.top, FORD.z), { keepUv: true }); // 石头之间填的砂石
  for (let i = 0; i < n; i++) for (const s of [-1, 0, 1]) { const x = sx - FORD.reach + .25 + (i + (s ? .5 : 0)) * (FORD.reach * 2 / n); boulder(b, x, FORD.top - .14, FORD.z + s * .92 + span(-.08, .08), span(.46, .56), .17, span(.46, .56), [0x9c8d78, 0x8a7a66, 0xa89a84][i % 3], i + s + 3, 1); }
  for (let i = 0; i < (low ? 26 : 48); i++) { const x = sx - FORD.reach - 1 + rnd() * (FORD.reach * 2 + 2), s = rnd() < .5 ? -1 : 1, r = span(.16, .4); boulder(b, x, FORD.top - .32, FORD.z + s * (FORD.half + .75 + rnd() * .7), r * 1.3, r * .8, r, 0x81725f, i, 1); }
  for (const [i, r] of ROCKS.entries()) { boulder(b, r.x, land(r.x, r.z) + r.r * .3, r.z, r.r, r.r * .85, r.r * .95, 0xc2a57f, i + 11, low ? 2 : 3); for (let k = 0; k < 7; k++) { const a = k * 2.4 + i, d = r.r * span(1.05, 1.6), q = span(.07, .2); boulder(b, r.x + cos(a) * d, land(r.x, r.z) + q * .2, r.z + sin(a) * d, q * 1.2, q, q, 0xb89a74, k, 1); } }
  for (let i = 0; i < (low ? 40 : 90); i++) { const z = span(-58, 58), s = rnd() < .5 ? -1 : 1, x = streamX(z) + s * span(3.6, 6.5), r = span(.12, .42); if (abs(z - FORD.z) > 5) boulder(b, x, ground(x, z) + r * .15, z, r * 1.35, r * .7, r, [0x8b7d6b, 0x9a8a74, 0x786b5c][i % 3], i, r > .3 && !low ? 2 : 1); }
  const jar = (x, z, s) => b.put(round([[0, 0], [.17, 0], [.2, .04], [.3, .3], [.34, .52], [.29, .72], [.19, .82], [.18, .88], [.225, .93], [.2, .94], [.15, .88], [.14, .7]], low ? 14 : 22), 0xa67d5e, place(x, -.02, z, 0, 0, 0, s), { shade: (u, v) => .62 + .38 * min(1, v * 1.6) }); jar(JARS.x + .35, JARS.z + .4, 1); jar(JARS.x + .5, JARS.z - .35, .82);
  for (let j = 0; j < 4; j++) for (let i = 0; i < (j > 2 ? 2 : 4); i++) b.put(bx(.32, .105, .17, .015), 0xb0916a, place(JARS.x - .45 + (j % 2) * .06, .05 + j * .11, JARS.z - .5 + i * .21 + (j % 2) * .06, (rnd() - .5) * .14));
}
export function pebble() { const g = new T.OctahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .8 + .4 * noise(p.getX(i) * 3 + 9, p.getZ(i) * 3 + p.getY(i) * 5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .6, p.getZ(i) * k); } g.computeVertexNormals(); g.setAttribute('color', new T.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g; }

// ---------- 草木 ----------
const cards = () => ({ p: [], n: [], u: [], c: [], i: [] });
function sewn(q) { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) g.setAttribute(k, new T.Float32BufferAttribute(q[a], s)); g.setIndex(q.i); g.computeBoundingSphere(); return g; }
// 白杨：高、直、枝条往上收；秋天的叶子黄绿相间。kind 不同，枝叶不同
export function poplar(low, kind) {
  const b = new Batch(), H = 11.6, r0 = .23, at = (t) => [sin(t * 2.3 + kind) * .16 * t, t * H, cos(t * 1.9 + kind * 2) * .14 * t], q = cards(); reseed(64 + kind * 97);
  const limb = (a, d, ra, rb, seg) => { const A = new T.Vector3(...a), D = new T.Vector3(...d).sub(A), l = D.length(); b.put(stack([[0, ra], [l, rb]], seg), 0xb9ab93, new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize()), new T.Vector3(1, 1, 1))); };
  const n = low ? 5 : 8; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; limb(at(t), at(u), r0 * (1.25 - t) * (i ? 1 : 1.2), r0 * (1.25 - u), low ? 6 : 8); }
  const m = low ? 15 : 34, per = low ? 5 : 8; for (let i = 0; i < m; i++) {
    const t = .27 + .68 * (i + .5 * rnd()) / m, a = i * 2.39996 + kind, len = (1.95 - 1.35 * t) * span(.75, 1.15) * (.6 + 1.3 * min(1, (t - .1) * 2)), s = at(t), e = [s[0] + cos(a) * len * .62, s[1] + len * 1.22, s[2] + sin(a) * len * .62]; if (!low || i % 2) limb(s, e, .05 * (1.3 - t), .012, 4);
    for (let k = 0; k < per; k++) { // 一簇簇的叶：卡片朝四面，法线从树心往外
      const v = .22 + .86 * (k + rnd()) / per, c = s.map((w, j) => w + (e[j] - w) * v + (rnd() - .5) * .42), z = span(.42, .72) * (low ? 1.5 : 1.05), th = rnd() * PI, ph = (rnd() - .5) * 1.3, X = [cos(th) * z, sin(ph) * z * .4, sin(th) * z], Y = [-sin(th) * sin(ph) * z, cos(ph) * z, cos(th) * sin(ph) * z], o = new T.Vector3(c[0] * 1.5, .5 + (rnd() - .5) * .5, c[2] * 1.5).normalize(), base = q.p.length / 3, dep = .55 + .45 * min(1, hypot(c[0], c[2]) / 1.1), w = rnd(), tone = w < .5 ? [1, 1, 1] : w < .8 ? [1.22, 1.02, .62] : [.82, .95, .9], cell = rnd() < .5 ? 0 : .5;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.p.push(...c.map((g, j) => g + X[j] * x + Y[j] * y)); q.n.push(o.x, o.y, o.z); q.u.push(cell + (x + 1) / 4, (y + 1) / 2); q.c.push(...tone.map((g) => g * dep)); } q.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return { bark: b.build(), leaf: sewn(q) };
}
export function bush(low) { // 红柳、骆驼刺：贴地的一丛
  const q = cards(); reseed(5); for (let i = 0; i < (low ? 6 : 11); i++) { const a = i * 2.4, r = .12 + .22 * rnd(), z = span(.26, .44), x = cos(a) * r, w = sin(a) * r, th = a + 1.2, b = q.p.length / 3; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { q.p.push(x + cos(th) * z * s + x * t * .7, z * 1.5 * t - .05, w + sin(th) * z * s + w * t * .7); q.n.push(x * 1.2, .8, w * 1.2); q.u.push((i % 2) * .5 + (s + 1) / 4, t); q.c.push(...Array(3).fill(.68 + .32 * t)); } q.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return sewn(q);
}
