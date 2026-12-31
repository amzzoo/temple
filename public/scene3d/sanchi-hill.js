// 静山寺 · 桑奇的山丘、岩石、草木（#771）。山不到九十米高、背脊圆长（Guide p.3），用低面的坡接到天幕里画的平原；树种、位置没有依据，都是设计：菩提、榕、柚木、紫矿（枯季开橙红的花）。
import * as T from '../vendor/three.module.min.js';
import { land as top, pathX, paved, THIRD, BODHI, BANYAN, SHADE, STONES, buildSanchi } from '../shared/sanchi.js';
import { walkable } from '../shared/room.js';
import { Batch, sheet, place, fbm, noise, smooth, rnd, span, reseed } from './foguang-kit.js';

const PI = Math.PI, MAP = buildSanchi();
// 离山顶平台的边多远：平台大致一个圆角长方，往南收成一道山脊，路就在脊上
export function outside(x, z) { if (z < 46) return Math.hypot(Math.max(0, Math.abs(x - 5.5) - 43), Math.max(0, -z - 48)); return Math.max(0, Math.abs(x - pathX(z)) - (43 - 27 * smooth(46, 92, z) + 12 * smooth(110, 200, z))); }
export function land(x, z) {
  const d = outside(x, z), n = fbm(x * .035 + 40, z * .035 + 17), base = top(x, z) - (z > 170 ? (z - 170) * .4 : 0); if (!d) return base;
  const shelf = (fbm(x * .09 + 8, z * .09 + 3) - .5) * 2.4 * smooth(1, 9, d); return base - .46 * d * d / (d + 13) + shelf + (n - .5) * 12 * smooth(12, 60, d); // 边上一层层的岩台，再往下是坡
}
// 出西塔门往西下山的路（#778）：坡上弯一弯，只画脚踩出来的红土，走到坡口就到下一处
const westZ = (x) => 5 * smooth(-42, -70, x) - 9 * smooth(-66, -110, x), west = (x, z, w) => x < -33 && x > -110 && Math.abs(z - westZ(x)) < w;
const under = (x, z) => Math.hypot(x, z) < 20 || Math.hypot(x - THIRD.x, z - THIRD.z) < 7;
export async function terrain(low, pause = () => {}) {
  const line = (lo, hi, a, b, fine) => { const o = [a]; for (let v = a; v < b;) { v += v < lo ? Math.min(lo - v, 1.8 + (lo - v) * .17) : v < hi ? fine : 1.8 + (v - hi) * .17; o.push(Math.min(b, v)); } return o; };
  const xs = line(-46, 58, -250, 270, low ? 2 : 1.45), zs = line(-58, 100, -260, 270, low ? 2 : 1.45), nx = xs.length - 1, nz = zs.length - 1, high = [];
  for (const [j, z] of zs.entries()) { for (const x of xs) high.push(land(x, z) - (under(x, z) ? .6 : paved(x, z) ? .03 : 0)); if (j % 8 === 0) await pause(); }
  const g = sheet((u, v) => { const i = Math.round(u * nx), j = Math.round(v * nz); return [xs[i], high[j * (nx + 1) + i], zs[j]]; }, nx, nz), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, c = new Float32Array(p.count * 3), a = new T.Color(), b = new T.Color(); await pause();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); uv.setXY(i, x, z); // 走得多的地方是光的红土，别处长着枯草（绿的一格给着色器认）
    const way = z > 40 ? Math.abs(x - pathX(z)) : x < -26 ? Math.abs(z - westZ(x)) * 1.25 : 99, bare = Math.max(smooth(4.2, 1.6, way), smooth(33, 26, r) * .85, smooth(17, 12, Math.hypot(x - THIRD.x, z - THIRD.z)) * .8, smooth(4.6, 2.2, Math.hypot(x + 14.5, z - 47.6)) * .8), d = outside(x, z);
    a.setHex(0xa98a5c).lerp(b.setHex(0xb07c52), bare).lerp(b.setHex(0x8c7a55), smooth(6, 60, d) * .7).lerp(b.setHex(0x9b7b60), smooth(.90, .68, n.getY(i)) * .8); c.set([a.r, a.g, a.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}

// ---------- 砂岩：一层层横着的石理，平顶，边角磨圆 ----------
const balls = new Map();
export function boulder(b, x, y, z, r, seed, [a, c, d] = [1.3, .62, 1], detail = 1, color = 0xa08468) {
  if (!balls.has(detail)) balls.set(detail, new T.IcosahedronGeometry(1, detail)); const g = balls.get(detail).clone(), p = g.attributes.position, v = new T.Vector3(), cuts = Array.from({ length: 6 }, (_, i) => { const t = i * 1.05 + seed * 1.9; return [Math.cos(t), Math.sin(t), .60 + .26 * ((i * .43 + seed * .71) % 1)]; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const lay = Math.round((v.y + 1) * 3.2), step = .86 + .24 * noise(lay * 2.7 + seed, seed * 3.1), k = Math.min(1.08, step, ...cuts.map(([nx, nz, q]) => { const e = v.x * nx + v.z * nz; return e > .05 ? q / e * step : 9; })); p.setXYZ(i, v.x * k * a, Math.min(.72, (lay / 3.2 - 1) * .7 + v.y * .3) * c, v.z * k * d); }
  g.computeVertexNormals(); const m = new Map(), n = g.attributes.normal, own = n.array.slice(), key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; for (let i = 0; i < p.count; i++) { const o = m.get(key(i)) || [0, 0, 0]; o[0] += n.getX(i); o[1] += n.getY(i); o[2] += n.getZ(i); m.set(key(i), o); } for (let i = 0; i < p.count; i++) { const o = m.get(key(i)), l = Math.hypot(...o) || 1; n.setXYZ(i, o[0] / l * .5 + own[i * 3] * .5, o[1] / l * .5 + own[i * 3 + 1] * .5, o[2] / l * .5 + own[i * 3 + 2] * .5); }
  b.put(g, color, place(x, y, z, seed * 1.7, 0, 0, r), { wobble: .13, shade: (_, h) => .74 + .32 * smooth(-.5, .4, h) }); g.dispose();
}
export function* rocks(low) {
  reseed(771); const b = new Batch(), D = low ? 1 : 2; for (const [i, s] of STONES.entries()) boulder(b, s.x, top(s.x, s.z) + s.r * .16, s.z, s.r, i + 6, [1.25, .8, 1.05], D);
  yield; for (let i = 0, k = 0; i < 1600 && k < (low ? 60 : 130); i++) { // 平台边上露出来的岩层，南边路旁也有
    if (i % 40 === 39) yield; const x = span(-52, 62), z = span(-64, 104), d = outside(x, z); if (d < .6 || d > 15 || west(x, z, 3.4) || rnd() < d * .05 || walkable(x, z, MAP) || [0, 1.9, -1.9].some((q) => walkable(x + q, z, MAP) || walkable(x, z + q, MAP))) continue; const r = span(.7, 2.3); boulder(b, x, land(x, z) + r * .08, z, r, i, [span(1.1, 1.7), span(.45, .8), span(.8, 1.2)], r > 1.5 ? D : 1, [0xa08468, 0x8f7463, 0xad9070][i % 3]); k++;
  }
  return b.build();
}

// ---------- 草木 ----------
const leaves = () => ({ p: [], n: [], u: [], c: [] }), done = (l) => { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(l.p, 3)); g.setAttribute('normal', f(l.n, 3)); g.setAttribute('uv', f(l.u, 2)); g.setAttribute('color', f(l.c, 3)); return g; };
function card(l, m, w, h, cell, [r, g, b], mid) { // 法线照树冠的圆，一棵树是一整团的光影
  const U = (cell & 1) / 2, V = (cell >> 1) / 2, v = new T.Vector3(), o = new T.Vector3();
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((i - .5) * w, (j - .5) * h, 0).applyMatrix4(m); o.copy(v).sub(mid).normalize(); o.y += .3; o.normalize(); l.p.push(v.x, v.y, v.z); l.n.push(o.x, o.y, o.z); l.u.push(U + .004 + i * .492, V + .004 + j * .492); const k = .76 + .42 * j; l.c.push(r * k, g * k, b * k); }
}
function tube(b, line, radius, seg, color, ribs = 0) { // 沿着一串点的干、枝；ribs：一棱棱的板根
  const n = line.length - 1, g = sheet((u, v) => { const i = Math.round(v * n), [x, y, z] = line[i], a = u * PI * 2, r = radius(v) * (1 + ribs * (1 - v * .7) * .24 * Math.sin(a * 5 + v * 3)); return [x + Math.cos(a) * r, y, z - Math.sin(a) * r]; }, seg, n, [2, 4], [0, 0, 0]), p = g.attributes.position, m = g.attributes.normal, q = g.index; let k = 0;
  for (let i = 0; i < p.count; i++) { const o = line[Math.floor(i / (seg + 1))]; k += (p.getX(i) - o[0]) * m.getX(i) + (p.getZ(i) - o[2]) * m.getZ(i); }
  if (k < 0) { for (let i = 0; i < q.count; i += 3) { const a = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, a); } for (let i = 0; i < m.array.length; i++) m.array[i] *= -1; } b.put(g, color, null, { wobble: 0 }); g.dispose();
}
// 散开的大树：几根大枝，枝头再分，叶一团团长在枝头外面
function spread(low, { seed, H, R, trunk, limbs, cards, size, tint, bark, cell = 0, ribs = 0, fork = .24, roots = 0, flat = .5 }) {
  reseed(seed); const b = new Batch(), l = leaves(), tips = [], y0 = H * fork, mid = new T.Vector3(0, H * .52, 0); tube(b, [0, .3, .65, 1].map((t) => [Math.sin(t * 3 + seed) * .22 * t, y0 * t * 1.12 - .25, Math.cos(t * 2) * .18 * t]), (v) => trunk * (1 - .28 * v) + trunk * .7 * Math.exp(-v * 7), low ? 8 : 14, bark, ribs);
  for (let i = 0; i < limbs; i++) {
    const a = i * 2.39996 + seed, q = R * span(.62, .95), rise = (H * .84 - y0) * span(.45, 1) * (1 - .25 * (i % 2)), pt = (t) => [Math.cos(a) * q * t + Math.sin(t * 5 + i) * .25, y0 + rise * t ** (1 - flat * .4), Math.sin(a) * q * t + Math.cos(t * 4 + i) * .25]; tube(b, [0, .3, .62, 1].map(pt), (v) => trunk * .42 * (1 - .82 * v), low ? 4 : 6, bark); tips.push([pt(.62), .8], [pt(1), 1.05]);
    for (const s of [-1, 1]) { const o = pt(.55), e = [o[0] + Math.cos(a + s * .9) * R * .36, o[1] + span(.6, 1.7), o[2] + Math.sin(a + s * .9) * R * .36]; if (!low) tube(b, [o, [(o[0] + e[0]) / 2, (o[1] + e[1]) / 2 + .2, (o[2] + e[2]) / 2], e], (v) => trunk * .17 * (1 - .7 * v), 4, bark); tips.push([e, .9]); }
    if (i < roots) { const o = pt(.66); for (const d of [0, .5]) tube(b, [[o[0] + d, o[1], o[2] + d * .6], [o[0] + d + .1, o[1] * .5, o[2] + d * .6], [o[0] + d, -.3, o[2] + d * .6 + .1]], () => .075 + .05 * d, low ? 3 : 5, bark); }
  }
  tips.push([[0, H * .86, 0], 1.1]); for (let i = 0; i < cards; i++) { const [[x, y, z], k] = tips[i % tips.length], a = rnd() * PI * 2, u = rnd() * 2 - .7, q = size * 1.05 * k * Math.sqrt(rnd()), s = size * k * span(.8, 1.25), X = x + Math.cos(a) * q, Y = y + u * size * .62, Z = z + Math.sin(a) * q, t = span(.76, 1.2) * (.66 + .42 * smooth(y0, H, Y)); card(l, place(X, Y, Z, rnd() * 6.3, span(-1, .45), span(-.5, .5)), s, s * .92, cell, tint(t, rnd()), mid); }
  return { trunk: b.build(), leaf: done(l) };
}
export const bodhi = (low) => spread(low, { seed: 5, H: 13.5, R: 6.8, trunk: .62, limbs: 9, cards: low ? 190 : 400, size: low ? 2.6 : 2.25, bark: 0x8d7c6a, ribs: 1, tint: (t, q) => [(.15 + .06 * q) * t, (.185 + .03 * q) * t, .055 * t] });
export const banyan = (low) => spread(low, { seed: 9, H: 12.5, R: 9.6, trunk: .85, limbs: 11, roots: 8, cards: low ? 220 : 460, size: low ? 3.1 : 2.7, bark: 0x86745f, ribs: 1.2, fork: .2, flat: .9, tint: (t, q) => [(.135 + .05 * q) * t, .185 * t, .062 * t] });
export const teak = (low) => spread(low, { seed: 13, H: 11.5, R: 2.7, trunk: .26, limbs: 7, cards: low ? 34 : 84, size: low ? 1.8 : 1.5, bark: 0xa08d74, fork: .5, cell: 2, tint: (t, q) => [(.33 + .10 * q) * t, (.235 + .05 * q) * t, .075 * t] });
export const palash = (low) => spread(low, { seed: 21, H: 6.6, R: 2.9, trunk: .2, limbs: 7, cards: low ? 40 : 84, size: low ? 1.3 : 1.05, bark: 0x7d6d5c, fork: .34, cell: 0, tint: (t, q) => (q < .82 ? [(.78 + .1 * q) * t, .20 * t, .045 * t] : [.2 * t, .19 * t, .07 * t]) });
const crossed = (planes, w, h, cell, col, y = 0) => { const l = leaves(); for (let k = 0; k < planes; k++) card(l, place(0, h / 2 + y, 0, k / planes * PI + .3), w, h, cell, col, new T.Vector3(0, -h * .1, 0)); return done(l); };
export const farTree = () => crossed(3, 9, 9, 1, [.185, .175, .085]), tuft = () => crossed(2, .95, .66, 3, [.52, .405, .20], -.03);
export const litter = () => { const l = leaves(); card(l, place(0, .03, 0, 0, -PI / 2), .8, .8, 2, [.44, .28, .12], new T.Vector3(0, -9, 0)); return done(l); };
export const tone = (q, x, z) => { const v = .66 + .6 * q, y = smooth(.48, .66, fbm(x * .024 + 31, z * .024 + 8) * .8 + q * .22); return [v * (.80 + .95 * y), v * (.92 + .42 * y), v * (.9 + .1 * y)]; }; // 坡上的疏林：暗绿里着黄了的柚木
export function* plants(low) { // 每一样：[x, y, z, 大小, 胖瘦]
  reseed(52); const teaks = [], reds = [], far = [], tufts = [], fallen = [], at = (p) => [p.x, top(p.x, p.z) - .05, p.z, p.s], open = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, r * .7], [r * .7, -r * .7], [-r * .7, -r * .7]].some(([p, q]) => walkable(x + p, z + q, MAP)), clear = (x, z, r) => [...teaks, ...reds].every((t) => Math.hypot(t[0] - x, t[2] - z) > r) && Math.hypot(x - BANYAN.x, z - BANYAN.z) > r + 5;
  for (const [x, z, s] of [[-2.8, 84, 1], [18.6, 91, .92], [-13, 71, 1.05], [-42, 40, 1], [-41, -22, .95]]) reds.push([x, land(x, z) - .1, z, s]);
  for (let i = 0; i < 3000 && teaks.length + reds.length < (low ? 34 : 58); i++) { if (i % 100 === 99) yield; const x = span(-78, 84), z = span(-84, 118), d = outside(x, z); if (d < (x > 30 ? 22 : 7) || d > 42 || open(x, z, 3.6) || west(x, z, 4.5) || !clear(x, z, 6) || fbm(x * .05 + 3, z * .05) < .42) continue; (rnd() < .24 ? reds : teaks).push([x, land(x, z) - .1, z, span(.75, 1.15)]); }
  for (let i = 0; i < 60000 && far.length < (low ? 600 : 1500); i++) { if (i % 200 === 199) yield; const a = rnd() * PI * 2, r = 60 + 190 * rnd() ** 1.2, x = 5 + Math.cos(a) * r, z = Math.sin(a) * r, d = outside(x, z); if (d < (x > 30 ? 26 : 18) || z > 60 && Math.abs(x - pathX(z)) < 20 || west(x, z, 7) || fbm(x * .03 + 40, z * .03 + 40) < .40 + .16 * rnd()) continue; far.push([x, land(x, z) - .35, z, span(.5, 1.05), span(.85, 1.35)]); } // 坡上的疏林：近边不遮平原
  for (let i = 0; i < 30000 && tufts.length < (low ? 700 : 2300); i++) { if (i % 200 === 199) yield; const x = span(-46, 58), z = span(-58, 102), in_ = walkable(x, z, MAP), w = z > 44 ? Math.abs(x - pathX(z)) : 99; if (w < 2.3 || west(x, z, 2) || Math.hypot(x, z) < 30 && in_ && rnd() < .8 || paved(x, z) || under(x, z) || fbm(x * .16 + 9, z * .16 + 3) < (in_ ? .52 : .42) + .1 * rnd()) continue; tufts.push([x, land(x, z) - .03, z, span(.5, 1.2) * (in_ ? .72 : 1.25)]); }
  const lay = (cx, cz, r, n) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = r * Math.sqrt(rnd()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (paved(x, z) || outside(x, z) > 6) continue; fallen.push([x, land(x, z), z, span(.4, 1)]); } }; for (const t of [BODHI, ...SHADE]) lay(t.x, t.z, 6.4, low ? 26 : 60); lay(BANYAN.x - 4, BANYAN.z - 2, 9, low ? 30 : 80); lay(5, 74, 9, low ? 20 : 50);
  return { bodhi: [BODHI, ...SHADE].map((t) => at(t)), banyan: [[BANYAN.x, land(BANYAN.x, BANYAN.z) - .1, BANYAN.z, BANYAN.s]], teak: teaks, palash: reds, far, tufts, fallen };
}
// 山脚的薄雾：x、y、z、宽、高
export const MISTS = [[-86, -22, -30, 120, 20], [92, -24, -20, 130, 20], [70, -22, 70, 110, 18], [-70, -20, 60, 110, 18], [0, -26, -110, 150, 22], [30, -16, 140, 120, 18], [-120, -34, 20, 170, 26], [130, -36, 30, 170, 26]];
