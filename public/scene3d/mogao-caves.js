// 静山寺 · 莫高窟走得进去的两座：第 285 窟（西魏：两边各四间小禅室、覆斗顶、中心方坛）和第 45 窟（盛唐：西壁敞口大龛、覆斗顶团花藻井，龛里空着）。
// 尺寸只从 shared/mogao.js 读；哪些有依据、哪些是设计见 docs/sutra/places/mogao.md。
import { C285, C45, CELLS, CELL, ALTAR } from '../shared/mogao.js';
import { fbm, smooth } from './foguang-kit.js';
import { Skin, pierced, tunnel, steps, PLAIN } from './mogao-cliff.js';
import { uvOf, SPOTS } from './mogao-paint.js';

const { max, min, abs, hypot } = Math, FLOOR = [-3, 0], EARTH = [-4, 0], wob = (a, b) => (fbm(a * .9 + 30, b * .9 + 11) - .5) * .05; // 手抹的墙，不是一块玻璃
// 四壁：从里面看，u 从左到右、v 从地面往上 → 世界座标
const FACES = (c) => { const w = c.way - c.back, L = c.half * 2; return {
  west: { len: L, at: (u, v, d) => [c.back - d, c.y + v, c.z + c.half - u], out: [1, 0, 0] }, east: { len: L, at: (u, v, d) => [c.way + d, c.y + v, c.z - c.half + u], out: [-1, 0, 0] },
  north: { len: w, at: (u, v, d) => [c.back + u, c.y + v, c.z - c.half - d], out: [0, 0, 1] }, south: { len: w, at: (u, v, d) => [c.way - u, c.y + v, c.z + c.half + d], out: [0, 0, -1] },
}; };

export function cave(skin, c, door, low) {
  const F = FACES(c), t285 = c === C285, seg = low ? .32 : .2, n = (l) => max(2, Math.round(l / seg)), grey = (k) => [k, k, k], pass = c.pass, dusk = (v, len) => (u, y) => grey(1 - .22 * (1 - smooth(0, .35, y)) - .14 * (1 - smooth(0, .4, min(u, len - u))) - .1 * smooth(v - .5, v, y));
  // 前室：从崖面的洞口推进来；底墙开甬道的口
  tunnel(skin, door, { place: (u, v, d) => [c.front - d, v, u], back: false, crisp: true, rings: [{ d: .1 }, { d: c.front - c.hall, k: .8 }], uv: (u, v, d, floor) => (floor ? FLOOR : PLAIN) });
  const fw = c.fore.half, back = pierced(skin, { us: steps(-fw, fw, n(fw * 2)), vs: steps(0, c.fore.h, n(c.fore.h)), holes: [{ u0: -pass.half, u1: pass.half, v0: 0, v1: pass.h }], at: (u, v) => [c.hall, c.y + v, c.z + u], uv: (u, v) => uvOf('west45', 2.75 + u * 1.02, .05 + v * .95), tint: dusk(c.fore.h, 99), toward: [1, 0, 0] })[0];
  tunnel(skin, back, { place: (u, v, d) => [c.hall - d, c.y + v, c.z + u], back: false, crisp: true, rings: [{ d: (c.hall - c.way) / 2, k: .92 }, { d: c.hall - c.way, k: .85 }], uv: (u, v, d, floor) => (floor ? FLOOR : PLAIN) });
  // 四壁
  const wall = (key, spot, holes, sub = 1) => { const f = F[key], [, , , , W, H] = SPOTS[spot], us = steps(0, f.len, n(f.len) * sub), vs = steps(0, c.wall, n(c.wall) * sub); return pierced(skin, { us, vs, holes, at: (u, v) => { const e = min(u, f.len - u, v, c.wall - v), k = holes.some((h) => u > h.u0 - .05 && u < h.u1 + .05 && v < h.v1 + .05) ? 0 : smooth(0, .4, e); return f.at(u, v, wob(u + key.length * 7, v) * k); }, uv: (u, v) => uvOf(spot, u / f.len * W, v / c.wall * H), tint: dusk(c.wall, f.len), toward: f.out }); };
  const gate = [{ u0: c.half - pass.half, u1: c.half + pass.half, v0: 0, v1: pass.h }], sub = low ? 1 : 2;
  if (t285) {
    wall('east', 'east285', gate); const [big, ...small] = wall('west', 'west285', [{ u0: 2.35, u1: 4.05, v0: .72, v1: 2.65, rise: .85 }, ...[1, 5.4].map((u) => ({ u0: u - .4, u1: u + .4, v0: .95, v1: 2.02, rise: .4 }))], sub);
    const apse = (l, d, H) => { const cu = (l.u0 + l.u1) / 2, w = l.u1 - l.u0; tunnel(skin, l, { place: F.west.at, pivot: [cu, l.v0], rings: [.18, .42, .66, .86, .97, 1].map((q, i) => { const s = Math.sqrt(1 - q * q * .96); return { d: d * q, s: .25 + .75 * s, t: .55 + .45 * s, k: .98 - .06 * i }; }), uv: (u, v, q, floor) => (floor ? PLAIN : uvOf('niche285', .95 + (u - cu) / w * 1.84, .08 + (v - l.v0) / H * 2)) }); };
    apse(big, 1.05, 1.93); for (const l of small) apse(l, .6, 1.07);
    for (const [key, s] of [['north', -1], ['south', 1]]) { const f = F[key], own = CELLS.filter((q) => q.s === s); for (const l of wall(key, key + '285', own.map((q) => { const u = s < 0 ? q.x - c.back : c.way - q.x; return { u0: u - CELL.half, u1: u + CELL.half, v0: 0, v1: CELL.h, rise: CELL.half }; }), sub)) tunnel(skin, l, { place: f.at, rings: [{ d: .12, k: .95 }, { d: CELL.depth * .55, k: .8 }, { d: CELL.depth * .92, s: .985, k: .62 }, { d: CELL.depth, s: .93, k: .55 }], uv: (u, v, d, floor) => (floor ? EARTH : PLAIN) }); }
  } else {
    wall('east', 'side45', gate); wall('north', 'side45', []); wall('south', 'side45', []); const [big] = wall('west', 'west45', [{ u0: c.half - 1.5, u1: c.half + 1.5, v0: .62, v1: 2.86, rise: 0 }], sub);
    tunnel(skin, big, { place: F.west.at, crisp: true, rings: [{ d: .6, s: .985, k: .95 }, { d: 1.2, s: .93, t: .985, k: .85 }], uv: (u, v, d, floor) => (floor ? PLAIN : uvOf('niche45', 1.5 + (u - c.half) * (d > .1 ? .99 : 1), .12 + (v - .62) * 1.28)) }); // 敞口龛：平面近方，里面空着
  }
  // 四披、藻井
  const rise = c.top - c.wall, tw = (c.way - c.back) / 2, mid = (c.way + c.back) / 2, run = c.half - c.crown, len = hypot(run, rise), m = low ? 6 : 10;
  for (const [key, spot] of Object.entries(t285 ? { east: 'slopeE', north: 'slopeN', west: 'slopeW', south: 'slopeS' } : { east: 'slope45', north: 'slope45', west: 'slope45', south: 'slope45' })) {
    const f = F[key], W = SPOTS[spot][4], H = SPOTS[spot][5]; pierced(skin, { us: steps(-1, 1, m * 2), vs: steps(0, 1, m), at: (s, t) => { const w = c.half + (c.crown - c.half) * t, sag = .05 * Math.sin(Math.PI * t); return f.at(f.len / 2 + s * w, c.wall + rise * t + sag, -run * t); }, uv: (s, t) => uvOf(spot, W / 2 + s * (c.half + (c.crown - c.half) * t) * W / (c.half * 2), t * H), tint: (s, t) => grey(.86 + .1 * t - .08 * smooth(.8, 1, abs(s))), toward: [f.out[0], -1, f.out[2]] });
  }
  const crown = t285 ? 'crown285' : 'crown45', q = SPOTS[crown][4]; pierced(skin, { us: steps(-1, 1, 6), vs: steps(-1, 1, 6), at: (a, b) => [mid + a * c.crown, c.y + c.top + .07 * (1 - max(a * a, b * b)), c.z + b * c.crown], uv: (a, b) => uvOf(crown, (a + 1) / 2 * q, (b + 1) / 2 * q), tint: () => grey(.94), toward: [0, -1, 0] });
  // 地面：踩得中间略低
  pierced(skin, { us: steps(-1, 1, m * 2), vs: steps(-1, 1, m * 2), at: (a, b) => [mid + a * tw, c.y - .015 * (1 - max(a * a, b * b)) + .004, c.z + b * c.half], uv: () => (t285 ? EARTH : FLOOR), tint: (a, b) => grey(1 - .3 * smooth(.86, 1, max(abs(a), abs(b)))), toward: [0, 1, 0] });
}
// 中心的方坛：不高，土坯抹灰，边磨圆了（设计；上面什么也不放，只有一盏小灯）
export function altar(skin) {
  const { x, z, half: r, h } = ALTAR, y = C285.y, R = [[r + .06, 0], [r + .06, .07], [r + .03, .09], [r, .1], [r - .015, h - .05], [r - .04, h - .01], [r - .1, h]], N = 48, P = (q, i) => { const a = i / N * 4, s = Math.floor(a) % 4, t = (a - Math.floor(a)) * 2 - 1, f = q / (1 + abs(t) ** 14) ** (1 / 14), u = t * f, k = f; return [[k, u], [-u, k], [-k, -u], [u, -k]][s]; };
  const rows = R.map(([q, v], j) => Array.from({ length: N }, (_, i) => { const [a, b] = P(q, i); return skin.add([x + a + wob(a * 3, b * 3 + v) * .4, y + v, z + b], [-1, 1], [.62 + .38 * min(1, j / 4), .9, .9]); })), list = []; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const a = rows[j][i], b = rows[j][(i + 1) % N], c = rows[j + 1][(i + 1) % N], d = rows[j + 1][i]; list.push(a, b, c, a, c, d); } skin.faces(list, (p) => [p[0] - x, .1, p[2] - z]);
  const mid = skin.add([x, y + h + .008, z], [-1, 1], [1, 1, 1]), rim = rows[R.length - 1]; skin.faces(rim.flatMap((k, i) => [mid, k, rim[(i + 1) % N]]), () => [0, 1, 0]);
}
export const LAMPS = [{ x: ALTAR.x - .5, y: C285.y + ALTAR.h + .1, z: ALTAR.z }, { x: C45.back - .45, y: C45.y + .62 + .1, z: C45.z }];
