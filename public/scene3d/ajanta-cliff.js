// 静山寺 · 阿旃陀的崖：一整张玄武岩的面沿着马蹄形的线弯过去（一层层熔岩流、节理、水痕、长草的岩台），上面照真的次序挖出一排窟口，谷头是瀑布的凹口。
// 沿崖的座标是 s（米，从东往西），高是 y；off(s, y) 是往崖里退多少。哪些窟、什么次序见 docs/sutra/places/ajanta.md，间距是设计。
import { C16, C17, C19, TERRACE, TOP, EDGE, INNER } from '../shared/ajanta.js';
import { Skin, steps, pierced, tunnel, PLAIN } from './cave-kit.js';
import { fbm, noise, smooth } from './foguang-kit.js';
import { tile } from './ajanta-paint.js';

const { abs, min, max, hypot } = Math;
export const RAW = [-4, 0], DARK = [-2, 0], FLOOR = [-3, 0];
// ---------- 崖脚的线：折线、拐角磨圆 ----------
const LINE = [[330, -104, 0], [250, -84, 20], [180, -69, 14], [120, -55, 10], [72, -41, 8], [44, -33, 6], [27, -30, 3], [-36.5, -30, 2.4], [-50.96, -14.6, 2.2], [-50.96, 31, 3], [-52.6, 42, 4], [-57.5, 53, 5], [-66, 63, 5], [-75, 70, 3.6], [-79, 77, 4], [-76, 86, 5], [-62, 97, 7], [-36, 108, 9], [6, 118, 12], [70, 128, 0]];
const PATH = (() => { const p = []; LINE.forEach(([x, z, r], i) => { const a = LINE[i - 1], b = LINE[i + 1]; if (!a || !b) return p.push([x, z]); const la = hypot(a[0] - x, a[1] - z), lb = hypot(b[0] - x, b[1] - z), A = [x + (a[0] - x) / la * r, z + (a[1] - z) / la * r], B = [x + (b[0] - x) / lb * r, z + (b[1] - z) / lb * r]; for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; p.push([u * u * A[0] + 2 * u * t * x + t * t * B[0], u * u * A[1] + 2 * u * t * z + t * t * B[1]]); } }); let s = 0; return p.map((q, i) => { if (i) s += hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return [s, ...q]; }); })();
export const LENGTH = PATH[PATH.length - 1][0];
const seg = (s) => { let a = 0, b = PATH.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (PATH[m][0] <= s) a = m; else b = m; } return a; };
export function line(s) { const i = seg(s), [s0, x0, z0] = PATH[i], [s1, x1, z1] = PATH[i + 1], t = (s - s0) / (s1 - s0); return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; }
export function inward(s) { const [ax, az] = line(max(0, s - 1.2)), [bx, bz] = line(min(LENGTH, s + 1.2)), l = hypot(bx - ax, bz - az); return [(az - bz) / l, (bx - ax) / l]; } // 往崖里的方向
export const sAt = (x, z) => { let best = 1e9, out = 0; for (let i = 1; i < PATH.length; i++) { const [s0, x0, z0] = PATH[i - 1], [s1, x1, z1] = PATH[i], dx = x1 - x0, dz = z1 - z0, t = max(0, min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz))), d = hypot(x - x0 - dx * t, z - z0 - dz * t); if (d < best) { best = d; out = s0 + (s1 - s0) * t; } } return out; };
export const FALL = sAt(-67, 93), S16 = sAt(C16.x, C16.z), S17 = sAt(C17.x, C17.z), S19 = sAt(-50.96, C19.z), WALK = [sAt(27.4, -30), sAt(-52.4, 41)]; // 走得到的这一段

// ---------- 装饰的窟口：不进去 ----------
// k：v 僧房的廊（n 根柱）、c 支提堂（门和大窗）、u 没完工的、d 小门；site 正在凿
const mouth = (no, x, z, y, w, h, d, k, o = {}) => ({ no, s: sAt(x, z), y, w, h, d, k, ...o });
export const MOUTHS = [
  mouth('1', 163, -65, 9, 15, 4.2, 3, 'v', { n: 6, site: true }), mouth('2', 146, -61, 9.4, 11, 3.4, 2.4, 'v', { n: 4 }), mouth('4', 131, -58, 9.6, 13, 4, 2.6, 'v', { n: 8 }), mouth('6', 116.5, -54, 8.9, 9, 3.2, 2.2, 'v', { n: 4 }), mouth('6b', 116.5, -54, 13.4, 9, 3, 2, 'v', { n: 4 }), mouth('7', 104.5, -50.5, 9, 9.6, 3.6, 3, 'v', { n: 4 }), mouth('8', 95.2, -48, 7.4, 5, 2.6, 2, 'd'),
  mouth('9', 86.6, -45.4, 9, 7.6, 8.4, 2, 'c'), mouth('10', 75, -42, 9, 10.4, 11, 2.6, 'c', { open: true }), mouth('11', 63.4, -38.5, 10.2, 8.4, 3, 2.4, 'v', { n: 4 }), mouth('12', 53, -35.6, 9, 7.4, 3.3, 2.2, 'd', { doors: 3 }), mouth('13', 45, -33.4, 9.2, 3.6, 2.4, 2, 'd'), mouth('14', 41, -32, 16.6, 8.6, 3, 2.4, 'u', { n: 4 }), mouth('15', 33, -31, 9, 6.6, 3.1, 2.2, 'v', { n: 2 }),
  mouth('18', -50.96, -5.4, 9, 4.6, 3, 2.4, 'v', { n: 2 }), mouth('20', -50.96, 19.6, 9, 8.6, 3.5, 2.6, 'v', { n: 2 }), mouth('21', -51.8, 36.4, 9, 6.8, 3.2, 2.4, 'v', { n: 4 }), mouth('22', -55, 47.4, 11.8, 4, 2.6, 1.8, 'u', { n: 2 }), mouth('26', -61.5, 57.7, 9, 9.4, 10, 2.4, 'c', { site: true, open: true }),
];
export const frame = (m) => { const [x, z] = line(m.s), n = inward(m.s); return { x, z, n, put: (u, v, d) => [x - n[1] * u + n[0] * d, m.y + v, z + n[0] * u + n[1] * d] }; }; // u 往右（面向窟里），d 往里

// ---------- 崖面 ----------
const crest = (s) => (fbm(s * .021 + 3, 7) - .4) * 11;
const inZone = (s) => smooth(WALK[0] - 1.5, WALK[0] + 1, s) * (1 - smooth(WALK[1] - .5, WALK[1] + 2, s));
export const tall = (s) => 1 - .62 * smooth(FALL + 12, FALL + 60, s) - .25 * smooth(FALL + 60, LENGTH, s); // 南岸的崖矮下去
export function off(s, y) {
  const zone = inZone(s), low = 1 - smooth(13.5, 17, y), calm = zone * low, w = (fbm(s * .045, 3) - .5) * 5 * (1 - calm), v = y + w, free = 1 - calm;
  const back = 1.7 * smooth(19, 20.3, v) + 2.6 * smooth(26.8, 28.4, v) + 2.2 * smooth(32.6, 34, v) + max(0, y - 9) * .035, step = (noise(v * .8, s * .02) - .5) * .5 + (noise(v * 2.1 + 30, s * .05) - .5) * .22;
  const joint = (noise(s * .52 + 40, y * .13) - .5) * 1.1 + (noise(s * 1.35, y * .32 + 9) - .5) * .5, bay = (fbm(s * .035 + 9, y * .02) - .5) * 7, gully = max(0, fbm(s * .13 + 20, y * .03) - .52) * 11;
  let o = back + (step + joint + bay + gully) * free + (.1 + .22 * fbm(s * .5, y * .7)) * calm - .55 * calm * smooth(12.7, 13.7, y); // 窟口上面伸出来的一道岩檐
  o -= 2.5 * (1 - smooth(8.1, 9, y)) * (1 - zone); if (zone > .5 && y < 13) o = max(o, .02);
  const f = abs(s - FALL), g = 1 - smooth(4, 13, f); o += g * (2.2 + 8 * smooth(22.5, 24.5, y) + 5 * smooth(29.5, 31, y) + 4 * smooth(34, 35.2, y)); return o; // 瀑布的凹口：一级一级退进去
}
export const face = (s, y) => { const [x, z] = line(s), [nx, nz] = inward(s), o = off(s, y); return [x + nx * o, z + nz * o]; };
const flatUp = (s, y) => (y <= 9 ? y : 9 + (y - 9) * tall(s));
export const height = (s, y) => flatUp(s, y) + smooth(20, TOP, y) * crest(s) * tall(s); // 崖面上的 y 真的画在多高
export function plateau(s, d) { // 崖顶往里 d 米的地方
  const [nx, nz] = inward(s), [x, z] = line(s), o = off(s, TOP), q = smooth(4, 60, d); return [x + nx * (o + d), height(s, TOP) + .22 * d * (1 - .5 * q) + 7 * (fbm(x * .02 + nx * d * .02, z * .02 + d * .013) - .4) * smooth(5, 40, d) - 60 * smooth(95, 130, d), z + nz * (o + d)];
}
export const ledges = [20.3, 28.4, 34]; // 长草木的岩台，大约这么高

export function* cliff(low) {
  const rock = new Skin(), wall = new Skin(), du = low ? 1.05 : .84, dy = low ? .95 : .78, a = sAt(64, -39), b = sAt(-60, 56), us = steps(a, b, Math.round((b - a) / du)); for (let s = a, g = du * 1.3; s > 2; g = min(low ? 5 : 3.2, g * 1.07)) { s -= g; us.unshift(max(0, s)); } for (let s = b, g = du * 1.3; s < LENGTH - 2; g = min(low ? 6 : 3.6, g * 1.1)) { s += g; us.push(min(LENGTH, s)); }
  const back = [1.4, 3.4, 7, 13, 22, 36, 58, 90, 130], rows = [-2.4, 1, 4, 6.4, 8, 8.7, ...steps(9, TOP, Math.round((TOP - 9) / dy))], vs = [...rows, ...back.map((d) => TOP + d)];
  const at = (s, v) => { if (v > TOP) return plateau(s, v - TOP); const [x, z] = face(s, v); return [x, height(s, v), z]; };
  const flatness = (s, y) => smooth(.5, 1.6, (off(s, y + .4) - off(s, y - .4)) / .8), holes = [];
  const add = (s, y, w, h, rise, o) => holes.push({ u0: s - w / 2, u1: s + w / 2, v0: y, v1: y + h, rise, ...o }); add(S17, TERRACE, C17.half * 2, C17.ph, 0, { key: '17' }); add(S16, TERRACE, C16.half * 2, C16.ph, 0, { key: '16' }); add(S19, TERRACE, C19.court.half * 2, 14, 0, { key: '19' }); for (const m of MOUTHS) add(m.s, m.y, m.w, m.h, m.k === 'c' ? m.h * .42 : 0, { key: m.no, m });
  const tint = (s, v) => { const y = min(v, TOP), g = v > TOP ? 1 : max(flatness(s, y), .35 * smooth(33, 38, y)), hole = holes.reduce((m, h) => { const u = max(0, h.u0 - s, s - h.u1), w = max(0, h.v0 - y, y - h.v1); return max(m, 1 - hypot(u, w) / 1.1); }, 0); return [g, max(0, hole), 1 - smooth(3, 12, abs(s - FALL))]; }; // r 岩台上的土和草、g 窟口边、b 瀑布打湿
  const cache = new Map(), row = new Map(vs.map((v, j) => [v, j])); for (const [j, v] of vs.entries()) { for (const s of us) cache.set(s + ',' + j, at(s, v)); if (j % 6 === 5) yield; } const quick = (s, v) => cache.get(s + ',' + row.get(v)) || at(s, v);
  const world = [0, 1, 0], loops = {}; const out = pierced(rock, { us, vs, holes, at: quick, uv: (s, v) => [s, v], tint, toward: world }); yield; // toward 只看朝上的那部分：崖往后退，朝外的面都带一点朝上
  for (const l of out) loops[l.key] = l;
  for (const l of out) if (l.m) { const m = l.m, f = frame(m), put = (u, v, d) => f.put(l.m.s - u, v - m.y, d); mouthRoom(wall, l, m, put); }
  yield; return { rock, wall, loops };
}
function mouthRoom(skin, l, m, put) {
  const near = m.near = min(...l.pts.map((p) => { const [x, z] = line(m.s), n = inward(m.s); return (p[0] - x) * n[0] + (p[2] - z) * n[1]; })), place = (u, v, d) => put(u, v, near + d), rough = m.k === 'u' || m.site, wallUv = rough ? RAW : PLAIN;
  if (m.k === 'c') return tunnel(skin, l, { place, crisp: true, rings: [{ d: m.d, k: .7 }, { d: m.d, s: .34, t: .78, k: .6 }, { d: m.d + 2, s: .32, t: .78, k: .05 }], uv: (u, v, d) => (d > m.d + .1 ? DARK : RAW), first: .95 });
  tunnel(skin, l, { place, crisp: true, back: false, rings: [{ d: m.d, k: .62 }], uv: (u, v, d, fl) => (fl ? FLOOR : wallUv), first: .95 });
  // 后壁：一扇门、两扇窗（或三扇门），里面是黑的
  const w = m.w / 2, doors = m.k === 'u' ? [[0, .6, 0, 1.7]] : w < 2.6 ? [[0, .5, 0, 1.95]] : m.doors === 3 ? [-1, 0, 1].map((i) => [i * w * .6, .55, 0, 2.1]) : [[0, .62, 0, 2.15], ...(w > 3.4 ? [[-w * .6, .42, .9, 1.8], [w * .6, .42, .9, 1.8]] : [])];
  const back = pierced(skin, { us: steps(m.s - w, m.s + w, max(6, Math.round(m.w / .55))), vs: steps(m.y, m.y + m.h, 8), holes: doors.map(([u, h, a, b]) => ({ u0: m.s + u - h, u1: m.s + u + h, v0: m.y + a, v1: m.y + b })), at: (u, v) => place(u, v, m.d), uv: (u, v) => (rough ? RAW : tile('faded', m.s - u + 20, (v - m.y) * 3.9 / m.h)), tint: (u, v) => [.62, .62, .62], toward: (([a, , c], [d, , e]) => [a - d, 0, c - e])(place(m.s, m.y, 0), place(m.s, m.y, 1)) });
  for (const h of back) tunnel(skin, h, { place: (u, v, d) => place(u, v, m.d + d), rings: [{ d: .4, k: .3 }, { d: 1.2, k: .03 }], uv: () => DARK, first: .5 });
}

// ---------- 平台：贴着崖弯过去的一条地，外沿是一圈断开的岩石 ----------
const away = (list, x, z) => { let best = 1e9; for (let i = 1; i < list.length; i++) { const [ax, az] = list[i - 1], dx = list[i][0] - ax, dz = list[i][1] - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = min(best, hypot(x - ax - dx * t, z - az - dz * t)); } return best; };
export const fromFoot = (x, z) => { const s = sAt(x, z), [lx, lz] = line(s), [nx, nz] = inward(s); return (lx - x) * nx + (lz - z) * nz; }; // 离崖脚几米，往外是正的
export function terrace(low, rim) { // rim：外沿的石头拼进崖的那一张。地面的颜色：r 离崖脚、g 离外沿（见 ajanta-look.js 的 ledge）、b 明暗
  const floorSkin = new Skin(), n = low ? 5 : 8, rows = []; const cave = (c, x) => abs(x - c.x) < c.half + .05;
  EDGE.forEach(([x, z], i) => { if (!i) return; const [ax, az] = EDGE[i - 1], [ix, iz] = INNER[i], [jx, jz] = INNER[i - 1], m = max(1, Math.round(hypot(x - ax, z - az) / (low ? 1.6 : .95))); for (let k = i === 1 ? 0 : 1; k <= m; k++) { const t = k / m, o = [ax + (x - ax) * t, az + (z - az) * t], q = [jx + (ix - jx) * t, jz + (iz - jz) * t]; if (q[1] < -31) q[1] = cave(C16, q[0]) || cave(C17, q[0]) ? -30.3 : -31.4; else if (q[0] < -52 && q[1] > -13) q[0] = abs(q[1] - C19.z) < C19.court.half ? -51.3 : -52.6; rows.push([o, q]); } });
  const grid = (skin, cols, tint, toward) => { const base = rows.map((r, i) => cols(r, i).map(([p, u, c]) => skin.add(p, u, c || tint(p)))), list = []; for (let i = 1; i < base.length; i++) for (let j = 1; j < base[i].length; j++) list.push(base[i - 1][j - 1], base[i][j - 1], base[i][j], base[i - 1][j - 1], base[i][j], base[i - 1][j]); skin.faces(list, () => toward); };
  const lie = (p) => [(max(-1, min(9, fromFoot(p[0], p[2]))) + 1) / 10, min(1, away(EDGE, p[0], p[2]) / 10), 1];
  grid(floorSkin, ([o, q], i) => steps(0, 1, n).map((t) => { const x = o[0] + (q[0] - o[0]) * t, z = o[1] + (q[1] - o[1]) * t, e = 1 - smooth(0, .16, t); return [[x, TERRACE - .014 - .05 * e * noise(i * .7, 3), z], [x, z]]; }), lie, [0, 1, 0]);
  grid(rim, ([o, q], i) => { const l = hypot(q[0] - o[0], q[1] - o[1]), d = [(o[0] - q[0]) / l, (o[1] - q[1]) / l], j = (k, a) => (noise(i * .55 + k * 7, k * 3) - .3) * a; return [[0, 0], [.16, -.1 + j(1, .12)], [.3 + j(2, .5), -.55], [.42 + j(3, .8), -1.15], [1 + j(4, 1), -1.9], [1.7, -3.4]].map(([e, y], k) => [[o[0] + d[0] * e, TERRACE - .015 + y, o[1] + d[1] * e], [i * .9 + 400, 9 + y], [k < 2 ? .5 : k > 4 ? .8 : .12, 0, 0]]); }, null, [0, 1, 0]);
  return floorSkin;
}
