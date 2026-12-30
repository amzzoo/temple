// 静山寺 · 径山寺的山、溪、草木：五峰围着山坳，只有南面开口；竹、古杉、蕨，早晨的雾停在林子里。
// 「五峰巉然」有原文；山形、树种、溪的走法是设计，见 docs/sutra/places/jingshan-song.md。
import * as T from '../vendor/three.module.min.js';
import { FOOT, PATHS, pathX, CEDARS, SENG, OUTER } from '../shared/jingshansong.js';
import { Batch, sheet, place, fbm, noise, smooth, rnd, span, reseed } from './foguang-kit.js';

const PI = Math.PI, Q = PI / 2;
const RECTS = [[-19, 20.5, 45.5, 69], [-29, 29, 23, 46], [-64.2, 27, -30, 5.6], [-27, 48.2, -22, 24], [-30, 48.2, -57, -21]]; // 寺占的地
const PEAKS = [[4, -172, 92, 52], [-112, -112, 76, 44], [122, -108, 82, 46], [-150, 8, 66, 46], [150, 24, 70, 48]];           // 五峰：x、z、高、宽
export const STREAM = [[31, 27], [28.5, 35], [25.5, 47.5], [21, 50.5], [19.8, 55], [16.8, 60], [12.6, 65], [11, 71], [14, 82], [10, 100]];
const toLine = (x, z, [a, b], [c, d]) => { const p = c - a, q = d - b, t = Math.max(0, Math.min(1, ((x - a) * p + (z - b) * q) / (p * p + q * q))); return Math.hypot(x - a - p * t, z - b - q * t); };
export const toStream = (x, z) => { let m = 1e9; for (let i = 1; i < STREAM.length; i++) m = Math.min(m, toLine(x, z, STREAM[i - 1], STREAM[i])); return m; };
const out = (x, z) => Math.min(...RECTS.map(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d))));
const ramp = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
const base = (x, z) => (z > 46 ? FOOT.y * ramp(PATHS.z0, PATHS.z1, z) - Math.max(0, z - 66) * .34 : z > 25 ? 0 : z > -20 ? .7 : .7 + 2 * ramp(-20, -25, z) + Math.max(0, -50 - z) * .1);
export function land(x, z) {
  const d = out(x, z), n = fbm(x * .035 + 40, z * .035 + 17), m = noise(x * .19 + 50, z * .19 + 50), open = 1 - smooth(52, 118, z) * smooth(120, 30, Math.abs(x)); let h = base(x, z);
  if (d > 0) {
    h += open * (Math.min(d, 34) * (.30 + .42 * n) * smooth(0, 6, d) + m * .8 * Math.min(1, d / 5)); let p = 0;
    for (const [a, b, t, r] of PEAKS) p = Math.max(p, t * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * r * r)));
    h += p * smooth(2, 64, d) * (.82 + .36 * fbm(x * .02 + 30, z * .02 + 30)) + (n - .5) * 16 * smooth(24, 80, d);
  }
  if (z > 46 && z < 59.8) { // 双径中间的小丘、两旁的坡；路上贴着石阶
    const w = pathX(z, -1), e = pathX(z, 1), mid = Math.min(x - w, e - x) - PATHS.half, side = Math.max(w - x, x - e) - PATHS.half;
    if (mid > 0) h += Math.min(2.6, mid * .8) * Math.sin(PI * ramp(47.2, 58.3, z)) ** .6 * (.75 + .5 * m); else if (d <= 0 && side > .2) h += Math.min(1.6, (side - .2) * .42) * (.6 + .8 * m) * ramp(59.4, 57, z);
  }
  const s = toStream(x, z); return s < 3.4 && z > 24 ? h - 1.15 * smooth(3.2, .7, s) : h;
}
// 上面另外铺了地的地方：地形沉下去
const FLOORS = [[-19.6, 19.6, 24.8, 46.4], [-27, 27, 22, 29.6], [-22.6, 22.6, -21, 25.5], [-25.9, 25.9, -22.4, 26], [25.4, 47.4, 1.2, 22.8], [-29, 29, -56, -20.6], [28, 47.4, -47.4, -21.6], [-62.8, -25.6, -28.6, 4.6]];
const PATCH = [-22, 26, 45.8, 70]; // 双径这一片另外织一张细的，跟着路边走
const covered = (x, z) => FLOORS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
export async function terrain(low, pause = () => {}) {
  const axis = (keys, a, b) => { const o = new Set(keys); for (let v = a; v <= b;) { o.add(+v.toFixed(2)); v += (low ? 4.6 : 3) + Math.max(-68 - v, v - 72, 0) * .13; } return [...o].sort((p, q) => p - q); };
  const xs = axis([...PATCH.slice(0, 2), PATCH[0] + .3, PATCH[1] - .3, -19.7, 19.7, 22.7, 47.5, 47.3, -62.9, -62.7, -28.9, 28.9], -250, 250), zs = axis([...PATCH.slice(2), PATCH[2] + .3, PATCH[3] - .3, 24.7, -47.3, -47.5, -28.7, -28.5, 4.5, 4.7, -55.9, -56.1], -260, 210), nx = xs.length - 1, nz = zs.length - 1;
  const under = (x, z) => covered(x, z) || x > PATCH[0] && x < PATCH[1] && z > PATCH[2] && z < PATCH[3], high = []; for (const z of zs) { for (const x of xs) high.push(under(x, z) ? base(x, z) - 1.6 : land(x, z) - .05); await pause(); }
  const wide = sheet((u, v) => { const i = Math.round(u * nx), j = Math.round(v * nz); return [xs[i], high[j * (nx + 1) + i], zs[j]]; }, nx, nz);
  const cuts = [6, 2, 7, 2, 6], cols = cuts.reduce((a, b) => a + b), side = PATHS.half + .12, rows = [45.4, 46, 46.6, 47.2, ...Array.from({ length: low ? 9 : 13 }, (_, i) => 47.2 + (i + 1) * 11.1 / (low ? 9 : 13)), 58.9, 59.5, 60.5, 62, 64, 66, 67, 68.5, 70.4];
  const fine = sheet((u, v) => { const z = rows[Math.round(v * (rows.length - 1))], w = pathX(z, -1), e = pathX(z, 1), k = [PATCH[0] - .4, w - side, w + side, e - side, e + side, PATCH[1] + .4]; let i = Math.round(u * cols), s = 0; while (s < 4 && i > cuts[s]) i -= cuts[s++]; const x = k[s] + (k[s + 1] - k[s]) * i / cuts[s], edge = u === 0 || u === 1 || v === 1 ? .25 : 0; return [x, land(x, z) - .05 - edge, z]; }, cols, rows.length - 1);
  const g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new T.BufferAttribute(Float32Array.from([...wide.attributes[k].array, ...fine.attributes[k].array]), n)); await pause(); const sunk = (i) => under(wide.attributes.position.getX(i), wide.attributes.position.getZ(i)), ix = []; for (let i = 0; i < wide.index.count; i += 3) { const t = [0, 1, 2].map((k) => wide.index.getX(i + k)); if (!t.every(sunk)) ix.push(...t); } // 整块沉在铺地下面的不要
  g.setIndex([...ix, ...[...fine.index.array].map((i) => i + wide.attributes.position.count)]);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, c = new Float32Array(p.count * 3), a = new T.Color(), b = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv.setXY(i, x, z); a.setHex(0x5b5438).lerp(b.setHex(0x3c4b27), smooth(.36, .6, fbm(x * .06 + 30, z * .06 + 30))).lerp(b.setHex(0x6b6557), smooth(.72, .45, n.getY(i)) * .8).lerp(b.setHex(0x33462c), smooth(50, 110, out(x, z)) * .8); c.set([a.r, a.g, a.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
export function stream() { // 一条水带，跟着溪床往下；drop：陡的地方水花多
  const N = 90, pts = new T.CatmullRomCurve3(STREAM.map(([x, z]) => new T.Vector3(x, 0, z))).getPoints(N), p = [], u = [], k = [], ix = []; let l = 0, last = 1e9;
  pts.forEach((q, i) => {
    const t = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), w = .95 + .35 * noise(i * .3, 2), step = i ? q.distanceTo(pts[i - 1]) : 1, y = Math.min(last, land(q.x, q.z) + .34), drop = i ? Math.min(1, (last - y) / step * 1.6) : 0; if (i) l += step; last = y;
    for (const s of [-1, 1]) { p.push(q.x - t.z * w * s, y, q.z + t.x * w * s); u.push((s + 1) / 2, l); k.push(drop); } if (i) { const n = i * 2; ix.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  });
  const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(p, 3)); g.setAttribute('uv', f(u, 2)); g.setAttribute('drop', f(k, 1)); g.setIndex(ix); g.computeVertexNormals();
  if (g.attributes.normal.getY(20) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); } return g;
}

// ---------- 草木 ----------
const leaves = () => ({ p: [], n: [], u: [], c: [] }), done = (l) => { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(l.p, 3)); g.setAttribute('normal', f(l.n, 3)); g.setAttribute('uv', f(l.u, 2)); g.setAttribute('color', f(l.c, 3)); return g; };
// 一片贴图：法线照树冠的圆，不照卡片，一棵树是一整团的光影
function card(l, m, w, h, cell, [r, g, b], mid) {
  const U = (cell & 1) / 2, V = (cell >> 1) / 2, v = new T.Vector3(), o = new T.Vector3();
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((i - .5) * w, (j - .5) * h, 0).applyMatrix4(m); o.copy(v).sub(mid).normalize(); o.y += .5; o.normalize(); l.p.push(v.x, v.y, v.z); l.n.push(o.x, o.y, o.z); l.u.push(U + .004 + i * .492, V + .004 + j * .492); const k = .72 + .5 * j; l.c.push(r * k, g * k, b * k); }
}
// 管子：正反照外法线定
function tube(f, nu, nv, size, axis) { const g = sheet(f, nu, nv, size, [0, 0, 0]), p = g.attributes.position, n = g.attributes.normal, ix = g.index; let k = 0; for (let i = 0; i < p.count; i++) { const [x, z] = axis(p.getY(i)); k += (p.getX(i) - x) * n.getX(i) + (p.getZ(i) - z) * n.getZ(i); } if (k < 0) { for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; } return g; }
export function cedar(low) { // 古杉（柳杉）：直的大干，树皮一条条往上；枝层层平伸，枝头垂
  reseed(31); const b = new Batch(), l = leaves(), H = 25, cards = low ? 70 : 132;
  b.put(tube((u, v) => { const a = u * PI * 2, y = v * v * H, r = .62 * (1 - .82 * v * v) + .27 * Math.exp(-y * 1.2) * (1 + .35 * Math.sin(a * 5 + 1)); return [Math.cos(a) * r, y - .35, -Math.sin(a) * r]; }, low ? 6 : 9, low ? 4 : 5, [4, H], () => [0, 0]), 0x5f4a3a, null, { keepUv: true, wobble: 0 });
  for (let i = 0; i < cards; i++) { const t = (i + .5) / cards, y = H * (.24 + .78 * t), a = i * 2.39996 + rnd(), R = 3.7 * (1 - t) ** .62 + .35, q = R * (.42 + .58 * Math.sqrt(rnd())), s = (low ? 2.5 : 1.95) * (1.12 - .4 * t) * span(.85, 1.2), k = span(.75, 1.15) * (.62 + .5 * q / R); card(l, place(Math.cos(a) * q, y - q * .12, Math.sin(a) * q, -a + Q + span(-.5, .5), -.5 + span(-.45, .45), span(-.3, .3)), s * 1.25, s, 0, [.115 * k, .165 * k, .070 * k], new T.Vector3(0, y - 1.4, 0)); }
  return { trunk: b.build(), leaf: done(l) };
}
export function bamboo(low) { // 一丛毛竹：竿青，梢头弯下来
  reseed(5); const b = new Batch(), l = leaves(), n = low ? 4 : 6, m = low ? 6 : 9;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = .35 + .85 * Math.sqrt(i / n), x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, H = span(8.5, 12), way = a + span(-.8, .8), lean = span(.7, 1.9), at = (t) => [x0 + Math.cos(way) * lean * t ** 3, H * t - .2, z0 + Math.sin(way) * lean * t ** 3];
    b.put(tube((u, v) => { const [x, y, z] = at(v), q = u * PI * 2, R = .058 * (1 - .72 * v); return [x + Math.cos(q) * R, y, z - Math.sin(q) * R]; }, 3, 2, [.3, H], (y) => { const c = at((y + .2) / H); return [c[0], c[2]]; }), new T.Color(.17 * span(.8, 1.1), .22 * span(.85, 1.1), .06).getHex(), null, { keepUv: true, wobble: .1 });
    for (let j = 0; j < m; j++) { const t = .40 + .62 * (j + .5) / m, [x, y, z] = at(Math.min(1, t)), q = j * 2.4 + i, d = .75 * (1.1 - t * .7), s = span(1.5, 2.2) * (1.15 - .35 * t) * (low ? 1.25 : 1), e = span(.75, 1.2); card(l, place(x + Math.cos(q) * d, y - .1, z + Math.sin(q) * d, -q + Q + span(-.7, .7), span(-.7, .1), span(-.4, .4)), s, s, 3, [.21 * e, .27 * e, .085 * e], new T.Vector3(0, y - 1.2, 0)); }
  }
  return { trunk: b.build(), leaf: done(l) };
}
const crossed = (planes, w, h, cell, col) => { const l = leaves(); for (let k = 0; k < planes; k++) card(l, place(0, h / 2, 0, k / planes * PI + .3), w, h, cell, col, new T.Vector3(0, -h * .1, 0)); return done(l); };
export const farTree = () => crossed(3, 7.4, 15, 1, [.135, .185, .085]), fern = () => { const l = leaves(); for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2 + .3; card(l, place(Math.cos(a) * .16, .24, -Math.sin(a) * .16, a + Q, .62), .84, .62, 2, [.12, .175, .055], new T.Vector3(0, -.3, 0)); } return done(l); };
export const tone = (q, x, z) => { const v = .66 + .5 * q, y = smooth(.48, .66, fbm(x * .02 + 31, z * .02 + 8)); return [v * (.80 + .65 * y), v * (.90 + .35 * y), v * (.85 - .1 * y)]; }; // 远山：成片的深绿、黄绿
const GROVE = [[-1.5, 52.4, 1.15], [3.6, 55.2, .95], [-4.8, 54.6, .85], [1.8, 49.6, .8], [-17.2, 49.6, 1.1], [-18.2, 57.4, 1.2], [23.4, 55, 1.15], [23.4, 62.5, 1.05], [-13.4, 63.6, 1.2], [-32.5, 41, 1.1], [33, 43, 1.15], [-34, 22, 1.2], [-31, 11, 1.05], [51.6, 28, 1.2], [52, 14, 1.1], [51.5, -4, 1.15], [31, -13, .95], [41, -12, 1.1], [-35, -34, 1.15], [-46, -33.4, 1.2], [-58, -34, 1.1], [-67.4, -20, 1.2], [-67, -4, 1.1], [-56, 9.6, 1.2], [-41, 9.4, 1.05], [-16, -61, 1.25], [9, -62, 1.2], [36, -52, 1.1], [51.6, -34, 1.15], [-34, -50, 1.1]];
export function plants(low) { // 每一样：[x, y, z, 大小, 胖瘦]
  reseed(1201); const near = [...CEDARS.map((c) => [c.x, (c.z > 46 ? land(c.x, c.z) : c.z > 0 ? 1 : 3) - .1, c.z, c.s]), ...GROVE.map(([x, z, s]) => [x, land(x, z) - .15, z, s])], clumps = [], far = [], ferns = [], inside = (x, z, g) => RECTS.slice(1).some(([a, b, c, d]) => x > a - g && x < b + g && z > c - g && z < d + g);
  const clear = (x, z, g) => !(z > 45 && z < 60 && [-1, 1].some((s) => Math.abs(x - pathX(z, s)) < PATHS.half + g) || z >= 58 && z < 72 && Math.abs(x) < FOOT.x + g * .8 || covered(x, z) || toStream(x, z) < 1.2), apart = (l, x, z, g) => l.every((c) => Math.hypot(c[0] - x, c[2] - z) > g);
  for (let i = 0; i < 5000 && clumps.length < (low ? 46 : 86); i++) { // 竹：小丘上、路两旁、院墙外、钟楼院子北边
    const k = i % 5, [x, z] = k < 2 ? [span(-19, 23), span(46, 72)] : k === 2 ? [span(28, 47), span(-20, 0)] : [span(-74, 60), span(-66, 44)]; if (!clear(x, z, 1.5) || k > 2 && (inside(x, z, 1.2) || out(x, z) > 17) || k < 2 && rnd() < .35 || !apart(near, x, z, 2.2) || !apart(clumps, x, z, 2.1)) continue; clumps.push([x, land(x, z) - .1, z, span(.75, 1.15)]);
  }
  for (let i = 0; i < 30000 && far.length < (low ? 420 : 940); i++) { const a = rnd() * PI * 2, r = 190 * rnd() ** 1.5, x = Math.cos(a) * (60 + r), z = Math.sin(a) * (56 + r) - 6, d = out(x, z); if (d < 6 || toStream(x, z) < 4 || z > 60 && Math.abs(x) < 26 + (z - 60) * .5 || fbm(x * .03 + 40, z * .03 + 40) < .32 + .12 * rnd()) continue; far.push([x, land(x, z) - .5, z, span(.62, 1.25) * (.8 + .4 * smooth(9, 40, d)), span(.85, 1.35)]); }
  for (let i = 0; i < 20000 && ferns.length < (low ? 180 : 520); i++) { const k = i % 3, x = k ? span(-20, 24) : span(-30, 50), z = k ? span(47.6, 71) : span(-60, 45); if (!clear(x, z, .85) || !k && inside(x, z, -.5)) continue; ferns.push([x, land(x, z) - .06, z, span(.6, 1.6)]); }
  const mid = (SENG.rows[3] + OUTER.x0 - .2) / 2; for (const s of [-1, 1]) for (let i = 0; i < (low ? 16 : 40); i++) { const x = mid + (rnd() < .5 ? -1 : 1) * span(.7, 1.7); ferns.push([x, SENG.y - .32, SENG.z + s * span(3.2, 15.6), span(.35, .75)]); } // 天井里的蕨
  return { near, clumps, far, ferns };
}
export const MISTS = [[-34, 4, 66, 40, 12], [30, 3, 72, 44, 12], [0, 0, 86, 60, 14], [0, 12, 20, 60, 9], [-48, 12, 26, 50, 13], [62, 13, 4, 46, 14], [70, 16, -40, 60, 18], [-20, 20, -72, 80, 18], [34, 24, -80, 80, 20], [-84, 18, -30, 70, 20], [-90, 26, -70, 90, 26], [90, 28, -84, 90, 26], [0, 38, -120, 150, 34], [-110, 30, 30, 90, 26], [112, 30, 40, 90, 28], [0, 9, -24, 46, 5]]; // x、y、z、宽、高
