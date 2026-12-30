// 静山寺 · 唐招提寺的地、松、萩、六块踏石、石台（#777）。松、萩、秋天的阔叶树、两样石头的位置都是设计；回廊的前院空着，只有扫过的砂。
import * as T from '../vendor/three.module.min.js';
import { KONDO, KODO, CHUMON, NANDAIMON, CORRIDOR, PAGODA, KURA, KAIDAN, SIX, SEAT, YARD, ROAD, PINES, HAGI } from '../shared/toshodaiji.js';

import { Batch, bx, stack, sheet, place, noise, fbm, smooth, rnd, span, reseed } from './foguang-kit.js';

const PI = Math.PI, { abs, max, min, sin, cos, hypot } = Math;
const houses = [[0, 0, KONDO.px, KONDO.pz + KONDO.n * KONDO.tread], [0, KODO.z, KODO.hw + KODO.side, KODO.hd + KODO.out + 1.5], [0, CHUMON.z, CHUMON.hw + 1, CHUMON.hd + 2.6], [0, NANDAIMON.z, NANDAIMON.hw + 1, NANDAIMON.hd + 2.6], [PAGODA.x, PAGODA.z, PAGODA.half, PAGODA.half], [KAIDAN.x, KAIDAN.z, KAIDAN.half, KAIDAN.half], ...KURA.map((k) => [k.x, k.z, k.hx, k.hz])];
const E = 3.4, inside = (x, z) => x > YARD.x0 - E && x < YARD.x1 + E && z > YARD.z0 - E && z < NANDAIMON.z + 1;
export function land(x, z) { // 寺里平；外面稍有起伏，往东慢慢抬
  const out = max(YARD.x0 - 6 - x, x - YARD.x1 - 6, YARD.z0 - 6 - z, z - ROAD.z1 - 4, 0), n = fbm(x * .025 + 31, z * .025 + 12); return out > 0 ? smooth(0, 60, out) * ((n - .45) * 6 + 9 * smooth(60, 200, x)) : 0;
}
export async function terrain(low, pause = () => {}) {
  const line = (lo, hi, a, b, fine) => { const o = [a]; for (let v = a; v < b;) { v += v < lo ? min(lo - v, 3 + (lo - v) * .2) : v < hi ? fine : 3 + (v - hi) * .2; o.push(min(b, v)); } return o; }, xs = line(-84, 104, -300, 300, low ? 6 : 4), zs = line(-72, 118, -300, 300, low ? 6 : 4), nx = xs.length - 1, nz = zs.length - 1;
  const g = sheet((u, v) => { const x = xs[Math.round(u * nx)], z = zs[Math.round(v * nz)]; return [x, land(x, z), z]; }, nx, nz), p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(p.count * 3), a = new T.Color(), b = new T.Color(); await pause();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), far = hypot(max(0, abs(x - 9) - 92), max(0, abs(z - 14) - 84)); uv.setXY(i, x, z); a.setHex(0x948461).lerp(b.setHex(0x8f8a52), .75 * smooth(4, 40, far) * smooth(.35, .6, noise(x * .035 + 9, z * .035))).lerp(b.setHex(0x6d7046), .7 * smooth(60, 160, far)); c.set([a.r, a.g, a.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}

// 不说明的两样：中门前六块踏石——五块磨凹了、不平，第六块平整；讲堂西边一块石台，朝西
export function stones(b, low) {
  reseed(753); SIX.forEach((s, i) => { const last = i === 5, tilt = last ? 0 : (noise(i * 2.7, 4) - .5) * .10, edge = 14, r = (a) => (last ? 1 : .93 + .13 * noise(cos(a) * 2 + i * 5, sin(a) * 2 + 7));
    const top = (u, v) => { const a = u * PI * 2, q = v, e = (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** -.2, x = cos(a) * e * q * s.hw * r(a), z = sin(a) * e * q * s.hd * r(a); return [x, (last ? .10 : .095 - .055 * (1 - q * q) * (.6 + .6 * noise(x * 2 + i * 3, z * 2)) + tilt * x * .5 + .018 * noise(x * 5 + i, z * 5)) - .03 * smooth(.9, 1, q), z]; };
    b.stone.put(sheet((u, v) => top(u, v), edge * 2, low ? 3 : 5), last ? 0xc3b89f : 0xa89c85, place(0, 0, s.z)); b.stone.put(sheet((u, v) => { const [x, y, z] = top(u, 1); return [x * (1 + .01 * v), y * (1 - v) - .1 * v, z * (1 + .01 * v)]; }, edge * 2, 1, [1, 1], [0, 0, 0]), 0x9c907a, place(0, 0, s.z)); });
  const q = SEAT; b.stone.put(stack([[-.1, q.hx * .82, q.hz * .86], [q.h - .13, q.hx * .82, q.hz * .86]]), 0x9f947f, place(q.x, 0, q.z)); b.stone.put(bx(2 * q.hx, .14, 2 * q.hz, .03), 0xb5aa93, place(q.x, q.h - .07, q.z));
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
export function* plants(low) {
  reseed(20); const out = { pine: PINES.map((p) => [p.x, 0, p.z, p.s]), broad: [], hagi: [], tuft: [], far: [] };
  for (const [x, z, s] of [[-26, 104, 1.1], [31, 106, 1.2], [-52, 110, 1], [60, 109, 1.15], [18, 120, .95], [-16, 123, 1.05]]) out.pine.push([x, land(x, z), z, s]); // 南大门外
  for (const h of HAGI) { const n = low ? 6 : 13; for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / n) * .84; out.hagi.push([h.x + cos(a) * q * max(.05, h.hx - 1.35), 0, h.z + sin(a) * q * max(.05, h.hz - 1.35), .85 + .4 * rnd()]); } } yield;
  for (const [x, z, s] of [[-86, 44, 1.3], [-88, 12, 1.1], [-87, -30, 1.3], [105, 44, 1.2], [106, -10, 1.35], [105, -44, 1.15], [-30, -76, 1.25], [14, -77, 1.4], [52, -76, 1.2], [80, -77, 1.1], [-62, -77, 1.15], [-48, 100, 1.1], [74, 101, 1.2]]) out.broad.push([x, land(x, z), z, s]); // 墙外
  for (let i = 0; i < (low ? 380 : 1300); i++) { const x = span(-80, 99), z = span(-68, 92), w = min(x - YARD.x0, YARD.x1 - x, z - YARD.z0 + 1); if (under(x, z) || court(x, z) || abs(x) < 6 && z > 50 || noise(x * .16, z * .16) < (w < 5 ? .3 : .52)) continue; out.tuft.push([x, 0, z, .8 + 1.0 * rnd()]); } yield;
  for (let i = 0; i < (low ? 260 : 620); i++) { const a = i * 2.39996, q = 128 + 150 * Math.sqrt(rnd()), x = 9 + cos(a) * q * 1.05, z = 12 + sin(a) * q; if (inside(x, z) || abs(x) < 16 && z > 90 || noise(x * .02 + 7, z * .02) < .42 - .0018 * abs(x)) continue; out.far.push([x, land(x, z) - .2, z, .75 + .55 * rnd()]); } return out;
}

