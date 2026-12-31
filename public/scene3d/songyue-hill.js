// 静山寺 · 嵩岳寺的山坡、溪、石、草木（#763）。向北升约一成、两旁慢慢高起来照高程取样；柏和榆照碑（说的是辅山）；其余的山形、树的位置是设计。
import * as T from '../vendor/three.module.min.js';
import { land as slope, pathX, FLIGHTS, HALLS, POOL, TAN, XIAOYAO, SPRING, STREAM, STONES, CYPRESS, ELMS, FUSHAN, ZEN, SUI, toStream, toLocal, buildSongyue } from '../shared/songyue.js';
import { walkable } from '../shared/room.js';
import { Batch, sheet, place, fbm, noise, smooth, rnd, span, reseed } from './foguang-kit.js';

const PI = Math.PI, HALFPI = PI / 2, MAP = buildSongyue();
// 走得到的地方照共享地图；外面接上山：北面高，两旁是低岭，南面往下开阔，远处一座辅山
export function land(x, z) {
  let h = slope(x, z); const a = Math.abs(x), n = fbm(x * .03 + 40, z * .03 + 17), side = smooth(44, 120, a) * (1 - smooth(60, 150, z) * .75), up = smooth(-58, -190, z);
  if (a > 40 || z < -56 || z > 78) h += side * (15 + 12 * n) + up * (17 + 22 * n) + (n - .5) * 9 * Math.max(smooth(44, 80, a), smooth(-60, -90, z), smooth(80, 120, z));
  if (z > 90) { const f = Math.exp(-((x - FUSHAN.x) ** 2 + (z - FUSHAN.z) ** 2) / 2700); h += (FUSHAN.y - h) * f + (n - .5) * 8 * (1 - f) * f; }
  const s = toStream(x, z); if (s < 3.6) h -= 1.15 * smooth(3.4, .8, s);
  const p = Math.hypot((x - TAN.x) / TAN.rx, (z - TAN.z) / TAN.rz); if (p < 1.12) h -= Math.max(0, h - TAN.water + .45) * smooth(1.10, .86, p);
  return h;
}
const under = (x, z) => HALLS.some((o) => { const [u, v] = toLocal(o, x, z); return Math.abs(u) < o.hw + o.out - .4 && Math.abs(v) < o.hd + o.out - .4; });
const steps = (x, z) => FLIGHTS.some((f) => z > f.z0 + .9 && z < f.z1 - .5 && Math.abs(x - pathX(z)) < (f.z0 > 0 ? 1.2 : 1.9)); // 石阶底下的地低一点，每一级都露出来
export async function terrain(low, pause = () => {}) {
  const line = (lo, hi, a, b, fine) => { const o = [a]; for (let v = a; v < b;) { v += v < lo ? Math.min(lo - v, 2 + (lo - v) * .16) : v < hi ? fine : 2 + (v - hi) * .16; o.push(Math.min(b, v)); } return o; };
  const xs = line(-48, 52, -260, 260, low ? 1.5 : 1.2), zs = line(-60, 78, -260, 260, low ? 1.5 : 1.2), nx = xs.length - 1, nz = zs.length - 1, high = [];
  for (const [j, z] of zs.entries()) { for (const x of xs) high.push(land(x, z) - (under(x, z) ? .5 : steps(x, z) ? .16 : .03)); if (j % 8 === 0) await pause(); }
  const g = sheet((u, v) => { const i = Math.round(u * nx), j = Math.round(v * nz); return [xs[i], high[j * (nx + 1) + i], zs[j]]; }, nx, nz), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, c = new Float32Array(p.count * 3), a = new T.Color(), b = new T.Color(); await pause();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); uv.setXY(i, x, z); const way = z > 14 && z < 80 ? Math.abs(x - pathX(z)) : 99, near = Math.max(smooth(3.4, 1, way), smooth(17, 8, Math.hypot(x, z)) * .8, Math.abs(x) < 4 && z < -26 && z > -38 ? .6 : 0);
    a.setHex(0x74694b).lerp(b.setHex(0x565a3a), smooth(.36, .62, fbm(x * .06 + 30, z * .06 + 30))).lerp(b.setHex(0x9a835a), near * .75).lerp(b.setHex(0x7d7260), smooth(.80, .55, n.getY(i)) * .8).lerp(b.setHex(0x4c5239), smooth(52, 100, Math.hypot(x, z)) * .7); c.set([a.r, a.g, a.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}

// ---------- 水：玉池、瀑布、溪、竹管口落下来的一线、泉。uv.x 在边上是 0、1（淡掉）；drop 是陡、水花多 ----------
export function waters() {
  const p = [], u = [], k = [], tri = (...v) => { for (const [x, y, z, s, t, d] of v) { p.push(x, y, z); u.push(s, t); k.push(d); } }, strip = (rows) => { for (let i = 1; i < rows.length; i++) { const [a, b] = rows[i - 1], [c, d] = rows[i]; tri(a, c, b); tri(b, c, d); } };
  const pond = (o, rx, rz, y, n) => { const at = (j, r, s) => { const a = j / n * PI * 2; return [o.x + Math.cos(a) * rx * r, y, o.z + Math.sin(a) * rz * r, s, Math.sin(a) * r * 6 + Math.cos(a) * r * 3, 0]; }; for (let i = 0; i < n; i++) { const [a, b, c, d] = [at(i, .82, .5), at(i + 1, .82, .5), at(i, 1.06, .99), at(i + 1, 1.06, .99)]; tri([o.x, y, o.z, .5, 0, 0], b, a); tri(a, b, c); tri(b, d, c); } };
  pond(POOL, POOL.r * .95, POOL.r * .95, POOL.water, 28); pond(TAN, TAN.rx, TAN.rz, TAN.water, 24); pond(SPRING, SPRING.r * .84, SPRING.r * .84, SPRING.y + .2, 14);
  const X = XIAOYAO, fall = [], jet = []; for (const z of [3.9, 4.5]) fall.push([[POOL.x - .6, POOL.water - .005, X.z + z, .08, z, .1], [POOL.x + .6, POOL.water - .005, X.z + z, .92, z, .1]]);
  for (let i = 0; i <= 12; i++) { const t = i / 12, w = .6 * (1 + .21 * t) * (.95 + .1 * noise(i * .9, 3)); fall.push([[POOL.x - w, POOL.water - 3 * t * t, X.z + 5.02 + .77 * t, 0, 4.5 + 3.2 * t * t, .15 + .85 * Math.min(1, t * 2.5)], [POOL.x + w, POOL.water - 3 * t * t, X.z + 5.02 + .77 * t, 1, 4.5 + 3.2 * t * t, .15 + .85 * Math.min(1, t * 2.5)]]); } strip(fall); // 池口的跌水：照 E7 的自由落体
  for (const q of [0, 1]) { jet.length = 0; for (let i = 0; i <= 8; i++) { const t = i / 8, x = X.x - 3.73 + .49 * t, y = 4.33 - .07 * t - 1.018 * t * t, z = X.z + .14 + .46 * t, w = .10; jet.push([[x - (q ? w * .7 : -w * .7), y, z - w * .7, .16, t * 2.4, .9], [x + (q ? w * .7 : -w * .7), y, z + w * .7, .84, t * 2.4, .9]]); } strip(jet); }
  const pts = new T.CatmullRomCurve3(STREAM.map(([x, z]) => new T.Vector3(x, 0, z))).getPoints(80), rows = []; let last = TAN.water - .03, l = 0;
  pts.forEach((q, i) => { const t = pts[Math.min(80, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), step = i ? q.distanceTo(pts[i - 1]) : 1, y = Math.min(last, land(q.x, q.z) + .34), w = .85 + .35 * noise(i * .3, 2), d = i ? Math.min(1, (last - y) / step * 1.7) : 0; l += step; last = y; rows.push([[q.x + t.z * w, y, q.z - t.x * w, 0, l, d], [q.x - t.z * w, y, q.z + t.x * w, 1, l, d]]); }); strip(rows);
  const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(p, 3)); g.setAttribute('uv', f(u, 2)); g.setAttribute('drop', f(k, 1)); return g;
}

// ---------- 石：瀑布的崖、池边、坡上的 ----------
const balls = new Map();
export function boulder(b, x, y, z, r, seed, [a, c, d] = [1.25, .8, 1], detail = 1, color = 0x8c8472) {
  if (!balls.has(detail)) balls.set(detail, new T.IcosahedronGeometry(1, detail)); const g = balls.get(detail).clone(), p = g.attributes.position, m = new Map(), v = new T.Vector3(), planes = Array.from({ length: 9 }, (_, i) => { const y = ((i * .618 + seed * .37) % 1) * 1.7 - .7, t = i * 2.4 + seed * 1.9, r = Math.sqrt(Math.max(0, 1 - y * y)); return [r * Math.cos(t), y, r * Math.sin(t), .56 + .26 * ((i * .43 + seed * .71) % 1)]; }); let k_ = 1;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = .74 + .5 * noise(v.x * 1.7 + seed * 3.1 + 9, v.y * 1.7 + v.z * 1.3 + seed) + (detail > 1 ? .22 * noise(v.x * 4 + seed + 9, v.z * 4 + v.y * 3 + 9) : 0), cut = Math.min(1.25, ...planes.map(([nx, ny, nz, dd]) => { const q = v.x * nx + v.y * ny + v.z * nz; return q > .05 ? dd / q : 9; }));  k_ = Math.min(k, cut); const h = v.y * k_ * c; p.setXYZ(i, v.x * k_ * a, Math.round(h * 7) / 7 * .35 + h * .65, v.z * k_ * d); } // 一层层横着的石理
  g.computeVertexNormals(); const n = g.attributes.normal, own = n.array.slice(), key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; for (let i = 0; i < p.count; i++) { const o = m.get(key(i)) || [0, 0, 0]; o[0] += n.getX(i); o[1] += n.getY(i); o[2] += n.getZ(i); m.set(key(i), o); } for (let i = 0; i < p.count; i++) { const o = m.get(key(i)), l = Math.hypot(...o) || 1; n.setXYZ(i, o[0] / l * .35 + own[i * 3] * .65, o[1] / l * .35 + own[i * 3 + 1] * .65, o[2] / l * .35 + own[i * 3 + 2] * .65); }
  b.put(g, color, place(x, y, z, seed * 1.7, 0, 0, r), { wobble: .14, shade: (_, h) => .72 + .34 * smooth(-.6, .5, h) }); g.dispose();
}
export function* rocks(low) {
  reseed(763); const b = new Batch(), D = low ? 1 : 2, X = XIAOYAO, at = (x, y, z, w, h, d, i, c = 0x857c69, k = 1) => boulder(b, X.x + x, X.y + y, X.z + z, 1, i, [w, h, d], k, c); // 石坎照 E7 的排法：上下两道，池口两旁留出水槽
  // 石坎：一层层横的石，竖着裂开，深浅不一；cz 是下沿，往上往里收
  const block = (u, v) => { const j = Math.floor(v), i = Math.floor(u + 3.7 * noise(j * 3.3, 5)); return noise(i * 1.73 + 11, j * 2.41 + 3); }, cliff = (cz, y0, y1, seed) => {
    const nx = low ? 44 : 76, ny = low ? 7 : 12, g = sheet((s, t) => { const x = -13.2 + s * 26.4, k = Math.min(1, t * 1.16), y = y0 + (y1 - y0) * k * (1 + .05 * noise(x * .9 + seed, 2)), end = smooth(11.4, 13.2, Math.abs(x)), gap = seed === 1 ? smooth(1.75, 1.1, Math.abs(x + 2.5)) : 0, out = (block(x * .62 + seed, y * 1.25) - .45) * 1.05 + (block(x * 1.7 + seed, y * 2.6) - .5) * .42 + (noise(x * 2.3, y * 3 + seed) - .5) * .22; return [X.x + x, X.y + y - end * (y1 - y0) * .5 - Math.max(0, t * 1.16 - 1) * 3, X.z + cz + (gap ? out * (1 - gap) - .72 * gap : out) * (1 - end * .6) - k * .45 - Math.max(0, t * 1.16 - 1) * 12 - end * 1.2]; }, nx, ny, [1, 1], [0, .4, 1]);
    const f = g.toNonIndexed(); f.computeVertexNormals(); b.put(f, 0x877e6b, null, { wobble: 0, shade: (x, y, z) => .62 + .5 * smooth(-.6, .7, z - X.z - cz + .45) }); g.dispose(); f.dispose(); };
  cliff(5.15, -.7, 2.78, 1); yield; cliff(-4.75, 2.3, 5.02, 2); yield; for (let i = 0; i < 15; i++) { const x = -12 + i * 1.72 + span(-.5, .5); if (Math.abs(x + 2.5) < 3.4) continue; at(x, land(X.x + x, X.z + 6.1) < -.5 ? -.4 /* 出水口前的那一块落到水里，原来悬着 */ : .05, 5.9 + span(-.2, .5), span(.45, 1.05), span(.35, .7), span(.4, .75), i + 60, 0x857c69, D); }
  for (let i = 0; i < 18; i++) { const e = i % 2; at(e ? span(9.4, 12.4) : span(-12.6, -11.2), e ? 2.7 : span(3, 4), e ? span(-4, 4) : span(-7.6, -5.4), span(.7, 1.6), span(.5, 1.2), span(.6, 1.3), i + 90, 0x8f8672); }
  for (let i = 0; i < 13; i++) { const a = (i - 6) * .27; at(-2.5 + 3.15 * Math.sin(a), .2, 5.55 + 2.3 * Math.cos(a), .66, span(.3, .52), .5, i + 120, i % 2 ? 0x7f7867 : 0x978e7a); }
  yield; for (const [i, s] of STONES.entries()) boulder(b, s.x, slope(s.x, s.z) + s.r * .28, s.z, s.r, i + 60, [1.15, .85, 1], D);
  yield; for (let i = 0; i < (low ? 40 : 90); i++) { if (i % 6 === 5) yield; const x = span(-60, 62), z = span(-70, 84), r = span(.3, 1.3); if ([0, 1.6, -1.6].some((q) => walkable(x + q, z, MAP) || walkable(x, z + q, MAP)) || under(x, z) || Math.hypot(x - ZEN.x, z - ZEN.z) < 11) continue; boulder(b, x, land(x, z) + r * .15, z, r, i + 90); }
  return b.build();
}

// ---------- 草木 ----------
const leaves = () => ({ p: [], n: [], u: [], c: [] }), done = (l) => { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(l.p, 3)); g.setAttribute('normal', f(l.n, 3)); g.setAttribute('uv', f(l.u, 2)); g.setAttribute('color', f(l.c, 3)); return g; };
function card(l, m, w, h, cell, [r, g, b], mid) { // 法线照树冠的圆，一棵树是一整团的光影
  const U = (cell & 1) / 2, V = (cell >> 1) / 2, v = new T.Vector3(), o = new T.Vector3();
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((i - .5) * w, (j - .5) * h, 0).applyMatrix4(m); o.copy(v).sub(mid).normalize(); o.y += .4; o.normalize(); l.p.push(v.x, v.y, v.z); l.n.push(o.x, o.y, o.z); l.u.push(U + .004 + i * .492, V + .004 + j * .492); const k = .74 + .46 * j; l.c.push(r * k, g * k, b * k); }
}
function tube(b, line, radius, seg, color, twist = 0) { // 沿着一串点的干、枝；twist：一棱棱拧着往上
  const n = line.length - 1, g = sheet((u, v) => { const i = Math.round(v * n), [x, y, z] = line[i], a = u * PI * 2, r = radius(v) * (1 + twist * .22 * Math.sin(a * 4 + v * 7)); return [x + Math.cos(a) * r, y, z - Math.sin(a) * r]; }, seg, n, [2, line[n][1] - line[0][1]], [0, 0, 0]), p = g.attributes.position, m = g.attributes.normal, q = g.index; let k = 0;
  for (let i = 0; i < p.count; i++) { const o = line[Math.floor(i / (seg + 1))]; k += (p.getX(i) - o[0]) * m.getX(i) + (p.getZ(i) - o[2]) * m.getZ(i); }
  if (k < 0) { for (let i = 0; i < q.count; i += 3) { const a = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, a); } for (let i = 0; i < m.array.length; i++) m.array[i] *= -1; } b.put(g, color, null, { keepUv: true, wobble: 0 }); g.dispose();
}
export function cypress(low) { // 老柏：粗干拧着，树冠紧，枝往上收
  reseed(31); const b = new Batch(), l = leaves(), H = 13.5, cards = low ? 62 : 128, k0 = low ? 5 : 8, at = (t) => [Math.sin(t * 4 + 1) * .24 * t, H * t - .25, Math.cos(t * 3) * .2 * t];
  tube(b, Array.from({ length: k0 + 1 }, (_, i) => at(i / k0 * .94)), (v) => .40 * (1 - .86 * v) + .22 * Math.exp(-v * 16), low ? 7 : 12, 0x74604b, 1);
  for (let i = 0; i < (low ? 3 : 7); i++) { const t = .27 + i * .075, a = i * 2.4 + 1, q = 1.5 - i * .1, [x, y, z] = at(t); tube(b, [0, .5, 1].map((s) => [x + Math.cos(a) * q * s, y + s * s * 1.4 + s * .3, z + Math.sin(a) * q * s]), (v) => .10 * (1 - .7 * v), 5, 0x67543f); }
  for (let i = 0; i < cards; i++) { const t = (i + .5) / cards, y = H * (.315 + .725 * t), a = i * 2.39996 + rnd() * .6, R = 2.15 * Math.sin(PI * Math.min(1, .22 + (1 - t) * .62)) * (.80 + .34 * noise(a * .8 + 4, t * 7)), q = R * (.45 + .6 * Math.sqrt(rnd())), s = (low ? 2.1 : 1.62) * (1.1 - .35 * t) * span(.82, 1.2), k = span(.74, 1.18) * (.55 + .55 * q / R); card(l, place(Math.cos(a) * q, y, Math.sin(a) * q, -a + HALFPI + span(-.6, .6), -.25 + span(-.3, .3), span(-.28, .28)), s, s * 1.2, 0, [.115 * k, .140 * k, .062 * k], new T.Vector3(0, y - 1.6, 0)); }
  return { trunk: b.build(), leaf: done(l) };
}
export function elm(low) { // 榆：散开的树冠，叶子黄了、疏了
  reseed(17); const b = new Batch(), l = leaves(), H = 9.6, tips = []; tube(b, [0, .2, .4, .6].map((t) => [Math.sin(t * 5) * .3 * t, H * t - .2, t * .5]), (v) => .34 * (1 - .55 * v) + .16 * Math.exp(-v * 9), low ? 6 : 9, 0x6b5b49, .4);
  for (let i = 0; i < 8; i++) { const a = i * 2.4, y0 = H * (.30 + .045 * i), len = span(2.4, 3.7), up = span(1.5, 3.1), pt = (s) => [Math.cos(a) * len * s + .1, y0 + up * s ** .8, Math.sin(a) * len * s + .2]; tube(b, [0, .4, .75, 1].map(pt), (v) => .13 * (1 - .8 * v), low ? 4 : 5, 0x5f5040); for (const s of [.55, .8, 1.02]) tips.push(pt(s)); }
  const n = low ? 60 : 116; for (let i = 0; i < n; i++) { const [x, y, z] = tips[i % tips.length], s = (low ? 1.7 : 1.35) * span(.75, 1.25), k = span(.8, 1.25), q = rnd(); card(l, place(x + span(-.9, .9), y + span(-.2, 1), z + span(-.9, .9), rnd() * 6.3, span(-.9, .5), span(-.5, .5)), s, s, 2, [(.40 + .12 * q) * k, (.27 + .05 * q) * k, .055 * k], new T.Vector3(0, H * .55, 0)); }
  return { trunk: b.build(), leaf: done(l) };
}
const crossed = (planes, w, h, cell, col, y = 0) => { const l = leaves(); for (let k = 0; k < planes; k++) card(l, place(0, h / 2 + y, 0, k / planes * PI + .3), w, h, cell, col, new T.Vector3(0, -h * .1, 0)); return done(l); };
export const farTree = () => crossed(3, 7, 10.5, 1, [.125, .150, .075]), tuft = () => crossed(2, .95, .62, 3, [.33, .285, .14], -.03);
export const litter = () => { const l = leaves(); card(l, place(0, .03, 0, 0, -HALFPI), 1, 1, 2, [.50, .33, .085], new T.Vector3(0, -9, 0)); return done(l); };
export const tone = (q, x, z) => { const v = .68 + .55 * q, y = smooth(.50, .66, fbm(x * .024 + 31, z * .024 + 8) * .8 + q * .22); return [v * (.86 + 2.1 * y), v * (.94 + .95 * y), v * (.95 - .1 * y)]; }; // 远坡：深绿的柏间着黄了的杂树
const AROUND = [0, 5, 10, 15].flatMap((r) => Array.from({ length: r ? 12 : 1 }, (_, i) => [Math.cos(i * PI / 6) * r, Math.sin(i * PI / 6) * r]));
export function* plants(low) { // 每一样：[x, y, z, 大小, 胖瘦]
  reseed(520); const old = (l) => l.map((c) => [c.x, slope(c.x, c.z) - .05, c.z, c.s]), cy = old(CYPRESS), el = old(ELMS), far = [], tufts = [], fallen = [];
  const busy = (x, z) => under(x, z) || Math.hypot(x - ZEN.x, z - ZEN.z) < 8.6 || toStream(x, z) < 2 || x > 21.5 && x < 47 && z < -18.6 && z > -35.4;
  for (const [x, z, s] of [[17.6, 63, 1.1], [-3.4, 66, 1.15], [15.4, 71.6, .95], [-2, 76, 1.05], [31.4, 38, 1.1], [-34, 34, 1.15], [-39.5, 13, 1.1], [44.6, 15.4, 1.1], [52.6, -17, 1.05], [23.4, -40.6, 1.05], [30.6, -38.4, .95], [37.2, -40.4, 1.15], [44.4, -37.6, 1], [19.8, -57, 1.2], [-19.4, -60, 1.15], [-41.6, -17.6, 1.1], [-38.8, -46.6, 1.2], [50.6, -29, 1]]) if (!busy(x, z)) cy.push([x, land(x, z) - .1, z, s]);
  for (let i = 0; i < 4000 && cy.length < (low ? 44 : 62); i++) { if (i % 200 === 199) yield; const a = rnd() * PI * 2, x = Math.cos(a) * span(26, 62), z = 8 + Math.sin(a) * span(50, 84); if (busy(x, z) || toStream(x, z) < 4 || Math.hypot(x - SPRING.x, z - SPRING.z) < 6 || z > 78 && Math.abs(x - 8) < 12 || AROUND.slice(0, 13).some(([p, q]) => walkable(x + p * .5, z + q * .5, MAP)) || cy.some((c) => Math.hypot(c[0] - x, c[2] - z) < 5.2)) continue; (rnd() < .2 ? el : cy).push([x, land(x, z) - .1, z, span(.85, 1.2)]); } // 走不到的坡上，近处也是真的树
  for (let i = 0; i < 60000 && far.length < (low ? 800 : 2000); i++) { if (i % 200 === 199) yield; // 四面坡上：成片；南边留出望辅山的一线
    const a = rnd() * PI * 2, r = 46 + 190 * rnd() ** 1.35, x = Math.cos(a) * r, z = Math.sin(a) * r; if (busy(x, z) || AROUND.some(([p, q]) => walkable(x + p, z + q, MAP)) || z > 70 && Math.abs(x - 7 - (z - 70) * .28) < 9 + (z - 70) * .16 || Math.hypot(x - FUSHAN.x, z - FUSHAN.z) < 9 || fbm(x * .03 + 40, z * .03 + 40) < .34 + .13 * rnd()) continue;
    far.push([x, land(x, z) - .35, z, span(.6, 1.25), span(.8, 1.25)]);
  }
  for (let i = 0; i < 30000 && tufts.length < (low ? 700 : 2400); i++) { if (i % 200 === 199) yield; const x = span(-44, 46), z = span(-58, 80), in_ = walkable(x, z, MAP), w = z > 14 ? Math.abs(x - pathX(z)) : 99; if (busy(x, z) || w < 2 || Math.hypot(x, z) < 13 || Math.abs(x) < 4 && z < 14 || fbm(x * .16 + 9, z * .16 + 3) < (in_ ? .53 : .44) + .1 * rnd()) continue; tufts.push([x, land(x, z) - .03, z, span(.45, 1.15) * (in_ ? .7 : 1.2)]); }
  const lay = (cx, cz, r, n) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = r * Math.sqrt(rnd()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (under(x, z) || toStream(x, z) < 1.2 || Math.hypot(x, z) < 7.2 || Math.abs(x) < 3.8 && z < 12 && z > -34 || x > 27 && x < 47 && z < -20 && z > -35 || Math.hypot(x - SUI.x, z - SUI.z) < 3.8 || FLIGHTS.some((f) => z > f.z0 - .4 && z < f.z1 + .4 && Math.abs(x - pathX(z)) < 2.6)) continue; fallen.push([x, land(x, z), z, span(.5, 1.25)]); } };
  for (const e of ELMS) lay(e.x + 1.4, e.z - .6, 6.2, low ? 30 : 74); for (let i = 0; i < (low ? 26 : 60); i++) lay(span(-34, 34), span(-52, 60), 3.2, low ? 3 : 6); lay(7, 62, 7, low ? 20 : 50);
  return { cypress: cy, elm: el, far, tufts, fallen };
}
export const MISTS = [[-30, -2.5, 50, 60, 9], [38, -2, 54, 60, 10], [6, -5, 90, 80, 11], [-58, 1.6, 2, 56, 7], [60, 6, -6, 60, 14], [-24, 4.4, -27, 40, 6], [0, 11, -76, 130, 15], [-60, 13, -66, 100, 19], [64, 16, -74, 100, 21], [0, 24, -120, 180, 26], [-110, 20, 20, 100, 24], [112, 22, 30, 100, 24], [30, 2, 120, 150, 22]]; // x、y、z、宽、高
