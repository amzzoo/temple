// 静山寺 · 桑奇大塔、石栏、阿育王柱、三号塔（#771）。大小从 shared/sanchi.js 读，依据见 docs/sutra/places/sanchi.md 第三节。
// 这一版是朴素的：覆钵、台基、双阶梯、台上栏、平头栏和伞都照尺寸做；伞的大小、覆钵上垂着的花环是设计（Marshall 推想有花环浮塑）。
import * as T from '../vendor/three.module.min.js';
import { STUPA, STAIR, RAIL, GATES, THIRD, PILLAR, SEAT, railAt } from '../shared/sanchi.js';
import { bx, place, round, noise } from './foguang-kit.js';

const PI = Math.PI, TAU = PI * 2, C = new T.Color();
export const TINT = { white: 0xe9dfcf, red: 0xb3907c, warm: 0xc0a084, buff: 0xc8b092, umbrella: 0xa3604a, swag: 0xdcc3ad, stone: 0xffffff };
// 直接往一批里放三角形：点 [x, y, z]、法线、贴图坐标（以米计）；正反照法线定
export function tri(b, P, N, U, color, k = 1) {
  C.setHex(color); const [p, q, r] = P, ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2], n = N[0], turn = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
  for (const i of turn ? [0, 2, 1] : [0, 1, 2]) { b.p.push(...P[i]); b.n.push(...N[i]); b.u.push(...U[i]); b.c.push(C.r * k, C.g * k, C.b * k); }
}
export const quad = (b, P, N, U, color, k) => { tri(b, [P[0], P[1], P[2]], [N[0], N[1], N[2]], [U[0], U[1], U[2]], color, k); tri(b, [P[0], P[2], P[3]], [N[0], N[2], N[3]], [U[0], U[2], U[3]], color, k); };
// 绕着中心转出来的面：line = [[半径, 高], …]，从下往上走时朝外；shift(a) 让半径随角度变；soft 整条线是圆滑的
export function turned(b, line, a0, a1, n, color, { o = { x: 0, z: 0 }, shift = null, soft = false, uv = null, k = 1 } = {}) {
  const seg = line.slice(1).map(([r, y], i) => { const dr = r - line[i][0], dy = y - line[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; }), len = [0]; line.slice(1).forEach(([r, y], i) => len.push(len[i] + Math.hypot(r - line[i][0], y - line[i][1])));
  const norm = (i, j) => { if (!soft) return seg[i]; const p = seg[Math.max(0, i + j - 1)], q = seg[Math.min(seg.length - 1, i + j)], x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  for (let s = 0; s < n; s++) {
    const A = [a0 + (a1 - a0) * s / n, a0 + (a1 - a0) * (s + 1) / n], w = A.map((a) => [Math.sin(a), Math.cos(a), shift ? shift(a) : 0]);
    for (let i = 0; i < seg.length; i++) {
      const at = (j, e) => { const [r, y] = line[i + j], [sn, cs, d] = w[e]; return [o.x + sn * (r + d), y, o.z + cs * (r + d)]; }, nn = (j, e) => { const [x, y] = norm(i, j); return [x * w[e][0], y, x * w[e][1]]; }, U = (j, e) => (uv ? uv(A[e], line[i + j][0], line[i + j][1]) : [A[e] * Math.max(line[0][0], 2), len[i + j]]);
      quad(b, [at(0, 0), at(0, 1), at(1, 1), at(1, 0)], [nn(0, 0), nn(0, 1), nn(1, 1), nn(1, 0)], [U(0, 0), U(0, 1), U(1, 1), U(1, 0)], color, k);
    }
  }
}
const lens = new Map(); // 横档：断面像两片合起来的透镜（素面石栏的样子）
const bar = (l, h, w, sides) => {
  l = Math.round(l * 50) / 50; const k = [l, h, w, sides].join(); if (lens.has(k)) return lens.get(k); const p = [], n = [], ix = [];
  for (let i = 0; i <= sides; i++) { const a = i / sides * TAU, c = Math.cos(a), s = Math.sin(a), e = Math.hypot(c / w, s / h); for (const x of [-l / 2, l / 2]) { p.push(x, s * h / 2, c * w / 2); n.push(0, s / h / e, c / w / e); } }
  for (let i = 0; i < sides; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); const v = new T.Vector3().fromArray(p, 6).sub(new T.Vector3().fromArray(p, 0)), u = new T.Vector3().fromArray(p, 3).sub(new T.Vector3().fromArray(p, 0)); if (u.cross(v).dot(new T.Vector3().fromArray(n, 0)) < 0) g.setIndex(ix.map((_, i) => ix[i - i % 3 + [0, 2, 1][i % 3]])); const flat = g.toNonIndexed(); lens.set(k, flat); return flat;
};
// 一段石栏：pts = [x, 底的高, z]，每点一根柱，两柱之间几道横档；压顶另外做
export function fence(b, pts, { h, w, d, bars, tall, thick, color = TINT.red, low, last = true, bevel = .03, sides = 8 }) {
  pts.forEach(([x, y, z], i) => {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], way = Math.atan2(-(q[2] - p[2]), q[0] - p[0]); if (last || i < pts.length - 1) b.put(bx(w, h, d, low ? 0 : bevel), color, place(x, y + h / 2, z, way), { wobble: .13 });
    const e = pts[i + 1]; if (!e) return; const dx = e[0] - x, dy = e[1] - y, dz = e[2] - z, l = Math.hypot(dx, dz), up = Math.atan2(dy, l); for (const t of bars) b.put(bar(Math.hypot(l, dy) - w * .8, tall, thick, low ? 5 : sides), color, place(x + dx / 2, y + dy / 2 + t, z + dz / 2, Math.atan2(-dz, dx), 0, up), { wobble: .15 });
  });
}
// 压顶：断面上边是圆的，沿着一串点；[x, y, z] 是底的中线
export function coping(b, pts, { h, w, color = TINT.red, sides = 5 }) {
  const sec = [[-w / 2, 0], ...Array.from({ length: sides + 1 }, (_, i) => { const a = PI - i / sides * PI; return [Math.cos(a) * w / 2, h * .52 + Math.sin(a) * h * .48]; }), [w / 2, 0]], end = sec.length - 1; let s = 0;
  const way = pts.map((_, i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1; return [(q[2] - p[2]) / l, -(q[0] - p[0]) / l]; });
  const side = sec.map(([x, y], j) => { if (j === 0 || j === end) return [Math.sign(x), 0]; const f = [x / w * 2, Math.max(0, y - h * .5) / h * 2], l = Math.hypot(...f) || 1; return [f[0] / l, f[1] / l]; }), at = (i, j) => [pts[i][0] + way[i][0] * sec[j][0], pts[i][1] + sec[j][1], pts[i][2] + way[i][1] * sec[j][0]], nn = (i, j) => [side[j][0] * way[i][0], side[j][1], side[j][0] * way[i][1]], down = [0, -1, 0];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]), k = .9 + .2 * noise(i * 1.7, pts.length), a = i - 1; for (let j = 1; j <= end; j++) quad(b, [at(a, j - 1), at(i, j - 1), at(i, j), at(a, j)], [nn(a, j - 1), nn(i, j - 1), nn(i, j), nn(a, j)], [[s, j * .2], [s + l, j * .2], [s + l, j * .2 + .2], [s, j * .2 + .2]], color, k);
    quad(b, [at(a, 0), at(i, 0), at(i, end), at(a, end)], [down, down, down, down], [[s, 0], [s + l, 0], [s + l, w], [s, w]], color, k * .8); s += l;
  }
  for (const i of [0, pts.length - 1]) { const d = i ? 1 : -1, N = [-way[i][1] * d, 0, way[i][0] * d]; for (let j = 1; j < end; j++) tri(b, [at(i, 0), at(i, j), at(i, j + 1)], [N, N, N], [sec[0], sec[j], sec[j + 1]], color); }
}
const around = (r, a, b, n, y = 0, o = { x: 0, z: 0 }) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n, R = typeof r === 'function' ? r(t) : r; return [o.x + R * Math.sin(t), typeof y === 'function' ? y(t) : y, o.z + R * Math.cos(t)]; });

// ---------- 石板路：绕塔的一圈、四个门口、去石柱那一段、三号塔的一圈 ----------
const FLAT = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];
export function* paving(b, low) {
  const y = STUPA.pave, w = 0xffffff, o = THIRD, n = low ? 72 : 144;
  // 一圈的里外半径都随角度变，直接铺：里边是台脚，外边是石栏底下
  for (let i = 0; i < n; i++) { const [p, q] = [i, i + 1].map((k) => k / n * TAU), rows = 3, R = (a, k) => STUPA.foot - .1 + (railAt(a) + .32 - STUPA.foot + .1) * k / rows, at = (a, k) => [R(a, k) * Math.sin(a), y, R(a, k) * Math.cos(a)], U = (a, k) => [a * 22.4, railAt(a) + .32 - R(a, k) + .02]; for (let k = 0; k < rows; k++) quad(b, [at(p, k), at(q, k), at(q, k + 1), at(p, k + 1)], FLAT, [U(p, k), U(q, k), U(q, k + 1), U(p, k + 1)], w); } yield;
  for (const g of GATES) { // 门口：从栏里铺到门外；南面一直铺到石柱旁
    const c = Math.cos(g.a), s = Math.sin(g.a), v0 = railAt(g.a) + .3, v1 = g.r + (g.key === 's' ? 14.2 : 2), at = (u, v, h) => [v * s + u * c, h, v * c - u * s], m = Math.ceil((v1 - v0) / 2);
    for (let i = 0; i < m; i++) { const p = v0 + (v1 - v0) * i / m, q = v0 + (v1 - v0) * (i + 1) / m; quad(b, [at(-1.62, p, y), at(1.62, p, y), at(1.62, q, y), at(-1.62, q, y)], FLAT, [[p, .02], [p, 3.25], [q, 3.25], [q, .02]], w); }
    for (const e of [-1, 1]) quad(b, [at(e * 1.62, v0, -.2), at(e * 1.62, v1, -.2), at(e * 1.62, v1, y), at(e * 1.62, v0, y)], Array(4).fill([e * c, 0, -e * s]), [[v0, .3], [v1, .3], [v1, .5], [v0, .5]], w);
  }
  turned(b, [[o.rail + .3, y], [o.foot - .1, y]], 0, TAU, low ? 36 : 60, w, { o, uv: (a, r) => [a * 9.3, r + .1] }); quad(b, [[o.x - 1.1, y, o.z + o.rail + .25], [o.x + 1.1, y, o.z + o.rail + .25], [o.x + 1.1, y, o.z + o.gate + 1.4], [o.x - 1.1, y, o.z + o.gate + 1.4]], FLAT, [[0, .02], [2.2, .02], [2.2, 3.25], [0, 3.25]], w);
  turned(b, [[STUPA.edge + .02, STUPA.deck], [STUPA.r - .05, STUPA.deck]], 0, TAU, low ? 64 : 128, w, { uv: (a, r) => [a * 19, r - 17.98] });
}

// ---------- 阶梯：两段沿着台基的弧上去，在小平台会合；外边一道实墙，墙上有小石栏 ----------
function stairs({ lime, pave, red }, low, { o, a, land, sweep, n, r0, r1, wall, y0, y1, rail }) {
  const end = land + sweep, P = (r, t, y) => [o.x + r * Math.sin(t), y, o.z + r * Math.cos(t)], top = (b) => (b <= land ? y1 : y0 + (y1 - y0) * (end - b) / sweep), Y = (k) => y0 + (y1 - y0) * k / n, W = 0xffffff, white = TINT.white, wide = r1 - r0;
  turned(pave, [[r1 + .02, y1], [r0 - 1, y1]], a - land - sweep / n, a + land + sweep / n, 6, W, { o, uv: (t, r) => [t * r1, r] });
  for (const s of [-1, 1]) for (let k = 1; k <= n; k++) { // 第 k 级：立面、踏面
    const p = a + s * (end - sweep * (k - 1) / n), q = a + s * (end - sweep * k / n), face = [Math.cos(p) * s, 0, -Math.sin(p) * s], v = k * 1.09 + .54, y = Y(k), h = Y(k - 1);
    quad(pave, [P(r0 - .5, p, h - .03), P(r1 + .02, p, h - .03), P(r1 + .02, p, y), P(r0 - .5, p, y)], Array(4).fill(face), [[0, v], [wide, v], [wide, v + .15], [0, v + .15]], W); if (k < n) quad(pave, [P(r0 - .5, p, y), P(r1 + .02, p, y), P(r1 + .02, q, y), P(r0 - .5, q, y)], FLAT, [[0, v], [wide, v], [wide, v + .4], [0, v + .4]], W);
  }
  const m = low ? 20 : 36, out = (x, e) => [Math.sin(x) * e, 0, Math.cos(x) * e]; // 外墙：里外两面、顶、两头
  for (let i = 0; i < m; i++) {
    const p = -end + 2 * end * i / m, q = p + 2 * end / m, A = a + p, B = a + q, h = top(Math.abs(p)) + .06, k = top(Math.abs(q)) + .06;
    quad(lime, [P(wall, A, -.2), P(wall, B, -.2), P(wall - .05, B, k), P(wall - .05, A, h)], [out(A, 1), out(B, 1), out(B, 1), out(A, 1)], [[A * wall, 0], [B * wall, 0], [B * wall, k], [A * wall, h]], white);
    quad(lime, [P(r1, A, h - .5), P(r1, B, k - .5), P(r1, B, k), P(r1, A, h)], [out(A, -1), out(B, -1), out(B, -1), out(A, -1)], [[A * wall, 0], [B * wall, 0], [B * wall, .4], [A * wall, .4]], white); quad(lime, [P(r1, A, h), P(wall - .05, A, h), P(wall - .05, B, k), P(r1, B, k)], FLAT, [[0, 0], [.3, 0], [.3, 1], [0, 1]], white);
  }
  for (const s of [-1, 1]) { const A = a + s * end, N = [Math.cos(A) * s, 0, -Math.sin(A) * s]; quad(lime, [P(r1, A, -.2), P(wall, A, -.2), P(wall - .05, A, y0 + .06), P(r1, A, y0 + .06)], Array(4).fill(N), [[0, 0], [.3, 0], [.3, .3], [0, .3]], white); red.put(bx(rail.w * 1.5, rail.h * 1.55, rail.w * 1.5, low ? 0 : .02), TINT.warm, place(...P((r1 + wall) / 2, A, y0 + rail.h * .775), A)); }
  const posts = around((r1 + wall) / 2, a - end + .012, a + end - .012, rail.n, (x) => top(Math.abs(x - a)) + .05, o); fence(red, posts, { ...rail, low, color: TINT.warm }); coping(red, posts.map(([x, y, z]) => [x, y + rail.h, z]), { h: rail.cap, w: rail.w * 1.25, color: TINT.warm, sides: 3 });
}

const small = { h: .56, w: .2, d: .16, bars: [.16, .38], tall: .17, thick: .09, cap: .18, bevel: .012, sides: 6 };
// 覆钵的弧线：Marshall 说是「差不多半圆、顶上截平」，先从山石上整个砌起来，再在外面加台基，所以圆心在地面，不在台面上：
// 露在台上的一截一开始就往里倾，不是直直地起来。台面处半径 r，地面上高 top 处截平，平顶半径 flat
export const domeLine = ({ r, deck, top, flat }) => { const k = (r * r - flat * flat) / (top * top - deck * deck), wide = Math.sqrt(r * r + k * deck * deck), rise = wide / Math.sqrt(k); return { wide, rise, from: Math.asin(deck / rise), to: Math.asin(top / rise) }; };
export function* great(S, low) {
  const { lime, red } = S, Q = STUPA, n = low ? 64 : 128, white = TINT.white;
  turned(lime, [[21.0, -.2], [21.0, .30], [Q.foot, .36], [20.02, 4.34], [20.14, 4.40], [20.14, Q.deck], [19.7, Q.deck + .004]], 0, TAU, n, white); yield; // 台基
  const m = low ? 14 : 22, { wide, rise, from, to } = domeLine(Q); turned(lime, Array.from({ length: m + 1 }, (_, i) => { const t = from + (to - from) * i / m; return [wide * Math.cos(t), rise * Math.sin(t)]; }), 0, TAU, n, white, { soft: true }); yield; turned(lime, [[Q.flat + .02, Q.top], [Q.flat - .3, Q.top + .06], [.01, Q.top + .1]], 0, TAU, 48, white);
  turned(lime, [[Q.r + .16, Q.deck - .02], [Q.r + .16, Q.deck + .34], [Q.r - .02, Q.deck + .42]], 0, TAU, n, white); // 覆钵脚下一道矮座
  // 垂在覆钵上的花环：从一圈小角上挂下来（设计）
  const at = (a, t, out) => { const r = wide * Math.cos(t), y = rise * Math.sin(t), nx = Math.cos(t) / wide, ny = Math.sin(t) / rise, l = Math.hypot(nx, ny); return [(r + out * nx / l) * Math.sin(a), y + out * ny / l, (r + out * nx / l) * Math.cos(a)]; }, loops = low ? 20 : 28, fine = low ? 6 : 10, sides = low ? 4 : 6;
  for (let i = 0; i < loops; i++) {
    const a0 = i / loops * TAU, a1 = (i + 1) / loops * TAU, curve = new T.CatmullRomCurve3(Array.from({ length: fine + 1 }, (_, j) => { const u = j / fine; return new T.Vector3(...at(a0 + (a1 - a0) * u, .789 - .123 * 4 * u * (1 - u), .05)); })); lime.put(new T.TubeGeometry(curve, fine, .135, sides), TINT.swag, null, { wobble: .05 });
    const [x, y, z] = at(a0, .794, .02); lime.put(new T.ConeGeometry(.13, .5, sides), white, place(x, y, z, a0, .95)); lime.put(new T.SphereGeometry(.17, sides + 1, 4), 0xcfab94, place(...at(a0, .76, .1))); if (i % 7 === 6) yield;
  }
  yield; // 平头：方石栏、石函、伞
  const half = 6.55 / 2, up = Q.top + .08, sq = [[-half, half], [half, half], [half, -half], [-half, -half]];
  for (let s = 0; s < 4; s++) { const a = sq[s], b = sq[(s + 1) % 4], pts = Array.from({ length: 8 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 7, up, a[1] + (b[1] - a[1]) * i / 7]); fence(red, pts, { h: 2.05, w: .4, d: .34, bars: [.42, 1.0, 1.58], tall: .42, thick: .17, low, last: false }); coping(red, [pts[0], pts[7]].map(([x, , z], i) => [x + (i ? 1 : -1) * Math.sign(b[0] - a[0]) * .2, up + 2.05, z + (i ? 1 : -1) * Math.sign(b[1] - a[1]) * .2]), { h: .46, w: .5 }); }
  lime.put(bx(3.1, .5, 3.1, .04), white, place(0, up + .25, 0)); lime.put(bx(2.3, .55, 2.3, .04), white, place(0, up + .75, 0)); red.put(round([[0, 0], [.85, 0], [.86, .34], [.7, .48], [0, .51]], low ? 14 : 24), TINT.buff, place(0, up + 1.02, 0)); red.put(round([[0, 0], [.13, 0], [.09, 6.5], [0, 6.7]], 10), TINT.buff, place(0, up + 1.4, 0));
  for (const [y, r] of [[4.15, 1.95], [5.75, 1.5], [7.1, 1.05]]) red.put(round([[.08, .10], [r * .55, .06], [r * .96, -.10], [r, -.16], [r + .03, -.13], [r + .03, 0], [r * .9, .10], [r * .45, .26], [.12, .34], [.08, .10]], low ? 20 : 36), TINT.umbrella, place(0, up + y, 0)); red.put(round([[0, 0], [.14, .05], [.17, .2], [.09, .34], [0, .5]], 10), TINT.buff, place(0, up + 8.05, 0)); yield;
  // 台沿的小石栏：在小平台那里开口
  const a = STAIR.a, posts = around(19.76, a + STAIR.land + .008, a - STAIR.land - .008 + TAU, low ? 150 : 192, Q.deck); fence(red, posts, { ...small, low, color: TINT.warm }); yield; coping(red, posts.map(([x, y, z]) => [x, y + small.h, z]), { h: .18, w: .25, color: TINT.warm, sides: 3 }); yield;
  stairs(S, low, { o: { x: 0, z: 0 }, ...STAIR, y0: Q.pave, y1: Q.deck, rail: { ...small, n: 40 } });
}

// ---------- 地面石栏：每象限三十根柱、三道横档，素面；入口两边接到塔门 ----------
export function* railing({ red }, low) {
  const R = RAIL, y = .02, post = 2.56, opt = { h: post, w: .60, d: .44, bars: [.55, 1.28, 2.01], tall: .58, thick: .21, low, bevel: .045 };
  for (let i = 0; i < 4; i++) { const a = GATES[i].a + R.gap, b0 = GATES[(i + 3) % 4].a - R.gap, b = b0 < a ? b0 + TAU : b0; fence(red, around(railAt, a, b, R.posts - 1, y), opt); coping(red, around(railAt, a - .006, b + .006, (R.posts - 1) * (low ? 1 : 2), y + post), { h: .66, w: .62 }); yield; }
  for (const g of GATES) for (const s of [-1, 1]) { const c = Math.cos(g.a), n = Math.sin(g.a), r = railAt(g.a), at = (v) => [v * n + s * 1.66 * c, y, v * c - s * 1.66 * n]; fence(red, [at(r + .1), at(r + .95), at(r + 1.75)], { ...opt, w: .5 }); coping(red, [at(r - .2), at(g.r - .32)].map(([x, q, z]) => [x, q + post, z]), { h: .62, w: .56 }); } yield;
}

// ---------- 三号塔 ----------
export function* third(S, low) {
  const { lime, red } = S, o = THIRD, n = low ? 36 : 64, white = TINT.white, warm = TINT.warm; turned(lime, [[o.foot + .1, -.2], [o.foot + .1, .2], [o.foot, .24], [o.edge, o.deck - .2], [o.edge + .1, o.deck - .16], [o.edge + .1, o.deck], [o.r - .1, o.deck + .01]], 0, TAU, n, white, { o });
  const m = low ? 9 : 14, rise = (o.top - o.deck) / Math.sqrt(1 - (o.flat / o.r) ** 2), last = Math.acos(o.flat / o.r); turned(lime, Array.from({ length: m + 1 }, (_, i) => { const t = last * i / m; return [o.r * Math.cos(t), o.deck + rise * Math.sin(t)]; }), 0, TAU, n, white, { o, soft: true }); turned(lime, [[o.flat + .02, o.top], [.01, o.top + .04]], 0, TAU, 24, white, { o }); yield;
  const h = 1.15, sq = [[-h, h], [h, h], [h, -h], [-h, -h]]; for (let s = 0; s < 4; s++) { const a = sq[s], b = sq[(s + 1) % 4], pts = Array.from({ length: 5 }, (_, i) => [o.x + a[0] + (b[0] - a[0]) * i / 4, o.top, o.z + a[1] + (b[1] - a[1]) * i / 4]); fence(red, pts, { h: .85, w: .18, d: .15, bars: [.2, .44, .68], tall: .18, thick: .08, low, last: false, bevel: .012, sides: 6 }); coping(red, [pts[0], pts[4]].map(([x, y, z]) => [x, y + .85, z]), { h: .2, w: .24, sides: 3 }); }
  red.put(round([[0, 0], [.08, 0], [.05, 2.4], [0, 2.5]], 8), TINT.buff, place(o.x, o.top, o.z)); red.put(round([[.05, .05], [.8, -.05], [.84, -.09], [.84, 0], [.4, .14], [.05, .2], [.05, .05]], low ? 14 : 24), TINT.umbrella, place(o.x, o.top + 2.25, o.z)); yield;
  stairs(S, low, { o, a: 0, land: .12, sweep: o.sweep - .12, n: 12, r0: o.foot, r1: o.stair - .3, wall: o.stair, y0: STUPA.pave, y1: o.deck, rail: { ...small, n: 16 } }); const edge = around(o.edge - .02, .13, TAU - .13, 72, o.deck, o); fence(red, edge, { ...small, low, color: warm }); coping(red, edge.map(([x, y, z]) => [x, y + small.h, z]), { h: .18, w: .24, color: warm, sides: 3 }); yield;
  const opt = { h: 1.9, w: .44, d: .32, bars: [.4, .95, 1.5], tall: .42, thick: .18, low }, pts = around(o.rail, o.gap, TAU - o.gap, 68, .02, o); fence(red, pts, opt); coping(red, pts.map(([x, y, z]) => [x, y + 1.9, z]), { h: .5, w: .46 }); yield;
  for (const s of [-1, 1]) { const at = (v) => [o.x + s * 1.18, .02, o.z + v]; fence(red, [at(o.rail + .3), at(o.rail + 1)], opt); coping(red, [at(o.rail - .2), at(o.gate - .2)].map(([x, y, z]) => [x, y + 1.9, z]), { h: .5, w: .44 }); }
}

// ---------- 阿育王柱：磨光的一根整石，钟形莲座，四只背靠背的狮子 ----------
export const CROWN = { y: 11.2, s: (PILLAR.h - 11.2) / 1.37, color: 0xcfae84 }; // 圆承盘和四狮从莲座顶上开始（sanchi-capital.js 的 ashoka）
export function pillar({ red }, low) {
  const p = PILLAR, n = low ? 14 : 28, c = 0xcfae84, still = { wobble: 0 }; red.put(round([[0, -.2], [.95, -.2], [.95, .12], [.80, .2], [.80, .3], [p.r, .34], [p.r - .10, 10.1], [0, 10.1]], n), c, place(p.x, 0, p.z), still);
  red.put(round([[0, 0], [.36, 0], [.42, .05], [.36, .1], [.56, .22], [.63, .42], [.60, .62], [.47, .86], [.38, 1.0], [.45, 1.06], [.38, 1.12], [0, 1.12]], n), c, place(p.x, 10.08, p.z), still);
}
// ---------- 菩提树前的空座（设计）：不放佛像 ----------
export function seat({ red }, low, y) {
  const q = SEAT, b = (w, h, d, x, z, u, c = TINT.buff) => red.put(bx(w, h, d, low ? 0 : .035), c, place(q.x + x, y + u + h / 2, q.z + z)); b(q.hx * 2 + .2, .22, q.hz * 2 + .2, 0, 0, -.12, TINT.warm); b(q.hx * 2 - .16, .52, q.hz * 2 - .2, 0, 0, .1); b(q.hx * 2 + .06, .15, q.hz * 2 + .06, 0, 0, .62, TINT.warm); for (let i = -2; i <= 2; i++) b(.05, .48, .12, q.hx - .06, i * .38, .12, TINT.warm);
}
