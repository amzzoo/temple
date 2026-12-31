// 静山寺 · 唐招提寺的地、松、萩、六块踏石、石台（#777）。松、萩、秋天的阔叶树、两样石头的位置都是设计；回廊的前院空着，只有扫过的砂。
import * as T from '../vendor/three.module.min.js';
import { KONDO, KODO, CHUMON, NANDAIMON, CORRIDOR, PAGODA, KURA, KAIDAN, SIX, SEAT, YARD, ROAD, PINES, HAGI } from '../shared/toshodaiji.js';

import { Batch, sheet, place, noise, fbm, smooth, rnd, span, reseed } from './foguang-kit.js';

const PI = Math.PI, { abs, max, min, sin, cos, hypot } = Math;
const houses = [[0, 0, KONDO.px, KONDO.pz + KONDO.n * KONDO.tread], [0, KODO.z, KODO.hw + KODO.side, KODO.hd + KODO.out + 1.5], [0, CHUMON.z, CHUMON.hw + 1, CHUMON.hd + 2.6], [0, NANDAIMON.z, NANDAIMON.hw + 1, NANDAIMON.hd + 2.6], [PAGODA.x, PAGODA.z, PAGODA.half, PAGODA.half], [KAIDAN.x, KAIDAN.z, KAIDAN.half, KAIDAN.half], ...KURA.map((k) => [k.x, k.z, k.hx, k.hz])];
const E = 3.4, inside = (x, z) => x > YARD.x0 - E && x < YARD.x1 + E && z > YARD.z0 - E && z < NANDAIMON.z + 1;
export function land(x, z) { // 寺里平；外面稍有起伏，往东慢慢抬
  const out = max(YARD.x0 - 6 - x, x - YARD.x1 - 6, YARD.z0 - 6 - z, z - ROAD.z1 - 4, 0), n = fbm(x * .025 + 31, z * .025 + 12); return out > 0 ? smooth(0, 60, out) * ((n - .45) * 6 + 9 * smooth(60, 200, x)) : 0;
}
export async function terrain(low, pause = () => {}) {
  const line = (lo, hi, a, b, fine) => { const o = [a]; for (let v = a; v < b;) { v += v < lo ? min(lo - v, 3 + (lo - v) * .2) : v < hi ? fine : 3 + (v - hi) * .2; o.push(min(b, v)); } return o; }, xs = line(-84, 104, -300, 300, low ? 12 : 8), zs = line(-72, 118, -300, 300, low ? 12 : 8), nx = xs.length - 1, nz = zs.length - 1;
  const g = sheet((u, v) => { const x = xs[Math.round(u * nx)], z = zs[Math.round(v * nz)]; return [x, land(x, z), z]; }, nx, nz), p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(p.count * 3), a = new T.Color(), b = new T.Color(); await pause();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), far = hypot(max(0, abs(x - 9) - 92), max(0, abs(z - 14) - 84)); uv.setXY(i, x, z); a.setHex(0x948461).lerp(b.setHex(0x8f8a52), .75 * smooth(4, 40, far) * smooth(.35, .6, noise(x * .035 + 9, z * .035))).lerp(b.setHex(0x6d7046), .7 * smooth(60, 160, far)); c.set([a.r, a.g, a.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}

// 地上的一张图（0.37 米一格）：红 踩出来的土路，绿 松针，蓝 落叶，透明度 墙脚、台脚的杂草。细的边在着色器里打碎
export const PLOT = [-84, -72, 188, 190];
const LEAFY = [[-86, 44, 1.3], [-88, 12, 1.1], [-87, -30, 1.3], [105, 44, 1.2], [106, -10, 1.35], [105, -44, 1.15], [-30, -76, 1.25], [14, -77, 1.4], [52, -76, 1.2], [80, -77, 1.1], [-62, -77, 1.15], [-48, 100, 1.1], [74, 101, 1.2]]; // 墙外的阔叶树
const TRODDEN = [ // 从哪里走到哪里：[宽, 踩得多重, 点…]
  [1.9, 1, [0, -12], [.6, -22], [0, -36]], [1.1, .85, [1, -19], [14, -16.5], [27, -13], [39.8, -6], [42, 6], [44.5, 22], [48, 31], [55, 32.5]], [1, .8, [27, -13], [46, -14.5], [64, -12], [78, -8.5]], [.9, .75, [64, -12], [72, -17], [78, -21.8]], [.9, .7, [6, -34.6], [17, -33.4], [24, -26], [30, -13.5]],
  [1.1, .85, [-1, -20], [-15, -16], [-29, -10], [-40.5, -2], [-46, 3.5], [-54.6, 5]], [.9, .75, [-6, -34.8], [-17, -34], [-22.4, -38], [-24.6, -43.6]], [.8, .55, [-22, -36.6], [-33, -26], [-40, -12], [-42, -3]],
  [1, .7, [-46, 3.5], [-41, 22], [-41.5, 44], [-36, 58], [-14, 66], [-2, 74]], [1, .7, [44.5, 22], [41.5, 40], [39, 57], [17, 66], [2, 74]], [.8, .5, [-55, 10.8], [-52, 17], [-42, 24]],
];
export function groundMap(low) {
  const n = low ? 256 : 512, d = new Uint8Array(n * n * 4), [X, Z, W, D] = PLOT, stamp = (k, x0, x1, z0, z1, f) => { const i0 = max(1, Math.floor((x0 - X) / W * n)), i1 = min(n - 2, Math.ceil((x1 - X) / W * n)), j0 = max(1, Math.floor((z0 - Z) / D * n)), j1 = min(n - 2, Math.ceil((z1 - Z) / D * n)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = f(X + (i + .5) / n * W, Z + (j + .5) / n * D) * 255, o = (j * n + i) * 4 + k; if (v > d[o]) d[o] = min(255, v); } };
  const bend = (p) => p.length < 3 ? p : p.slice(1).flatMap((b, i) => { const a = p[i], o = p[i - 1] || a, e = p[i + 2] || b; return [0, 1, 2, 3, 4].map((k) => { const t = k / 5; return [0, 1].map((j) => .5 * (2 * a[j] + (b[j] - o[j]) * t + (2 * o[j] - 5 * a[j] + 4 * b[j] - e[j]) * t * t + (3 * a[j] - o[j] - 3 * b[j] + e[j]) * t ** 3)); }); }).concat([p.at(-1)]); // 拐弯处走圆
  for (const [w, much, ...l] of TRODDEN) for (let i = 1, p = bend(l); i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], ux = b[0] - a[0], uz = b[1] - a[1], l = ux * ux + uz * uz, r = w * 2.1; stamp(0, min(a[0], b[0]) - r, max(a[0], b[0]) + r, min(a[1], b[1]) - r, max(a[1], b[1]) + r, (x, z) => { const t = max(0, min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / l)), q = hypot(x - a[0] - ux * t, z - a[1] - uz * t); return much * smooth(r, w * .35, q); }); }
  for (const { x, z, s } of PINES) { const r = 5.2 * s; stamp(1, x - r, x + r, z - r, z + r, (a, b) => smooth(r, r * .1, hypot(a - x, b - z))); }
  for (const [x, z, s] of LEAFY) { const cx = max(YARD.x0 + 1, min(YARD.x1 - 1, x)), cz = z > 90 ? 89 : max(YARD.z0 + 1, z), r = 8.5 * s; stamp(2, cx - r, cx + r, cz - r, cz + r, (a, b) => .85 * smooth(r, 0, hypot(a - cx, b - cz)) ** 1.4); }
  for (const h of HAGI) stamp(2, h.x - h.hx - 1.2, h.x + h.hx + 1.2, h.z - h.hz - 1.2, h.z + h.hz + 1.2, (a, b) => .22 * smooth(1.6, .7, hypot((a - h.x) / h.hx, (b - h.z) / h.hz)));
  const foot = (x0, x1, z0, z1, r) => stamp(3, x0 - r, x1 + r, z0 - r, z1 + r, (a, b) => { const q = hypot(max(0, x0 - a, a - x1), max(0, z0 - b, b - z1)); return smooth(r, .2, q); }), e = .7, Y = YARD, w = Y.wall; // 台脚、墙脚
  foot(-KODO.hw - KODO.side, KODO.hw + KODO.side, KODO.z - KODO.hd - KODO.out, KODO.z + KODO.hd + KODO.out, 1.1); foot(PAGODA.x - PAGODA.half, PAGODA.x + PAGODA.half, PAGODA.z - PAGODA.half, PAGODA.z + PAGODA.half, 1); foot(KAIDAN.x - KAIDAN.half, KAIDAN.x + KAIDAN.half, KAIDAN.z - KAIDAN.half, KAIDAN.z + KAIDAN.half, 1.1); for (const k of KURA) foot(k.x - k.hx - .6, k.x + k.hx + .6, k.z - k.hz - .6, k.z + k.hz + .6, 1.2); foot(SEAT.x - SEAT.hx, SEAT.x + SEAT.hx, SEAT.z - SEAT.hz, SEAT.z + SEAT.hz, .8);
  for (const s of [-1, 1]) { const c = CORRIDOR, o = c.aisle + c.out, side = (a, b) => [min(s * a, s * b), max(s * a, s * b)]; foot(...side(c.x + o - .1, c.x + o), c.z0 - o, c.z1 + o, 1.5); foot(...side(CHUMON.hw, c.x + o), c.z1 + o - .1, c.z1 + o, 1.4); foot(...side(KONDO.px + 1, c.x + o), c.z0 - o, c.z0 - o + .1, 1.4); foot(...side(NANDAIMON.hw + 1, 90), NANDAIMON.z - e - .1, NANDAIMON.z - e, 2.4); }
  foot(Y.x0 - w + e, Y.x0 - w + e + .1, Y.z0 - w, 95, 2.4); foot(Y.x1 + w - e - .1, Y.x1 + w - e, Y.z0 - w, 95, 2.4); foot(Y.x0 - w, Y.x1 + w, Y.z0 - w + e, Y.z0 - w + e + .1, 2.4);
  const t = new T.DataTexture(d, n, n); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// 不说明的两样：中门前六块踏石——五块磨凹了、不平，第六块平整；讲堂西边一块石台，朝西，能上去坐
export function stones(b, low) {
  reseed(753); SIX.forEach((s, i) => { const last = i === 5, tilt = last ? 0 : (noise(i * 2.7, 4) - .5) * .10, edge = 14, r = (a) => (last ? 1 : .93 + .13 * noise(cos(a) * 2 + i * 5, sin(a) * 2 + 7));
    const top = (u, v) => { const a = u * PI * 2, q = v, e = (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** -.2, x = cos(a) * e * q * s.hw * r(a), z = sin(a) * e * q * s.hd * r(a); return [x, (last ? .10 : .095 - .055 * (1 - q * q) * (.6 + .6 * noise(x * 2 + i * 3, z * 2)) + tilt * x * .5 + .018 * noise(x * 5 + i, z * 5)) - .03 * smooth(.9, 1, q), z]; };
    b.stone.put(sheet((u, v) => top(u, v), edge * 2, low ? 3 : 5), last ? 0xc3b89f : 0xa89c85, place(0, 0, s.z)); b.stone.put(sheet((u, v) => { const [x, y, z] = top(u, 1); return [x * (1 + .01 * v), y * (1 - v) - .1 * v, z * (1 + .01 * v)]; }, edge * 2, 1, [1, 1], [0, 0, 0]), 0x9c907a, place(0, 0, s.z)); });
  // 石台：整块的石头，边磨圆了，坐的地方微微凹下去；东边一级
  const q = SEAT, slabOf = (hx, hz, h, x, z, seed, c, hollow) => { const seg = low ? 24 : 44, rows = [[0, h], [.55, h], [.86, h], [.955, h - .012], [.992, h - .05], [1.0, h - .11], [.965, h - .17], [.955, h * .3], [.985, -.08]], form = (r0, r1) => sheet((u, v) => { const f = r0 + (r1 - r0) * v, i = min(rows.length - 2, Math.floor(f)), t = f - i, k = rows[i][0] * (1 - t) + rows[i + 1][0] * t, y = rows[i][1] * (1 - t) + rows[i + 1][1] * t, a = u * PI * 2, e = (abs(cos(a)) ** 7 + abs(sin(a)) ** 7) ** (-1 / 7), w = 1 + (.035 * noise(cos(a) * 3 + seed, sin(a) * 3 + 5) - .02) * k, X = cos(a) * e * hx * k * w, Z_ = sin(a) * e * hz * k * w; return [X, y - (k < .9 ? hollow * (1 - (k / .9) ** 2) : 0) + .012 * noise(X * 2.3 + seed, Z_ * 2.3 + 9) - .006, Z_]; }, seg, r1 - r0, [1, 1], r0 ? [0, 0, 0] : [0, 1, 0]);
    const skin = form(3, rows.length - 1), p = skin.attributes.position, m = skin.attributes.normal; let out = 0; for (let i = 0; i < p.count; i++) out += p.getX(i) * m.getX(i) + p.getZ(i) * m.getZ(i); if (out < 0) { const f = skin.index; for (let i = 0; i < f.count; i += 3) { const a = f.getX(i); f.setX(i, f.getX(i + 1)); f.setX(i + 1, a); } for (let i = 0; i < m.array.length; i++) m.array[i] *= -1; } b.stone.put(form(0, 3), c, place(x, 0, z), { wobble: 0 }); b.stone.put(skin, c, place(x, 0, z), { wobble: 0, shade: (_x, y) => .74 + .26 * smooth(0, h, y) }); };
  slabOf(q.hx, q.hz, q.h, q.x, q.z, 3, 0xafa48d, .012); slabOf(q.step / 2 + .02, .72, q.h / 2, q.x + q.hx + q.step / 2, q.z, 11, 0xa2967f, 0);
}

// ---------- 草木 ----------
const leaves = () => ({ p: [], n: [], u: [], c: [] }), done = (l) => { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(l.p, 3)); g.setAttribute('normal', f(l.n, 3)); g.setAttribute('uv', f(l.u, 2)); g.setAttribute('color', f(l.c, 3)); return g; };
function card(l, m, w, h, cell, [r, g, b], mid, k0 = .7) { // 法线照一团叶子的圆
  const U = (cell & 1) / 2, V = (cell >> 1) / 2, v = new T.Vector3(), o = new T.Vector3(); for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((i - .5) * w, (j - .5) * h, 0).applyMatrix4(m); o.copy(v).sub(mid).normalize(); o.y += .45; o.normalize(); l.p.push(v.x, v.y, v.z); l.n.push(o.x, o.y, o.z); l.u.push(U + .004 + i * .492, V + .004 + j * .492); const k = k0 + (1.16 - k0) * j; l.c.push(r * k, g * k, b * k); }
}
function tube(b, line, radius, seg, color) {
  const n = line.length - 1, g = sheet((u, v) => { const i = Math.round(v * n), a = u * PI * 2, r = radius(v) * (1 + .07 * sin(a * 3 + v * 11)), P = line[i], q = line[min(n, i + 1)], o = line[max(0, i - 1)], t = new T.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(), s = new T.Vector3(1, 0, .01).cross(t).normalize(), w = t.clone().cross(s); return [P[0] + (s.x * cos(a) + w.x * sin(a)) * r, P[1] + (s.y * cos(a) + w.y * sin(a)) * r, P[2] + (s.z * cos(a) + w.z * sin(a)) * r]; }, seg, n, [1.4, 6], [0, 0, 0]), p = g.attributes.position, m = g.attributes.normal, q = g.index; let k = 0;
  for (let i = 0; i < p.count; i++) { const o = line[Math.floor(i / (seg + 1))]; k += (p.getX(i) - o[0]) * m.getX(i) + (p.getY(i) - o[1]) * m.getY(i) + (p.getZ(i) - o[2]) * m.getZ(i); } if (k < 0) { for (let i = 0; i < q.count; i += 3) { const a = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, a); } for (let i = 0; i < m.array.length; i++) m.array[i] *= -1; } b.put(g, color, null, { keepUv: true, wobble: 0 }); g.dispose();
}
export function pine(low) { // 赤松：干弯，枝平着伸，一层层的冠
  reseed(41); const b = new Batch(), l = leaves(), H = 9.6, k0 = low ? 7 : 12, at = (t) => [sin(t * 3.4) * .95 * t ** .7, H * t - .2, sin(t * 2.3 + 1.1) * .7 * t - .1], pads = [[0, 1.02, 0, 2.0]]; tube(b, Array.from({ length: k0 + 1 }, (_, i) => at(i / k0)), (v) => .34 * (1 - .74 * v) + .14 * Math.exp(-v * 20), low ? 7 : 11, 0x8a5b40);
  for (let i = 0; i < 9; i++) { const t = .46 + i * .058, a = i * 2.4 + .7, q = 3.3 - 2.1 * (t - .46) + .5 * noise(i, 3), [x, y, z] = at(t), end = [x + cos(a) * q, y + .5 + .3 * noise(i, 9), z + sin(a) * q]; tube(b, [0, .25, .5, .75, 1].map((s) => [x + (end[0] - x) * s, y + (end[1] - y) * s + .28 * sin(s * 6), z + (end[2] - z) * s + .2 * sin(s * 4)]), (v) => .115 * (1 - .75 * v), low ? 4 : 6, 0x7a553f); pads.push([end[0] - .3 * cos(a), end[1] / H + .02, end[2] - .3 * sin(a), 1.75 - .3 * (t - .46)]); if (i % 2) pads.push([x + (end[0] - x) * .55, end[1] / H + .035, z + (end[2] - z) * .55, 1.35]); }
  for (const [x, t, z, r] of pads) { const mid = new T.Vector3(x, t * H - .7, z), n = low ? 8 : 15; for (let i = 0; i < n; i++) { const a = i * 2.39996, q = r * Math.sqrt((i + .4) / n) * .78, tone = .78 + .4 * rnd(), s = 1.25 + .5 * rnd(); card(l, place(x + cos(a) * q, t * H + .22 * (1 - q / r) + span(-.12, .1), z + sin(a) * q, a + 1.2, -.95 + span(-.4, .4), span(-.4, .4)), s * 1.15, s, 0, [.150 * tone, .185 * tone, .078 * tone], mid); } }
  return { trunk: b.build(), leaf: done(l) };
}
export function broad(low) { // 秋天的阔叶树：半黄半红
  reseed(57); const b = new Batch(), l = leaves(), H = 6.4, at = (t) => [sin(t * 2.6) * .4 * t, H * t - .2, cos(t * 2) * .3 * t]; tube(b, [0, .15, .3, .5, .7, 1].map(at), (v) => .24 * (1 - .8 * v) + .1 * Math.exp(-v * 18), low ? 6 : 9, 0x6d5d4b); const lobes = [];
  for (let i = 0; i < 7; i++) { const t = .42 + i * .075, a = i * 2.4, q = 2.1 - i * .12, [x, y, z] = at(t), e = [x + cos(a) * q, y + 1.3, z + sin(a) * q]; tube(b, [0, .5, 1].map((s) => [x + (e[0] - x) * s, y + (e[1] - y) * s ** .8, z + (e[2] - z) * s]), (v) => .08 * (1 - .7 * v), 4, 0x6a5a49); lobes.push([...e, 1.45]); } lobes.push([...at(1.05), 1.5]);
  for (const [x, y, z, r] of lobes) { const mid = new T.Vector3(x, y - .3, z), n = low ? 9 : 17; for (let i = 0; i < n; i++) { const a = i * 2.4, v = 1 - 2 * (i + .5) / n, q = r * Math.sqrt(1 - v * v) * .8, k = .8 + .4 * rnd(), s = 1.0 + .5 * rnd(); card(l, place(x + cos(a) * q, y + v * r * .72, z + sin(a) * q, span(0, 6.3), span(-.8, .5), span(-1, 1)), s, s, 2, [k, k, k], mid); } } return { trunk: b.build(), leaf: done(l) };
}
export function hagi(low) { reseed(63); const l = leaves(), n = low ? 5 : 9, mid = new T.Vector3(0, .2, 0); for (let i = 0; i < n; i++) { const a = i / n * PI + .2, t = .85 + .3 * rnd(); card(l, place(cos(a * 2.3) * .16, .60, sin(a * 2.3) * .16, a, span(-.12, .12), 0), 1.9, 1.35, 3, [.90 * t, .84 * t, .40 * t], mid, .6); } return done(l); }
export function tuft() { const l = leaves(), mid = new T.Vector3(0, -.6, 0); for (let i = 0; i < 3; i++) card(l, place(0, .10, 0, i * PI / 3), .42, .34, 3, [.60, .54, .27], mid, .75); return done(l); }
export function farTree() { const l = leaves(), mid = new T.Vector3(0, 1.5, 0); for (let i = 0; i < 2; i++) card(l, place(0, 4.6, 0, i * PI / 2), 8.4, 9.6, 1, [1, 1, 1], mid, .8); return done(l); }

const under = (x, z) => houses.some(([a, b, w, d]) => abs(x - a) < w + .6 && abs(z - b) < d + .6), court = (x, z) => abs(x) < CORRIDOR.x + 5 && z > -13 && z < CORRIDOR.z1 + 5;
export function* plants(low, cloud, ground) {
  reseed(20); const out = { pine: PINES.map((p) => [p.x, 0, p.z, p.s]), broad: [], hagi: [], tuft: [], far: [] };
  for (const [x, z, s] of [[-26, 104, 1.1], [31, 106, 1.2], [-52, 110, 1], [60, 109, 1.15], [18, 120, .95], [-16, 123, 1.05]]) out.pine.push([x, land(x, z), z, s]); // 南大门外
  for (const h of HAGI) { const n = low ? 6 : 13; for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / n) * .84; out.hagi.push([h.x + cos(a) * q * max(.05, h.hx - 1.35), 0, h.z + sin(a) * q * max(.05, h.hz - 1.35), .85 + .4 * rnd()]); } } yield;
  for (const [x, z, s] of LEAFY) out.broad.push([x, land(x, z), z, s]);
  // 草丛：照着色器里草的疏密长；另一半长在墙脚、台脚；踩出来的路上没有
  const at = (t, u, v, k = 0) => t.image.data[((((Math.floor(v * t.image.height) % t.image.height) + t.image.height) % t.image.height) * t.image.width + ((Math.floor(u * t.image.width) % t.image.width) + t.image.width) % t.image.width) * 4 + k] / 255, thick = (x, z) => at(cloud, x * .045, z * .045) * .55 + at(cloud, x * .33, z * .33) * .45, mark = (x, z, k) => at(ground, (x - PLOT[0]) / PLOT[2], (z - PLOT[1]) / PLOT[3], k), most = low ? 170 : 420; let field = 0, foot = 0;
  for (let i = 0; i < 9000 && (field < most || foot < most); i++) { const x = span(-80, 100), z = span(-68, 93), s = rnd(); if (under(x, z) || court(x, z) && abs(x) < 37.3 && z < 54.3 || abs(x) < 6 && z > 50 || mark(x, z, 0) > .25) continue; const w = mark(x, z, 3); if (w > .45 && foot < most) { foot++; out.tuft.push([x, 0, z, 1.0 + 1.2 * s]); } else if (w <= .45 && field < most && thick(x, z) > .47 + .12 * s) { field++; out.tuft.push([x, 0, z, .7 + .8 * s]); } } yield;
  for (let i = 0; i < (low ? 260 : 620); i++) { const a = i * 2.39996, q = 128 + 150 * Math.sqrt(rnd()), x = 9 + cos(a) * q * 1.05, z = 12 + sin(a) * q; if (inside(x, z) || abs(x) < 16 && z > 90 || noise(x * .02 + 7, z * .02) < .42 - .0018 * abs(x)) continue; out.far.push([x, land(x, z) - .2, z, .75 + .55 * rnd()]); } return out;
}

