// 静山寺 · 婆罗浮屠的塔身（#778）：石脚、平台、五道墙带（栏、龛下的线脚、浮雕的格子、花边）、廊的地面、阶梯、三层圆台。各环的位置和高只从 shared/borobudur.js 读，线脚是设计。
// 墙都是直的一长条，所以不用一块块砌：每一面照断面拉出来，石缝、浮雕在材质里（borobudur-look.js）。四面一样，转 90 度。
// 顶点的颜色是受到多少天光：廊深，底下暗，越往上越亮。cell 是浮雕那张图上的位置（u、v、左右翻、光）。
import * as T from '../vendor/three.module.min.js';
import { COURT, DECK, FLIGHTS, FOOT, GALLERIES, ROUNDS, WAY } from '../shared/borobudur.js';
import { panels, BANDS } from './borobudur-relief.js';

const PI = Math.PI, SIDE = [(d, t) => [d, t], (d, t) => [-t, d], (d, t) => [-d, -t], (d, t) => [t, -d]]; // 东、南、西、北
export const turn = (k) => -k * PI / 2; // 东面的件转到第 k 面，绕 y 转多少

// ---- 一块块四边形 ----
export class Stone {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.e = []; this.i = []; }
  get tris() { return this.i.length / 3; }
  // a、b、c、d 绕一圈，n 是朝哪边，uv 以米计，ao 四角的亮，cell 四角在浮雕图上的位置
  quad(P, n, uv, ao, cell = null, flag = 0, tint = null) {
    const k = this.p.length / 3, [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], out = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
    for (let j = 0; j < 4; j++) { const s = ao[j]; this.p.push(...P[j]); this.n.push(...(Array.isArray(n[0]) ? n[j] : n)); this.u.push(...uv[j]); if (tint) this.c.push(tint[0] * s, tint[1] * s, tint[2] * s); else this.c.push(s, s, s); if (cell) this.e.push(cell[j][0], cell[j][1], flag, 0); else this.e.push(0, 0, 0, 0); }
    this.i.push(...(out ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  }
  // 圆滑的一片：四角各有自己的法线
  soft(P, N, uv, ao, flag = 0, cell = null, sign = 0, way = null) { // way：哪边是外面；不给就看法线
    const k = this.p.length / 3, m = way || [0, 1, 2].map((q) => N[0][q] + N[1][q] + N[2][q] + N[3][q]), [a, , c] = P, b = P[1], d = P[3], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], out = (uy * vz - uz * vy) * m[0] + (uz * vx - ux * vz) * m[1] + (ux * vy - uy * vx) * m[2] > 0;
    for (let j = 0; j < 4; j++) { this.p.push(...P[j]); this.n.push(...N[j]); this.u.push(...uv[j]); this.c.push(ao[j], ao[j], ao[j]); this.e.push(cell ? cell[j][0] : 0, cell ? cell[j][1] : 0, sign, flag); }
    this.i.push(...(out ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  }
  tri(P, N, uv, ao, flag = 0, cell = null) {
    const k = this.p.length / 3, [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], m = [0, 1, 2].map((q) => N[0][q] + N[1][q] + N[2][q]), out = (uy * vz - uz * vy) * m[0] + (uz * vx - ux * vz) * m[1] + (ux * vy - uy * vx) * m[2] > 0;
    for (let j = 0; j < 3; j++) { this.p.push(...P[j]); this.n.push(...N[j]); this.u.push(...uv[j]); this.c.push(ao[j], ao[j], ao[j]); this.e.push(cell ? cell[j][0] : 0, cell ? cell[j][1] : 0, 0, flag); }
    this.i.push(...(out ? [k, k + 1, k + 2] : [k, k + 2, k + 1]));
  }
  build() {
    const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('cell', f(this.e, 4)); g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// ---- 断面 ----
// 一条断面从下往上是一串 [d, y, 亮]；段上可以带花边（scroll、petal、garland）或浮雕（relief）
const seg = (d, y, ao, kind = null) => ({ d, y, ao, kind });
const G = GALLERIES;
// 五道墙带：y0 是外面那一层的地面，y1 是里面那一层的地面；foot 外墙的脚在哪里，back 里面那一层的外沿；ledge 龛站的那道台、top 栏顶有多高；niche 龛的正面在哪里
export const BANDSPEC = [
  { key: 0, foot: DECK.in + .22, back: G[0].out, y0: DECK.y, y1: G[0].y, ledge: 2.62, top: 4.74, niche: DECK.in + .20, count: 26, rows: 0 },
  { key: 1, foot: G[0].in, back: G[1].out, y0: G[0].y, y1: G[1].y, ledge: 3.35, top: 5.07, niche: G[0].in - .52, count: 26, rows: 2 },
  { key: 2, foot: G[1].in, back: G[2].out, y0: G[1].y, y1: G[2].y, ledge: 3.2, top: 5.05, niche: G[1].in - .52, count: 22, rows: 1 },
  { key: 3, foot: G[2].in, back: G[3].out, y0: G[2].y, y1: G[3].y, ledge: 3.35, top: 5.3, niche: G[2].in - .52, count: 18, rows: 1 },
  { key: 4, foot: G[3].in, back: null, y0: G[3].y, y1: ROUNDS[0].y, ledge: 2.2, top: 3.62, niche: G[3].in - .5, count: 16, rows: 1 },
];
export const CREST = .60; // 龛后面那道栏比龛的正面退进去多少：龛是空的，不能露出后面的墙
export const NICHE_H = [1.0, .82, .88, .93, .74]; // 每一层的龛有多大（一座龛从台面到栏顶约 2.1 米）
const LOW = .50, HIGH = 1.02; // 廊底、廊顶受到的天光
const light = (h, tall) => LOW + (HIGH - LOW) * Math.min(1, Math.max(0, h / tall)) ** 1.25;

function face(b) { // 朝外的墙：从廊底到龛站的台
  const { foot: d, y0: y, ledge: H, rows } = b, o = (dd, h, kind) => seg(d + dd, y + h, b.key ? light(h, 5.2) : .74 + .3 * h / H, kind);
  const base = [o(.13, 0), o(.13, .16), o(.05, .24), o(.05, .30), o(.09, .36), o(.0, .46)];
  if (rows === 2) return [...base, o(0, 1.40, 'relief0'), o(.045, 1.41), o(.045, 1.445), o(.02, 1.45), o(.02, 1.63, 'scroll'), o(.045, 1.635), o(.045, 1.67), o(0, 1.68), o(0, 2.62, 'relief1'), o(.05, 2.63), o(.05, 2.67), o(.02, 2.68), o(.02, 2.90, 'garland'), o(.12, 2.93), o(.17, 3.08, 'petal'), o(.21, 3.09), o(.21, H - .07), o(.17, H), o(-1.1, H)];
  if (rows === 1) { const t = H - .92; return [...base, o(0, t, 'relief0'), o(.045, t + .01), o(.045, t + .05), o(.02, t + .06), o(.02, t + .25, 'scroll'), o(.05, t + .26), o(.05, t + .30), o(.02, t + .31), o(.02, t + .55, 'garland'), o(.12, t + .58), o(.17, t + .73, 'petal'), o(.21, t + .74), o(.21, H - .07), o(.17, H), o(-1.1, H)]; }
  return [...base, o(0, .98), o(.05, 1.0), o(.05, 1.05), o(.02, 1.06), o(.02, 1.34, 'scroll'), o(.05, 1.35), o(.05, 1.40), o(0, 1.42), o(0, 1.86), o(.05, 1.88), o(.02, 1.90), o(.02, 2.18, 'garland'), o(.12, 2.21), o(.16, 2.36, 'petal'), o(.20, 2.37), o(.20, H - .07), o(.16, H), o(-.35, H)];
}
function crest(b) { // 龛后面的那道栏：正面、栏顶，再往里接下去就是里面那一层廊的外墙
  const y = b.y0, d = b.niche - CREST, o = (dd, h, kind) => seg(d + dd, y + h, 1 - .3 * Math.max(0, (b.ledge + .5 - h) / .5), kind);
  return [o(0, b.ledge), o(0, b.top - .52), o(.05, b.top - .50), o(.05, b.top - .46), o(.02, b.top - .45), o(.02, b.top - .24, 'scroll'), o(.10, b.top - .20), o(.10, b.top - .05), o(.06, b.top)];
}
function inside(b) { // 廊的外墙：里面这一层的人看到的栏背
  const y = b.y1, H = b.y0 + b.top - y, k = b.key, d = b.back, o = (dd, h, kind) => seg(d - dd, y + h, light(h, 4.4), kind), t = H - .95;
  return [o(.12, 0), o(.12, .14), o(.05, .22), o(.05, .28), o(.08, .33), o(0, .42), o(0, t, 'relief2'), o(.045, t + .01), o(.045, t + .05), o(.02, t + .06), o(.02, t + .25, 'scroll'), o(.05, t + .26), o(.05, t + .30), o(.02, t + .31), o(.02, t + .55, k < 2 ? 'garland' : null), o(.10, t + .58), o(.13, t + .71, 'petal'), o(.13, H - .06), o(.09, H)];
}

// 沿着一面拉断面：t 从 t0 到墙角（墙角在 t = d，斜着对接）。out：1 朝外、-1 朝塔心
function pull(s, k, prof, out, t0, opt = {}) {
  const at = SIDE[k];
  for (const h of [1, -1]) for (let i = 1; i < prof.length; i++) {
    const A = prof[i - 1], B = prof[i], dd = B.d - A.d, dy = B.y - A.y, l = Math.hypot(dd, dy); if (l < 1e-4) continue; const nd = out * dy / l, ny = -out * dd / l, N = [...at(nd, 0)], n = [N[0], ny, N[1]];
    const V = (d, t, y) => { const [x, z] = at(d, h * t); return [x, y, z]; }, sign = -out * h; // 面对着墙，t 增加是不是往右
    const strip = (a0, a1, b1, b0, cell, flag, ua, ub) => s.quad([V(A.d, a0, A.y), V(A.d, a1, A.y), V(B.d, b1, B.y), V(B.d, b0, B.y)], n, [[sign * a0, A.y], [sign * a1, A.y], [sign * b1, ny > .7 ? A.y + l : B.y], [sign * b0, ny > .7 ? A.y + l : B.y]], [A.ao, A.ao, B.ao, B.ao], cell, flag);
    const band = BANDS[B.kind];
    if (band) { const w = l / band.h, c = (t, v) => [sign * t / w, v]; strip(t0, A.d, B.d, t0, [c(t0, band.v0), c(A.d, band.v0), c(B.d, band.v1), c(t0, band.v1)], 1); continue; }
    if (B.kind?.startsWith('relief')) {
      const row = +B.kind[6], end = A.d - (out < 0 ? .16 : .04), len = end - t0 - .12, want = l * 4 + .24, m = Math.max(1, Math.round(len / want)), w = len / m, list = panels(m, { gallery: opt.gallery, row, side: k, half: h });
      strip(t0, t0 + .12, t0 + .12, t0); strip(end, A.d, B.d, end);
      for (let j = 0; j < m; j++) { // 一块浮雕，两边各半根壁柱
        const a = t0 + .12 + j * w, q = .11, x0 = a + q, x1 = a + w - q, parts = list[j], P = out * .045, Q = (d, t, y) => V(d + P, t, y);
        for (const { u0, u1, v0, v1, from, to } of parts) { const l0 = sign > 0 ? x0 + (x1 - x0) * from : x1 - (x1 - x0) * from, l1 = sign > 0 ? x0 + (x1 - x0) * to : x1 - (x1 - x0) * to; strip(l0, l1, l1, l0, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], u1 > u0 ? 1 : -1); }
        for (const [p0, p1] of [[a, x0], [x1, a + w]]) { s.quad([Q(A.d, p0, A.y), Q(A.d, p1, A.y), Q(B.d, p1, B.y), Q(B.d, p0, B.y)], n, [[sign * p0, A.y], [sign * p1, A.y], [sign * p1, B.y], [sign * p0, B.y]], [A.ao * 1.05, A.ao * 1.05, B.ao * 1.05, B.ao * 1.05]); s.quad([V(B.d, p0, B.y), V(B.d, p1, B.y), Q(B.d, p1, B.y), Q(B.d, p0, B.y)], [0, 1, 0], [[0, 0], [.1, 0], [.1, .05], [0, .05]], Array(4).fill(B.ao)); s.quad([V(A.d, p0, A.y), V(A.d, p1, A.y), Q(A.d, p1, A.y), Q(A.d, p0, A.y)], [0, -1, 0], [[0, 0], [.1, 0], [.1, .05], [0, .05]], Array(4).fill(A.ao)); const e = p0 === a ? p1 : p0, f = at(0, p0 === a ? h : -h); s.quad([V(A.d, e, A.y), Q(A.d, e, A.y), Q(B.d, e, B.y), V(B.d, e, B.y)], [f[0], 0, f[1]], [[0, A.y], [.045, A.y], [.045, B.y], [0, B.y]], [A.ao * .7, A.ao * .9, B.ao * .9, B.ao * .7]); }
      }
      for (const [e, dir] of [[t0 + .12, -h], [end, h]]) { const P = out * .045, f = at(0, dir); s.quad([V(A.d, e, A.y), V(A.d + P, e, A.y), V(B.d + P, e, B.y), V(B.d, e, B.y)], [f[0], 0, f[1]], [[0, A.y], [.045, A.y], [.045, B.y], [0, B.y]], [A.ao * .7, A.ao * .9, B.ao * .9, B.ao * .7]); } // 头尾两根壁柱朝外的那一边
      continue;
    }
    strip(t0, A.d, B.d, t0);
  }
}
// 平的一圈：d0 到 d1，从 t0 到墙角；近墙处暗
function floor(s, k, d1, d0, y, t0, ao = [.5, .62, .5]) {
  const at = SIDE[k], cut = ao.length === 3 ? [0, .28, .72, 1] : [0, 1], shade = ao.length === 3 ? [ao[0], ao[1], ao[1], ao[2]] : ao;
  for (const h of [1, -1]) for (let i = 1; i < cut.length; i++) { const a = d0 + (d1 - d0) * cut[i - 1], b = d0 + (d1 - d0) * cut[i], V = (d, t) => { const [x, z] = at(d, h * t); return [x, y, z]; }, P = [V(a, t0), V(a, a), V(b, b), V(b, t0)]; s.quad(P, [0, 1, 0], P.map((p) => [p[0], p[2]]), [shade[i - 1], shade[i - 1], shade[i], shade[i]]); }
}
// 正中的阶梯：踏面、立面；两边的墙从级上到顶
function flight(s, k, f, half, ao = [.55, .8]) {
  const at = SIDE[k], run = (f.a1 - f.a0) / f.n, rise = (f.y1 - f.y0) / f.n, N = at(1, 0);
  for (let i = 0; i < f.n; i++) { const a = f.a1 - i * run, b = a - run, y = f.y0 + (i + 1) * rise, V = (d, t, h) => { const [x, z] = at(d, t); return [x, h, z]; }, q = .022, K = ao[0] + (ao[1] - ao[0]) * (i / f.n);
    s.quad([V(a, -half, y - rise), V(a, half, y - rise), V(a, half, y - q), V(a, -half, y - q)], [N[0], 0, N[1]], [[-half, y - rise], [half, y - rise], [half, y], [-half, y]], [K * .62, K * .62, K * .95, K * .95]);
    s.quad([V(a, -half, y - q), V(a, half, y - q), V(a - q, half, y), V(a - q, -half, y)], [N[0] * .7, .7, N[1] * .7], [[-half, y], [half, y], [half, y + .03], [-half, y + .03]], [K * 1.12, K * 1.12, K * 1.12, K * 1.12]);
    s.quad([V(a - q, -half, y), V(a - q, half, y), V(b, half, y), V(b, -half, y)], [0, 1, 0], [V(a, -half, 0), V(a, half, 0), V(b, half, 0), V(b, -half, 0)].map((p) => [p[0], p[2]]), [K * 1.05, K * 1.05, K * .72, K * .72]); }
}
// 竖着、顺着 d 的一面墙：t 在哪里，从 a 到 b，上下各两端的高
function cheek(s, k, t, a, b, ya0, yb0, ya1, yb1, side, ao = [.5, .5, .9, .9]) { const at = SIDE[k], V = (d, y) => { const [x, z] = at(d, t); return [x, y, z]; }, n = at(0, side); s.quad([V(a, ya0), V(b, yb0), V(b, yb1), V(a, ya1)], [n[0], 0, n[1]], [[a * side, ya0], [b * side, yb0], [b * side, yb1], [a * side, ya1]], ao); }
const cap = (s, k, d0, d1, t0, t1, y, ao = 1) => { const at = SIDE[k], V = (d, t) => { const [x, z] = at(d, t); return [x, y, z]; }, P = [V(d0, t0), V(d1, t0), V(d1, t1), V(d0, t1)]; s.quad(P, [0, 1, 0], P.map((p) => [p[0], p[2]]), [ao, ao, ao, ao]); };

export const JAMB = 1.98; // 门边到正中：门框在 WAY.wall 和这里之间，另外用一组件（borobudur-pieces.js）
// 第 i 道墙带在第 k 面的那一片：外墙、栏、里面那一层的外墙和地面、穿过去的阶梯
export function bandSide(i, k) {
  const s = new Stone(), b = BANDSPEC[i], g = GALLERIES[i], t0 = JAMB, y = b.y0, W = WAY.half + .035;
  pull(s, k, face(b), 1, t0, { gallery: i - 1 }); const back = crest(b); pull(s, k, back, 1, t0);
  const top = y + b.top, edge = back.at(-1).d, inn = b.back === null ? ROUNDS[0].out + 1.9 : b.back - .09;
  floor(s, k, edge, inn, top, t0, [.96, 1.04, .96]);
  if (b.back !== null) { pull(s, k, inside(b), -1, t0, { gallery: i }); floor(s, k, g.out, g.in, g.y, 0); } else { // 第一圆台外圈的矮栏
    const h = b.y1; pull(s, k, [seg(inn - .06, h - .05, .72), seg(inn - .06, h + .12, .8), seg(inn, h + .16, .85), seg(inn, top - .16, .95), seg(inn - .08, top - .13, .98), seg(inn - .08, top - .02, 1), seg(inn, top, 1)], -1, t0);
  }
  // 阶梯和两边的墙：从外墙的脚到里面那一层的外沿
  const f = FLIGHTS[i + 2], a1 = b.foot + .185, a0 = b.back ?? inn - .06, mid = b.niche - CREST, Y = (a) => (a >= f.a1 ? f.y0 : a <= f.a0 ? f.y1 : f.y0 + (f.y1 - f.y0) * (f.a1 - a) / (f.a1 - f.a0));
  if (i) flight(s, k, f, W, [.6, .82]); /* 第一道的梯级石脚那一件已经画过（同一段 FLIGHTS[2]），再画会闪 */ if (b.back !== null) cap(s, k, f.a0, a0, -W, W, f.y1, .72); if (i) cap(s, k, b.foot, f.a1, -W, W, f.y0, .55);
  for (const h of [1, -1]) { const T0 = h * W; cheek(s, k, h * t0, a1, b.foot - .05, y, y, y + b.ledge, y + b.ledge, h, [.5, .5, .9, .9]); cheek(s, k, T0, a1, mid, Y(a1) - .3, Y(mid) - .3, y + b.ledge, y + b.ledge, -h, [.52, .6, .92, .92]); cheek(s, k, T0, mid, a0, Y(mid) - .3, Y(a0) - .3, top, top, -h, [.6, .55, 1, 1]); cap(s, k, a1, mid, T0, h * t0, y + b.ledge, .85); cap(s, k, edge, a0, T0, h * t0, top, 1);
    { const at = SIDE[k], n = at(1, 0), V = (d, t, q) => { const [x, z] = at(d, t); return [x, q, z]; }; s.quad([V(a1, T0, y), V(a1, h * t0, y), V(a1, h * t0, y + b.ledge), V(a1, T0, y + b.ledge)], [n[0], 0, n[1]], [[0, y], [1.1, y], [1.1, y + b.ledge], [0, y + b.ledge]], [.5, .5, .9, .9]); s.quad([V(mid + .3, T0, y + b.ledge), V(mid + .3, h * t0, y + b.ledge), V(mid + .3, h * t0, top), V(mid + .3, T0, top)], [n[0], 0, n[1]], [[0, 0], [1.1, 0], [1.1, 2], [0, 2]], [.7, .7, 1, 1]); cap(s, k, mid + .3, mid, T0, h * t0, top, 1); if (b.back !== null) s.quad([V(a0, T0, f.y1), V(a0, h * t0, f.y1), V(a0, h * t0, top), V(a0, T0, top)], [-n[0], 0, -n[1]], [[0, 0], [1.1, 0], [1.1, 2.7], [0, 2.7]], [.5, .5, .95, .95]); }
  }
  return s;
}

// 石脚：封住隐基的那一圈，两级，再上第一平台。四面的阶梯，两边的矮墙，第一道门前伸出来的一段
export function base() {
  const s = new Stone(), p = (list) => list.map(([d, y, ao, kind]) => seg(d, y, ao, kind)), F = FOOT, W = WAY.half + .035, w2 = WAY.wall;
  for (let k = 0; k < 4; k++) {
    pull(s, k, p([[F.d + .28, 0, .74], [F.d + .28, .26, .82], [F.d + .22, .38, .84], [F.d + .22, .46, .84], [F.d + .06, .58, .86], [F.d + .06, 1.26, .94], [F.d + .16, 1.34, .96], [F.d + .30, 1.46, .98], [F.d + .30, 1.70, 1.03], [F.d + .24, F.y, 1.04], [DECK.out + .9, F.y, .82]]), 1, w2);
    pull(s, k, p([[DECK.out + .92, F.y, .74], [DECK.out + .92, F.y + .22, .82], [DECK.out + .74, F.y + .36, .84], [DECK.out + .74, F.y + .46, .84], [DECK.out + .52, F.y + .62, .88], [DECK.out + .52, F.y + 1.42, .95], [DECK.out + .62, F.y + 1.50, .95], [DECK.out + .74, F.y + 1.66, .97, 'petal'], [DECK.out + .84, F.y + 1.78, 1], [DECK.out + .84, DECK.y - .08, 1.04], [DECK.out + .78, DECK.y, 1.05]]), 1, w2);
    floor(s, k, DECK.out + .78, DECK.in, DECK.y, w2, [.70, 1, 1.04]); cap(s, k, DECK.out, DECK.in, -W, W, DECK.y, .95); cap(s, k, F.d, DECK.out, -W, W, F.y, .92); for (const h of [1, -1]) { cap(s, k, DECK.out + .78, DECK.in, h * W, h * w2, DECK.y, .95); cap(s, k, F.d + .24, DECK.out, h * W, h * w2, F.y, .92); }
    for (const [f, end] of [[FLIGHTS[0], F.d], [FLIGHTS[1], DECK.out], [FLIGHTS[2], DECK.in]]) { flight(s, k, f, W, [.80, 1]);
      for (const h of [1, -1]) { // 两边的矮墙：斜着上去，外头一个方墩
        const at = SIDE[k], a = f.a1, e = f === FLIGHTS[2] ? DECK.in + .3 : end - .02, V = (d, t, y) => { const [x, z] = at(d, t); return [x, y, z]; }, Y = (d) => f.y0 + (f.y1 - f.y0) * Math.min(1, Math.max(0, (f.a1 - d) / (f.a1 - f.a0))) + .62, n = at(0, h), N = at(1, 0), cut = [a, a - .5, f.a1 - (f.a1 - f.a0) * .55, e];
        for (let i = 1; i < cut.length; i++) { const p0 = cut[i - 1], p1 = cut[i], y0 = i === 1 ? Y(p1) + .16 : Y(p0), y1 = i === 1 ? Y(p1) + .16 : Y(p1), l = Math.hypot(p0 - p1, y1 - y0); s.quad([V(p0, h * w2, f.y0), V(p1, h * w2, f.y0), V(p1, h * w2, y1), V(p0, h * w2, y0)], [n[0], 0, n[1]], [[p0, f.y0], [p1, f.y0], [p1, y1], [p0, y0]], [.72, .72, 1, 1]); s.quad([V(p0, h * W, f.y0), V(p1, h * W, f.y0), V(p1, h * W, y1), V(p0, h * W, y0)], [-n[0], 0, -n[1]], [[p0, f.y0], [p1, f.y0], [p1, y1], [p0, y0]], [.6, .6, .95, .95]); s.quad([V(p0, h * W, y0), V(p1, h * W, y1), V(p1, h * w2, y1), V(p0, h * w2, y0)], [N[0] * (y1 - y0) / l, (p0 - p1) / l, N[1] * (y1 - y0) / l], [[0, p0], [0, p1], [1, p1], [1, p0]], [1.04, 1.04, 1.04, 1.04]); }
        s.quad([V(a, h * W, f.y0), V(a, h * w2, f.y0), V(a, h * w2, Y(cut[1]) + .16), V(a, h * W, Y(cut[1]) + .16)], [N[0], 0, N[1]], [[0, f.y0], [1, f.y0], [1, f.y0 + 1], [0, f.y0 + 1]], [.75, .75, 1, 1]); s.quad([V(cut[1], h * W, Y(cut[1])), V(cut[1], h * w2, Y(cut[1])), V(cut[1], h * w2, Y(cut[1]) + .16), V(cut[1], h * W, Y(cut[1]) + .16)], [-N[0], 0, -N[1]], [[0, 0], [1, 0], [1, .2], [0, .2]], [.9, .9, 1, 1]);
      } }
  }
  return s;
}

// 三层圆台：台面、两道圆的矮墙、阶梯缺口；第一圆台的台面往外一直铺到方的矮栏下面
export function terraces(low) {
  const s = new Stone(), W = WAY.half + .035, n = low ? 14 : 22, edge = ROUNDS[0].out + 1.84, square = (a) => { const c = Math.abs(Math.cos(a)), z = Math.abs(Math.sin(a)); return edge / Math.max(c, z); };
  const ring = (q, r1, r0, y1, y0, N, ao1, ao0, uv) => { const lim = (r) => Math.asin(W / r); for (let i = 0; i < n; i++) { const V = (r, j, y) => { const a = q * PI / 2 + lim(r) + (PI / 2 - 2 * lim(r)) * j / n; return { p: [r * Math.cos(a), y, r * Math.sin(a)], a, r }; }, A = [V(r1, i, y1), V(r1, i + 1, y1), V(r0, i + 1, y0), V(r0, i, y0)]; s.soft(A.map((v) => v.p), A.map((v) => N(v.a)), A.map((v) => uv(v)), [ao1, ao1, ao0, ao0]); } };
  const up = () => [0, 1, 0], flatUv = (v) => [v.p[0], v.p[2]], wallUv = (v) => [-v.a * v.r, v.p[1]], tilt = (nr, ny) => (a) => [nr * Math.cos(a), ny, nr * Math.sin(a)];
  const wall = (q, r, y0, y1) => { const H = y1 - y0, P = [[.10, 0, .66], [.10, .20, .74], [.02, .30, .76], [.02, .36, .78], [-.03, .44, .8], [-.03, H - .52, .92], [.04, H - .46, .94], [.13, H - .32, .97], [.13, H - .08, 1.03], [.09, H, 1.04]]; for (let i = 1; i < P.length; i++) { const [a, h0, c0] = P[i - 1], [b, h1, c1] = P[i], l = Math.hypot(b - a, h1 - h0); ring(q, r + a, r + b, y0 + h0, y0 + h1, tilt((h1 - h0) / l, -(b - a) / l), c0, c1, wallUv); } };
  const [A, B, C] = ROUNDS;
  for (let q = 0; q < 4; q++) {
    for (let i = 0; i < n; i++) { const a0 = q * PI / 2 + PI / 2 * i / n, a1 = q * PI / 2 + PI / 2 * (i + 1) / n, V = (a, r) => [r * Math.cos(a), A.y, r * Math.sin(a)], cut = [B.out - 2.6, B.out - .1, 21.2, 25.4]; for (let j = 0; j <= cut.length; j++) { if (!j) continue; const r = (a, m) => (m < cut.length ? cut[m] : square(a)), P = [V(a0, r(a0, j - 1)), V(a1, r(a1, j - 1)), V(a1, r(a1, j)), V(a0, r(a0, j))], S = [.6, .72, 1.02, 1, .8]; if (j === 1 || j === cut.length) continue; s.quad(P, [0, 1, 0], P.map((p) => [p[0], p[2]]), [S[j - 1], S[j - 1], S[j], S[j]]); } }
    // 圆外面到方的矮栏：正中留出阶梯上来的口
    { const lim = (r) => Math.atan(W / r), A0 = (r, i) => q * PI / 2 + lim(r) + (PI / 2 - 2 * lim(r)) * i / n, P = (r, a) => [r * Math.cos(a), A.y, r * Math.sin(a)]; for (let i = 0; i < n; i++) { const a0 = A0(edge, i), a1 = A0(edge, i + 1), L = [P(25.4, A0(25.4, i)), P(25.4, A0(25.4, i + 1)), P(square(a1), a1), P(square(a0), a0)]; s.quad(L, [0, 1, 0], L.map((p) => [p[0], p[2]]), [1, 1, .8, .8]); } }
    wall(q, B.out - .1, A.y, B.y); ring(q, B.out - .01, 17.6, B.y, B.y, up, 1.04, 1, flatUv); ring(q, 17.6, C.out - .1, B.y, B.y, up, 1, .74, flatUv); wall(q, C.out - .1, B.y, C.y); ring(q, C.out - .01, 8.6, C.y, C.y, up, 1.04, .9, flatUv); ring(q, 8.6, 7.4, C.y, C.y, up, .9, .7, flatUv);
  }
  for (let k = 0; k < 4; k++) { const f = FLIGHTS[6], Y = (d) => f.y0 + (f.y1 - f.y0) * (f.a1 - d) / (f.a1 - f.a0); cap(s, k, f.a0, 25.3, -W, W, A.y, 1); for (const h of [1, -1]) cheek(s, k, h * W, edge, f.a0, Y(edge) - .3, A.y - .3, A.y, A.y, -h, [.6, .7, 1, 1]); }
  for (let k = 0; k < 4; k++) for (const [f, inn, out] of [[FLIGHTS[7], C.out - .1, B.out], [FLIGHTS[8], 7.4, C.out]]) { flight(s, k, f, W, [.78, 1]); cap(s, k, f.a0, inn, -W, W, f.y1, .95); for (const h of [1, -1]) cheek(s, k, h * W, out, f.a0, f.y0, f.y0, f.y1, f.y1, -h, [.62, .62, 1, 1]); }
  return s;
}

// 外院：一块块大石板，四面留着往外走的口。和地是同一张高低，铺在上面
export function court() {
  const s = new Stone(), R = COURT, d = FOOT.d + .3; for (let k = 0; k < 4; k++) { floor(s, k, d + 2.4, d, 0, 0, [.70, .98]); floor(s, k, R, d + 2.4, 0, 0, [.98, 1]); const N = SIDE[k](1, 0); for (const h of [1, -1]) { const V = (t, y) => { const [x, z] = SIDE[k](R, h * t); return [x, y, z]; }; s.quad([V(0, -.3), V(R, -.3), V(R, 0), V(0, 0)], [N[0], 0, N[1]], [[0, -.3], [R, -.3], [R, 0], [0, 0]], [.7, .7, 1, 1]); } } return s;
}
