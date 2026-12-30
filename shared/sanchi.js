// 静山寺 · 桑奇大塔的地图（#771）：公元一世纪，四座塔门刚立好。x 向东，北是 -z，单位米，原点是大塔的中心。
// 塔、台基、阶梯、石栏、塔门、石柱、三号塔的大小照 Marshall 等人量的数字；山丘、路、树的位置是设计。逐条见 docs/sutra/places/sanchi.md。
// 上下两条绕塔的道在平面上是分开的：台基外沿以内是上面一条，以外是下面一条，只在南面的双阶梯接上，所以每个 (x, z) 只有一个高度。
// 角度 a：0 是正南，往东为正；x = r sin a，z = r cos a。右绕（塔在右手）就是 a 越来越小：南、西、北、东。
import { box, ring } from './world.js';

export const SANCHI_ID = 'sanchi';
const F = Object.freeze, PI = Math.PI, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const turn = (a) => a - 2 * PI * Math.round(a / (2 * PI)), P = (r, a, o = { x: 0, z: 0 }) => [+(o.x + r * Math.sin(a)).toFixed(3), +(o.z + r * Math.cos(a)).toFixed(3)];
export const polar = (r, a, y = 0) => [r * Math.sin(a), y, r * Math.cos(a)];

// ---- 大塔 ----
export const STUPA = F({ r: 18.1, deck: 4.72, edge: 19.9, foot: 20.8, top: 16.5, flat: 5.8, pave: .07 }); // r 覆钵在台面上的半径、deck 台基高、edge/foot 台沿和台脚、top 覆钵顶、flat 顶上平台的半径、pave 石板比地高
export const STAIR = F({ a: -15 * PI / 180, land: .0705, sweep: .487, n: 26, r0: 20.75, r1: 22.7, wall: 23.05, gap: .055 }); // 双阶梯：中线南偏西 15°；land 小平台的半角、sweep 一段的角度、n 级（每段 25½ 级，合 26 个级高）
export const railAt = (a) => 23.65 + 2.3 * smooth(1.05, .62, Math.abs(turn(a - STAIR.a)));                        // 地面石栏的中线：南面往外让出阶梯
export const RAIL = F({ thick: .3, h: 3.2, gap: .064, posts: 30 });                                             // gap：入口的半角
export const GATES = F([['s', 0], ['w', -PI / 2], ['n', PI], ['e', PI / 2]].map(([key, a]) => { const r = railAt(a) + 2.45; return F({ key, a, r, x: Math.round(r * Math.sin(a) * 1e3) / 1e3, z: Math.round(r * Math.cos(a) * 1e3) / 1e3 }); }));
export const GATE = F({ half: 1.38, post: .69 });                                                               // 两柱的中心离轴多远、柱多宽
// ---- 三号塔、石柱、菩提树下的空座 ----
export const THIRD = F({ x: 32, z: -32, r: 6.35, deck: 2.1, edge: 7.2, foot: 7.55, top: 8.2, flat: 2.2, rail: 10.75, railH: 2.4, gap: .13, stair: 9.15, sweep: .52, gate: 12.6, half: .86 }); // 离大塔约 45 米（50 码）
export const PILLAR = F({ x: 5.8, z: 42.9, r: .46, h: 12.8 });                                                  // 阿育王柱：离南门约 15 米
export const SEAT = F({ x: -15.4, z: 47.6, hx: .62, hz: .95 });                                                 // 菩提树前的空座，朝东（设计）
// ---- 树：[x, z, 大小]。植物没有依据，都是设计 ----
export const BODHI = F({ x: -18, z: 47.6, s: 1, r: .95 });
export const BANYAN = F({ x: 23.5, z: 63, s: 1 });
export const SHADE = F([[-24, 27, .8], [-27.5, -20, .92], [8, -40.5, .9]].map(([x, z, s]) => F({ x, z, s, r: .75 * s })));
export const STONES = F([[13.5, 38, .8], [-9.5, 57.5, .7], [21, 35, .55], [-20, 36.5, .6], [35, -8, .7], [16.5, -37, .6]].map(([x, z, r]) => F({ x, z, r })));

// ---- 地：山顶一片平台；南边的路弯着下去 ----
export const pathX = (z) => 8.6 * smooth(50, 88, z);
const ROAD = [[46, 0], [54, -.55], [64, -1.9], [76, -3.8], [88, -5.7], [100, -7.6], [130, -14], [170, -27]];
const axis = (z) => { if (z <= 46) return 0; for (let i = 1; i < ROAD.length; i++) if (z <= ROAD[i][0]) { const [a, p] = ROAD[i - 1], [b, q] = ROAD[i]; return p + (q - p) * (z - a) / (b - a); } return ROAD.at(-1)[1]; };
export function land(x, z) {
  const r = Math.hypot(x, z), still = Math.min(r - 29.5, Math.hypot(x - THIRD.x, z - THIRD.z) - 13.4, Math.abs(x - pathX(z)) - 1.7), m = smooth(0, 6, still);
  return axis(z) + m * (.17 * Math.sin(.19 * x + .11 * z + 1) + .12 * Math.sin(.23 * z - .16 * x + 2) + .06 * Math.sin(.51 * x + .43 * z));
}
export const paved = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(x, z); return r < railAt(a) + .3 || GATES.some((g) => { const c = Math.cos(g.a), s = Math.sin(g.a), v = x * s + z * c, u = x * c - z * s; return v > 20 && v < g.r + (g.key === 's' ? 14.2 : 2) && Math.abs(u) < 1.5; }) || Math.hypot(x - THIRD.x, z - THIRD.z) < THIRD.rail + .3; };
// 阶梯上第几级：0 是脚下第一级；不在阶梯上回传 null
export function stairAt(x, z) {
  const r = Math.hypot(x, z), S = STAIR; if (r < STUPA.edge - .2 || r > S.wall) return null; const b = Math.abs(turn(Math.atan2(x, z) - S.a));
  if (b <= S.land) return S.n; if (r < S.r0 || b > S.land + S.sweep) return null; return Math.min(S.n, Math.ceil((S.land + S.sweep - b) / S.sweep * S.n));
}
export function elevation(x, z) {
  const r = Math.hypot(x, z); if (r < 20.35) return STUPA.deck;
  if (r <= STAIR.wall) { const k = stairAt(x, z); if (k !== null) return STUPA.pave + (STUPA.deck - STUPA.pave) * k / STAIR.n; }
  return land(x, z) + (paved(x, z) ? STUPA.pave : 0);
}
// 镜头离地用的：台基按实在的样子，别的照地面
export const solid = (x, z) => { const r = Math.hypot(x, z); return r < STUPA.edge ? STUPA.deck : land(x, z); };

const arc = (r, a, b, n, o) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return P(typeof r === 'function' ? r(t) : r, t, o); });
export const band = (r0, r1, a, b, n, o) => [...arc(r0, a, b, n, o), ...arc(r1, a, b, n, o).reverse()];
export function buildSanchi() {
  const blocks = {}, S = STAIR, T = THIRD, end = S.land + S.sweep, dot = (k, p, r, n = 8) => { blocks[k] = ring(p.x, p.z, r, r, n); };
  blocks.dome = arc(18.42, 0, 2 * PI, 36).slice(0, -1);
  blocks.medhi = band(19.6, 21.02, S.a + S.gap, S.a - S.gap + 2 * PI, 44);   // 台沿：只在小平台那里开口
  blocks.stairWall = band(22.62, 23.32, S.a - end - .02, S.a + end + .02, 12);
  for (let i = 0; i < 4; i++) { const g = GATES[i], a = g.a + RAIL.gap, b = GATES[(i + 3) % 4].a - RAIL.gap, to = b < a ? b + 2 * PI : b; blocks[`rail${g.key}`] = band((t) => railAt(t) - .45, (t) => railAt(t) + .45, a, to, 11); }
  for (const g of GATES) for (const s of [-1, 1]) { const c = Math.round(Math.cos(g.a)), n = Math.round(Math.sin(g.a)), at = (u, v, hu, hv) => box(+(v * n + u * c).toFixed(3), +(v * c - u * n).toFixed(3), c ? hu : hv, c ? hv : hu); blocks[`gate${g.key}${s}`] = at(s * (GATE.half + .14), (railAt(g.a) + g.r) / 2 + .1, .62, (g.r - railAt(g.a)) / 2 + .55); }
  // 三号塔：塔和阶梯是一整块；石栏留南面的入口
  blocks.third = arc(T.foot + .28, 0, 2 * PI, 22, T).slice(0, -1); blocks.thirdStair = band(T.foot, T.stair + .25, -T.sweep - .045, T.sweep + .045, 6, T); blocks.thirdRail = band(T.rail - .38, T.rail + .38, T.gap, 2 * PI - T.gap, 26, T);
  for (const s of [-1, 1]) blocks[`thirdGate${s}`] = box(T.x + s * (T.half + .16), T.z + (T.rail + T.gate) / 2 + .1, .5, (T.gate - T.rail) / 2 + .5);
  dot('pillar', PILLAR, 1.25, 10); blocks.seat = box(SEAT.x, SEAT.z, SEAT.hx + .25, SEAT.hz + .25); dot('bodhi', BODHI, BODHI.r + .35, 10); SHADE.forEach((p, i) => dot(`shade${i}`, p, p.r + .25)); STONES.forEach((p, i) => dot(`stone${i}`, p, p.r * 1.25 + .2));
  return {
    map: SANCHI_ID,
    walk: [[11.8, 88], [11.4, 80], [9.6, 72], [8, 62], [10.5, 54.5], [19, 48], [28, 38], [34, 24], [36.4, 8], [36, -8], [39, -17.5], [46, -23], [48, -34], [44.6, -43.6], [36, -47.6], [26, -46.4], [16, -43.4], [4, -44.6], [-8, -41], [-20, -34], [-30, -24], [-34.6, -10], [-34.8, -2.6], [-37.4, -2.4], [-37.4, 2.4], [-34.9, 2.6], [-35, 6], [-32, 22], [-29, 34], [-27, 46], [-24, 56], [-14, 60], [-5, 61], [-.6, 67], [2.6, 76], [4.4, 82], [4.8, 88]],
    spawn: { x: 6.8, z: 77.4, r: 1.1 },
    // 下山走到路的尽头就离开（edge：没有牌子）。接祇园门外往南的大路（两处实际相距很远，连在一起是设计）
    objects: { toJeta: { x: 8.3, z: 87.2, hw: 3.2, hd: .7, to: 'jeta', edge: true },
      toBorobudur: { x: -36.8, z: 0, hw: .7, hd: 2.4, to: 'borobudur', edge: true } }, // 西塔门正对着的坡口，路从这里往西下山：去婆罗浮屠（#778，设计：两处实际隔着海）
    arrive: { jeta: { x: 6.8, z: 77.4, r: 1.1 }, borobudur: { x: -30.6, z: 0, r: 1 } },
    stops: [{ key: 'gate', x: 0, z: 33.4 }, { key: 'path', x: -22.2, z: 0 }, { key: 'deck', x: 0, z: -19 }, { key: 'east', x: 30, z: 0 }, { key: 'third', x: 32, z: -16.4 }], // 直达：预览用
    blocks, regions: {}, courts: 0,
    zones: { road: { x0: -1, x1: 12, z0: 60, z1: 88 }, stupa: { x0: -26, x1: 26, z0: -26, z1: 29 }, third: { x0: T.x - 13, x1: T.x + 13, z0: T.z - 13, z1: T.z + 14 }, bodhi: { x0: -22, x1: -11, z0: 41, z1: 54 } },
  };
}
