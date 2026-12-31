// 静山寺 · 极乐世界的地和排法（#794）：分层的地、远处的池田和金路，重阁、行树、栏、莲花各摆在哪里。一件一件的形体在 sukhavati-forms.js。
// 位置、尺寸只从 shared/sukhavati.js 读。排法是设计。
import { ROWS, FAN, fanHalf, SIDE, POOL, STEPS, STAIRS, BRIDGE, ISLE, BATHS, BATH, DAIS, SHORE, STAIR_U, STAIR_V, WALK_V, X0, at, railU } from '../shared/sukhavati.js';
import { Mould, TAU, rgb, rnd, span, seedAt } from './yama-forms.js';

const { sin, abs, max, min, hypot } = Math;
export const TONE = { gold: 0xecb94c, pale: 0xf3c878, silver: 0xdfe5ea, lapis: 0x3d68ab, crystal: 0xbfe0e4, shell: 0xf4ead9, ruby: 0xb84a3e, agate: 0xc98a5a, sand: 0xecc878 };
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
  const face = (a, b, c, d, hex, k, n) => { const col = rgb(TONE[hex], k), s = hex === 'sand' && n[1] ? .1 : n[1] || c[1] - a[1] > .45 ? 1 : .5; // 立面矮的是台阶
    for (const q of [a, b, c, a, c, d]) m.vert(q, n, col, s); };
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

// ---------- 排法：都是 { x, y, z, turn, s … } ----------
const spot = (u, v, y, o) => { const [x, z] = at(u, v); return { x, y, z, turn: 0, s: 1, ...o }; };
// 七重行树：一行一种宝树（pair 0…6，《无量寿经》的次序）。near：能走的范围旁边；far：往西去的和池田里金路上的
const GROVE = [2, 6, 0]; // 七重以外的成片只用三种：琉璃树颇梨叶、车𤦲树众宝叶、金树银叶，远看颜色不杂（设计）
export function trees() {
  seedAt(21); const near = [], far = [], size = () => span(.92, 1.12);
  for (let k = 0; k < ROWS; k++) for (const s of [-1, 1]) {
    const y = (k + 1) * SIDE.rise, v = s * (SIDE.v0 + (k + .55) * SIDE.pitch); for (let u = 30 + (k % 2) * 3.4; u < 930; u += u < 140 ? 6.8 : u < 300 ? 9 : 13) (u < 140 ? near : far).push(spot(u + span(-.4, .4), v, y, { turn: rnd() * TAU, s: size() * (1 + k * .12), pair: k }));
    const r = FAN.u0 + (k + .62) * run, w = max(fanHalf(FAN.u0 + (k + 1) * run) + 3, .92 * r + 7.5); for (let v = w; v < EDGE_V - 1; v += 7) if (!(v > SIDE.v0 - 1 && FAN.top * (1 - k / ROWS) < (sideRow(v) + 1) * SIDE.rise)) near.push(spot(r, s * (v + span(-.4, .4)), FAN.top * (1 - k / ROWS), { turn: rnd() * TAU, s: size(), pair: ROWS - 1 - k }));
  }
  for (const s of [-1, 1]) { for (let j = 1; j < 6; j++) for (let u = -240; u < 760; u += 21) far.push(spot(u, s * (EDGE_V + CELL_V * j) + (u % 2 ? 2.6 : -2.6), 0, { turn: u, s: 1.35 * span(.86, 1.14), pair: GROVE[j % 3] })); cross().forEach((u, i) => { for (let v = EDGE_V + 9; v < 400; v += 21) far.push(spot(u + (Math.round(v) % 2 ? 2.6 : -2.6), s * v, 0, { turn: v, s: 1.35 * span(.86, 1.14), pair: GROVE[i % 3] })); }); }
  return { near, far };
}
// 七重栏楯：正前面的阶上不拦；桥、平台、宝台边上也有
export const RAIL = 4;
export function rails() {
  const out = [], row = (u0, v0, u1, v1, y, pair) => { const l = hypot(u1 - u0, v1 - v0), n = max(1, Math.round(l / RAIL)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; out.push(spot(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, y, { turn: abs(u1 - u0) > abs(v1 - v0) ? 0 : Math.PI / 2, s: l / n / RAIL, pair })); } };
  for (let k = 0; k < ROWS; k++) for (const s of [-1, 1]) { row(FAN.u1 + 2, s * (SIDE.v0 + k * SIDE.pitch + .2), 300, s * (SIDE.v0 + k * SIDE.pitch + .2), (k + 1) * SIDE.rise, k); const u = FAN.u0 + (k + 1) * run - .25, y = FAN.top * (1 - k / ROWS); row(u, s * (fanHalf(u) + 1.2), u, s * max(fanHalf(u) + 5, SIDE.v0 - 1), y, ROWS - 1 - k); }
  for (const s of [-1, 1]) { const b = s * (BRIDGE.half - .15), d = s * (ISLE.half - .15); row(POOL.u0 + 1, b, ISLE.u - ISLE.half, b, 0, 0); row(ISLE.u + ISLE.half, b, POOL.u1 - 1, b, 0, 0); row(ISLE.u - ISLE.half + .15, b, ISLE.u - ISLE.half + .15, d, 0, 0); row(ISLE.u + ISLE.half - .15, b, ISLE.u + ISLE.half - .15, d, 0, 0); row(ISLE.u - ISLE.half + .2, d, ISLE.u + ISLE.half - .2, d, 0, 0); row(DAIS.u0 + .4, s * (DAIS.half - .2), 124, s * (DAIS.half - .2), DAIS.y, 2); }
  return out;
}
const wet = (u, v, r) => { const a = abs(v); return u > POOL.u0 + r && (u < SHORE ? a < POOL.half - r : a < SIDE.v0 - 1 - r && !(u < POOL.u1 + r && a > POOL.half - r * 0 && u < SHORE + r)) && (u < POOL.u1 - r || a > DAIS.half + r) && a > BRIDGE.half + r && !(abs(u - ISLE.u) < ISLE.half + r && a < ISLE.half + r) && !STAIRS.some((s) => { const d = s.side === 'e' ? u - POOL.u0 : s.side === 'w' ? POOL.u1 - u : POOL.half - a; return d < STEPS.run + r && (s.side === 'n' || s.side === 's' ? abs(u - s.at) : abs(v - s.at)) < STEPS.half + r; }); };
// 池里的莲：一丛一丛聚着，留出水路；大小参差，苞和半开的夹在中间。kind：0 开着，1 半开，2 苞。hue：青黄赤白
export function lotuses() {
  seedAt(38); const out = [], beds = []; for (let i = 0; i < 4000 && beds.length < 38; i++) { const u = span(POOL.u0 + 3, 122), v = span(-SIDE.v0 + 4, SIDE.v0 - 4), r = span(5, 9.5); if (wet(u, v, 1.5) && beds.every((b) => hypot(b.u - u, b.v - v) > (b.r + r) * .68)) beds.push({ u, v, r, hue: beds.length % 4, big: span(.8, 1.25) }); }
  const add = (u, v, size, hue, kind) => { if (!wet(u, v, size * .8 + .2) || out.some((o) => hypot(o.u - u, o.v - v) < (o.size + size) * (kind || o.kind ? .74 : .9))) return false; out.push({ u, v, ...spot(u, v, POOL.water, { turn: rnd() * TAU }), size, hue, kind, lift: kind === 2 ? span(.5, 1.25) : kind ? span(.25, .7) : span(.06, .34) + size * .06 }); return true; };
  // 近处几朵先定：到得了的池边、桥边都有大的
  for (const [u, v, s, h] of [[34.6, 6.4, 1.55, 2], [36, 11.4, 1.95, 1], [35, -7.4, 1.7, 3], [37.4, -12.6, 2, 0], [41, 6.2, 1.5, 3], [42, -6.4, 1.6, 2], [47.6, 6.2, 1.8, 0], [48, -6.6, 1.5, 1], [87.6, 7, 1.6, 0], [87, -7, 1.7, 1], [34.4, 15.2, 1.5, 0], [34.8, -16, 1.6, 2], [35.2, 29.4, 1.9, 3], [35.4, -29.6, 1.8, 1], [38.4, 8.6, 1.4, 2], [39.4, -9.2, 1.5, 1], [40.2, 13.4, 1.7, 0], [41, -15.8, 1.8, 3]]) add(u, v, s, h, 0);
  for (const b of beds) { const n = Math.round(b.r * b.r * .40); for (let i = 0; i < n * 5 && i < 400; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * b.r, k = rnd(), kind = k < .62 ? 0 : k < .80 ? 1 : 2, size = b.big * (kind === 2 ? span(.42, .7) : kind ? span(.6, .95) : .72 + 1.0 * rnd() ** 1.7) * (1.12 - .3 * q / b.r), hue = rnd() < .72 ? b.hue : Math.floor(rnd() * 4); if (out.filter((o) => o.bed === b).length < n && add(b.u + Math.cos(a) * q, b.v + Math.sin(a) * q, size, hue, kind)) out[out.length - 1].bed = b; } }
  return out;
}
export function pads(list) { seedAt(39); const out = []; for (const f of list) for (let i = 0; i < (f.kind ? 1 : 2); i++) { const a = rnd() * TAU, d = f.size * span(.9, 1.35) + .3, s = f.size * span(.55, .85), u = f.u + Math.cos(a) * d, v = f.v + Math.sin(a) * d; if (wet(u, v, s * .9)) out.push(spot(u, v, POOL.water + .03 + rnd() * .02, { turn: rnd() * TAU, s })); } return out; }
// 远处的池里一丛一丛
export function patches() {
  seedAt(40); const near = [], far = [], open = (u, v) => { const [y] = terrace(u, v); if (y > -2) return false; const a = abs(v); if (u < 128 && a < EDGE_V + 2) return false; if (a > EDGE_V) { const j = (a - EDGE_V) / CELL_V, g = abs(j - Math.round(j)) * CELL_V, i = (u - BACK - 40) / CELL_U, h = abs(i - Math.round(i)) * CELL_U; if (g < 8 && j > .3 || h < 8) return false; } return !HALLS.some((q) => q.isle && abs(u - q.u) < q.isle[0] + 3 && abs(v - q.v) < q.isle[1] + 3); };
  const HALLS = halls(); for (let i = 0; i < 9000 && near.length < 520; i++) { const mid = rnd() < .5, u = mid ? 128 + 200 * rnd() ** 1.3 : span(-60, 240), v = mid ? span(-50, 50) : (rnd() < .5 ? -1 : 1) * span(EDGE_V + 3, 190); if (open(u, v)) near.push(spot(u, v, POOL.water + .12, { turn: rnd() * TAU, s: span(.8, 1.6), hue: Math.floor(rnd() * 4) })); }
  for (let i = 0; i < 9000 && far.length < 1300; i++) { const u = -260 + 1000 * rnd() ** 1.1, v = span(-430, 430); if ((u > 260 || abs(v) > 180) && open(u, v)) far.push(spot(u, v, POOL.water + .12, { turn: rnd() * TAU, s: span(1.3, 2.6), hue: Math.floor(rnd() * 4) })); }
  return { near, far };
}
