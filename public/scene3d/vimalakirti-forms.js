// 静山寺 · 维摩诘宅的构件（白模阶段：只有形体，颜色是占位）。尺寸从 shared/vimalakirti.js 读。
// 宅院参考印度早期的砖房：砖墙、木柱、平屋顶和筒形顶、马蹄形的山面；是设计，依据和没查到的见 docs/sutra/places/vimalakirti.md。
import * as T from '../vendor/three.module.min.js';
import { BED, COURT, DOOR, FLOOR, GATE, HOUSE, PORCH, POSTS, ROOM, SEATS, STREET, TREE, VAST, WELL, WING_POSTS } from '../shared/vimalakirti.js';
import { Mould, reseed, rnd, span } from './naga-parts.js';
import { dish } from './vimalakirti-grow.js';

const PI = Math.PI, BRICK = 0xb5714c, PLASTER = 0xd6c29a, WOOD = 0x7a4a2c, TILE = 0xa8623e, SAND = 0xcdb088, STONE = 0xc9b48f, GOLD = 0xd9a441, CLOTH = 0xe8e2d2, LEAF = 0x5d7a3a;
const V = (x, y, z) => new T.Vector3(x, y, z), done = (m) => { const g = m.done(); g.deleteAttribute('mat'); return g; };
const post = (m, x, z, y, h, r = .17) => m.ink(STONE).box(x - r * 1.7, y, z - r * 1.7, x + r * 1.7, y + .22, z + r * 1.7).ink(WOOD).lathe(x, z, [[r * 1.25, y + .22], [r * 1.25, y + .5], [r, y + .62], [r * .88, y + h - .55], [r * 1.35, y + h - .42], [r * 1.35, y + h - .28], [r, y + h - .2]], 8).box(x - .16, y + h - .24, z - .62, x + .16, y + h, z + .62);
// 筒形顶：沿 x 或 z 走，两头是马蹄形的山面
function vault(m, x0, x1, z0, z1, y, rise, along = 'z', n = 8) {
  const [a0, a1, b0, b1] = along === 'z' ? [x0, x1, z0, z1] : [z0, z1, x0, x1], mid = (a0 + a1) / 2, r = (a1 - a0) / 2, P = (i, b, k = 1) => { const t = i / n * PI, u = mid - Math.cos(t) * r * k, h = y + Math.sin(t) ** .8 * rise * k; return along === 'z' ? [u, h, b] : [b, h, u]; }, N = (i) => { const t = i / n * PI, u = -Math.cos(t), h = Math.sin(t) + .15; return along === 'z' ? [u, h, 0] : [0, h, u]; };
  m.ink(TILE); for (let i = 0; i < n; i++) m.quad(P(i, b0), P(i + 1, b0), P(i + 1, b1), P(i, b1), [N(i), N(i + 1), N(i + 1), N(i)]);
  for (const [b, s] of [[b0, -1], [b1, 1]]) { const f = along === 'z' ? [0, 0, s] : [s, 0, 0], c = P(n / 2, b, 0); for (let i = 0; i < n; i++) { m.ink(PLASTER, .8).tri(c, P(i, b - s * .25, .8), P(i + 1, b - s * .25, .8), [f, f, f]).ink(WOOD).quad(P(i, b, .8), P(i + 1, b, .8), P(i + 1, b), P(i, b), [f, f, f, f]); } }
}
const parapet = (m, x0, x1, z0, z1, y, h = .6, t = .3) => m.ink(BRICK).box(x0, y, z0, x1, y + h, z0 + t).box(x0, y, z1 - t, x1, y + h, z1).box(x0, y, z0 + t, x0 + t, y + h, z1 - t).box(x1 - t, y, z0 + t, x1, y + h, z1 - t);

// 街、门楼、院子、两厢、廊
export function court(low) {
  const m = new Mould(), c = COURT, g = GATE, p = PORCH, L = low ? 6 : 10; reseed(475);
  m.ink(SAND).quad([-90, 0, 90], [9, 0, 90], [9, 0, -90], [-90, 0, -90]); m.ink(BRICK, .85).quad([c.x0, .012, 1.1], [p.x0 - p.step, .012, 1.1], [p.x0 - p.step, .012, -1.1], [c.x0, .012, -1.1]);
  for (const s of [-1, 1]) {
    const z = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)], bar = (x0, y0, a, x1, y1, b) => { const [z0, z1] = z(a, b); m.box(x0, y0, z0, x1, y1, z1); };
    m.ink(BRICK); bar(g.x0, 0, g.half, g.x1, g.high - 1.5, g.half + 1.7); bar(-25.7, 0, g.half + 1.7, -25.1, 3, STREET.half + 6); m.ink(STONE); bar(-25.85, 3, g.half + 1.7, -24.95, 3.22, STREET.half + 6);
    // 厢：一排房间，前面一条廊
    m.ink(PLASTER); bar(c.x0, 0, 11.7, c.x1 - 1.2, 3.3, c.wing + 1.6); m.ink(BRICK); bar(c.x0, 0, c.half, c.x1 - 1.2, .3, 11.7); m.ink(WOOD); bar(c.x0, 3.05, 10.15, c.x1 - 1.2, 3.3, 10.45); m.ink(TILE); bar(c.x0 - .1, 3.3, 9.8, c.x1 - 1.1, 3.55, c.wing + 1.8);
    for (let x = c.x0 + 2; x < c.x1 - 2.4; x += 4) { m.ink(WOOD, .45); bar(x, .3, 11.62, x + 1, 2.3, 11.72); m.ink(WOOD); bar(x - .12, .3, 11.58, x, 2.42, 11.7); bar(x + 1, .3, 11.58, x + 1.12, 2.42, 11.7); bar(x - .3, 2.3, 11.55, x + 1.3, 2.5, 11.7); }
    vault(m, -19, -10, ...z(11.4, 15), 3.55, 1.7, 'x', L); // 厢顶一段筒形顶
  }
  for (const q of WING_POSTS) post(m, q.x, q.z, .3, 2.78, .13);
  m.ink(WOOD).box(g.x0, 3.35, -g.half, g.x1, 3.75, g.half).ink(BRICK).box(g.x0, 3.9, -g.half - 1.7, g.x1, 4.15, g.half + 1.7); vault(m, g.x0 - .3, g.x1 + .3, -3.6, 3.6, 4.15, 1.5, 'x', L);
  // 台基、踏步、廊
  m.ink(BRICK).box(p.x0, 0, -p.half, -ROOM.wall, FLOOR, p.half); for (let i = 0; i < p.steps; i++) m.ink(STONE).box(p.x0 - p.step + i * p.step / p.steps, 0, -p.way, p.x0, FLOOR * (i + 1) / p.steps, p.way);
  for (const q of POSTS) post(m, q.x, q.z, FLOOR, p.high - .5, .17); m.ink(WOOD).box(p.x0 + .15, p.high - .06, -p.half, p.x0 + .55, p.high + .24, p.half).ink(TILE).box(p.x0 - .25, p.high + .24, -p.half - .25, -ROOM.wall, p.high + .46, p.half + .25);
  // 井、树、陶罐
  m.ink(BRICK).lathe(WELL.x, WELL.z, [[WELL.r, 0], [WELL.r, .7], [WELL.r + .08, .74], [WELL.r + .08, .86], [WELL.r - .22, .86], [WELL.r - .22, .1]], L + 4); for (const [x, z, k] of [[-13.9, 7.4, 1], [-13.3, 6.7, .8], [-4.9, 8.4, 1.1], [-5.6, 9, .8]]) m.ink(TILE).lathe(x, z, [[.12 * k, 0], [.3 * k, .24 * k], [.28 * k, .42 * k], [.12 * k, .56 * k], [.17 * k, .64 * k]], 9);
  m.ink(BRICK).lathe(TREE.x, TREE.z, [[1.05, 0], [1.05, .45], [.8, .5], [.3, .5]], L); m.ink(WOOD).tube([V(TREE.x, .4, TREE.z), V(TREE.x + .1, 2, TREE.z), V(TREE.x - .15, 3.6, TREE.z + .1)], [.34, .24, .18], 7);
  for (let i = 0; i < (low ? 9 : 16); i++) { const a = i * 2.4, r = .5 + 1.9 * Math.sqrt(i / 16); m.ink(LEAF, span(.8, 1.15)).ball(TREE.x + Math.cos(a) * r, 4.6 + 1.5 * (1 - i / 16) + rnd() * .5, TREE.z + Math.sin(a) * r, span(.8, 1.25), 7, .75); }
  return done(m);
}
// 宅的外壳：人在室里时整个不画（室里看到的西墙由 chamber 画）
export function shell(low) {
  const m = new Mould(), h = HOUSE, w = ROOM.wall, d = DOOR, top = FLOOR + h.high; m.ink(PLASTER);
  for (const s of [-1, 1]) m.box(-w, 0, Math.min(s * d.half, s * h.half), 0, top, Math.max(s * d.half, s * h.half)).box(0, 0, Math.min(s * (ROOM.half + .1), s * h.half), h.x1, top, Math.max(s * (ROOM.half + .1), s * h.half));
  m.box(-w, FLOOR + d.high, -d.half, 0, top, d.half).box(ROOM.long + .1, 0, -ROOM.half - .1, h.x1, top, ROOM.half + .1).box(0, FLOOR + ROOM.high + .12, -ROOM.half - .1, h.x1, top, ROOM.half + .1);
  for (const z of [-7.6, 7.6]) m.ink(WOOD, .45).box(-w - .05, FLOOR + 1.2, z - .5, -w + .01, FLOOR + 2.2, z + .5).ink(WOOD).box(-w - .1, FLOOR + 1.08, z - .62, -w, FLOOR + 1.2, z + .62).box(-w - .1, FLOOR + 2.2, z - .62, -w, FLOOR + 2.32, z + .62);
  for (const s of [-1, 1]) m.box(-w - .08, FLOOR, Math.min(s * d.half, s * (d.half + .16)), -w, FLOOR + d.high + .16, Math.max(s * d.half, s * (d.half + .16))); m.box(-w - .08, FLOOR + d.high, -d.half, -w, FLOOR + d.high + .16, d.half);
  m.ink(TILE).box(-w - .3, top, -h.half - .3, h.x1 + .3, top + .2, h.half + .3); parapet(m, -w, h.x1, -h.half, h.half, top + .2);
  m.ink(PLASTER).box(1.4, top + .2, -4.6, 6.4, top + 2.7, 4.6); for (const z of [-3, 0, 3]) m.ink(WOOD, .45).box(1.34, top + .9, z - .55, 1.41, top + 2.1, z + .55); vault(m, 1, 6.8, -5, 5, top + 2.7, 2.1, 'z', low ? 6 : 12); // 楼上：楼阁，筒形顶
  return done(m);
}
// 城里别的房子：远处一层
export function city(low) {
  const m = new Mould(); reseed(2087);
  for (let i = 0; i < 46; i++) { const side = i % 3, x = side === 0 ? span(-62, -42) : span(-60, 0), z = side === 0 ? span(-48, 48) : (side === 1 ? 1 : -1) * span(22, 58), w = span(3, 5.5), d = span(3, 6), h = span(3.2, 7.4); if (x > -37 && Math.abs(z) - d < 19) continue; m.ink([PLASTER, BRICK, SAND][i % 3], span(.85, 1.05)).box(x - w, 0, z - d, x + w, h, z + d, false); if (i % 2) vault(m, x - w - .2, x + w + .2, z - d, z + d, h, w * .5, 'z', low ? 5 : 8); else parapet(m, x - w, x + w, z - d, z + d, h, .6); for (let k = -1; k < 2; k += 2) m.ink(WOOD, .5).box(x + w - .02, h * .45, z + k * d * .45 - .5, x + w + .05, h * .45 + 1.3, z + k * d * .45 + .5); }
  return done(m);
}

// ---- 室：四面墙、天花、窗。同一间，只是大小变；门和门墙的厚不变 ----
export function chamber() { // 位置每次由 fit(o) 重写
  const g = new T.BufferGeometry(), n = 6 * 40, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3); for (const [k, a] of [['position', p], ['normal', q], ['color', c]]) g.setAttribute(k, new T.BufferAttribute(a, 3)); g.boundingSphere = new T.Sphere(V(0, 0, 0), 2000);
  const wall = new T.Color(PLASTER), beam = new T.Color(WOOD), glow = new T.Color(0xfff1c8);
  g.fit = (o) => {
    let i = 0; const quad = (a, b, d, e, nn, col, k = 1) => { for (const v of [a, b, d, a, d, e]) { p.set(v, i * 3); q.set(nn, i * 3); c.set([col.r * k, col.g * k, col.b * k], i * 3); i++; } };
    const L = o.long, W = o.half, y0 = FLOOR, top = y0 + o.high, D = DOOR, dt = y0 + D.high, t = -ROOM.wall, wy = y0 + o.wy, a = wy - o.wh, b = wy + o.wh, low = y0 - 1;
    const E = [-1, 0, 0]; quad([L, low, -W], [L, low, W], [L, a, W], [L, a, -W], E, wall); quad([L, b, -W], [L, b, W], [L, top, W], [L, top, -W], E, wall); quad([L, a, -W], [L, a, -o.wz], [L, b, -o.wz], [L, b, -W], E, wall); quad([L, a, o.wz], [L, a, W], [L, b, W], [L, b, o.wz], E, wall); quad([L + .01, a, -o.wz], [L + .01, a, o.wz], [L + .01, b, o.wz], [L + .01, b, -o.wz], E, glow, 2.4);
    quad([0, low, W], [L, low, W], [L, top, W], [0, top, W], [0, 0, -1], wall); quad([0, low, -W], [L, low, -W], [L, top, -W], [0, top, -W], [0, 0, 1], wall); quad([0, top, -W], [L, top, -W], [L, top, W], [0, top, W], [0, -1, 0], wall, .8);
    const w = [1, 0, 0]; quad([0, low, -W], [0, low, -D.half], [0, top, -D.half], [0, top, -W], w, wall); quad([0, low, D.half], [0, low, W], [0, top, W], [0, top, D.half], w, wall); quad([0, dt, -D.half], [0, dt, D.half], [0, top, D.half], [0, top, -D.half], w, wall);
    for (const s of [-1, 1]) quad([t, y0, s * D.half], [0, y0, s * D.half], [0, dt, s * D.half], [t, dt, s * D.half], [0, 0, -s], beam); quad([t, dt, -D.half], [0, dt, -D.half], [0, dt, D.half], [t, dt, D.half], [0, -1, 0], beam);
    const r = o.high * .035; for (let k = 1; k < 8; k++) { const x = L * k / 8; quad([x - r, top - r * 2, -W], [x + r, top - r * 2, -W], [x + r, top - r * 2, W], [x - r, top - r * 2, W], [0, -1, 0], beam); quad([x - r, top, -W], [x - r, top - r * 2, -W], [x - r, top - r * 2, W], [x - r, top, W], [-1, 0, 0], beam); } // 天花七根梁
    g.setDrawRange(0, i); for (const k of ['position', 'normal', 'color']) g.attributes[k].needsUpdate = true;
  };
  return g;
}
// 室里的地：从来不动，墙退开才露出来
export function floor(low) {
  const nx = low ? 26 : 40, nz = low ? 34 : 56, P = [], C = [], I = [], bend = (u) => Math.sign(u) * Math.abs(u) ** 2.2, tone = new T.Color(STONE);
  for (let j = 0; j <= nx; j++) for (let i = 0; i <= nz; i++) { const x = -ROOM.wall + bend(j / nx) * (VAST.long + 6), z = bend(i / nz * 2 - 1) * (VAST.half + 6); P.push(x, dish(x, z), z); C.push(tone.r, tone.g, tone.b); }
  for (let j = 0; j < nx; j++) for (let i = 0; i < nz; i++) { const a = j * (nz + 1) + i, b = a + nz + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// 床和帐。床是经；帐（四柱、檐、垂幔）、靠几、后面的屏是设计，样子学莫高 103 窟
export function bed(low) {
  const m = new Mould(), { x, z, hx, hz, high } = BED, y = FLOOR, x0 = x - hx, x1 = x + hx, z0 = z - hz, z1 = z + hz, t = y + high, H = 2.6, n = low ? 6 : 10;
  m.ink(WOOD).box(x0, t - .14, z0, x1, t - .04, z1).ink(STONE).box(x0 - .03, t - .2, z0 - .03, x1 + .03, t - .14, z1 + .03); for (const a of [x0 + .08, x, x1 - .08]) for (const b of [z0 + .08, z1 - .08]) m.ink(WOOD).lathe(a, b, [[.09, y], [.06, y + .08], [.085, y + .17], [.05, t - .2]], 7);
  m.ink(CLOTH).box(x0 + .03, t - .04, z0 + .03, x1 - .03, t + .02, z1 - .03);
  for (const a of [x0, x1]) for (const b of [z0, z1]) m.ink(WOOD).lathe(a, b, [[.035, y], [.028, y + H]], 6);
  m.ink(WOOD).box(x0 - .08, y + H, z0 - .08, x1 + .08, y + H + .1, z1 + .08).ink(CLOTH).box(x0 - .14, y + H + .1, z0 - .14, x1 + .14, y + H + .16, z1 + .14); m.ink(PLASTER).box(x0, t + .1, z1 - .02, x1, t + 1.05, z1 + .02); // 后屏
  const swag = (a, b, axis) => { const parts = Math.max(1, Math.round((b - a) / .52)), f = (u, v, off) => (axis[0] === 'x' ? [u, v, axis[1] + off * axis[2]] : [axis[1] + off * axis[2], v, u]); for (let k = 0; k < parts; k++) for (let i = 0; i < n; i++) { const s = (q) => { const w = q / n, u = a + (k + w) * (b - a) / parts, sag = Math.sin(w * PI); return [u, sag]; }, [u0, s0] = s(i), [u1, s1] = s(i + 1), Y = y + H; m.ink(CLOTH).quad(f(u0, Y - .05 - .24 * s0, .05 * s0 + .02), f(u1, Y - .05 - .24 * s1, .05 * s1 + .02), f(u1, Y, 0), f(u0, Y, 0)); } for (let k = 0; k <= parts; k++) { const u = a + k * (b - a) / parts, Y = y + H; m.quad(f(u - .045, Y - .42, .03), f(u + .045, Y - .42, .03), f(u + .03, Y, .02), f(u - .03, Y, .02)); } };
  swag(x0, x1, ['x', z0 - .09, -1]); swag(x0, x1, ['x', z1 + .09, 1]); swag(z0, z1, ['z', x0 - .09, -1]); swag(z0, z1, ['z', x1 + .09, 1]);
  m.ink(WOOD).tube([V(x + .28, t + .36, z - .3), V(x + .46, t + .4, z), V(x + .28, t + .36, z + .32)], [.045, .055, .045], 7); for (const b of [-.24, .26]) m.tube([V(x + .32, t, z + b), V(x + .33, t + .36, z + b)], [.03, .025], 6); // 靠几
  return done(m);
}

// ---- 师子座：高 8.4、宽 4，正面朝 +z；四角四头师子托着座 ----
function lionlet(m, x, z, y, h, f, n) { // 蹲坐的师子，占位；上材质时换 throne-carve.js 的
  const B = (dx, dy, dz, r, sy = 1) => m.ball(x + dx * h, y + dy * h, z + dz * h * f, r * h, n, sy);
  m.ink(GOLD); B(0, .26, -.12, .24, 1.1); B(0, .46, .06, .2, 1.25); m.ink(GOLD, .8); B(0, .74, .1, .25, 1); m.ink(GOLD); B(0, .74, .26, .16, .95); B(0, .67, .4, .085, .8); for (const s of [-1, 1]) { m.tube([V(x + s * .13 * h, y + .48 * h, z + .16 * h * f), V(x + s * .14 * h, y, z + .24 * h * f)], [.075 * h, .06 * h], 6); B(s * .14, .04, .3, .075, .7); B(s * .2, .12, -.06, .14, .85); B(s * .15, .95, .08, .05, 1.2); }
}
export function throne(level) { // 0 近、1 中
  const m = new Mould(), near = level === 0, W = SEATS.half, H = SEATS.high, n = near ? 9 : 5; m.ink(STONE).box(-W, 0, -W, W, .42, W, false).ink(GOLD).box(-W * .93, .42, -W * .93, W * .93, .72, W * .93, false);
  m.ink(STONE).box(-1.05, .72, -1.05, 1.05, 2.5, 1.05, false);
  if (near) for (const [x, z, f] of [[-1.28, 1.2, 1], [1.28, 1.2, 1], [-1.28, -1.2, -1], [1.28, -1.2, -1]]) lionlet(m, x, z, .72, 1.75, f, n); else for (const [x, z] of [[-1.28, 1.2], [1.28, 1.2], [-1.28, -1.2], [1.28, -1.2]]) m.ink(GOLD).box(x - .36, .72, z - .45, x + .36, 2.5, z + .45, false);
  m.ink(GOLD).box(-1.7, 2.5, -1.7, 1.7, 2.74, 1.7).ink(STONE).box(-1.85, 2.74, -1.85, 1.85, 3.06, 1.85);
  if (near) for (let s = 0; s < 4; s++) for (let i = 0; i < 9; i++) { const u = -1.65 + i * 3.3 / 8, c = [1, 0, -1, 0][s], d = [0, 1, 0, -1][s], P = (a, y, o) => [a * c + (1.86 + o) * d, y, -a * d + (1.86 + o) * c]; m.ink(GOLD).tri(P(u - .19, 3.05, 0), P(u, 2.72, .1), P(u + .19, 3.05, 0)).tri(P(u - .19, 3.05, 0), P(u + .19, 3.05, 0), P(u, 3.34, .16)); } // 莲瓣一圈
  m.ink(CLOTH).box(-1.45, 3.06, -1.3, 1.45, 3.36, 1.55);
  // 背屏：上头是尖拱，边上一圈珠；没有像
  const k = near ? 12 : 6, arch = (r, y, z) => Array.from({ length: k + 1 }, (_, i) => { const a = i / k * PI, w = Math.sin(a); return [-Math.cos(a) * r, y + w * r * .92 + (w > .92 ? (w - .92) * 7 : 0), z]; }), out = [[-1.55, 3.06, -1.32], ...arch(1.55, 6.1, -1.32), [1.55, 3.06, -1.32]], inn = [[-1.2, 3.06, -1.2], ...arch(1.2, 6.1, -1.2), [1.2, 3.06, -1.2]], F = [0, 0, 1], R = [0, 0, -1];
  for (let i = 1; i < out.length; i++) { m.ink(GOLD).quad(inn[i - 1], out[i - 1], out[i], inn[i], [F, F, F, F]).ink(CLOTH, .9).tri([0, 4.6, -1.2], inn[i], inn[i - 1], [F, F, F]).ink(GOLD, .7).tri([0, 4.6, -1.5], [out[i - 1][0], out[i - 1][1], -1.5], [out[i][0], out[i][1], -1.5], [R, R, R]); const a = out[i - 1], b = out[i], q = (v) => [v[0], v[1], -1.5]; m.ink(GOLD).quad(a, b, q(b), q(a)); if (near && i > 1) m.ball(b[0], b[1], b[2] + .05, .12, 6); }
  m.ink(GOLD).lathe(0, -1.4, [[.28, H - .62], [.12, H - .5], [.2, H - .32], [0, H]], near ? 8 : 4); return done(m);
}
// 最远的：两个三角形。上窄下宽，正面朝 +z；上材质时换成照近处的座烘出来的一张贴图
export function throneFar() { const m = new Mould(); m.ink(GOLD, .95).quad([-2, 0, 0], [2, 0, 0], [1.25, SEATS.high * .94, 0], [-1.25, SEATS.high * .94, 0], Array(4).fill([0, .25, 1])); return done(m); }
export function petal() { const m = new Mould(), n = Array(3).fill([0, 1, 0]); m.ink(0xf0d9d4); for (let i = 0; i < 5; i++) { const a = i * PI * .4, P = (r, b, h) => [Math.cos(a + b) * r, h, Math.sin(a + b) * r]; m.tri([0, 0, 0], P(.05, .38, .012), P(.05, -.38, .012), n).tri(P(.05, -.38, .012), P(.05, .38, .012), P(.075, 0, .028), n); } return done(m); }
