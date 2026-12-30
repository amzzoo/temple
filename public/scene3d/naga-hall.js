// 静山寺 · 海龙王大殿（#762）：60 × 44 米、三重屋顶。经（佛说海龙王经卷三）：「以紺琉璃、紫磨黃金而雜挍成」「七寶為欄楯」「化立師子座」。
// 其余（几重顶、几根柱、圆拱、天井、藻井、尺寸）是设计。原点在殿的中心、海底的高度；高度都从海底量起。
// 飞的时候撞到的外形在 shared/naga.js 的 TIERS，这里改了高和宽，那边跟着改（test/naga-scene.test.js 核对）。
import * as T from '../vendor/three.module.min.js';
import { dragon } from './naga-parts.js';
import { Relief, AMBER, LOTUS, BRANCH, FISH, WINDOW } from './naga-forms.js';
import { HALL, PILLARS } from '../shared/naga.js';

const PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z), up = [0, 1, 0], UP = [up, up, up, up], turn = (ry) => new T.Matrix4().makeRotationY(ry);
export const BEAM = 12.3, NAVE = Object.freeze({ x: 12.5, z: 13.5, y: 20.6 }); // 檐柱顶的梁；中间高起来的天井

// 高台的四面和台阶（台面由 naga-scene.js 用地的材质铺）。at：台的中心在这份几何里的位置
export function deck(m, d, ax = 0, az = 0) {
  const { hw, hd, low, high } = d, x0 = ax - hw, x1 = ax + hw, z0 = az - hd, z1 = az + hd, H = high - low;
  m.ink('navy', 1.2).course(x0 - .3, z0 - .3, x1 + .3, z1 + .3, low, low + .12, 'gems');
  if (H > 1.7) { m.ink('coral').course(x0, z0, x1, z1, low + .1, low + .42, 'gems', 'sewn', -.1); m.ink('lapis').course(x0 - .02, z0 - .02, x1 + .02, z1 + .02, low + .42, high - .34, 'dragon'); m.ink('shell').course(x0, z0, x1, z1, high - .34, high - .06, 'gems', 'sewn', .22); }
  else { m.ink('aqua').course(x0 - .1, z0 - .1, x1 + .1, z1 + .1, low + .1, low + H * .52, 'petal', 'sewn', .06); m.ink('lapis').course(x0, z0, x1, z1, low + H * .52, high - .3, 'scroll'); m.ink('coral').course(x0, z0, x1, z1, high - .3, high - .06, 'gems', 'sewn', .22); }
  m.ink('gold').course(x0 - .24, z0 - .24, x1 + .24, z1 + .24, high - .06, high, 'gems'); for (const [a, b, c, e] of [[x0 - .24, z1, x1 + .24, z1 + .24], [x0 - .24, z0 - .24, x1 + .24, z0], [x0 - .24, z0, x0, z1], [x1, z0, x1 + .24, z1]]) m.ink('shell', .9).quad([a, high, e], [c, high, e], [c, high, b], [a, high, b], UP);
  for (const [side, half, run] of d.steps) {
    const n = Math.round(H / .17), t = run / n, r = H / n, e = side === 's' ? hd : side === 'n' ? hd : hw;
    m.at(turn({ s: 0, n: PI, e: PI / 2, w: -PI / 2 }[side]).setPosition(ax, 0, az), () => {
      for (let i = 0; i < n; i++) { const z = e + run - i * t, y = low + (i + .5) * r; for (const [a, b, key, k] of half > 5 ? [[-half, -2.2, 'shell', .85], [-2.2, 2.2, 'gold', .95], [2.2, half, 'shell', .85]] : [[-half, half, 'shell', .85]]) { m.ink(key, k).quad([a, y, z], [b, y, z], [b, y, z - t], [a, y, z - t], UP); m.ink(key, k * .65).quad([a, y - r, z], [b, y - r, z], [b, y, z], [a, y, z]); } }
      m.thin(() => { for (const s of [-1, 1]) { const a = s * half, b = s * (half + .5), q = [[b, low, e + run + .1], [b, low, e], [b, high + .08, e], [b, low + .14, e + run + .1]]; m.ink('lapis').strip(s > 0 ? q : [q[1], q[0], q[3], q[2]], 'scroll', 0, .5); m.ink('shell').quad([a, low + .14, e + run + .1], [b, low + .14, e + run + .1], [b, high + .08, e], [a, high + .08, e]).quad([a, low, e + run + .1], [b, low, e + run + .1], [b, low + .14, e + run + .1], [a, low + .14, e + run + .1]).quad([a, low, e], [a, low, e + run], [a, low + .14, e + run], [a, high + .08, e]); } });
    });
  }
  return m;
}
const windows = (every = 0) => (i, n) => (every && i % every === every - 1 ? [LOTUS, 'navy'] : [WINDOW, AMBER, .85]);
// 屋檐下一圈斗拱
function brackets(m, hx, hz, y0, y1, reach, step) {
  const one = (x, z, dx, dz) => { for (const [a, b, c, key] of [[.18, 0, .5, 'gold'], [.3, .5, 1, 'aqua']]) { const o = reach * (.45 + .55 * c), p = Math.abs(dx) ? [x - o, z - a, x + o, z + a] : [x - a, z - o, x + a, z + o]; m.ink(key).box(p[0], y0 + (y1 - y0) * b, p[1], p[2], y0 + (y1 - y0) * c, p[3]); } };
  for (const [L, H, w] of [[hx, hz, 0], [hz, hx, 1]]) { const n = Math.round(2 * L / step); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const u = -L + 2 * L * i / n; if (w && (i === 0 || i === n)) continue; if (w) one(s * H, u, s, 0); else one(u, s * H, 0, s); } }
}

export function hall(low) {
  const m = new Relief(), F = HALL.high, B = BEAM, { hw, hd } = HALL, cx = 27.5, cz = 19.5, N = low ? 8 : 14, S = low ? 3 : 5;
  deck(m, HALL);
  // 檐柱之间的圆拱：正面七间、两侧各五间；梁上一圈龙，嵌宝的边，斗拱
  const front = [[0, 5.5], [9, 3.5], [16.15, 3.65], [23.65, 3.85]].flatMap(([x, h]) => (x ? [[-x, h], [x, h]] : [[0, h]]));
  for (const [x, h] of front) m.arch(x, h - .85, B - .35 - (h - .85), h, B, cz - .28, cz + .28, h > 5 ? N + 4 : N);
  for (const s of [-1, 1]) m.at(turn(s * PI / 2), () => { for (let i = -2; i <= 2; i++) m.arch(i * 7.8, 3, B - 3.35, 3.9, B, cx - .28, cx + .28, N); });
  m.ink('gold').course(-cx - .75, -cz - .75, cx + .75, cz + .75, B, B + .16, 'gems'); m.ink('lapis').course(-cx - .6, -cz - .6, cx + .6, cz + .6, B + .16, B + 1.16, 'dragon'); m.ink('coral').course(-cx - .6, -cz - .6, cx + .6, cz + .6, B + 1.16, B + 1.46, 'gems', 'sewn', .3);
  brackets(m, cx + .6, cz + .6, B + 1.05, B + 1.95, 1.9, low ? 5.6 : 2.75);
  const wide = low ? [-1, -.86, -.5, .5, .86, 1] : [-1, -.965, -.91, -.82, -.55, 0, .55, .82, .91, .965, 1], net = (ex, ez, y, h) => { m.ink('gold', 1.1); for (const s of [-1, 1]) { const x = ex * .8, z = ez * .8; m.net([[-x, y - h, s * ez], [x, y - h, s * ez], [x, y, s * ez], [-x, y, s * ez]], Math.round(2 * x / h / 1.2)); m.net([[s * ex, y - h, -z], [s * ex, y - h, z], [s * ex, y, z], [s * ex, y, -z]], Math.round(2 * z / h / 1.2)); } };
  m.tiled({ ex: 35, ez: 27, tx: 19.9, tz: 14.4, y0: 14.5, y1: 18.3, lift: 2, steps: S + 1, tile: 'navy', across: wide, deep: .6, ridge: .34, open: [18.9, 13.4] }); net(34.8, 26.8, 13.9, 1); // 金交露挂在檐口
  // 二重、三重：一圈圈圆拱的窗，里面有光
  const storey = (x, z, y0, y1) => { m.ink('aqua').course(-x - .3, -z - .3, x + .3, z + .3, y0, y0 + .75, 'petal', 'sewn', .2); m.bays(-x, -z, x, z, y0 + .75, y1 - 1.3, windows(), 'sewn'); m.ink('lapis').course(-x - .1, -z - .1, x + .1, z + .1, y1 - 1.3, y1 - .55, 'scroll', 'sewn', .1); m.ink('coral').course(-x - .2, -z - .2, x + .2, z + .2, y1 - .55, y1 - .2, 'gems', 'sewn', .3); brackets(m, x + .2, z + .2, y1 - .35, y1 + .2, 1.4, low ? 5 : 2.4); };
  storey(19, 13.5, 17.7, 22.4); m.tiled({ ex: 24.6, ez: 18.4, tx: 13.2, tz: 8.7, y0: 22.8, y1: 25.9, lift: 1.9, steps: S, tile: 'navy', across: wide, deep: .5, ridge: .3 }); net(24.4, 18.2, 22.35, .8);
  storey(12.5, 8, 25.3, 29.1); m.tiled({ ex: 15.6, ez: 11.3, tx: 8.4, tz: .4, y0: 29.5, y1: 33.6, lift: 1.8, steps: S, tile: 'navy', across: wide, deep: .5, ridge: .3 });
  // 正脊：两头是翘起的鳍，中间莲花托着明珠
  const r = 33.6; m.ink('lapis').course(-8.7, -.34, 8.7, .34, r - .1, r + .8, 'scroll', 'sn'); m.ink('gold').box(-8.8, r + .8, -.45, 8.8, r + 1, .45);
  for (const s of [-1, 1]) { m.ink('gold').tube([V(s * 7.8, r + .5, 0), V(s * 8.9, r + 1, 0), V(s * 9.4, r + 1.9, 0), V(s * 9, r + 2.8, 0), V(s * 8.2, r + 3.1, 0)], [.42, .56, .45, .28, .05], 8, .6); for (let i = 0; i < 5; i++) { const y = r + .8 + i * .42; m.ink('aqua').thin(() => m.tri([s * 9.4, y, 0], [s * 9.4, y + .42, 0], [s * 10.1, y + .6, 0])); } }
  m.lathe(0, 0, [[1, r + 1], [1.3, r + 1.25, 'gold'], [.5, r + 1.5, 'gold'], [1.05, r + 1.85, 'aqua'], [.45, r + 2.05, 'gold']], 14, .06); m.ink('pearl', 1, 1.8).ball(0, r + 2.7, 0, .75, 14); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, P = (q, y, e = 0) => [Math.cos(a + e) * q, r + y, Math.sin(a + e) * q]; m.ink('gold', 1, .45).thin(() => m.tri(P(.8, 2.2, -.25), P(.8, 2.2, .25), P(.6, 4))); }

  // ---- 殿里 ----
  const { x: nx, z: nz, y: ny } = NAVE, cell = 3.9; // 两旁低的平顶：一格一朵莲花；中间天井高 17 米，四面高窗
  const roofPanel = (a, b, c, d, y) => m.ink('navy', 2.1, .1).panel([[a, y, b], [c, y, b], [c, y, d], [a, y, d]], LOTUS);
  const grid = (x0, x1, z0, z1, y) => { const nX = Math.round((x1 - x0) / cell), nZ = Math.round((z1 - z0) / cell); for (let i = 0; i < nX; i++) for (let j = 0; j < nZ; j++) roofPanel(x0 + (x1 - x0) * i / nX, z0 + (z1 - z0) * j / nZ, x0 + (x1 - x0) * (i + 1) / nX, z0 + (z1 - z0) * (j + 1) / nZ, y); };
  for (const s of [-1, 1]) { grid(s > 0 ? nx + .3 : -cx - .6, s > 0 ? cx + .6 : -nx - .3, -cz - .6, cz + .6, B + .02); grid(-nx - .3, nx + .3, s > 0 ? nz : -cz - .6, s > 0 ? cz + .6 : -nz, B + .02); }
  grid(-nx, nx, -nz, nz, ny);
  const inner = (y0, y1, band, key, glow) => { const L = repeatsOf(band, y1 - y0), q = (a, b) => [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]]; for (const [a, b] of [[[-nx, -nz], [nx, -nz]], [[nx, -nz], [nx, nz]], [[nx, nz], [-nx, nz]], [[-nx, nz], [-nx, -nz]]]) { const w = Math.hypot(a[0] - b[0], a[1] - b[1]); m.ink(key, 1, glow); if (band === 'panels') { const n = Math.round(w / (y1 - y0)); for (let i = 0; i < n; i++) { const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; m.panel(q(P(i / n), P((i + 1) / n)), WINDOW); } } else m.strip(q(a, b), band, 0, Math.max(1, Math.round(w / L))); } };
  m.thin(() => { inner(B, B + .5, 'gems', 'coral'); inner(B + .5, B + 2.5, 'dragon', 'lapis', .1); inner(B + 2.5, B + 3, 'gems', 'shell'); inner(B + 3, B + 6.6, 'panels', AMBER, .7); inner(B + 6.6, B + 7.6, 'scroll', 'lapis', .08); inner(B + 7.6, ny, 'gems', 'coral'); });
  for (const s of [-1, 1]) m.at(turn(s * PI / 2), () => { for (let i = -1; i <= 1; i++) m.arch(i * 7.8, 3, B - 3.35, 3.9, B, nx - .25, nx + .25, N); }); // 天井两边的拱廊
  // 后壁：中间一整片包金的水纹，两边是龛
  const zb = -20.6; m.ink('night', 1.6).box(-27.2, F, zb - .7, 27.2, B, zb + .68, false); const face = (x0, x1, y0, y1, band, key, u, dz = .7) => m.ink(key).strip([[x0, y0, zb + dz], [x1, y0, zb + dz], [x1, y1, zb + dz], [x0, y1, zb + dz]], band, 0, u);
  face(-27.2, 27.2, F, F + 1, 'petal', 'aqua', 6); face(-27.2, 27.2, B - .5, B, 'gems', 'coral', 14); face(-27.2, 27.2, B - 2.1, B - .5, 'dragon', 'lapis', 5); for (let k = 0; k < 3; k++) face(-9.2, 9.2, F + 1 + k * 1.95, F + 2.95 + k * 1.95, 'wave', 'lapis', 1);
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const a = s * (9.6 + i * 4.4), b = s * (9.6 + (i + 1) * 4.4), [p, q] = [Math.min(a, b), Math.max(a, b)]; m.ink(['lapis', 'agate', 'lapis', 'agate'][i], 1.2).panel([[p, F + 2, zb + .72], [q, F + 2, zb + .72], [q, F + 6.4, zb + .72], [p, F + 6.4, zb + .72]], [BRANCH, FISH, LOTUS, BRANCH][i]); } }
  for (let k = 0; k < 4; k++) m.ink('lapis').strip([[27.2, F + k * 2.2, zb - .72], [-27.2, F + k * 2.2, zb - .72], [-27.2, F + (k + 1) * 2.2, zb - .72], [27.2, F + (k + 1) * 2.2, zb - .72]], 'wave', 0, 3);
  return m.done();
}
const repeatsOf = (band, h) => ({ gems: 16, dragon: 6.4, scroll: 10.7 })[band] * h || 1;

// 柱：莲花座、绀琉璃的身、几道金箍、莲花头。H 高、r 半径；coil：盘一条龙，头朝 +x；pearl：柱顶托一颗明珠
export function pillar({ H = 9, r = .85, coil = false, pearl = false, low = false }) {
  const m = new Relief(), n = low ? 8 : 14, k = r / .85, top = pearl ? H - 2.2 * k : H;
  m.lathe(0, 0, [[r * 1.7, 0], [r * 1.7, .25 * k, 'gold'], [r * 1.42, .4 * k, 'shell']], n); m.ink('aqua').drum(0, 0, r * 1.5, .4 * k, r * 1.12, 1.05 * k, n, 'petal', 1); m.lathe(0, 0, [[r * 1.12, 1.05 * k], [r * 1.1, 1.18 * k, 'gold'], [r, 1.2 * k, 'gold']], n);
  const y0 = 1.2 * k, y1 = top - 1.6 * k; m.ink('lapis').drum(0, 0, r, y0, r * .98, y0 + .75 * k, n, 'scroll', 1); m.lathe(0, 0, [[r * .98, y0 + .75 * k], [r * .92, (y0 + y1) * .5, 'lapis'], [r * .9, y1 - .55 * k, 'lapis']], n); m.ink('coral').drum(0, 0, r * .95, y1 - .55 * k, r * .95, y1, n, 'gems', 1);
  m.ink('aqua').drum(0, 0, r * .92, y1, r * 1.5, y1 + .8 * k, n, 'petal', 1); m.lathe(0, 0, [[r * 1.5, y1 + .8 * k], [r * 1.12, y1 + .95 * k, 'gold'], [r * 1.35, y1 + 1.15 * k, 'gold'], [r * 1.35, top, 'gold'], ...(pearl ? [[.01, top, 'gold']] : [])], n);
  if (pearl) { m.lathe(0, 0, [[r * .7, top], [r * 1.25, top + .55 * k, 'jade'], [r * .5, top + .6 * k, 'gold']], n, .06); m.ink('pearl', 1, 1.7).ball(0, top + 1.3 * k, 0, .82 * k, low ? 8 : 14); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, P = (q, y, e = 0) => [Math.cos(a + e) * q * k, top + y * k, Math.sin(a + e) * q * k]; m.ink('gold', 1, .45).thin(() => m.tri(P(.95, .7, -.3), P(.95, .7, .3), P(.8, 2.5))); } }
  if (coil) dragon(m, r * .92, y0 + .5, y1 - .4, H > 8 ? 3.25 : 2.75, PI, low ? 2 : true); return m.done();
}
export const plainPillars = (tall) => PILLARS.filter((p) => !p.dragon && p.tall === tall);
export function chandelier() { // 天井里挂下来的宝灯
  const m = new Relief(); m.ink('gold').tube([V(0, 0, 0), V(0, -5.2, 0)], [.05, .05], 4); m.lathe(0, 0, [[.1, -5], [.9, -5.5, 'gold'], [1.25, -5.75, 'jade'], [1.3, -6, 'gold'], [.35, -6.05, 'gold']], 12, .05); m.ink('pearl', 1, 1.7).ball(0, -6.65, 0, .62, 10);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.cos(a) * 1.22, z = Math.sin(a) * 1.22; m.ink(i % 2 ? 'coral' : 'crystal', 1, .5).lathe(x, z, [[.001, -7.3], [.09, -7.1], [.03, -6]], 4); m.ink('pearl', 1, 1.2).ball(x, -6.7, z, .1, 5); } return m.done();
}
