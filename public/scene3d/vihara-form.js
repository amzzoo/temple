// 静山寺 · 那烂陀寺僧房院、大殿的形体（#788）。只算几何，不碰材质（vihara-look.js）、不碰场景（vihara.js）。
// 依据、哪些是设计，见 docs/sutra/places/nalanda.md：
//   義淨「重疊三層層高丈餘。橫梁板闐本無椽瓦。用塼平覆」「壘塼峻峭高三四丈」「其僧房也面有九焉」「唯安一扇」「寺上四角各為塼堂」「寺門西向飛閣凌虛」「齊安四柱」
//   Ghosh《A Guide to Nalanda》：小室朝廊开门，廊柱立在矮墙上、隔 4–5 呎一根、高约 7 呎，廊围着砖铺的院子，齿饰线脚，墙面抹灰
// 僧房只做立面：门、窗、廊都长在原来墙的占地上，或在人头顶以上挑出来；能走的地方一点不变（shared/world.js）。
//
// 院子的座标：X 从朝大道的墙心往外，Z 沿着墙，院门在 (0,0)，朝 −X。东边两座原样放，西边两座转半圈。
import * as T from '../vendor/three.module.min.js';

export const KIND = { brick: 0, lime: 1, wood: 2, floor: 3, dark: 4, stone: 5, pave: 6, plaster: 7, cloth: 8 };
const K = KIND;
// F：楼面的高；R：屋面；G：廊挑出多远；W：墙面离墙心多远（墙的占地 ±0.4，人碰不到）
export const V = { F: [0, 4.2, 7.35], R: 10.5, P: .95, G: 1.9, W: .34, L: 16, half: 13, bays: 9, gate: 6, door: 5, ceil: 3.9 };
const hex = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export const TINT = { brick: hex(0xa8795a), deep: hex(0x8a5f47), lime: hex(0xd9c7a2), wood: hex(0x5c3a24), red: hex(0x96402a), floor: hex(0x7c4431), dark: hex(0x1a120d), stone: hex(0xb59f7c), pave: hex(0x9a7a63), gilt: hex(0xc08a3c), clay: hex(0x9c5f42), brass: hex(0xa9823c) };
const C = TINT;

// ---------- 砌 ----------
export class Mason {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; }
  get tris() { return this.p.length / 9; }
  // 四个角，朝 n 的一面；绕反了自己转过来
  quad(a, b, c, d, n, col, kind) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    const s = (y1 * z2 - z1 * y2) * n[0] + (z1 * x2 - x1 * z2) * n[1] + (x1 * y2 - y1 * x2) * n[2];
    for (const v of s < 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.k.push(kind); }
  }
  tri(a, b, c, n, col, kind) { this.quad(a, b, c, c, n, col, kind); this.p.length -= 9; this.n.length -= 9; this.c.length -= 9; this.k.length -= 3; }
  // skip：不画的面（x X y Y z Z，小写是小的那一头）
  box(x0, y0, z0, x1, y1, z1, col, kind, skip = '') {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const q = (f, a, b, c, d, n) => { if (!skip.includes(f)) this.quad(a, b, c, d, n, col, kind); };
    q('x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); q('X', [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    q('z', [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]); q('Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    q('y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); q('Y', [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  }
  // 旋转体：rows = [[半径, 高], …] 由下往上，法线圆滑
  lathe(x, z, rows, seg, col, kind) {
    for (let j = 1; j < rows.length; j++) { const [r0, y0] = rows[j - 1], [r1, y1] = rows[j], l = Math.hypot(y1 - y0, r0 - r1) || 1, up = (r0 - r1) / l, out = (y1 - y0) / l;
      for (let i = 0; i < seg; i++) { const V = (k, r, y) => { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); this.p.push(x + c * r, y, z + s * r); this.n.push(c * out, up, s * out); this.c.push(col[0], col[1], col[2]); this.k.push(kind); }; V(i, r0, y0); V(i, r1, y1); V(i + 1, r1, y1); V(i, r0, y0); V(i + 1, r1, y1); V(i + 1, r0, y0); } }
  }
  // 平铺一块，切成不大于 step 的格子（压暗要有地方落）
  slab(x0, z0, x1, z1, y, up, col, kind, step = 1.6) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step)), n = [0, up, 0];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, c = z0 + (z1 - z0) * j / nz, d = z0 + (z1 - z0) * (j + 1) / nz; this.quad([a, y, c], [b, y, c], [b, y, d], [a, y, d], n, col, kind); }
  }
}
// 一面墙的座标：u 沿墙，d 从墙心往外；n 是墙朝哪边
export function face(m, ox, oz, nx, nz) {
  const ux = -nz, uz = nx, at = (u, y, d) => [ox + ux * u + nx * d, y, oz + uz * u + nz * d];
  const f = {
    at, n: [nx, 0, nz], m,
    quad(u0, u1, y0, y1, d, col, kind) { m.quad(at(u0, y0, d), at(u1, y0, d), at(u1, y1, d), at(u0, y1, d), f.n, col, kind); },
    // u、d 都排好大小的一块；skip 用 u U d D y Y
    box(u0, y0, d0, u1, y1, d1, col, kind, skip = '') {
      const s = (ch, a, b, c, d, n) => { if (!skip.includes(ch)) m.quad(a, b, c, d, n, col, kind); };
      s('D', at(u0, y0, d1), at(u1, y0, d1), at(u1, y1, d1), at(u0, y1, d1), [nx, 0, nz]); s('d', at(u0, y0, d0), at(u1, y0, d0), at(u1, y1, d0), at(u0, y1, d0), [-nx, 0, -nz]);
      s('u', at(u0, y0, d0), at(u0, y0, d1), at(u0, y1, d1), at(u0, y1, d0), [-ux, 0, -uz]); s('U', at(u1, y0, d0), at(u1, y0, d1), at(u1, y1, d1), at(u1, y1, d0), [ux, 0, uz]);
      s('y', at(u0, y0, d0), at(u1, y0, d0), at(u1, y0, d1), at(u0, y0, d1), [0, -1, 0]); s('Y', at(u0, y1, d0), at(u1, y1, d0), at(u1, y1, d1), at(u0, y1, d1), [0, 1, 0]);
    },
    // 一层墙：上下两条通长，中间那条在洞口断开；cut 是另外要断的地方（柱、墩的位置，给压暗用）
    wall(u0, u1, y0, y1, holes, d, col, kind, step = 2.9) {
      const cols = (a, b, y, z) => { const n = Math.max(1, Math.round((b - a) / step)); for (let i = 0; i < n; i++) f.quad(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, y, z, d, col, kind); };
      if (!holes.length) { const mid = y0 + (y1 - y0) * .3; cols(u0, u1, y0, mid); cols(u0, u1, mid, y1); return; }
      const lo = holes[0].y0, hi = holes[0].y1; if (lo > y0 + .01) cols(u0, u1, y0, lo); if (hi < y1 - .01) cols(u0, u1, hi, y1);
      let u = u0; for (const h of holes) { if (h.u0 > u + .01) cols(u, h.u0, lo, hi); u = h.u1; } if (u1 > u + .01) cols(u, u1, lo, hi);
    },
    // 洞口四边往里收 deep
    reveal(h, d, deep, col, kind) { const e = d - deep, q = (a, b, c, g, n) => m.quad(a, b, c, g, n, col, kind); q(at(h.u0, h.y0, d), at(h.u0, h.y0, e), at(h.u0, h.y1, e), at(h.u0, h.y1, d), [ux, 0, uz]); q(at(h.u1, h.y0, d), at(h.u1, h.y0, e), at(h.u1, h.y1, e), at(h.u1, h.y1, d), [-ux, 0, -uz]); q(at(h.u0, h.y1, d), at(h.u1, h.y1, d), at(h.u1, h.y1, e), at(h.u0, h.y1, e), [0, -1, 0]); if (h.y0 > .1) q(at(h.u0, h.y0, d), at(h.u1, h.y0, d), at(h.u1, h.y0, e), at(h.u0, h.y0, e), [0, 1, 0]); },
  };
  return f;
}
// 固定的“乱数”：第 i 件，第 j 个用途
export const pick = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const shade = (c, k) => c.map((v) => v * k);

// ---------- 一间僧房的门、一扇后窗 ----------
// 门：砖墙里收进去的木框、单扇木板门；门上一个透气的小窗。seed 决定这一扇是关着、虚掩还是开着
function cellDoor(big, fine, F, u, y, d, seed) {
  const f = face(big, ...F), g = face(fine, ...F), w = .43, h = 2.0, open = pick(seed, 1), wood = shade(C.wood, .75 + .5 * pick(seed, 2));
  const hole = { u0: u - w, u1: u + w, y0: y, y1: y + h };
  f.reveal(hole, d, .26, C.lime, K.lime);
  f.quad(hole.u0, hole.u1, y, y + h, d - .26, C.dark, K.dark);                                              // 里面是暗的
  if (open > .2) f.box(hole.u0, y, d - .2, hole.u0 + (open > .42 ? w * 2 : w * 1.1), y + h, d - .15, wood, K.wood, 'dyY'); // 单扇
  f.box(u - w - .13, y + h, d - .1, u + w + .13, y + h + .17, d + .05, C.wood, K.wood, 'd');                // 过木
  for (const s of [-1, 1]) g.box(u + s * w - .05, y, d - .16, u + s * w + .05, y + h, d + .025, C.wood, K.wood, 'dyY');
  g.box(u - w, y, d - .2, u + w, y + .07, d + .03, C.stone, K.stone, 'dy');                                  // 石门槛
  if (open > .42) for (const k of [.5, 1.45]) g.box(hole.u0 + .06, y + k, d - .15, hole.u1 - .06, y + k + .09, d - .125, shade(wood, .7), K.wood, 'd');
  g.box(u - .2, y + h + .36, d - .02, u + .2, y + h + .62, d + .012, C.dark, K.dark, 'd');                    // 气窗
  for (const k of [-.1, 0, .1]) g.box(u + k - .02, y + h + .34, d, u + k + .02, y + h + .64, d + .035, C.wood, K.wood, 'dyY');
}
// 外墙上每间一个小窗：收进去，木棂，上面一皮挑出来的砖
function slit(big, fine, F, u, y, d, w = .27, h = .78) {
  const f = face(big, ...F), g = face(fine, ...F), hole = { u0: u - w, u1: u + w, y0: y, y1: y + h };
  f.reveal(hole, d, .3, C.brick, K.brick); f.quad(u - w, u + w, y, y + h, d - .3, C.dark, K.dark);
  f.box(u - w - .12, y + h, d - .02, u + w + .12, y + h + .13, d + .07, C.deep, K.brick, 'd');
  for (const k of [-.5, 0, .5]) g.box(u + k * w - .022, y, d - .16, u + k * w + .022, y + h, d - .12, C.wood, K.wood, 'dyY');
  g.box(u - w - .08, y - .09, d - .02, u + w + .08, y, d + .06, C.deep, K.brick, 'd');
}
const dentils = (g, u0, u1, y, d, out = .1, step = .34, size = .15, col = C.brick) => { const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + .5) / n; g.box(u - size / 2, y, d, u + size / 2, y + .13, d + out, col, K.brick, 'dY'); } };
// 墙顶：矮墙上一个个收两级的雉堞。義淨「上作人頭，高共人等」意思各说不一，没有做成人头
function crest(f, u0, u1, y, d, h = .95) {
  f.box(u0, y, d - .3, u1, y + h * .5, d, C.brick, K.brick, 'y');
  const n = Math.max(1, Math.round((u1 - u0) / 1.12)), s = (u1 - u0) / n;
  for (let i = 0; i < n; i++) { const u = u0 + s * (i + .5); f.box(u - s * .36, y + h * .5, d - .28, u + s * .36, y + h * .78, d - .02, C.brick, K.brick, 'y'); f.box(u - s * .19, y + h * .78, d - .24, u + s * .19, y + h * 1.02, d - .06, C.lime, K.lime, 'y'); }
}
// 马蹄形的窗券（支提窗）：中心 (u, y)、半径 r、券边宽 t，凸出 d0–d1；seg 段
function arch(f, u, y, r, t, d0, d1, col, kind, seg = 14, span = 1.24) {
  const P = (a, q, d) => f.at(u + Math.sin(a) * q, y + Math.cos(a) * q, d);
  for (let i = 0; i < seg; i++) { const a = (-1 + 2 * i / seg) * Math.PI * span / 2, b = (-1 + 2 * (i + 1) / seg) * Math.PI * span / 2, mid = (a + b) / 2, n = f.at(Math.sin(mid), Math.cos(mid), 0), o = f.at(0, 0, 0), out = [n[0] - o[0], n[1], n[2] - o[2]], q = r + t; f.m.quad(P(a, r, d1), P(b, r, d1), P(b, q, d1), P(a, q, d1), f.n, col, kind); f.m.quad(P(a, q, d0), P(b, q, d0), P(b, q, d1), P(a, q, d1), out, col, kind); f.m.quad(P(a, r, d0), P(b, r, d0), P(b, r, d1), P(a, r, d1), out.map((v) => -v), col, kind); }
}
const disc = (f, u, y, r, d, col, kind, seg = 14) => { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; f.m.tri(f.at(u, y, d), f.at(u + Math.sin(a) * r, y + Math.cos(a) * r, d), f.at(u + Math.sin(b) * r, y + Math.cos(b) * r, d), f.n, col, kind); } };
// 一座小砖堂：收分的方堂，平顶，顶上一个圆瓶
function chapel(m, x, z, w, y, h) {
  const b = (r, a, c, col = C.brick, kind = K.brick) => m.box(x - r, a, z - r, x + r, c, z + r, col, kind, 'y'), r = w / 2;
  b(r, y, y + h * .1, C.deep); b(r * .9, y + h * .1, y + h * .62); b(r, y + h * .62, y + h * .7, C.deep); b(r * .74, y + h * .7, y + h * .84); b(r * .82, y + h * .84, y + h * .89, C.deep); b(r * .4, y + h * .89, y + h, C.lime, K.lime);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = face(m, x, z, nx, nz); f.quad(-r * .26, r * .26, y + h * .1, y + h * .46, r * .9 + .012, C.dark, K.dark); arch(f, 0, y + h * .46, r * .26, r * .14, r * .9, r * .9 + .08, C.lime, K.lime, 8, 1); }
}

// 大殿顶上直边收分的砖塔。玄奘记那烂陀的大精舍「莊嚴度量及中佛像，同菩提樹下大精舍」（《大唐西域记》卷九）；大小、层数是设计
function tower(m, fine, x, z, y) {
  const n = 6, h = 1.12; for (let i = 0; i < n; i++) {
    const r = 3.5 - i * .4, a = y + i * h; m.box(x - r, a, z - r, x + r, a + h * .78, z + r, C.lime, K.plaster, 'yY'); m.box(x - r - .14, a + h * .78, z - r - .14, x + r + .14, a + h, z + r + .14, C.deep, K.brick);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = face(m, x, z, nx, nz), g = face(fine, x, z, nx, nz); f.box(-r * .3, a, r, r * .3, a + h - .03, r + .2, C.lime, K.lime, 'dy'); f.quad(-r * .17, r * .17, a + .14, a + h * .7, r + .215, C.dark, K.dark); for (const s of [-1, 1]) { const u = s * r * .64, w = r * .13; f.quad(u - w, u + w, a + .16, a + h * .62, r + .012, C.dark, K.dark); g.box(u - w - .09, a + h * .62, r, u + w + .09, a + h * .7, r + .12, C.lime, K.lime, 'd'); } }
  }
  const t = y + n * h, ring = (r0, r1, a, b, col, kind) => { for (let i = 0; i < 16; i++) { const p = i / 16 * Math.PI * 2, q = (i + 1) / 16 * Math.PI * 2, c = (p + q) / 2, P = (g, r, v) => [x + Math.cos(g) * r, v, z + Math.sin(g) * r]; m.quad(P(p, r0, a), P(q, r0, a), P(q, r1, b), P(p, r1, b), [Math.cos(c), (r0 - r1) / (b - a) || 0, Math.sin(c)], col, kind); } };
  ring(.75, .75, t, t + .3, C.brick, K.brick); ring(.8, 1.12, t + .3, t + .55, C.lime, K.lime); ring(1.12, .7, t + .55, t + .85, C.lime, K.lime); ring(.3, .42, t + .85, t + 1.1, C.gilt, K.wood); ring(.42, .02, t + 1.1, t + 1.9, C.gilt, K.wood);
}

// ---------- 一座院 ----------
// depth：朝大道的墙到最外面的墙（24，最北一排 29）。回 { big, inside, fine }：inside 是院里四面、讲堂里面（大道上斜着看不进门的时候不画）；fine 是走近才看得清的小件
export function court(depth) {
  const big = new Mason(), inside = new Mason(), fine = new Mason(), { F, R, G, W, L, half, bays, ceil } = V, D = depth;
  const tops = [F[1], F[2], R], south = half - W, inL = L - W;
  // —— 外面四面 ——
  const outer = [[[0, 0, -1, 0], half + W, 'gate'], [[D, 0, 1, 0], half + W, 'back'], [[D / 2, -half, 0, -1], D / 2 + W, 'side'], [[D / 2, half, 0, 1], D / 2 + W, 'side']];
  for (const [at, hu, name] of outer) {
    const f = face(big, ...at), g = face(fine, ...at), bay = hu * 2 / bays, us = Array.from({ length: bays }, (_, i) => -hu + bay * (i + .5));
    for (let s = 0; s < 3; s++) {
      const y0 = F[s], y1 = tops[s], wy = y0 + (s ? 1.35 : 2.35), seen = us.filter((u) => name !== 'gate' || Math.abs(u) > V.gate / 2 + .9), hs = seen.map((u) => ({ u0: u - .27, u1: u + .27, y0: wy, y1: wy + .78 }));
      if (name === 'gate') { const e = s ? 4.2 : V.gate / 2; for (const q of [-1, 1]) { const mine = hs.filter((h) => h.u0 * q > 0); f.wall(q < 0 ? -hu : e, q < 0 ? -e : hu, y0, y1, mine, W, C.brick, K.brick); } if (!s) f.wall(-e, e, 3.45, y1, [], W, C.brick, K.brick); }
      else f.wall(-hu, hu, y0, y1, hs, W, C.brick, K.brick);
      for (const u of seen) slit(big, fine, at, u, wy, W);
      // 楼层之间的线脚：在人头顶以上，可以挑出来
      const top = s === 2 ? .34 : .16, e = name === 'gate' ? 4.2 : 0;
      for (const [a, b] of e ? [[-hu - top, -e], [e, hu + top]] : [[-hu - top, hu + top]]) { f.box(a, y1 - .3, W, b, y1 - .16, W + top * .55, C.deep, K.brick, 'd'); f.box(a, y1 - .03, W, b, y1 + .1, W + top, C.brick, K.brick, 'd'); dentils(g, a + top, b - top, y1 - .16, W, top * .8); }
      // 隔间的薄壁柱
      for (let i = 0; i <= bays; i++) { const u = Math.max(-hu + .18, Math.min(hu - .18, -hu + bay * i)); if (e && Math.abs(u) < 4.5) continue; f.box(u - .18, y0 + (s ? .1 : .5), W, u + .18, y1 - .3, W + (s ? .09 : .055), C.brick, K.brick, 'dyY'); }
    }
    // 墙脚：收两级（不出占地 0.4）
    for (const [a, b] of name === 'gate' ? [[-hu, -4.14], [4.14, hu]] : [[-hu, hu]]) { f.box(a, 0, W, b, .32, W + .06, C.deep, K.brick, 'dy'); f.box(a, .32, W, b, .5, W + .03, C.deep, K.brick, 'd'); }
    crest(f, -hu, hu, R + .1, W + .06, V.P);
  }
  { const back = (f, hu, gap = 0) => { for (const q of gap ? [-1, 1] : [0]) f.wall(q < 0 ? -hu : gap, q < 0 ? -gap : hu, 0, R, [], W - .05, shade(C.lime, .8), K.lime, 6); }; back(face(big, 0, 0, 1, 0), half, 3); back(face(big, L, 0, -1, 0), half, V.door / 2); for (const s of [-1, 1]) back(face(big, L / 2, s * half, 0, -s), L / 2); } // 院里没画的时候，从门缝里看到的墙
  // —— 里面四面：墙、门、廊 ——
  const inner = [[[0, 0, 1, 0], south, 'gate'], [[L, 0, -1, 0], south, 'hall'], [[L / 2, -half, 0, 1], L / 2 - W, 'side'], [[L / 2, half, 0, -1], L / 2 - W, 'side']];
  let seed = 7;
  for (const [at, hu, name] of inner) {
    const f = face(inside, ...at), g = face(fine, ...at), bay = hu * 2 / bays, us = Array.from({ length: bays }, (_, i) => -hu + bay * (i + .5)), gap = name === 'gate' ? V.gate / 2 : name === 'hall' ? V.door / 2 : 0, head = name === 'gate' ? 3.45 : 3.15;
    const run = name === 'side' ? hu : half - G; // 廊：南北两边通长，东西两边夹在中间
    for (let s = 0; s < 3; s++) {
      const y0 = F[s], y1 = tops[s] - .24, mine = us.filter((u) => s || !gap || Math.abs(u) > gap + .5), hs = mine.map((u) => ({ u0: u - .43, u1: u + .43, y0, y1: y0 + 2 }));
      if (!s && gap) { for (const q of [-1, 1]) f.wall(q < 0 ? -hu : gap, q < 0 ? -gap : hu, y0, y1, hs.filter((h) => h.u0 * q > 0), W, C.lime, K.lime); f.wall(-gap, gap, head, y1, [], W, C.lime, K.lime); } else f.wall(-hu, hu, y0, y1, hs, W, C.lime, K.lime);
      for (const u of mine) cellDoor(inside, fine, at, u, y0, W, seed++);
      // 楼板：上面磨光的红地，下面木梁、木板（「橫梁板闐」）
      const y = tops[s], e = s === 2 ? G + .22 : G, ru = name === 'side' ? run : run - (e - G);
      f.box(-ru, y - .24, e - .16, ru, y + (s === 2 ? .02 : -.02), e, s === 2 ? C.brick : C.red, s === 2 ? K.brick : K.wood, 'dyY'); if (s === 2) { f.box(-ru, y + .02, e - .3, ru, y + .16, e + .1, C.deep, K.brick, 'd'); dentils(g, -ru, ru, y - .1, e, .08); f.box(-ru, y + .16, e - .28, ru, y + .5, e - .02, C.brick, K.brick, 'y'); }
      const n = name === 'side' ? 9 : 18, step = hu * 2 / n;
      const [a, b] = [f.at(-ru, 0, W), f.at(ru, 0, e - .02)], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]);
      inside.slab(x0, z0, x1, z1, y - .2, -1, C.wood, K.wood, 1.9); if (s < 2) inside.slab(x0, z0, x1, z1, y, 1, C.floor, K.floor, 1.9);
      for (let i = 0; i <= n; i++) {
        const u = -hu + step * i; if (Math.abs(u) > ru - .1) continue;
        g.box(u - .08, y - .4, W, u + .08, y - .2, e - .12, C.wood, K.wood, 'dY');
        // 底层没有落地的柱子（会挡路）：墙上伸出斜撑托着廊，设计
        if (!s && (n === 9 || i % 2 === 0) && Math.abs(u) > gap + .12) { const p = (d, h, q) => f.at(u + q, h, d), t = .075; for (const q of [-t, t]) inside.quad(p(W, 3.05, q), p(e - .14, 3.72, q), p(e - .14, 3.94, q), p(W, 3.28, q), f.at(Math.sign(q), 0, 0).map((v, k) => v - f.at(0, 0, 0)[k]), C.wood, K.wood); inside.quad(p(W, 3.05, -t), p(W, 3.05, t), p(e - .14, 3.72, t), p(e - .14, 3.72, -t), [f.n[0] * .5, -.85, f.n[2] * .5], C.wood, K.wood); f.box(u - .13, 2.92, W, u + .13, 3.1, W + .16, C.stone, K.stone, 'd'); }
      }
      // 楼上的廊柱立在矮墙上（考古：矮墙上的石柱础，隔四五呎一根，柱高约七呎）
      if (s < 2) {
        const top = tops[s + 1] - .24, sill = y + .74; f.box(-ru, y, e - .2, ru, sill, e - .02, C.lime, K.lime, 'y'); f.box(-ru, sill, e - .24, ru, sill + .07, e + .03, C.deep, K.brick, 'y');
        for (let i = 0; i <= n; i++) { let u = -hu + step * i; if (Math.abs(u) > ru + .2) continue; u = Math.max(-ru + .1, Math.min(ru - .1, u)); f.box(u - .085, sill + .07, e - .2, u + .085, top - .3, e - .03, C.red, K.wood, 'yY'); g.box(u - .13, sill + .07, e - .245, u + .13, sill + .2, e + .015, C.stone, K.stone, 'y'); f.box(u - .3, top - .3, e - .19, u + .3, top - .17, e - .04, C.wood, K.wood, 'Y'); g.box(u - .12, top - .42, e - .22, u + .12, top - .3, e - .01, C.gilt, K.wood, 'Yy'); if (i < n && u + step < ru + .2) for (let q = 1; q <= 3; q++) { const c = u + step * q / 4; g.box(c - .1, y + .16, e - .03, c + .1, y + .58, e - .005, C.deep, K.brick, 'dyY'); } }
        f.box(-ru, top - .17, e - .2, ru, top + .02, e - .03, C.wood, K.wood, 'Y');
      }
    }
  }
  // —— 院门 ——：门就开在僧房这一面，上面挑出两层楼阁（「飛閣凌虛」）；四根柱贴墙站（原文在门前两步，那里是能走的路）
  {
    const f = face(big, 0, 0, -1, 0), g = face(fine, 0, 0, -1, 0), e = 1.55, h = 4.2, y0 = 4.0, y1 = R + 1.9, hole = { u0: -3, u1: 3, y0: 0, y1: 3.45 };
    f.reveal(hole, W, W * 2, C.lime, K.lime); for (const q of [-1, 1]) f.box(q * 3.55 - .16, 2.3, W, q * 3.55 + .16, 2.5, .8, C.stone, K.stone, 'd'); /* 放油灯的石托（lamps.js） */ f.box(-3.3, 3.2, W - .1, 3.3, 3.5, W + .06, C.wood, K.wood, 'd');
    for (const s of [-1, 1]) { f.quad(Math.min(s * 3, s * 4.14), Math.max(s * 3, s * 4.14), 0, 3.45, W + .004, C.lime, K.lime); big.box(-W + .02, .04, s * 3 - s * .07, W - .04, 3.2, s * 3, C.wood, K.wood, s > 0 ? 'Zy' : 'zy'); for (const y of [.5, 1.15, 1.8, 2.45]) for (let i = 0; i < 5; i++) fine.box(-.26 + i * .13 - .02, y, s * 2.93 - s * .03, -.26 + i * .13 + .02, y + .04, s * 2.93, C.gilt, K.wood); }
    for (let i = -6; i <= 6; i++) { const u = i * .62; disc(g, u, y0 + .15, .115, e + .135, C.lime, K.lime, 10); disc(g, u, y0 + .15, .045, e + .15, C.gilt, K.wood, 8); }
    for (const s of [-1, 1]) for (const u of [3.24, 3.86]) { f.box(s * u - .22, 0, W, s * u + .22, .42, W + .06, C.stone, K.stone, 'dy'); f.box(s * u - .17, .42, W, s * u + .17, 3.1, W + .055, C.stone, K.stone, 'dyY'); f.box(s * u - .25, 3.1, W, s * u + .25, 3.42, W + .2, C.stone, K.stone, 'd'); }
    for (let i = 0; i < 7; i++) { const u = -3.86 + i * 7.72 / 6; for (const [a, b, d] of [[3.42, 3.62, .75], [3.62, 3.82, 1.05], [3.82, 4.0, 1.4]]) f.box(u - .13, a, W, u + .13, b, d, C.wood, K.wood, 'dY'); }
    f.box(-h, y0, W, h, y0 + .3, e + .12, C.deep, K.brick, 'd');
    for (const [a, b] of [[y0 + .3, F[2]], [F[2], R]]) {
      const hs = [-2.55, 0, 2.55].map((u) => ({ u0: u - .75, u1: u + .75, y0: a + .75, y1: a + 2.25 })); f.wall(-h, h, a, b, hs, e, C.lime, K.plaster);
      for (const q of hs) { f.reveal(q, e, .3, C.lime, K.lime); f.quad(q.u0, q.u1, q.y0, q.y1, e - .3, C.dark, K.dark); for (let i = 1; i < 6; i++) g.box(q.u0 + i * .25 - .03, q.y0, e - .2, q.u0 + i * .25 + .03, q.y1, e - .14, C.red, K.wood, 'dyY'); for (const k of [.5, 1]) g.box(q.u0, q.y0 + k, e - .21, q.u1, q.y0 + k + .06, e - .13, C.red, K.wood, 'd'); arch(f, (q.u0 + q.u1) / 2, q.y1 - .18, .62, .16, e, e + .12, C.lime, K.lime, 10, 1.05); }
      for (const u of [-3.95, -1.28, 1.28, 3.95]) { f.box(u - .22, a, e, u + .22, b - .2, e + .1, C.brick, K.brick, 'dy'); f.box(u - .3, b - .5, e, u + .3, b - .28, e + .2, C.lime, K.lime, 'd'); }
      f.box(-h - .12, b - .2, W, h + .12, b, e + .24, C.deep, K.brick, 'd'); dentils(g, -h, h, b - .33, e, .14);
      for (const s of [-1, 1]) f.box(s < 0 ? -h : h - .02, a, W, s < 0 ? -h + .02 : h, b, e, C.lime, K.plaster, s < 0 ? 'UdDyY' : 'udDyY');
    }
    // 门楼的顶：平的，三级收上去，当中一个支提窗
    f.box(-h, R, -.6, h, y1 - .5, e, C.brick, K.brick, 'y'); f.box(-h - .15, y1 - .5, -.75, h + .15, y1 - .3, e + .15, C.deep, K.brick); f.box(-2.9, y1 - .3, -.3, 2.9, y1 + .5, e - .35, C.brick, K.brick, 'y'); f.box(-3.05, y1 + .5, -.45, 3.05, y1 + .66, e - .2, C.deep, K.brick); f.box(-1.5, y1 + .66, .05, 1.5, y1 + 1.2, e - .75, C.lime, K.lime, 'y');
    disc(f, 0, R + 1.0, .72, e + .03, C.dark, K.dark); arch(f, 0, R + 1.0, .72, .24, e, e + .2, C.lime, K.lime, 18, 1.3);
  }
  // —— 讲堂的门口、里面 —— 里面抹灰、木梁木板顶；墙面在占地里
  {
    const f = face(inside, L, 0, -1, 0), hole = { u0: -2.5, u1: 2.5, y0: 0, y1: 3.15 }, c = ceil; f.reveal(hole, W, W * 2, C.lime, K.lime); f.box(-2.8, 2.95, W - .1, 2.8, 3.25, W + .08, C.red, K.wood, 'd');
    for (const s of [-1, 1]) { f.box(s * 2.72 - .2, 0, W, s * 2.72 + .2, .36, W + .06, C.stone, K.stone, 'dy'); f.box(s * 2.72 - .13, .36, W, s * 2.72 + .13, 2.95, W + .055, C.red, K.wood, 'dyY'); }
    const front = face(inside, L, 0, 1, 0); for (const q of [-1, 1]) front.wall(q < 0 ? -south : 2.5, q < 0 ? -2.5 : south, 0, c, [], W, C.lime, K.lime); front.wall(-2.5, 2.5, 3.15, c, [], W, C.lime, K.lime);
    const w = (D - L) / 2, mid = (D + L) / 2; { const b = face(inside, D, 0, -1, 0), hs = [-9.6, -5.25, 5.25, 9.6].map((u) => ({ u0: u - .5, u1: u + .5, y0: 1.15, y1: 2.5 })); b.wall(-south, south, 0, c, hs, W, C.lime, K.lime, 1.6); for (const q of hs) { b.reveal(q, W, .26, C.lime, K.lime); b.quad(q.u0, q.u1, q.y0, q.y1, W - .26, shade(C.lime, .72), K.lime); arch(b, (q.u0 + q.u1) / 2, q.y1 - .2, .46, .12, W, W + .05, C.lime, K.lime, 10, 1.1); b.box(q.u0 - .1, q.y0 - .1, W, q.u1 + .1, q.y0, W + .05, C.stone, K.stone, 'd'); } } for (const s of [-1, 1]) { const g = face(inside, mid, s * half, 0, -s); g.wall(-w + W, w - W, 0, c, [], W, C.lime, K.lime, 1.3); for (let x = 1; x < D - L; x += 2) inside.box(L + x - .12, .03, s * half - s * W, L + x + .12, c - .02, s * 12.5, C.red, K.wood, 'yY'); }
    inside.slab(L + W, -south, D - W, south, c, -1, C.wood, K.wood, 2.4); for (let i = 0; i < 9; i++) { const z = -south + south * 2 * (i + .5) / 9; inside.box(L + W, c - .26, z - .11, D - W, c, z + .11, C.wood, K.wood, 'xXY'); }
  }
  // —— 屋面 ——：義淨「凡所覆屋脊上、簷前、房內之地」都是砖屑和泥夯平、涂红上油，和房里的地一样，四角各一间砖堂，讲堂上面整片
  big.slab(-W, -half - W, G, half + W, R + .12, 1, C.floor, K.floor, 3); big.slab(G, -half - W, L - G, -half + G, R + .12, 1, C.floor, K.floor, 3); big.slab(G, half - G, L - G, half + W, R + .12, 1, C.floor, K.floor, 3); big.slab(L - G, -half - W, D + W, half + W, R + .12, 1, C.floor, K.floor, 3);
  for (const s of [-1, 1]) { chapel(big, .8, s * (half - .8), 2.1, R + .12, 3); chapel(big, D - 1.7, s * (half - 1.7), 3.2, R + .12, 3.9); }
  return { big, inside, fine };
}
// 挡光的几块，算压暗用（不是画面）；也给镜头用（vihara.js）
export function courtSolids(depth) {
  const { F, R, G, W, L, half } = V, D = depth, top = R + .6, b = [];
  for (const s of [-1, 1]) { b.push([-W, 0, s < 0 ? -half - W : 3, W, top, s < 0 ? -3 : half + W], [L - W, 0, s < 0 ? -half : 2.5, L + W, F[1], s < 0 ? -2.5 : half], [-W, 0, s * half - W, D + W, top, s * half + W]); }
  b.push([D - W + .28, 0, -half, D + W, top, half], [-1.55, 4, -4.2, W, R + 1.9, 4.2], [-W, 3.45, -3, W, top, 3], [L - W, 3.15, -2.5, L + W, F[1], 2.5], [L - W, V.ceil, -half, D + W, R, half]);
  for (const y of [F[1], F[2], R]) { b.push([W, y - .24, -half, G, y, half], [L - G, y - .24, -half, L - W, y, half]); for (const s of [-1, 1]) b.push([W, y - .24, s < 0 ? -half : half - G, L - W, y, s < 0 ? -half + G : half]); }
  for (const y of [F[1], F[2]]) { b.push([G - .2, y, -half + G, G, y + .8, half - G], [L - G, y, -half + G, L - G + .2, y + .8, half - G]); for (const s of [-1, 1]) b.push([G, y, s < 0 ? -half + G - .2 : half - G, L - G, y + .8, s < 0 ? -half + G : half - G + .2]); }
  return b;
}

// ---------- 大殿 ----------
// 義淨「別起臺觀為佛殿」、玄奘「寶臺星列」。三层收上去的平顶砖台，四角四座小堂；层数、收分、法轮的位置是设计。
// 门洞 12 米、殿里的柱和佛座照旧；殿里中间高、两边低。
export function hall(H) {
  const big = new Mason(), fine = new Mason(), { W } = V, cz = (H.z0 + H.z1) / 2, hx = (H.x1 - H.x0) / 2, hz = (H.z1 - H.z0) / 2, reg = [0, 4.75, 7.2, 9.6], dw = H.door / 2;
  const sides = [[[0, H.z1, 0, 1], hx + W, 'front', 15], [[0, H.z0, 0, -1], hx + W, 'back', 15], [[H.x0, cz, -1, 0], hz + W, 'side', 10], [[H.x1, cz, 1, 0], hz + W, 'side', 10]];
  // 一格龛：收进去，顶上马蹄券；空的（原址龛里有灰塑的像，不做）
  const niche = (f, u, y, d, w, h) => { const q = { u0: u - w, u1: u + w, y0: y, y1: y + h }; f.reveal(q, d, .28, C.lime, K.lime); f.quad(u - w, u + w, y, y + h, d - .28, shade(C.deep, .7), K.brick); arch(f, u, y + h - w * .45, w * .9, w * .3, d, d + .11, C.lime, K.lime, 8, 1.1); return q; };
  const register = (f, g, hu, n, y0, y1, d, skip = 0) => {
    const bay = hu * 2 / n, us = Array.from({ length: n }, (_, i) => -hu + bay * (i + .5)).filter((u) => Math.abs(u) > skip), h = y1 - y0, hs = us.map((u) => ({ u0: u - bay * .2, u1: u + bay * .2, y0: y0 + h * .24, y1: y0 + h * .7 }));
    if (skip) for (const q of [-1, 1]) f.wall(q < 0 ? -hu : skip, q < 0 ? -skip : hu, y0, y1, hs.filter((v) => v.u0 * q > 0), d, C.lime, K.plaster); else f.wall(-hu, hu, y0, y1, hs, d, C.lime, K.plaster);
    for (const u of us) niche(f, u, y0 + h * .24, d, bay * .2, h * .46);
    for (let i = 0; i <= n; i++) { const u = Math.max(-hu + .2, Math.min(hu - .2, -hu + bay * i)); if (skip && Math.abs(u) < skip) continue; f.box(u - .19, y0 + .12, d, u + .19, y1 - .42, d + .1, C.lime, K.lime, 'dy'); g.box(u - .27, y1 - .56, d, u + .27, y1 - .4, d + .18, C.brick, K.brick, 'd'); g.box(u - .25, y0 + .1, d, u + .25, y0 + .3, d + .15, C.deep, K.brick, 'd'); }
    f.box(-hu - .2, y1 - .4, d - .02, hu + .2, y1 - .26, d + .16, C.deep, K.brick, 'd'); dentils(g, -hu, hu, y1 - .26, d, .17, .4, .19); f.box(-hu - .3, y1 - .13, d - .02, hu + .3, y1 + .02, d + .3, C.brick, K.brick, 'd');
  };
  for (const [at, hu, name, n] of sides) {
    const f = face(big, ...at), g = face(fine, ...at), front = name === 'front';
    if (front) { for (const q of [-1, 1]) f.wall(q < 0 ? -hu : dw, q < 0 ? -dw : hu, 0, reg[1], [], W, C.lime, K.plaster); f.wall(-dw, dw, 4.4, reg[1], [], W, C.lime, K.plaster); f.reveal({ u0: -dw, u1: dw, y0: 0, y1: 4.4 }, W, W * 2, C.lime, K.lime); } else f.wall(-hu, hu, 0, reg[1], [], W, C.lime, K.plaster);
    if (front) for (const q of [-1, 1]) f.box(q * 7.16 - .16, 2.3, W, q * 7.16 + .16, 2.5, .8, C.stone, K.stone, 'd');
    for (const [a, b] of front ? [[-hu, -dw], [dw, hu]] : [[-hu, hu]]) { f.box(a, 0, W, b, .4, W + .06, C.deep, K.brick, 'dy'); f.box(a, .4, W, b, .62, W + .03, C.brick, K.brick, 'd'); }
    if (!front) for (let i = 0; i <= n; i++) { const u = Math.max(-hu + .2, Math.min(hu - .2, -hu + hu * 2 / n * i)); f.box(u - .19, .62, W, u + .19, reg[1] - .4, W + .055, C.lime, K.lime, 'dy'); }
    f.box(-hu - .2, reg[1] - .3, W, hu + .2, reg[1] - .12, W + .2, C.deep, K.brick, 'd'); f.box(-hu - .3, reg[1] - .02, W, hu + .3, reg[1] + .12, W + .32, C.brick, K.brick, 'd'); dentils(g, -hu, hu, reg[1] - .14, W, .2, .4, .19);
    register(f, g, hu, n, reg[1], reg[2], W, front ? 4.3 : 0); register(f, g, hu, n, reg[2], reg[3], W, front ? 4.3 : 0); crest(f, -hu, hu, reg[3], W + .06, .95);
  }
  // 门上的法轮：那烂陀寺的寺印是法轮和双鹿；放在大殿门上是设计
  { const f = face(big, 0, H.z1, 0, 1), g = face(fine, 0, H.z1, 0, 1), e = W + .5, y = 7.75; f.box(-4.3, 5.0, W, 4.3, reg[3] + 1.35, e, C.lime, K.plaster, 'dy'); f.box(-4.5, reg[3] + 1.35, W - .6, 4.5, reg[3] + 1.6, e + .2, C.deep, K.brick); f.box(-4.5, 4.95, W, 4.5, 5.2, e + .18, C.deep, K.brick, 'd'); dentils(g, -4.3, 4.3, reg[3] + 1.2, e, .16, .4, .19);
    disc(f, 0, y, 1.95, e + .03, C.deep, K.brick, 24); arch(f, 0, y, 2.0, .42, e, e + .3, C.lime, K.lime, 26, 1.42); arch(f, 0, y, 1.16, .2, e + .05, e + .24, C.gilt, K.wood, 24, 2); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, s = Math.sin(a), c = Math.cos(a), P = (r, w, d) => f.at(s * r + c * w, y + c * r - s * w, d); big.quad(P(.22, -.06, e + .17), P(.22, .06, e + .17), P(1.18, .06, e + .17), P(1.18, -.06, e + .17), f.n, C.gilt, K.wood); } disc(f, 0, y, .3, e + .175, C.gilt, K.wood, 14); for (const s of [-1, 1]) { f.box(s * 3.55 - .3, 5.2, e, s * 3.55 + .3, reg[3] + 1.2, e + .13, C.lime, K.lime, 'dy'); } }
  // 上面两层台
  const tier = (rx, rz, y0, y1, nx, nz) => { for (const [at, hu, n] of [[[0, cz + rz, 0, 1], rx, nx], [[0, cz - rz, 0, -1], rx, nx], [[-rx, cz, -1, 0], rz, nz], [[rx, cz, 1, 0], rz, nz]]) { const f = face(big, ...at), g = face(fine, ...at); register(f, g, hu, n, y0, y1, 0); crest(f, -hu, hu, y1, .06, .7); } };
  const flat = (rx, rz, y) => big.slab(-rx, cz - rz, rx, cz + rz, y, 1, C.floor, K.floor, 3.5);
  flat(hx + W, hz + W, reg[3] + .02); tier(13, 8.2, reg[3], 12.6, 9, 6); flat(13, 8.2, 12.62); tier(7, 4.8, 12.6, 14.9, 5, 3); flat(7, 4.8, 14.92);
  tower(big, fine, 0, cz, 14.92); for (const s of [-1, 1]) for (const q of [-1, 1]) chapel(big, s * (hx - 2.6), cz + q * (hz - 2.6), 3.6, reg[3] + .02, 4.1);
  // 殿里：中间 8.6 米高，两边 5.4；墙面抹灰，梁上平铺木板
  { const nave = 10.4, up = 8.6, low = 5.4, lx = hx - W, lz = hz - W; for (const s of [-1, 1]) { face(big, s * hx, cz, -s, 0).wall(-lz, lz, 0, low, [], W, C.lime, K.lime); face(big, s * nave, cz, -s, 0).wall(-lz, lz, low, up, [], 0, C.lime, K.lime); for (let k = 0; k < 6; k++) { const z = H.z1 - 3 - 4 * k; big.box(s * (hx - W), .03, z - .22, s * 20.44, low - .02, z + .22, C.red, K.wood, 'yY'); } big.slab(s < 0 ? -lx : nave, cz - lz, s < 0 ? -nave : lx, cz + lz, low, -1, C.wood, K.wood, 3.4); big.box(s * nave - .22, low - .3, cz - lz, s * nave + .22, low + .16, cz + lz, C.red, K.wood, 'zZ'); for (let i = 0; i < 10; i++) { const z = cz - lz + lz * 2 * (i + .5) / 10; big.box(s < 0 ? -lx : nave, low - .28, z - .13, s < 0 ? -nave : lx, low, z + .13, C.wood, K.wood, 'xXY'); fine.box(s * nave - .3, low + .16, z - .3, s * nave + .3, low + .4, z + .3, C.gilt, K.wood); } }
    big.slab(-nave, cz - lz, nave, cz + lz, up, -1, C.wood, K.wood, 3.4); for (let i = 0; i < 5; i++) { const z = H.z1 - 2 - 6 * i; big.box(-nave, up - .42, z - .19, nave, up, z + .19, C.red, K.wood, 'xXY'); } for (let i = -4; i <= 4; i++) fine.box(i * 2.3 - .07, up - .16, cz - lz, i * 2.3 + .07, up, cz + lz, C.wood, K.wood, 'Yz');
    const n = face(big, 0, H.z0, 0, 1); n.wall(-lx, lx, 0, low, [], W, C.lime, K.lime); n.wall(-nave, nave, low, up, [], W, C.lime, K.lime); const s = face(big, 0, H.z1, 0, -1); for (const q of [-1, 1]) s.wall(q < 0 ? -lx : dw, q < 0 ? -dw : lx, 0, low, [], W, C.lime, K.lime); s.wall(-dw, dw, 4.4, low, [], W, C.lime, K.lime); s.wall(-nave, nave, low, up, [], W, C.lime, K.lime); }
  return { big, fine };
}
export const courtRooms = (D) => [{ box: [V.L + .3, 0, -V.half, D, V.ceil, V.half], at: [V.L + V.W, 0], n: [1, 0], w: V.door, h: 3.1 }];
export const hallRooms = (H) => [{ box: [H.x0, 0, H.z0, H.x1, 8.7, H.z1 - .3], at: [0, H.z1 - V.W], n: [0, -1], w: H.door, h: 4.3 }];
export function hallSolids(H) {
  const { W } = V, cz = (H.z0 + H.z1) / 2, dw = H.door / 2;
  return [[H.x0 - W, 0, H.z0 - W, H.x0 + W, 9.6, H.z1 + W], [H.x1 - W, 0, H.z0 - W, H.x1 + W, 9.6, H.z1 + W], [H.x0, 0, H.z0 - W, H.x1, 9.6, H.z0 + W], [H.x0, 0, H.z1 - W, -dw, 9.6, H.z1 + W], [dw, 0, H.z1 - W, H.x1, 9.6, H.z1 + W], [-dw, 4.4, H.z1 - W, dw, 9.6, H.z1 + W],
    [H.x0, 5.4, H.z0, -10.4, 9.6, H.z1], [10.4, 5.4, H.z0, H.x1, 9.6, H.z1], [H.x0, 8.6, H.z0, H.x1, 9.6, H.z1], [-13, 9.6, cz - 8.2, 13, 12.6, cz + 8.2], [-7, 12.6, cz - 4.8, 7, 14.9, cz + 4.8], [-2.9, 14.9, cz - 2.9, 2.9, 21, cz + 2.9], [-4.3, 5, H.z1 + W, 4.3, 10.9, H.z1 + W + .5]];
}

// ---------- 压暗 ----------
// 每个顶点往四周看，看得到多少天；被挡住的地方只剩一点反光。同一点、同一个朝向只算一次。分批做，每 yield 一次可以让出
const DIRS = Array.from({ length: 18 }, (_, i) => { const r = Math.sqrt((i + .5) / 18), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
export function* occlusion(m, solids) {
  const seen = new Map(), n = m.p.length / 3, out = new Float32Array(n), { p, n: N } = m;
  const lit = (x, y, z, ax, ay, az) => { // 这个方向：天 1，地 0.42，挡住了按远近 0.10–0.34
    let best = ay < -1e-4 ? -y / ay : Infinity, v = ay < -1e-4 ? .42 : 1;
    for (const b of solids) { let t0 = 1e-3, t1 = best; for (let i = 0; i < 3 && t0 <= t1; i++) { const o = i ? i > 1 ? z : y : x, d = i ? i > 1 ? az : ay : ax; if (Math.abs(d) < 1e-6) { if (o <= b[i] || o >= b[i + 3]) t0 = Infinity; continue; } let a = (b[i] - o) / d, c = (b[i + 3] - o) / d; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; } if (t0 <= t1 && t0 < best && t0 > .002) { best = t0; v = .1 + .24 * Math.min(1, t0 / 9); } }
    return v;
  };
  for (let i = 0; i < n; i++) {
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], key = `${Math.round(x * 12)},${Math.round(y * 12)},${Math.round(z * 12)},${Math.round(nx * 3)},${Math.round(ny * 3)},${Math.round(nz * 3)}`;
    let v = seen.get(key);
    if (v === undefined) {
      const l = Math.hypot(nx, ny, nz) || 1, a = nx / l, b = ny / l, c = nz / l, tx = Math.abs(b) > .9 ? 1 : 0, ty = tx ? 0 : 1; let ux = ty * c - 0 * b, uy = 0 * a - tx * c, uz = tx * b - ty * a; const q = Math.hypot(ux, uy, uz); ux /= q; uy /= q; uz /= q; const vx = b * uz - c * uy, vy = c * ux - a * uz, vz = a * uy - b * ux, ox = x + a * .05, oy = Math.max(.04, y + b * .05), oz = z + c * .05; let s = 0, f = 0;
      for (const [i1, j1, k1] of DIRS) { const dy = uy * i1 + vy * j1 + b * k1; s += lit(ox, oy, oz, ux * i1 + vx * j1 + a * k1, dy, uz * i1 + vz * j1 + c * k1); f += dy < 0 ? .42 : 1; }
      seen.set(key, v = Math.min(1, s / f)); if (seen.size % 700 === 0) yield;
    }
    out[i] = v;
  }
  return out;
}
// 从门口进来的天光：rooms = [{ box: [x0,y0,z0,x1,y1,z1], at: [x, z]（门洞中点）, n: [nx, nz]（往屋里）, w, h }]。照门洞那一块对这一点有多大算（一面发光的墙），屋里没有东西挡，不算遮挡
export function doorway(rooms, x, y, z, nx, ny, nz) {
  let e = 0; for (const { box: b, at, n, w, h } of rooms) {
    if (x < b[0] - .01 || x > b[3] + .01 || y > b[4] + .01 || z < b[2] - .01 || z > b[5] + .01) continue; const px = x + nx * .02, pz = z + nz * .02;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const u = (i + .5) / 4 * w - w / 2, dx = at[0] - n[1] * u - px, dy = (j + .5) / 3 * h - y, dz = at[1] + n[0] * u - pz, d = Math.hypot(dx, dy, dz) || 1, from = -(dx * n[0] + dz * n[1]) / d, to = (dx * nx + dy * ny + dz * nz) / d; if (from > 0 && to > 0) e += from * to * (w * h / 12) / (Math.PI * d * d + w * h / 12); }
  }
  return Math.min(1, e);
}
// 收成 three 的几何：color 是颜色，info 是 [哪一种面, 看得到多少天, 门口的光]
export function* geometry(m, solids, rooms = []) {
  const occ = yield* occlusion(m, solids), n = m.p.length / 3, info = new Float32Array(n * 3); for (let i = 0; i < n; i++) { info[i * 3] = m.k[i]; info[i * 3 + 1] = occ[i]; info[i * 3 + 2] = rooms.length ? doorway(rooms, m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]) : 0; if (rooms.length && i % 6000 === 5999) yield; }
  const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(m.p, 3)); g.setAttribute('normal', f(m.n, 3)); g.setAttribute('color', f(m.c, 3)); g.setAttribute('info', new T.BufferAttribute(info, 3)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
