// 静山寺 · 莫高窟的崖：一整张砂砾岩的面（层理、冲沟、崖脚的流沙、崖顶的沙山），上面照真的位置挖出一个个窟口。
// 窟口怎么挖：把格子的边对到洞口的轮廓上，中间的格子拿掉，再顺着轮廓往里推出窟壁（tunnel）。两座窟的四壁、禅室、龛也用这一套。
import * as T from '../vendor/three.module.min.js';
import { C285, C45, DECK, VIEW, FLIGHTS } from '../shared/mogao.js';
import { fbm, noise, smooth } from './foguang-kit.js';
import { uvOf } from './mogao-paint.js';
import { Skin, steps, pierced, tunnel, PLAIN } from './cave-kit.js';

const { abs, min, max, sin, cos, PI, hypot } = Math;
export { Skin, steps, pierced, tunnel, PLAIN };
export const TOP = 28;

// ---------- 崖面 ----------
const crest = (z) => (fbm(z * .021 + 3, 7) - .45) * 9;
const deckTop = (z) => { for (const f of FLIGHTS) { if (z > f.from) return f.y0; if (z >= f.to) return f.y0 + (f.y1 - f.y0) * (z - f.from) / (f.to - f.from); } return 8; };
export function rockX(z, y) { // 崖面在 (z, y) 的 x
  const near = smooth(-55, -50.5, z) * (1 - smooth(22.8, 27, z)) * (1 - smooth(11.2, 14.5, y)), free = 1 - near, far = smooth(62, 130, abs(z));
  const bay = (fbm(z * .045 + 9, y * .012 + 2) - .5) * 6.5 * free, gully = -max(0, fbm(z * .21 + 40, y * .035) - .5) * 6 * free, warp = y + (fbm(z * .035, 5) - .5) * 5;
  const ledge = (noise(warp * .95, 1.5) - .5) * (.28 + .5 * free) + (noise(warp * 2.3 + 40, z * .05) - .5) * .2, lump = (fbm(z * .55 + 20, y * .8 + 60) - .5) * (.22 + .75 * free);
  const lean = max(0, y - 11) * .1 + smooth(12.4, 14, y) * .7 + smooth(18.2, 19.4, y) * .8 + smooth(23, 24.5, y) * .7 + smooth(24, 28.5, y) ** 2 * 3.2;
  let x = -50.05 - lean + bay + gully + ledge * (1 - .4 * near) + lump - 14 * far; if (near > .5) x = min(x, -49.82);
  const heap = max(smooth(24, 31, z) * (1 - .75 * smooth(33, 38, z) * (1 - smooth(41, 47, z))), 1 - smooth(-56, -47, z), .3 * smooth(-49, -44, z) * (1 - smooth(-12, -9, z))) * (.7 + .6 * fbm(z * .13, 3)), h = 1.2 + 3.6 * heap, drift = heap * 4.2 * max(0, 1 - y / h) ** 1.5; // 崖脚堆的流沙
  return max(x, min(-46, x + drift));
}
const sandy = (z, y) => { const a = rockX(z, y + .35), b = rockX(z, y - .35); return smooth(.55, 1.5, (b - a) / .7); }; // 平的地方积沙

// 装饰的窟口：不进去；[z, 底, 宽, 高, 深, 样子]。样子：a 拱顶、有背光的龛；d 前室塌了、露出里面一扇小门；h 只有洞；r 拱顶的洞
export const MOUTHS = (() => {
  const out = [[-6.6, 5.4, 1.9, 2.1, 1.5, 'a'], [-15.9, 8, 1.5, 2, 1.6, 'd'], [-33.4, 8, 1.8, 2.3, 1.7, 'd'], [-37.6, 8.35, 1.4, 1.75, 1, 'a'], [-41.3, 8, 1.7, 2.2, 1.9, 'd'], [-46.6, 8, 2, 2.35, 1.4, 'a'], // 栈道边上看得很清楚的几个
    [28.6, .9, 1.7, 2.2, 1.6, 'd'], [36, .25, 2.2, 2.5, 1.8, 'd'], [41.2, .3, 1.5, 2, 1.5, 'r'], [52, 1.4, 1.6, 2, 1.5, 'h'], [-20.5, .4, 1.6, 2.1, 1.5, 'd'], [-28.6, .2, 1.4, 1.9, 1.5, 'h'], [-36, .4, 2.1, 2.4, 1.6, 'd'], [-44, .3, 1.3, 1.8, 1.4, 'r'], [-24.4, 4.3, 1.8, 2.1, 1.4, 'a'], [-32.6, 4.1, 1.5, 1.9, 1.5, 'd'], [-39.8, 4.5, 1.7, 2, 1.4, 'a'], [-52.5, 5.2, 1.6, 2, 1.4, 'd'],
    [27.2, 4.9, 1.6, 2.1, 1.5, 'a'], [33.6, 4.6, 2, 2.3, 1.8, 'd'], [40, 5, 1.5, 1.9, 1.4, 'a'], [46.6, 4.4, 1.9, 2.2, 1.6, 'd'], [53.4, 5.2, 1.5, 1.8, 1.4, 'h'], [13.4, 8.4, 1.7, 2.1, 1.5, 'd'], [18.6, 8.1, 2.3, 2.6, 1.8, 'a'], [24, 8.7, 1.5, 2, 1.5, 'd'], [30.2, 9, 1.7, 2.1, 1.5, 'd'], [36.6, 8.6, 1.5, 1.9, 1.4, 'a'], [43, 9.1, 2, 2.3, 1.6, 'd'], [50, 8.8, 1.5, 1.9, 1.4, 'r']];
  for (const [y, a, b, gap, k] of [[14.4, -55, 57, 5.1, 1], [19.7, -53, 56, 6.3, .9], [24, -46, 50, 11.5, .6]]) for (let z = a, i = 0; z < b; i++) { const r = noise(z * 1.7, y), w = (1.2 + 1.2 * r) * k; out.push([z, y + (noise(z * .6, y + 3) - .5) * 1.1, w, w * (1 + .3 * noise(z, 9)) + .25, 1.2 + .8 * r, 'adrdhad'[(i * 3 + Math.floor(y)) % 7]]); z += gap * (.72 + .6 * noise(z * .9, y + 8)); }
  return out;
})();

export async function cliff(low, breathe) {
  const rock = new Skin(), wall = new Skin(), dz = low ? .8 : .5, dy = low ? .7 : .45, zs = [], ys = steps(-1.4, TOP, Math.round((TOP + 1.4) / dy)); for (let z = 59, g = 1.4; z < 230; g *= low ? 1.42 : 1.26, z += g) { zs.push(z); zs.unshift(-z); } zs.splice(zs.length / 2, 0, ...steps(-59, 59, Math.round(118 / dz)).slice(1, -1));
  const back = [1.2, 3, 6, 10, 16, 24, 34, 48, 66, 90, 125], vs = [...ys, ...back.map((d) => TOP + d)];
  const X = new Map(), at = (z, v) => { const y = min(v, TOP), d = v - y, up = smooth(19, TOP, y) * crest(z), x = rockX(z, y); if (!d) return [x, y + up, z]; const q = smooth(3, 26, d), dune = 3 + 27 * smooth(8, 82, d) * (.55 + .75 * fbm(z * .012 + d * .004, 21)) - 26 * smooth(90, 125, d); return [x - d, TOP + up * (1 - .5 * q) + .5 * smooth(0, 4, d) + q * dune, z]; };
  const tint = (z, v) => { const y = min(v, TOP), s = v > TOP + 2 ? 1 : max(sandy(z, y), v > TOP ? .7 : 0), hole = holes.reduce((m, h) => { const du = max(0, h.u0 - z, z - h.u1), dv = max(0, h.v0 - y, y - h.v1); return max(m, 1 - hypot(du, dv) / .9); }, 0); return [s, max(0, hole), 1]; }; // r 流沙、g 离洞口多近（灰泥残片、烟熏）
  const mouth = (z, y, w, h, rise) => ({ u0: z - w / 2, u1: z + w / 2, v0: y, v1: y + h, rise }), doors = [C285, C45].map((c) => mouth(c.z, c.y, c.fore.half * 2, c.fore.h, 0)), holes = [...doors, ...MOUTHS.map(([z, y, w, h, , k]) => mouth(z, y, w, h, 'ar'.includes(k) ? w * .42 : 0))];
  // 先把每一点算好（分段），再一次拼起来
  const cache = new Map(); for (const [j, v] of vs.entries()) { await breathe(); for (const z of zs) cache.set(z + ',' + j, at(z, v)); } const row = new Map(vs.map((v, j) => [v, j])), quick = (z, v) => cache.get(z + ',' + row.get(v)) || at(z, v);
  const spec = { us: zs, vs, holes, at: quick, uv: (z, v) => [z, v], tint, toward: [1, .5, 0] }; await breathe(); const loops = pierced(rock, spec); await breathe();
  loops.slice(2).forEach((l, i) => {
    const [z, y, w, h, d, k] = MOUTHS[i], face = min(...l.pts.map((p) => p[0])), place = (u, v, q) => [face - q, v, u], mid = (v) => (v - y) / h;
    if (k === 'a') tunnel(wall, l, { place, rings: [{ d: d * .35, s: 1, k: .8 }, { d: d * .7, s: .94, t: .97, k: .66 }, { d: d * .93, s: .78, t: .9, k: .58 }, { d, s: .45, t: .7, k: .55 }], uv: (u, v, q, floor) => (floor ? PLAIN : uvOf('niche285', .95 + max(-.94, min(.94, (u - z) / w * 1.8)), .06 + 2 * max(0, min(1, mid(v))))), first: .95 });
    else if (k === 'd') tunnel(wall, l, { place, crisp: true, rings: [{ d, k: .6 }, { d, s: .46, t: .74, k: .55 }, { d: d + 1.3, s: .44, t: .74, k: .05 }], uv: (u, v, q, floor) => (i % 3 || floor || q < d - .01 ? PLAIN : uvOf('west45', 2.75 + (u - z) / w * 5.2, .1 + 2.9 * mid(v))), first: .95 });
    else tunnel(wall, l, { place, rings: [{ d: .5, s: .97, k: .7 }, { d: d + .8, s: .9, t: .96, k: .06 }], uv: () => [-2, 0], first: 1 });
  });
  return { rock, wall, doors: loops.slice(0, 2) };
}
export { deckTop, DECK, VIEW };
