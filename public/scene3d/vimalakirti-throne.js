// 静山寺 · 三万二千师子座里的一座（《不思议品》「師子座高八萬四千由旬，嚴飾第一」）。高 12.6 米、宽 6.4 米，正面朝 +z；座空着，不放像。
// 从下往上：叠涩须弥座、仰覆莲、四角四头蹲着的师子（人站在旁边，眼睛只到师子的胸口）、嵌琉璃的座身、莲瓣托着的座面、三层绢垫、尖拱的大背屏和一圈火焰、顶上的宝珠。样子都是设计。
// 师子、线脚、莲瓣用 carve-kit.js、throne-carve.js 现成的做法。
import * as T from '../vendor/three.module.min.js';
import { SEATS } from '../shared/vimalakirti.js';
import { LAYER, Profile, SIX, Shape, TAU, circle, maps, mix, rect, rounded } from './carve-kit.js';
import { lion } from './throne-carve.js';

const PI = Math.PI, GOLD = [.74, .40, .10], NAVY = 0x14429a, TEAL = 0x147a78, CORAL = 0xb8323a, ICE = 0x9adbe6, SHELL = 0xf4e8d8, JADE = 0x7cc0a0, SILK = 0xe9d3a4, ROSE = 0xb85a56, AMBER = 0xd98a2a;
const cast = { c: GOLD, rep: .55 }, worn = { k: 'bright', c: GOLD, rep: .55 }, inlay = (c, map = 'scroll', rep = .55) => ({ k: 'inlay', c, map, rep });
// level：0 近、1 中、2 手机的近
export function throne(level) {
  const m = new Shape(), hero = level === 0, mid = level === 1, N = (a, b, c = b) => [a, b, c][level], W = SEATS.half, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const base = new Profile(0, 0, worn).to(0, .12).to(-.05, .14); if (mid) base.to(-.05, .52, inlay(NAVY)).to(0, .58, worn).to(-.42, .72, cast).to(-.42, 1.0, inlay(TEAL)).to(-.1, 1.12, worn).to(-1.6, 1.18, cast); else base.to(-.05, .50, inlay(NAVY)).to(0, .53, worn).bow(-.08, .10, .04, N(4, 1, 2)).to(-.40, .70, cast).to(-.42, .74, worn).to(-.42, .98, inlay(TEAL)).to(-.38, 1.02, worn).bow(.26, .06, -.03, 2).to(-.10, 1.12).to(-.14, 1.18).to(-1.6, 1.18, { ...cast, map: 'diaper' });
  m.sweep(base, rect(W, W));
  // 座身：四面嵌琉璃，四角四头师子托着座面
  const B = 1.18, H = 4.0; m.sweep(new Profile(0, B, worn).to(0, B + .16).to(-.08, B + .22).to(-.08, H - .34, { ...cast, map: 'diaper', rep: .6 }).to(0, H - .28, worn).to(0, H), rect(1.72, 1.72));
  for (const [nx, nz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const P = (u, y, o) => [nx * o + nz * u, y, nz * o - nx * u], w = 1.12, a = B + .42, b = H - .55; // 四面各嵌一块琉璃，中间一朵莲
    m.sheet(1, 1, (u, v) => ({ p: P((u * 2 - 1) * w, mix(a, b, v), 1.665), n: [nx, 0, nz], uv: [(u * 2 - 1) * w, mix(a, b, v)] }), { ink: inlay(nx ? TEAL : NAVY, 'scroll', .55) }); if (mid) continue;
    for (const [n, r0, r1, c] of [[12, .22, .84, AMBER], [8, .06, .48, SHELL]]) for (let i = 0; i < n; i++) { const t = i / n * TAU, c0 = Math.cos(t), s0 = Math.sin(t); m.at({ o: P(c0 * r0, (a + b) / 2 + s0 * r0, 1.69 + (n === 8 ? .05 : 0)), x: P(s0, -c0, 0), y: P(c0, s0, 0), z: [nx, 0, nz] }, () => m.petal({ w: Math.sin(PI / n) * r1 * .82, L: r1 - r0, belly: .06, cup: .14, curl: .03, ao: .5, ink: inlay(c, 'petal', 1), nu: 2, nv: 3 })); }
    m.at({ o: P(0, (a + b) / 2, 1.73), x: P(1, 0, 0), y: [nx, 0, nz], z: [0, -1, 0] }, () => m.gem({ rx: .15, h: .12, c: CORAL, n: 10, dome: 2, gold: worn })); }
  if (mid) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) m.at({ o: [sx * 2.28, B, sz * 2.18], x: X, y: Y, z: [0, 0, sz] }, () => { m.block(-.42, 0, -.75, .42, .95, .25, cast, { b: .2, skip: '-y' }).block(-.40, .9, -.42, .40, 1.75, .30, cast, { b: .18, skip: '-y' }).block(-.50, 1.5, -.30, .50, 2.55, .72, { ...cast, c: [.52, .25, .05] }, { b: .3 }).block(-.24, 1.55, .5, .24, 2.05, 1.0, cast, { b: .12 }); for (const s of [-1, 1]) m.block(s * .28 - .13, 0, .28, s * .28 + .13, 1.2, .6, cast, { b: .06, skip: '-y' }); });
  else for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const S = 2.86; m.at({ o: [sx * 2.28, B, sz * 2.18], x: [S * sx, 0, 0], y: [0, S, 0], z: [0, 0, S * sz] }, () => lion(m, !hero, sz > 0 ? N(.056, .06, .08) : N(.088, .08, .105))); }
  // 座面：下面一圈仰莲，边上嵌宝
  m.sweep(new Profile(-.62, H - .06, cast).to(-.62, H + .06, worn).to(-.30, H + .46, cast).to(-.16, H + .5, worn).to(-.16, H + .84, inlay(CORAL, 'frieze', .9)).to(-.10, H + .9, worn).to(-.14, H + 1.0).to(-W + .1, H + 1.02, { ...cast, map: 'diaper' }), rect(W, W));
  const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (const [nx, nz] of sides) { const T_ = [nz, 0, -nx], put = (u, y, o) => [nx * o + T_[0] * u, y, nz * o + T_[2] * u], n = N(11, 7, 9), L = W - .42;
    if (!(mid && nz < 0)) for (let i = 0; i < n; i++) { const u = ((i + .5) / n * 2 - 1) * L; m.at({ o: put(u, H + .02, W - .60), x: T_, y: [nx * .62, .78, nz * .62], z: [nx * .78, -.62, nz * .78] }, () => m.petal({ w: L / n * .98, L: .58, belly: .08, cup: .25, curl: .09, ao: .4, ink: { ...inlay(i % 2 ? ROSE : TEAL, 'petal', 1) }, nu: N(4, 1, 2), nv: N(5, 2, 3) })); }
    if (!mid) for (let i = 0; i < n - 2; i++) { const u = ((i + .5) / (n - 2) * 2 - 1) * (L - .2); m.at({ o: put(u, H + .67, W - .155), x: T_, y: [nx, 0, nz], z: [0, -1, 0] }, () => m.gem({ rx: .10, ry: .085, h: .07, c: [ICE, JADE, SHELL, AMBER][i % 4], n: N(10, 6), dome: N(2, 1), gold: worn })); if (hero) m.at({ o: put(u, .31, W - .05), x: T_, y: [nx, 0, nz], z: [0, -1, 0] }, () => m.gem({ rx: .11, ry: .09, h: .06, c: [CORAL, ICE, SHELL][i % 3], n: 8, dome: 2, gold: worn })); } }
  // 绢垫三层，前面垂下一幅
  for (const [i, c] of [[0, SILK], [1, ROSE], [2, SILK]]) { const y = H + 1.02 + i * .3, w = 2.35 - i * .14, silk = { k: 'silk', c, map: 'brocade', rep: .5 }; m.sweep(new Profile(-.10, y, silk).bow(0, .28, .10, N(5, 2, 3)).to(-w, y + .30, silk), rounded(w, w - .1, .3, N(4, 1, 2)).map((s) => s.map((q) => ({ ...q, b: [q.b[0], 0, q.b[2] + .32] })))); }
  { const drop = 2.15, folds = 9, w = 1.12, top = H + 1.33; m.sheet(N(45, 6, 18), N(6, 2, 3), (u, v) => { const a = u * 2 - 1, k = Math.sin(u * folds * TAU + .6 * Math.sin(u * 11)), over = Math.min(1, v / .12), fall = Math.max(0, v - .12) / .88, tip = 1 - .30 * Math.abs(a) ** 1.5; return { p: [a * w * (1 + .10 * fall), top - .02 * over - fall * drop * tip, W - .72 + .70 * over + .075 * k * (.25 + .75 * fall) + .06], uv: [a * w * 1.1, v * 2.2], ao: mix(.55, 1, .5 + .5 * k) }; }, { ink: { k: 'silk', c: CORAL, map: 'brocade', rep: .8 }, flip: true }); }
  // 背屏：尖拱。心里深琉璃，一圈嵌宝的金边，外面火焰
  const y0 = H + .95, yc = 8.35, zb = -W + .72, R = 2.15, on = (a, r, d = 0) => { const s = Math.sin(a), c = Math.cos(a), up = s > 0 ? s * r * 1.12 + Math.max(0, s - .80) ** 2 * 12.5 * r / 2.15 : 0; return s > 0 ? [c * r, yc + up, zb + d] : [Math.sign(c) * r, mix(yc, y0, -s), zb + d]; };
  const ring = N(40, 16, 26), arc = (t) => (t < .16 ? -(1 - t / .16) * PI / 2 : t > .84 ? PI + (t - .84) / .16 * PI / 2 : (t - .16) / .68 * PI), at = (t, r, d) => { const a = arc(t); return a < 0 ? [r, mix(yc, y0, -a / (PI / 2)), zb + d] : a > PI ? [-r, mix(yc, y0, (a - PI) / (PI / 2)), zb + d] : on(a, r, d); };
  const band = (r0, d0, r1, d1, ink, turns = 14) => m.sheet(ring, 1, (u, v) => ({ p: at(u, mix(r0, r1, v), mix(d0, d1, v)), uv: [u * turns, v], ao: .9 }), { ink, flip: true });
  m.sheet(ring, 1, (u, v) => { const p = at(u, R - .52, .02); return { p: [p[0] * v, mix(y0, p[1], v), p[2]], n: Z, uv: [p[0] * v * .36, mix(y0, p[1], v) * .36], ao: mix(1, .7, v) }; }, { ink: inlay(NAVY, 'scroll', 1), flip: true });
  if (!mid) for (const [n, r0, r1, c, d] of [[16, .55, 1.35, GOLD, .05], [12, .22, .82, AMBER, .09]]) for (let i = 0; i < n; i++) { const t = i / n * TAU, c0 = Math.cos(t), s0 = Math.sin(t); m.at({ o: [c0 * r0, yc + .35 + s0 * r0, zb + d], x: [s0, -c0, 0], y: [c0, s0, 0], z: Z }, () => m.petal({ w: Math.sin(PI / n) * r1 * .8, L: r1 - r0, belly: .07, cup: .12, ao: .5, ink: c === GOLD ? { ...cast, map: 'petal', rep: 1 } : inlay(c, 'petal', 1), nu: 2, nv: 3 })); } // 心里一朵金莲
  band(R - .54, .02, R - .48, .16, worn); band(R - .48, .16, R - .40, .12, worn); band(R - .40, .12, R - .10, .12, { ...inlay(TEAL, 'scroll', 1) }, 16); band(R - .10, .12, R, .20, worn); band(R, .20, R + .06, .10, worn); band(R + .06, .10, R + .06, -.22, cast);
  m.sheet(ring, 1, (u, v) => { const p = at(1 - u, R + .06, -.22); return { p: [p[0] * v, mix(y0, p[1], v), p[2]], n: [0, 0, -1], uv: [p[0] * v * .36, mix(y0, p[1], v) * .36] }; }, { ink: { ...cast, map: 'diaper', rep: 1 }, flip: true });
  if (!mid) for (let i = 0, k = N(23, 0, 13); i < k; i++) { const p = at((i + .5) / k, R - .25, .12); m.at({ o: p, x: X, y: Z, z: [0, -1, 0] }, () => m.gem({ rx: .105, h: .10, c: [CORAL, SHELL, ICE, SHELL][i % 4], k: i % 2 ? 'pearl' : 'gem', n: N(10, 6), dome: N(2, 1), gold: worn })); }
  for (let i = 0, k = N(25, 13, 19); i < k; i++) { const t = mix(.13, .87, i / (k - 1)), a = arc(t), p = at(t, R + .02, -.04), q = at(Math.min(.999, t + .004), R + .02, -.04), o = at(Math.max(.001, t - .004), R + .02, -.04), l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, tx = (q[0] - o[0]) / l, ty = (q[1] - o[1]) / l, big = (i % 2 ? .62 : .86) * (1 + .15 * Math.max(0, Math.sin(a))); // 火焰：往上舔
    let nx = ty, ny = -tx; const len = Math.hypot(nx, ny + .75); nx /= len; ny = (ny + .75) / len; m.at({ o: p, x: [ny, -nx, 0], y: [nx, ny, 0], z: Z }, () => m.sheet(N(4, 1, 2), N(6, 2, 3), (u, v) => { const e = u * 2 - 1, w = .25 * Math.sin(PI * Math.min(1, .28 + .72 * v)) ** .9 * (1 - v ** 6), s = Math.sin(v * 4.6) * .07 * (i % 2 ? 1 : -1); return { p: [e * w + s, v * big, .10 * (1 - e * e) * (1 - v * .6)], uv: [u, v], ao: mix(.55, 1, v) }; }, { ink: inlay(i % 2 ? AMBER : CORAL, 'petal', 1), flip: true })); }
  // 背屏两边的柱，顶上的珠；屏顶的宝珠
  for (const s of [-1, 1]) { m.at({ o: [s * 2.62, H + 1, zb + .15], x: X, y: Y, z: Z }, () => { m.sweep(new Profile(.24, 0, worn).to(.24, .16).to(.15, .24).to(.13, 2.0, inlay(TEAL, 'scroll', 1.2)).to(.20, 2.08, worn).bow(0, .16, .05, N(3, 1)).to(.12, 2.3).to(.26, 2.5).to(.06, 2.56), circle(N(12, 6, 8))); }); m.at({ o: [s * 2.62, H + 3.74, zb + .15], x: X, y: Y, z: Z }, () => m.ball(.24, { k: 'pearl', c: SHELL }, N(12, 6, 8), N(8, 4, 5))); 
    if (!mid) m.tube([[s * 2.62, H + 1.9, zb + .2], [s * 2.62, H + 1.9, .4], [s * 2.62, H + 1.75, 1.7], [s * 2.62, H + 1.35, 2.3]], [.19, .19, .19, .15], worn, N(9, 5)); m.at({ o: [s * 2.62, H + 1, 1.6], x: X, y: Y, z: Z }, () => m.sweep(new Profile(.16, 0, worn).to(.09, .2).to(.09, .6).to(.15, .74), circle(N(9, 5)))); }
  const tip = on(PI / 2, R + .02)[1]; m.at({ o: [0, tip - .12, zb], x: X, y: Y, z: Z }, () => { m.sweep(new Profile(.12, 0, worn).to(.30, .16).to(.16, .28), circle(N(12, 6, 8))); m.at({ o: [0, SEATS.high - tip - .22, 0], x: X, y: Y, z: Z }, () => m.ball(.34, { k: 'pearl', c: SHELL }, N(14, 7, 9), N(10, 5, 6))); });
  return built(m);
}
function built(m) {
  const d = m.done(), g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(d.index, 1)); g.setAttribute('position', new T.BufferAttribute(d.position, 3)); g.setAttribute('normal', new T.BufferAttribute(d.normal, 3, true)); g.setAttribute('color', new T.BufferAttribute(d.color, 3, true)); g.setAttribute('carve', new T.BufferAttribute(d.uv, 2)); g.setAttribute('kind', new T.BufferAttribute(d.kind, 4, true));
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// 变大身的菩萨脚下的一朵莲台（设计）：面在 0，半径约 1.25 米，两层瓣，从座前托着脚
export function lotus(low) {
  const m = new Shape(), n = low ? 10 : 14; m.sweep(new Profile(.10, -.62, worn).bow(.62, .30, -.10, low ? 2 : 4, cast).to(.86, 0, worn).to(0, 0, inlay(TEAL, 'petal', .6)), circle(low ? 14 : 24));
  for (const [r, h, w, L, tilt, c] of [[.74, -.16, .46, .62, .35, ROSE], [.62, -.36, .50, .66, .05, CORAL]]) for (let i = 0; i < n; i++) { const a = (i + (c === ROSE ? 0 : .5)) / n * TAU, x = Math.sin(a), z = Math.cos(a), cy = Math.sin(tilt), q = Math.cos(tilt); m.at({ o: [x * r, h, z * r], x: [z, 0, -x], y: [x * q, cy, z * q], z: [-x * cy, q, -z * cy] }, () => m.petal({ w, L, belly: .08, cup: .25, curl: .14, ao: .5, ink: { ...inlay(c, 'petal', 1) }, nu: low ? 2 : 4, nv: low ? 3 : 5 })); }
  return built(m);
}
export function carving(low) { // 花纹贴图
  const o = maps(low ? 256 : 512, SIX), t = new T.DataArrayTexture(o.data, o.size, o.size, o.layers); Object.assign(t, { format: T.RGBAFormat, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 4, needsUpdate: true }); return t;
}
export { LAYER };
