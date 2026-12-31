// 静山寺 · 九色鹿的毛色：全部照站立时的位置（rest）算，和姿势无关。经只说「其毛九種色，其角白如雪」，没有说是哪九种、怎么分布，下面都是设计：
// 底是干净的雪白。背脊赭和米金、脖子石青、肩石绿、大腿朱和藕红、腿紫，各占一处，顺着毛的方向一缕缕化进白里；斑有大有小、有疏有密、边是软的。矿物色取自莫高窟早期壁画常见的几种。
// 远看是一只白鹿，走近了才数得出九色。烤成一张贴图（paint.mjs），网页不载入这个档。
import { offHead } from './deer.mjs';
const { sin, floor, hypot, min, max, exp, sqrt, abs } = Math;
const lin = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255].map((v) => (v / 255) ** 2.2);
export const NINE = { 雪白: 0xfbf7ef, 米金: 0xecbd5c, 赭: 0xa9602c, 朱: 0xd0401f, 藕红: 0xe58482, 石绿: 0x2fa67a, 石青: 0x2a6fbe, 紫: 0x7a4caa, 墨: 0x3a3438 };
const N = Object.fromEntries(Object.entries(NINE).map(([k, v]) => [k, lin(v)]));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), c = (a, b, d) => hash(i + a, j + b, k + d), L = (a, b, t) => a + (b - a) * t; return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w); };
const bump = (x, y, cx, cy, rx, ry) => exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
// 毛往哪边长：身上往后往下，脖子往下，腿往下，脸从鼻子往后。四个方向各算各的，交界处按份量混，毛不会被扭开
const WAYS = [[-1, -.30], [-.30, -.95], [-.08, -1], [-.82, .57]].map(([x, y]) => { const l = hypot(x, y); return [x / l, y / l]; });
const parted = (x, y) => { const head = smooth(.76, .83, x) * smooth(1.72, 1.82, y) + smooth(1.86, 1.92, y) * (1 - smooth(.76, .83, x)), leg = smooth(.80, .62, y), neck = smooth(.40, .60, x) * smooth(1.05, 1.28, y) * (1 - min(1, head)); return [max(0, 1 - min(1, head) - leg - neck), neck, leg, min(1, head)]; };
const streak = (x, y, z, [gx, gy], along, across, seed) => { const u = x * gx + y * gy, v = x * gy - y * gx, w = (noise(u * 5 + seed, v * 9, z * 9) - .5) * .07; return noise(u * along + seed, (v + w) * across, (z + w) * across); };
const flow = (x, y, z, P, along, across, seed) => { let s = 0; WAYS.forEach((d, i) => { if (P[i] > .01) s += streak(x, y, z, d, along, across, seed) * P[i]; }); return s; };

// 各处的主色：[颜色, 浓淡]。只看位置和朝向，变化很慢
function washes(x, y, Z, n) {
  const neckBack = smooth(.1, -.7, n[0]) * smooth(1.22, 1.40, y) * smooth(.40, .56, x), ridge = smooth(.25, .95, n[1]) * smooth(1.02, 1.16, y) * smooth(.66, .50, x), throat = smooth(.1, .8, n[0]) * smooth(1.05, 1.25, y);
  return [
    ['米金', .80 * smooth(-.15, .80, n[1]) * smooth(1.00, 1.18, y) * smooth(.70, .45, x) + .35 * neckBack + .20 * bump(x, y, -.05, .86, .40, .12)],
    ['赭', .74 * ridge * (.45 + .55 * smooth(.6, 1, n[1])) + .78 * neckBack],
    ['石青', .80 * bump(x, y, .69, 1.58, .27, .27) * (1 - .75 * throat)],
    ['石绿', .80 * bump(x, y, .46, 1.12, .27, .22) * (1 - .4 * throat) + .40 * bump(x, y, .62, 1.33, .13, .12)],
    ['藕红', .78 * bump(x, y, -.30, .90, .29, .17) + .62 * bump(x, y, .20, .82, .30, .08)],
    ['朱', .80 * bump(x, y, -.62, 1.04, .24, .20) * smooth(.95, .6, n[1])],
    ['紫', .78 * bump(x, y, .36, .66, .17, .21) + .80 * bump(x, y, -.52, .66, .22, .17)],
    ['墨', .80 * smooth(.30, .12, y)],
  ];
}
// 斑心：在站立的表面上撒开；背和臀密，肚子、小腿、脸疏或没有；大小差三四倍，大的周围空一些
export function spots(mesh) {
  const out = [], P = mesh.p, C = mesh.n, order = Array.from({ length: P.length / 3 }, (_, i) => i).sort((a, b) => hash(a, 1, 2) - hash(b, 1, 2));
  for (const i of order) {
    const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; if (z < .004) continue; // 左右对称：只撒一边
    const dense = min(1, bump(x, y, -.45, 1.08, .34, .16) + .8 * bump(x, y, .10, 1.15, .40, .12) + .55 * bump(x, y, .56, 1.30, .14, .26) + .35 * bump(x, y, -.48, .82, .20, .12)); if (y > 1.72 || y < .62 || C[i * 3 + 1] < -.35 || hash(i, 3, 9) > .10 + .8 * dense) continue;
    const big = hash(i, 5, 1) ** 2.6, r = .0085 + .0250 * big * (.4 + .6 * dense), gap = r * 2.2 + .026 + .050 * (1 - dense) + .022 * hash(i, 8, 2); if (z < r * 1.3) continue; if (out.some((s) => hypot(s.x - x, s.y - y, s.z - z) < (gap + s.gap) / 2)) continue; out.push({ x, y, z, r, gap, id: i });
  }
  const near6 = (s) => { const t = [['石青', bump(s.x, s.y, .66, 1.42, .22, .26)], ['石绿', bump(s.x, s.y, .30, 1.10, .26, .22)], ['朱', bump(s.x, s.y, -.50, 1.05, .26, .24)], ['紫', bump(s.x, s.y, -.30, .85, .30, .16) + .15], ['藕红', .32], ['赭', .22 + .3 * smooth(1.1, 1.25, s.y)], ['墨', .07]]; let k = hash(s.id, 11, 4) * t.reduce((a, b) => a + b[1], 0); for (const [c, w] of t) if ((k -= w) <= 0) return c; return '藕红'; };
  for (const s of out) { s.c = near6(s); s.a = .56 + .30 * hash(s.id, 2, 6); }
  const grid = new Map(), G = .1; for (const s of out) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const k = [floor(s.x / G) + a, floor(s.y / G) + b, floor(s.z / G) + c].join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
  return { list: out, near: (x, y, z) => grid.get([floor(x / G), floor(y / G), floor(z / G)].join()) || [] };
}
// 回传底色（线性）和毛的起伏（0–1，近看的光泽和法线用）
export function coat([x, y, z], n, S) {
  const Z = abs(z), P = parted(x, y), g = [0, 0]; WAYS.forEach((d, i) => { g[0] += d[0] * P[i]; g[1] += d[1] * P[i]; });
  const broad = flow(x, y, Z, P, 5, 34, 3), fine = flow(x, y, Z, P, 9, 95, 17), hair = .5 * flow(x, y, Z, P, 26, 330, 5) + .5 * flow(x, y, Z, P, 40, 640, 9);
  let c = N.雪白;
  washes(x, y, Z, n).forEach(([name, k], i) => { if (k < .01) return; const own = flow(x, y, Z, P, 4.2, 26, 40 + i * 13), t = smooth(.86 - k, 1.95 - k, .62 * own + .30 * broad + .22 * fine + .28 * k + .12); c = mix(c, N[name], min(.84, t * (.46 + .56 * k))); }); // 浓的地方连成片，淡的地方只剩一缕缕
  for (const s of S.near(x, y, Z)) { const dx = x - s.x, dy = y - s.y, dz = Z - s.z, a = dx * g[0] + dy * g[1], d = sqrt(max(0, dx * dx + dy * dy + dz * dz - a * a * .50)), k = smooth(s.r * 1.55, s.r * .30, d + (fine - .5) * s.r * .75 + (hair - .5) * .0050); if (k > 0) c = mix(c, N[s.c], k * s.a); }
  const head = P[3]; if (head > 0) { // 脸：鼻梁米金，眼睛一圈深、外面一圈白，往鼻子一道淡墨，鼻头墨，耳里藕红
    const [X, Y, W] = offHead([x, y, Z]), q = (px, py, pz, r) => exp(-(((X - px) ** 2 + (Y - py) ** 2 + (W - pz) ** 2) / r / r)), face = smooth(.81, .85, X), st = .55 + .9 * (fine - .5) + .6 * (broad - .5);
    c = mix(c, N.米金, face * smooth(.35, .9, n[1]) * smooth(1.05, .95, X) * .55 * st); c = mix(c, N.赭, .30 * smooth(.5, 1, n[1]) * smooth(.93, .86, X) * smooth(.80, .85, X) * st); c = mix(c, N.雪白, min(1, 1.2 * q(.880, 1.838, .060, .038)) * .9);
    c = mix(c, N.墨, min(1, 1.8 * exp(-(((X - .905 - (1.822 - Y) * .9) / .010) ** 2)) * smooth(1.775, 1.800, Y) * smooth(1.828, 1.815, Y) * smooth(.02, .035, W)) * .45);
    { const ex = X - .8800, ey = Y - 1.8362, a = ex * .94 - ey * -.342, b = ey * .94 + ex * .342, e = hypot(a / .0232, b / .0172); c = mix(c, [.030, .020, .017], smooth(1.22, .92, e) * smooth(.030, .044, W)); } // 眼睑的边
    c = mix(c, N.雪白, smooth(1.00, 1.045, X) * .7); c = mix(c, [.030, .022, .022], smooth(1.045, 1.060, X + (Y - 1.7125) * .35) * smooth(1.690, 1.702, Y)); c = mix(c, [.06, .035, .03], .8 * exp(-(((Y - 1.6985 + (X - 1.05) * .33) / .0026) ** 2)) * smooth(.975, 1.0, X));
    if (W > .062 && Y > 1.86) { const t = (W - .054) / .20; c = mix(c, N.藕红, .62 * smooth(.15, .7, n[0]) * smooth(1.05, .5, t)); c = mix(c, N.赭, .30 * smooth(0, -.6, n[0]) * st); c = mix(c, N.墨, .5 * smooth(.88, 1.02, t)); }
  }
  return { col: c.map((k) => k * (.86 + .28 * hair)), hair, side: [g[1], -g[0], 0], g };
}
export const HORN = lin(0xfdfcf9), HOOF = lin(0x3b3a3c), EYE_COLOR = [.018, .010, .007];
