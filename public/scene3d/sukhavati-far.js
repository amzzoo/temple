// 静山寺 · 极乐世界的大形（#794）：分层的地、重阁、行树、莲花的简单件，和远处池、树、阁怎么排。白模和远景用同一份；近处的细件另有档。
// 位置、尺寸只从 shared/sukhavati.js 读。样式：重阁照莫高窟 172、217 窟壁画里的高台、平座、曲屋顶（只学构图），其余设计。局部坐标：前面朝 +x（东，朝来人）。
import * as T from '../vendor/three.module.min.js';
import { ROWS, FAN, fanHalf, SIDE, POOL, STEPS, STAIRS, BRIDGE, ISLE, BATHS, BATH, HOUSE, DAIS, THRONE, SEAT_R, HALL, TOWER, TOWERS, SHORE, STAIR_U, STAIR_V, X0 } from '../shared/sukhavati.js';
import { Mould, TAU, rgb } from './yama-forms.js';

const { sin, cos, abs, max, min, hypot, PI } = Math;
export const TONE = { gold: 0xe2b457, pale: 0xf0dcae, silver: 0xdfe5ea, lapis: 0x3d68ab, crystal: 0xbfe0e4, shell: 0xf4ead9, ruby: 0xb84a3e, agate: 0xc98a5a, sand: 0xecc878 };
const T4 = [TONE.gold, TONE.silver, TONE.lapis, TONE.crystal];
export const FAR_U = 980, FAR_V = 620, BACK = -330;

// ---------- 地：一格一格不同高的台，高低之间自动补立面 ----------
const run = (FAN.u1 - FAN.u0) / ROWS;
const sideRow = (a) => (a < SIDE.v0 ? -1 : Math.floor((a - SIDE.v0) / SIDE.pitch + 1e-6));
export const EDGE_V = SIDE.v0 + ROWS * SIDE.pitch; // 七重外面
// 格子正中的高度和种类；水面下是池底
export function terrace(u, v) {
  const a = abs(v), k = sideRow(a), side = k < 0 ? 0 : k < ROWS ? (k + 1) * SIDE.rise : POOL.water - 1.4;
  if (a > EDGE_V) return [side, 'sand'];
  if (u < FAN.u1) {
    if (u > FAN.u0) { const i = Math.floor((u - FAN.u0) / run), t = (u - FAN.u0) / run - i, open = fanHalf(FAN.u0 + (i + 1) * run), s = max(0, Math.ceil((t - .42) / .58 * 5 - 1e-6)); return a < open ? [FAN.top * (1 - (i + (t < .42 ? 0 : (s - .5) / 5)) / ROWS), s % 2 ? 'gold' : 'pale'] : [max(side, FAN.top * (1 - i / ROWS)), 'gold']; }
    return u > -6 ? [FAN.top, 'gold'] : u > -20 ? [max(side, FAN.top * (20 + u) / 14), 'gold'] : k >= 0 ? [side, 'gold'] : [POOL.water - 1.4, 'sand'];
  }
  if (k >= 0) return [side, 'gold'];
  if (u > DAIS.u1) return [POOL.water - 1.4, 'sand'];
  if (u > SHORE && a > POOL.half || u > POOL.u1 && a > DAIS.half) return [POOL.water - 1.4, 'sand'];
  if (u > DAIS.u0 - DAIS.run) { if (a > DAIS.half) return [POOL.water - 1.4, 'sand']; const t = (u - DAIS.u0 + DAIS.run) / DAIS.run; return t < 1 ? [DAIS.y * (Math.floor(t * 6) + .5) / 6, Math.floor(t * 6) % 2 ? 'silver' : 'gold'] : [DAIS.y, 'gold']; }
  for (const b of BATHS) if (max(abs(u - b.u), abs(v - b.v)) < BATH) return [-1.4, 'silver'];
  if (u > POOL.u0 && u < POOL.u1 && a < POOL.half && a > BRIDGE.half && !(abs(u - ISLE.u) < ISLE.half && a < ISLE.half)) {
    for (const s of STAIRS) { const d = s.side === 'e' ? u - POOL.u0 : s.side === 'w' ? POOL.u1 - u : POOL.half - a, on = s.side === 'n' || s.side === 's' ? abs(u - s.at) < STEPS.half && (s.side === 'n') === v > 0 : abs(v - s.at) < STEPS.half; if (on && d < STEPS.run) { const i = Math.floor(d / STEPS.run * STEPS.n); return [(POOL.water + .14) * (i + .5) / STEPS.n, ['gold', 'silver', 'lapis', 'crystal', 'gold'][i]]; } }
    return [POOL.deep, 'sand'];
  }
  return [0, 'gold'];
}
export function land(low = false) {
  const m = new Mould(), us = new Set([BACK, SHORE, -20, -18, -16, -14, -12, -10, -8, -6, FAN.u0, FAN.u1, POOL.u0, POOL.u1, DAIS.u0 - DAIS.run, DAIS.u0, DAIS.u1, FAR_U, ISLE.u - ISLE.half, ISLE.u + ISLE.half, STAIR_U - STEPS.half, STAIR_U + STEPS.half, BATHS[0].u - BATH, BATHS[0].u + BATH]), vs = new Set([0, BRIDGE.half, ISLE.half, POOL.half, STAIR_V - STEPS.half, STAIR_V + STEPS.half, BATHS[0].v - BATH, BATHS[0].v + BATH, DAIS.half, SIDE.v0, EDGE_V, EDGE_V + .01]);
  for (let k = 0; k < ROWS; k++) { us.add(FAN.u0 + k * run); vs.add(SIDE.v0 + k * SIDE.pitch); vs.add(fanHalf(FAN.u0 + (k + 1) * run)); for (let i = 0; i < 5; i++) us.add(FAN.u0 + (k + .42 + .58 * i / 5) * run); }
  for (let i = 1; i <= STEPS.n; i++) { const d = i / STEPS.n * STEPS.run; us.add(POOL.u0 + d); us.add(POOL.u1 - d); vs.add(POOL.half - d); }
  for (let i = 1; i < 6; i++) us.add(DAIS.u0 - DAIS.run + i / 6 * DAIS.run);
  const U = [...us].sort((a, b) => a - b), half = [...vs].sort((a, b) => a - b), Vs = [...half.slice(1).reverse().map((v) => -v), ...half];
  const cell = U.slice(1).map((u1, i) => Vs.slice(1).map((v1, j) => terrace((U[i] + u1) / 2, (Vs[j] + v1) / 2))), P = (u, y, v) => [X0 - u, y, -v], get = (i, j) => cell[i]?.[j];
  const face = (a, b, c, d, hex, k, n) => { const col = rgb(TONE[hex], k); m.vert(a, n, col, 1); m.vert(b, n, col, 1); m.vert(c, n, col, 1); m.vert(a, n, col, 1); m.vert(c, n, col, 1); m.vert(d, n, col, 1); };
  // 顶面顺着 v 把一样的并起来
  for (let i = 0; i < cell.length; i++) for (let j = 0; j < cell[i].length;) { const [y, c] = cell[i][j]; let e = j + 1; while (e < cell[i].length && cell[i][e][0] === y && cell[i][e][1] === c) e++; face(P(U[i], y, Vs[j]), P(U[i], y, Vs[e]), P(U[i + 1], y, Vs[e]), P(U[i + 1], y, Vs[j]), c, 1, [0, 1, 0]); j = e; }
  for (let i = 0; i < cell.length; i++) for (let j = 0; j < cell[i].length; j++) {
    const [y, c] = cell[i][j]; for (const [q, n, A, B] of [[get(i + 1, j), [-1, 0, 0], [U[i + 1], Vs[j]], [U[i + 1], Vs[j + 1]]], [get(i - 1, j), [1, 0, 0], [U[i], Vs[j + 1]], [U[i], Vs[j]]], [get(i, j + 1), [0, 0, -1], [U[i + 1], Vs[j + 1]], [U[i], Vs[j + 1]]], [get(i, j - 1), [0, 0, 1], [U[i], Vs[j]], [U[i + 1], Vs[j]]]]) if (q && q[0] < y - 1e-4) face(P(A[0], q[0], A[1]), P(B[0], q[0], B[1]), P(B[0], y, B[1]), P(A[0], y, A[1]), c, .86, n);
  }
  // 远处：池和池之间的金路（行树种在上面）
  for (const s of [-1, 1]) for (let v = EDGE_V + CELL_V; v < FAR_V; v += CELL_V) slab(m, BACK, s * v - ROAD, FAR_U, s * v + ROAD);
  for (const u of cross()) for (const s of [-1, 1]) slab(m, u - ROAD, s > 0 ? EDGE_V : -FAR_V, u + ROAD, s > 0 ? FAR_V : -EDGE_V);
  for (const h of halls()) if (h.isle) slab(m, h.u - h.isle[0], h.v - h.isle[1], h.u + h.isle[0], h.v + h.isle[1], h.y);
  return m;
}
export const CELL_V = 74, CELL_U = 82, ROAD = 4;
const cross = () => Array.from({ length: Math.floor((FAR_U - BACK) / CELL_U) }, (_, i) => BACK + 40 + i * CELL_U);
function slab(m, u0, v0, u1, v1, y = 0) {
  const x0 = X0 - u1, x1 = X0 - u0, z0 = -max(v0, v1), z1 = -min(v0, v1), b = POOL.water - .3, c = rgb(TONE.gold), d = rgb(TONE.gold, .84);
  m.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, c, 1); m.quad([x0, b, z1], [x1, b, z1], [x1, y, z1], [x0, y, z1], d, d, 1); m.quad([x1, b, z0], [x0, b, z0], [x0, y, z0], [x1, y, z0], d, d, 1); m.quad([x1, b, z1], [x1, b, z0], [x1, y, z0], [x1, y, z1], d, d, 1); m.quad([x0, b, z0], [x0, b, z1], [x0, y, z1], [x0, y, z0], d, d, 1);
}

// ---------- 重阁 ----------
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export function box(m, x0, y0, z0, x1, y1, z1, hex, k = 1, s = .5, open = false) {
  const c = rgb(hex, k), d = rgb(hex, k * .82); m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], d, c, s); m.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], d, c, s); m.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], d, c, s); m.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], d, c, s);
  if (!open) { m.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, c, s); m.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], d, d, s); } return m;
}
// 曲屋顶：四面坡，檐口平、越往上越陡，四角翘起；a、b 是檐口的半宽（x、z），ra、rb 是顶上那一圈（正脊或平座底）的半宽
export function roof(m, a, b, y, rise, ra, rb, hex, { nu = 6, nv = 3, lift = .1, under = 0 } = {}) {
  const at = (s, i, t) => { const q = i / nu * 2 - 1, A = a + (ra - a) * t, B = b + (rb - b) * t, up = (min(a, b) * lift) * abs(q) ** 3 * (1 - t) ** 2, h = y + rise * (.55 * t + .45 * t * t) + up, out = 1 + .035 * abs(q) ** 4 * (1 - t); return s === 0 ? [A * out, h, -q * B * out] : s === 1 ? [-q * A * out, h, -B * out] : s === 2 ? [-A * out, h, q * B * out] : [q * A * out, h, B * out]; };
  for (let s = 0; s < 4; s++) for (let i = 0; i < nu; i++) { for (let j = 0; j < nv; j++) m.quad(at(s, i, j / nv), at(s, i + 1, j / nv), at(s, i + 1, (j + 1) / nv), at(s, i, (j + 1) / nv), rgb(hex, .86 + .2 * j / nv), rgb(hex, .86 + .2 * (j + 1) / nv), .8);
    if (under) { const p = at(s, i, 0), q = at(s, i + 1, 0), w = (v) => [v[0] * (a - under) / a, y - .1, v[2] * (b - under) / b]; m.quad(q, p, w(p), w(q), rgb(TONE.ruby, .62), rgb(TONE.ruby, .5), .3); } }
  return m;
}
// 一座阁：levels = [{ a, b, h }] 从下往上的柱身（半宽 x、z，高）；每层上面有斗拱、屋檐、平座。deck：底下的台；open：底层只有柱，走得过去
export function pavilion(m, { levels, deck = 0, open = false, eave = 2.2, ridge = .5, bays = 4, flip = false, wing = 0 }, low = 0) { // low：0 近处，1 手机和中段，2 远处
  let y = deck; const [L0] = levels, nu = [8, 4, 2][+low], nv = [4, 2, 2][+low]; if (deck) { podium(m, L0.a + 1.6, deck, low); box(m, -L0.a - 1.8, deck - .3, -L0.b - 1.8, L0.a + 1.8, deck + .02, L0.b + 1.8, TONE.gold); }
  levels.forEach(({ a, b, h }, i) => {
    const last = i === levels.length - 1, tall = max(a, b), n = low ? 2 : 0, ov = eave * (1 - i * .08), post = low ? .34 : .42;
    if (!open || i) { box(m, -a + 1.1, y, -b + 1.1, a - 1.1, y + h, b - 1.1, TONE.shell, .92, .5, true); if (!low) for (const [w, d, turn] of [[a, b, 0], [b, a, 1]]) for (const s of [-1, 1]) { const c = max(2, Math.round(w / 1.8)), z = d - 1.05; for (let j = 0; j < c; j++) { const x = (j + .5) / c * 2 * (w - 1.1) - (w - 1.1), hw = (w - 1.1) / c * .6, p = (X, Y) => (turn ? [s * z, Y, -s * X] : [s * X, Y, s * z]); m.quad(p(x - hw, y + h * .16), p(x + hw, y + h * .16), p(x + hw, y + h * .8), p(x - hw, y + h * .8), rgb(TONE.crystal, .72), rgb(TONE.crystal), .5); } } } // 颇梨的窗
    const nx = max(1, Math.round(a / bays)), nz = max(1, Math.round(b / bays)), spots = []; for (let p = -nx; p <= nx; p++) for (let q = -nz; q <= nz; q++) if (abs(p) === nx || abs(q) === nz) spots.push([p / nx * (a - .5), q / nz * (b - .5)]);
    if (low < 2 || (open && !i)) for (const [x, z] of spots) box(m, x - post, y, z - post, x + post, y + h, z + post, TONE.lapis, .95, .5, true);
    if (low < 2) box(m, -a, y + h - .5, -b, a, y + h, b, TONE.agate, .95); y += h;
    { const g = .62 * ov, c = rgb(TONE.shell, .8), d = rgb(TONE.gold); if (low < 2) for (let s = 0; s < 4; s++) { const [p, q] = [SQ[s], SQ[(s + 1) % 4]], P = (o, e, H) => [o[0] * (a + e), H, o[1] * (b + e)]; m.quad(P(q, 0, y), P(p, 0, y), P(p, g, y + .9), P(q, g, y + .9), c, d, .6); } } // 斗拱一圈
    y += .8; if (low > 1) y -= .3; const next = levels[i + 1], ea = a + ov, eb = b + ov;
    if (last) { const r = min(ea, eb) * .78, ra = a > b ? ea - eb * (1 - ridge * .2) + .3 : .3, rb = b >= a ? max(.3, eb - ea * .92) : .3; roof(m, ea, eb, y, r, ra, rb, TONE.gold, { nu, nv, under: low > 1 ? 0 : ov }); y += r; box(m, -ra - .1, y - .5, -rb - .5, ra + .1, y + .35, rb + .5, TONE.lapis); if (rb > 1) for (const s of [-1, 1]) box(m, -.4, y, s * rb - .5, .4, y + 1.7, s * rb + .5, TONE.gold); else m.lathe(0, y, 0, [[.9, 0, TONE.gold], [.35, .8, TONE.gold], [.8, 1.6, TONE.ruby], [.05, 3.2, TONE.gold]], low ? 5 : 8); }
    else { const r = 1.5 + tall * .06; roof(m, ea, eb, y, r, next.a + .7, next.b + .7, TONE.gold, { nu, nv: low ? 1 : 3, under: low > 1 ? 0 : ov }); y += r; box(m, -next.a - 1.2, y - .35, -next.b - 1.2, next.a + 1.2, y, next.b + 1.2, TONE.silver); if (!low) for (const s of [-1, 1]) { box(m, -next.a - 1.1, y + .85, s * (next.b + 1.1) - .07, next.a + 1.1, y + 1, s * (next.b + 1.1) + .07, TONE.silver); box(m, s * (next.a + 1.1) - .07, y + .85, -next.b - 1.1, s * (next.a + 1.1) + .07, y + 1, next.b + 1.1, TONE.silver); } }
  });
  m.top = y; return m;
}
// 高台：下宽上窄，四面各一个拱门洞（照 217 窟的砖台），门洞凹进去
function podium(m, a, h, low) {
  const t = a * 1.24, P = (s, q, y, d = 0) => { const w = t + (a - t) * y / h - d, o = q * (t + (a - t) * y / h); return s === 0 ? [w, y, -o] : s === 1 ? [-o, y, -w] : s === 2 ? [-w, y, o] : [o, y, w]; }, c = rgb(TONE.shell, .8), d = rgb(TONE.shell), e = rgb(TONE.lapis, .5), n = 6;
  for (let s = 0; s < 4; s++) { if (low) { m.quad(P(s, -1, 0), P(s, 1, 0), P(s, 1, h), P(s, -1, h), c, d, .5); m.quad(P(s, -.24, .1, -.06), P(s, .24, .1, -.06), P(s, .24, h * .6, -.06), P(s, -.24, h * .6, -.06), e, e, .4); continue; }
    m.quad(P(s, -1, 0), P(s, -.26, 0), P(s, -.26, h), P(s, -1, h), c, d, .5); m.quad(P(s, .26, 0), P(s, 1, 0), P(s, 1, h), P(s, .26, h), c, d, .5);
    const arc = Array.from({ length: n + 1 }, (_, i) => { const w = PI * (1 - i / n); return [cos(w) * .26, h * .4 + sin(w) * h * .26]; });
    for (let i = 0; i < n; i++) { const [q0, y0] = arc[i], [q1, y1] = arc[i + 1]; m.quad(P(s, q0, y0), P(s, q1, y1), P(s, q1, h), P(s, q0, h), d, d, .5); m.quad(P(s, q0, y0, 1.6), P(s, q1, y1, 1.6), P(s, q1, y1), P(s, q0, y0), d, c, .5); m.quad(P(s, q0, 0, 1.6), P(s, q1, 0, 1.6), P(s, q1, y1, 1.6), P(s, q0, y0, 1.6), e, e, .4); }
    for (const q of [-.26, .26]) m.quad(P(s, q, 0, 1.6), P(s, q, 0), P(s, q, h * .4), P(s, q, h * .4, 1.6), c, c, .5); }
}
export const house = (low) => pavilion(new Mould(), { open: true, eave: 2.4, levels: [{ a: HOUSE.hu, b: HOUSE.hv, h: 5.6 }, { a: HOUSE.hu - 1.8, b: HOUSE.hv - 1.6, h: 4 }, { a: HOUSE.hu - 3.4, b: HOUSE.hv - 2.8, h: 3.2 }] }, low);
export const corner = (low) => pavilion(new Mould(), { deck: 6.5, eave: 2, bays: 2.5, levels: [{ a: TOWER.half - .4, b: TOWER.half - .4, h: 3.8 }, { a: TOWER.half - 1.3, b: TOWER.half - 1.3, h: 3 }, { a: TOWER.half - 2, b: TOWER.half - 2, h: 2.4 }] }, low);
export const hall = (low) => pavilion(new Mould(), { eave: 3.4, bays: 3.8, levels: [{ a: HALL.hu, b: HALL.hv, h: 7.6 }, { a: HALL.hu - 1.6, b: HALL.hv - 6, h: 5.4 }, { a: HALL.hu - 3, b: HALL.hv - 12, h: 4.6 }] }, low);
// 后殿到角楼的飞廊
export function gallery(low) { // u 从后殿的侧面弯到角楼：廊身架在水上
  const m = new Mould(), [T0] = TOWERS, L = T0.v - TOWER.half - HALL.hv + 1, n = 4, half = L / 2, y = 7.4;
  for (let i = 0; i <= n; i++) for (const x of [-1.7, 1.7]) box(m, x - .28, -4, -half + L * i / n - .28, x + .28, y, -half + L * i / n + .28, TONE.lapis, .95, .5, true);
  box(m, -2.5, y, -half, 2.5, y + .5, half, TONE.silver); for (let i = 0; i <= n; i++) for (const x of [-1.9, 1.9]) box(m, x - .2, y + .5, -half + L * i / n - .2, x + .2, y + 3.4, -half + L * i / n + .2, TONE.lapis, .95, .5, true);
  for (const x of [-2.4, 2.4]) box(m, x - .06, y + 1.4, -half, x + .06, y + 1.55, half, TONE.silver); return roof(m, 3.4, half, y + 3.4, 1.9, .2, half - .05, TONE.gold, { nu: low ? 2 : 6, nv: 2, lift: .02, under: 1.2 });
}

// 远处的阁怎么摆：u、v、大小、哪一种；isle 是它自己的台（半长、半宽）
export function halls() {
  const out = [], put = (kind, u, v, s, isle, y = 1.5) => out.push({ kind, u, v, s, isle, y }), h = (a, b) => { const q = sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  // 中轴两岸：一对一对往西去，越远越大（设计：看不到头）
  for (const [u, v, s] of [[186, 34, 1.1], [246, 36, 1.35], [330, 38, 1.7], [440, 40, 2.1], [600, 44, 2.6], [820, 48, 3.1]]) for (const q of [-1, 1]) put('house', u, q * v, s, [14 * s, 11 * s]);
  for (const [u, s] of [[250, 1.5], [420, 2.1], [640, 2.8], [920, 3.8]]) put('hall', u, 0, s, [15 * s, 32 * s]);
  // 南北的池田里：路口旁一座座
  for (const q of [-1, 1]) cross().forEach((u, i) => { for (let j = 0; j < 7; j++) { const r = h(i + 3, j * q + 9); if (r < .42 || (j === 0 && r < .55)) continue; const v = q * (EDGE_V + CELL_V * (j + .5)), big = r > .84; put(big ? 'hall' : r > .64 ? 'house' : 'corner', u + CELL_U / 2, v, (big ? .95 : 1.25) + .35 * h(i, j) + j * .09, big ? [18, 30] : [15, 13]); } });
  for (const [u, v] of [[-90, 0], [-180, 34], [-180, -34]]) put('hall', u, v, 1.1, [20, 34]);
  return out;
}
export const roads = cross;

// ---------- 行树、莲花的简单件 ----------
// 宝树：直干，枝头一团团圆伞一样的叶，绕着干往上转（照 172、217 窟的树）；lod 0、1、2
export function tree(lod = 0) {
  const m = new Mould(), n = [9, 6, 5][lod], tufts = [[1.35, 3.3, 1.25], [1.45, 3.9, 1.2], [1.3, 4.6, 1.2], [1.15, 5.3, 1.1], [1, 6, 1.05], [.7, 6.8, 1], [0, 7.5, 1.05]], pick = lod > 1 ? [[0, 3.4, 2.1], [0, 5.6, 1.6]] : tufts;
  m.lathe(0, 0, 0, lod > 1 ? [[.3, 0, TONE.gold], [.12, 6, TONE.gold]] : [[.42, 0, TONE.gold], [.24, .7, TONE.gold], [.19, 3, TONE.gold], [.08, 7.4, TONE.gold]], lod > 1 ? 3 : 6);
  pick.forEach(([r, y, w], i) => { const a = i * 2.2, x = cos(a) * r, z = sin(a) * r, c = TONE.silver; if (!lod) m.tube([new T.Vector3(0, y - .9, 0), new T.Vector3(x, y + .1, z)], [.08, .04], TONE.gold, 3); m.lathe(x, y, z, lod > 1 ? [[w, 0, c, .8], [w * .7, 1.5, c, 1], [.02, 2, c, 1.1]] : lod ? [[.1, .1, c, .7], [w, .16, c, .85], [w * .62, .85, c, 1], [.02, 1.1, c, 1.1]] : [[.1, .16, c, .68], [w * .8, -.02, c, .74], [w, .24, c, .88], [w * .84, .66, c, 1], [w * .42, .98, c, 1.06], [.02, 1.08, c, 1.1]], n); });
  return m;
}
// 一片花瓣：往里合的勺子，尖是圆的。a 朝哪，r 多长，tilt 抬多高，w 多宽
function petal(m, a, r, tilt, w, y = 0, r0 = .14, lo = 0xe9e9e9, hi = 0xffffff, fine = true) {
  const ct = cos(tilt), st = sin(tilt), P = (t, q) => { const bend = .34 * t * t, R = r0 + r * (t * ct - bend * st * .7), h = r * (t * st + bend * ct * .5), wide = w * r * Math.sin(PI * min(.97, .12 + t * .86)) ** .75, up = abs(q) * wide * .32; return [cos(a) * (R - up * st) - sin(a) * q * wide, y + h + up * ct, sin(a) * (R - up * st) + cos(a) * q * wide]; };
  const ts = fine ? [0, .3, .62, .88, 1] : [0, .5, 1], c = ts.map((t) => { const A = rgb(lo), B = rgb(hi); return A.map((v, i) => v + (B[i] - v) * t); });
  for (let i = 1; i < ts.length; i++) for (const q of [-1, 1]) { const A = P(ts[i - 1], 0), B = P(ts[i - 1], q), C = P(ts[i], q), D = P(ts[i], 0); m.tri(A, q > 0 ? D : B, q > 0 ? C : C, c[i - 1], q > 0 ? c[i] : c[i - 1], c[i], .2); m.tri(A, q > 0 ? C : C, q > 0 ? B : D, c[i - 1], c[i], q > 0 ? c[i - 1] : c[i], .2); }
}
// 半径 1 的莲花；lod 0 三圈，1 两圈，2 一圈
export function lotus(lod = 0) {
  const m = new Mould(), rows = [[[8, .92, .22, .40], [8, .84, .62, .42], [7, .72, 1.0, .44], [5, .56, 1.28, .46]], [[7, .92, .3, .46], [6, .8, .85, .5]], [[5, .95, .55, .62]]][lod]; if (lod > 1) { flat(m, 0, 0, 1); flat(m, 0, 0, .62, 1); return m; }
  rows.forEach(([n, r, tilt, w], i) => { for (let j = 0; j < n; j++) petal(m, (j + i * .5) / n * TAU, r, tilt, w, .02 + i * .03, .12, 0xe4e4e4, 0xffffff, !lod); }); if (lod < 2) m.lathe(0, .1, 0, [[.1, 0, TONE.gold], [.24, .3, TONE.gold], [.001, .34, TONE.gold]], 7); return m;
}
export function pad(n = 14) { const m = new Mould(), c = rgb(0x7fae8c, .9), d = rgb(0x9cc7a0); for (let i = 0; i < n; i++) { const p = (k) => { const t = .16 + k / n * (TAU - .32); return [cos(t), .03 * sin(k * 2.1), sin(t)]; }; m.tri([0, -.02, 0], p(i + 1), p(i), c, d, d, .2); } return m; } // 荷叶
// 最粗的一朵：五瓣，一瓣两面
function flat(m, x, z, s, up = 0) { const lo = rgb(up ? 0xffffff : 0xdedede), hi = rgb(0xffffff); for (let k = 0; k < 5; k++) { const P = (t, r, y) => [x + cos(t) * r * s, y, z + sin(t) * r * s], a = (k + up * .5) / 5 * TAU, w = TAU / 10 * .98, y = up ? s * .95 : s * .42; m.tri(P(a, .08, .02), P(a - w, .66, y * .62), P(a, 1 - up * .3, y), lo, hi, hi, .2); m.tri(P(a, .08, .02), P(a, 1 - up * .3, y), P(a + w, .66, y * .62), lo, hi, hi, .2); } }
export function patch(n = 5) { const m = new Mould(); for (let i = 0; i < n; i++) { const a = i * 2.4, r = 3.4 * Math.sqrt(i / n), s = 1.1 + .4 * ((i * .618) % 1); flat(m, cos(a) * r, sin(a) * r, s); if (i % 2 === 0) flat(m, cos(a) * r, sin(a) * r, s * .62, 1); } return m; } // 远处的一丛
// 到达处的大莲：平平打开，人站在莲台上；朝西（-x）的几瓣放平，走出去不挡
export function arrival(r = 3.1) { const m = new Mould(); m.lathe(0, 0, 0, [[r * .86, -.5, TONE.gold], [r, -.06, TONE.gold], [r * .97, .03, TONE.pale], [.01, .03, TONE.pale]], 28); for (const [n, len, tilt, w, y, off] of [[12, 2.9, .1, .42, -.45, 0], [12, 2.5, .42, .42, -.3, .5]]) for (let j = 0; j < n; j++) { const a = (j + off) / n * TAU, front = min(1, max(0, .35 - cos(a))); petal(m, a, len * (1 - front * .25), tilt * (1 - front) + .02, w, y, r * .84, 0xf0c6c4, 0xfff3ee); } return m; }
// 宝座：百宝色的大莲台；四柱宝幢、宝缦、光环
export function throne(n = 28) { const m = new Mould(), R = THRONE.r; m.lathe(0, 0, 0, [[R, 0, TONE.gold], [R, .36, TONE.gold], [R * .9, .42, TONE.lapis], [R * .9, .8, TONE.lapis], [R * .74, 1, TONE.gold], [R * .56, 1.3, TONE.crystal], [R * .56, 1.9, TONE.crystal], [R * .7, 2.2, TONE.gold], [R * .7, 2.45, TONE.gold]], n);
  [[16, 2.6, .28], [16, 2.5, .62], [14, 2.2, .98], [14, 1.9, 1.25]].forEach(([k, len, tilt], i) => { for (let j = 0; j < k; j++) petal(m, (j + i * .5) / k * TAU, len, tilt, .34, 2.2 + i * .16, R * (.6 - i * .02), [0xe8a7a0, 0xe9c9a0, 0xb7cfe6, 0xe9d9e6][i], 0xffffff); });
  m.lathe(0, 2.4, 0, [[R * .5, 0, TONE.gold], [R * .6, 1.9, TONE.gold], [R * .6, 2.1, TONE.pale], [.001, 2.12, TONE.pale]], n); return m; }
export function canopy() { const m = new Mould(), p = THRONE.post * .71, H = THRONE.tent, n = 32;
  for (const [a, b] of SQ) { const x = a * p, z = b * p; m.lathe(x, 0, z, [[.55, 0, TONE.gold], [.5, .3, TONE.gold], [.24, .55, TONE.gold], [.2, H - 1.4, TONE.gold]], 8); for (let i = 0; i < 4; i++) m.lathe(x, H - 4 - i * 1.9, z, [[.62, 0, TONE.pale], [.7, .5, i % 2 ? TONE.lapis : TONE.ruby], [.62, 1.2, i % 2 ? TONE.lapis : TONE.ruby], [.74, 1.3, TONE.gold], [.2, 1.62, TONE.gold]], 10); m.lathe(x, H - 1.4, z, [[.2, 0, TONE.gold], [.44, .5, TONE.crystal], [.3, .95, TONE.crystal], [.02, 1.7, TONE.gold]], 8); }
  // 宝缦：圆盖垂下一圈波浪的边
  const R = p * 1.62, ring = (r, y, w) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * TAU; return [cos(t) * r, y + w * abs(sin(t * 8)), sin(t) * r]; }), band = (A, B, lo, hi, s) => { for (let i = 0; i < n; i++) m.quad(A[i + 1], A[i], B[i], B[i + 1], rgb(lo), rgb(hi), s); };
  const y = H - 2.6; band(ring(R * 1.02, y, .7), ring(R, y + 1.5, 0), TONE.ruby, TONE.agate, .2); band(ring(R, y + 1.5, 0), ring(R * 1.05, y + 1.7, 0), TONE.gold, TONE.gold, 1); band(ring(R * 1.05, y + 1.7, 0), ring(R * .7, y + 2.5, 0), TONE.pale, TONE.gold, .8); band(ring(R * .7, y + 2.5, 0), ring(R * .3, y + 3.6, 0), TONE.gold, TONE.gold, .8); m.lathe(0, y + 3.6, 0, [[R * .3, 0, TONE.gold], [.3, .4, TONE.gold], [.75, 1.1, TONE.crystal], [.6, 1.7, TONE.crystal], [.02, 3, TONE.gold]], 12); return m; }
export function halo(r = 9, n = 64) { const m = new Mould(); for (const [a, w] of [[r, .5], [r * .8, .22], [r * .55, .14]]) m.tube(Array.from({ length: n + 1 }, (_, i) => new T.Vector3(0, cos(i / n * TAU) * a, sin(i / n * TAU) * a)), Array(n + 1).fill(w * .5), TONE.gold, 5, 1); return m; }
export function seat(n = 14) { const m = new Mould(), R = SEAT_R; m.lathe(0, 0, 0, [[R, 0, TONE.gold], [R, .3, TONE.gold], [R * .6, .6, TONE.lapis], [R * .6, 1, TONE.gold]], n); for (let i = 0; i < 3; i++) for (let j = 0; j < 12; j++) petal(m, (j + i * .5) / 12 * TAU, 1.35 - i * .12, .3 + i * .4, .36, .8 + i * .1, R * .52, [0xe8a7a0, 0xe9c9a0, 0xb7cfe6][i], 0xffffff); m.lathe(0, 1, 0, [[R * .3, 0, TONE.gold], [R * .6, 1.1, TONE.gold], [.001, 1.2, TONE.gold]], n); return m; }
