// 静山寺 · 唐招提寺的地图（#777）：约弘仁元年（810），东塔刚立好。寺朝南，平地。x 向东，北是 -z，单位米，原点是金堂的中心。
// 金堂、讲堂的开间、进深照 docs/sutra/places/toshodaiji.md 查到的天平尺；金堂前面有回廊、讲堂在北、东塔和两座校仓在东、戒坛在西也有依据；其余的位置、大小是设计。
// 服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const TOSHODAIJI_ID = 'toshodaiji';
const F = Object.freeze, half = (l) => l.reduce((a, b) => a + b) / 2, clamp = (v) => Math.max(0, Math.min(1, v));
export const CHI = .2965;                                                     // 一天平尺
const chi = (...l) => F(l.map((v) => v * CHI));
export const edges = (l) => { let v = -half(l); return [v, ...l.map((w) => (v += w))]; };
// 一座房子：中心、开间、进深、台基高 y、台基比柱子宽出多少、踏道（半宽、级数、一级多深）
const house = (o) => F({ x: 0, hw: half(o.bays), hd: half(o.deep), ...o });
// ---- 金堂：七间，往两边一间比一间窄；最前一间敞开，八根柱 ----
export const KONDO = house({ key: 'kondo', z: 0, bays: chi(11, 13, 15, 16, 15, 13, 11), deep: chi(11, 13.5, 13.5, 11), y: 1, column: 16 * CHI, r: CHI, px: 17, pz: 10.3, ledge: 1.2, low: .36, n: 5, tread: .4, step: 23 * CHI, backStep: 2.6 }); // 台基两层：下层 36.4 × 23 米
export const XS = F(edges(KONDO.bays)), ZS = F(edges(KONDO.deep));             // 柱缝；ZS[3] 是前廊后面那一排，有门有墙
export const ALTAR = F({ hx: 7.8, z0: -4.78, z1: -.18 });                      // 坛（设计）；讲堂里一样大
// ---- 中门、南大门：五间两进，中三间开门（设计） ----
export const CHUMON = house({ key: 'chumon', z: 50, bays: chi(12, 14, 16, 14, 12), deep: chi(11, 11), y: .6, column: 4.3, r: .25, out: 1.5, side: .82, n: 3, tread: .36, step: 22 * CHI });
export const NANDAIMON = house({ key: 'nandaimon', z: 95, bays: chi(13, 15, 16, 15, 13), deep: chi(13, 13), y: .6, column: 4.6, r: .28, out: 1.5, side: 1.5, n: 3, tread: .36, step: 23 * CHI });
// ---- 回廊：复廊，中间一道墙，两边各一条走道；从中门两旁绕上来，接在金堂两侧前两间 ----
export const CORRIDOR = F({ x: 33, z0: ZS[3], z1: CHUMON.z, from: KONDO.px + .2, to: CHUMON.hw + CHUMON.side, aisle: 11 * CHI, out: .8, y: .3, h: 3.15, r: .19, climb: 1.5, steps: 4 });
const share = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => +(a + (b - a) * i / n).toFixed(3));
const inX = CORRIDOR.x - CORRIDOR.aisle, inZ0 = CORRIDOR.z0 + CORRIDOR.aisle, inZ1 = CORRIDOR.z1 - CORRIDOR.aisle;
export const SPANS = F({ arm: F(share(CORRIDOR.from + 1.9, inX, 3)), side: F(share(inZ0, inZ1, 11)), south: F(share(CORRIDOR.to + .5, inX, 5)) }); // 朝院子那一排柱的位置（东边的；西边对称）
// ---- 讲堂：九间，每间 13 尺；从平城宫的朝集殿移来 ----
export const KODO = house({ key: 'kodo', z: -46, bays: F(Array(9).fill(13 * CHI)), deep: F(Array(4).fill(11.4 * CHI)), y: .86, column: 16 * CHI, r: CHI, out: 3.24, side: 3.16, n: 4, tread: .4, step: 32.5 * CHI, backStep: 2 }); // 台基 41 × 20 米
export const DAIS = F({ hx: 7.8, z0: -4.3, z1: .3 });                          // 讲堂里的坛，从堂心算
// ---- 东边：东塔、经藏（南）、宝藏（北）；西边：戒坛 ----
export const PAGODA = F({ x: 55, z: 24, half: 4.97, y: .8, stairs: 1.85, n: 5, tread: .33 }); // 从金堂前廊望出去，廊顶上面看得见塔的上半
export const KURA = F([F({ key: 'kyozo', x: 85, z: -8, hx: 3.04, hz: 3.52, floor: 1.86 }), F({ key: 'hozo', x: 85, z: -22, hx: 3.44, hz: 3.98, floor: 2.1 })]); // 朝西
export const KAIDAN = F({ x: -60, z: 5, half: 4.5, rise: .5, inset: 1 });
// ---- 两样不说明的东西：中门前六块踏石，五块磨损不平，第六块平整；讲堂西边一块石台，朝西，西南一棵松 ----
export const SIX = F(Array.from({ length: 6 }, (_, i) => F({ z: 66.2 - 1.84 * i, hw: 1.5, hd: .76 })));
export const SEAT = F({ x: -26.6, z: -44, hx: .95, hz: 1.7, h: .38, step: .42 }); // 从东边一级石阶上去，可以坐在上面朝西
// ---- 围墙里能走的范围；筑地塀在外面三米；南边一段路 ----
export const YARD = F({ x0: -78, x1: 97, z0: -66, z1: 88.6, wall: 3.4 });
export const ROAD = F({ half: 9, z0: 100.4, z1: 114 });
// ---- 松：[x, z, 大小]；萩一丛一丛（位置都是设计） ----
export const PINES = F([[-23, 73, 1.05], [27, 80, 1.15], [-52, 60, 1.1], [58, 52, 1], [-44, -22, 1.1], [SEAT.x - 4.9, SEAT.z + 5.5, .66], [44, -30, .95], [-66, -46, 1.2], [70, 30, 1.05], [-70, 30, .95], [66, -52, 1.15]].map(([x, z, s]) => F({ x, z, s, r: .42 * s })));
export const HAGI = F([[-10.5, 79, 1.9, 3.4], [11, 73.5, 1.8, 3], [-45, 38, 1.7, 5], [44.5, 8, 1.6, 4.4], [-28, -30, 3.4, 1.4], [28.5, -31, 3, 1.4], [70, -15, 1.6, 4.6]].map(([x, z, hx, hz]) => F({ x, z, hx, hz })));

const steps = (h, dz, half_) => ({ from: h.pz ?? h.hd + h.out, run: h.n * h.tread, half: half_ ?? h.step, dz });
export function elevation(x, z) {
  const a = Math.abs(x), K = KONDO, C = CORRIDOR;
  if (z < -20) {
    const e = x - SEAT.x; if (Math.abs(z - SEAT.z) <= SEAT.hz && e >= -SEAT.hx && e <= SEAT.hx + SEAT.step) return e <= SEAT.hx ? SEAT.h : Math.abs(z - SEAT.z) <= .7 ? SEAT.h / 2 : 0;
    const v = z - KODO.z, s = steps(KODO); const u = Math.abs(v); if (a <= KODO.hw + KODO.side && u <= s.from) return KODO.y;
    if (u < s.from + s.run && a <= (v > 0 ? s.half : KODO.backStep)) return KODO.y * (s.from + s.run - u) / s.run; return 0;
  }
  if (z < 20 && a < K.px + C.climb + .01) {
    if (a <= K.px && Math.abs(z) <= K.pz) return K.y; const s = steps(K), v = Math.abs(z) - K.pz;
    if (v > 0 && v < s.run && a <= (z > 0 ? K.step : K.backStep)) return K.y * (1 - v / s.run);
    if (a > K.px && Math.abs(z - C.z0) <= C.aisle + C.out) return C.y + (K.y - C.y) * (K.px + C.climb - a) / C.climb;
  }
  for (const g of [CHUMON, NANDAIMON]) { const v = Math.abs(z - g.z), s = steps(g); if (v <= s.from && a <= g.hw + g.side) return g.y; if (v < s.from + s.run && a <= s.half) return g.y * (s.from + s.run - v) / s.run; }
  if (z > -4 && z < 56) { const w = C.aisle + C.out, b = a - C.x; if (Math.abs(b) <= w && z >= C.z0 - w && z <= C.z1 + w || b < w && (a > C.from && Math.abs(z - C.z0) <= w || a > C.to && Math.abs(z - C.z1) <= w)) return C.y; }
  return 0;
}

export function buildToshodaiji() {
  const blocks = {}, span = (k, x0, x1, z0, z1) => { blocks[k] = box((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2); }, dot = (k, x, z, r) => { blocks[k] = ring(x, z, r, r, 6); };
  const both = (k, x0, x1, z0, z1) => { for (const s of [-1, 1]) span(k + (s < 0 ? 'W' : 'E'), s * x0, s * x1, z0, z1); }, K = KONDO, C = CORRIDOR, w = C.aisle + C.out, post = K.r + .27;
  const cheek = (k, h, z, run) => both(k + 'Cheek', h - .02, h + .42, Math.min(z, z + run), Math.max(z, z + run) + .1); cheek('kondoS', K.step, K.pz, K.n * K.tread); cheek('kondoN', K.backStep, -K.pz, -K.n * K.tread); cheek('kodoS', KODO.step, KODO.z + KODO.hd + KODO.out, KODO.n * KODO.tread); cheek('kodoN', KODO.backStep, KODO.z - KODO.hd - KODO.out, -KODO.n * KODO.tread); // 踏道两边的垂带
  // 金堂：前廊八柱、门边（连着开着的门扇）、窗、两山、后墙、里面的柱、坛、台沿
  XS.forEach((x, i) => { dot(`front${i}`, x, ZS[4], post); if (i > 0 && i < 7) { span(`door${i}`, x - .62, x + .62, ZS[3] - 2, ZS[3] + .5); } });
  both('window', XS[6], K.hw + .5, ZS[3] - .4, ZS[3] + .4); both('gable', K.hw - .4, K.hw + .5, -K.hd - .4, ZS[3]); both('rear', XS[4] - .45, K.hw, -K.hd - .4, -K.hd + .4); both('rearDoor', XS[4] - .62, XS[4] + .5, -K.hd - .4, -K.hd + 1.75);
  for (const s of [-1, 1]) dot(`mid${s}`, s * XS[6], ZS[1], post); span('altar', -ALTAR.hx - .25, ALTAR.hx + .25, ALTAR.z0 - .25, ALTAR.z1 + .25);
  const o = K.px + K.ledge + .2; both('kondoFront', K.step, o, K.pz - .12, K.pz + K.ledge + .2); both('kondoBack', K.backStep, o, -K.pz - K.ledge - .2, -K.pz + .12); both('kondoSideN', K.px - .12, o, -K.pz, C.z0 + .3); both('kondoSideS', K.px - .12, o, C.z0 + w - .2, K.pz);
  // 回廊：墙连外面一条走道是一整块；朝院子的一排柱
  both('wallN', C.from, C.x + w + .2, C.z0 - w - .2, C.z0 + .3); both('wallSide', C.x - .3, C.x + w + .2, C.z0 + .3, C.z1 - .3); both('wallS', C.to, C.x + w + .2, C.z1 - .3, C.z1 + w + .2);
  for (const s of [-1, 1]) { const p = (k, x, z) => dot(`post${k}${s < 0 ? 'W' : 'E'}`, s * x, z, C.r + .24); SPANS.arm.forEach((x, i) => p('a' + i, x, inZ0)); SPANS.side.slice(1).forEach((z, i) => p('b' + i, inX, z)); SPANS.south.slice(0, -1).forEach((x, i) => p('c' + i, x, inZ1)); }
  // 两座门：两头各一间不能进
  for (const g of [CHUMON, NANDAIMON]) { const e = edges(g.bays), z = g.hd + g.out + .2; both(g.key, g.step - .15, g.hw + g.side + .1, g.z - z, g.z + z); for (const s of [-1, 1]) for (const r of [-1, 1]) for (const i of [3, 4]) dot(`${g.key}${i}${s}${r}`, s * e[i], g.z + r * g.hd, g.r + .26); for (const r of [-1, 1]) cheek(g.key + r, g.step, g.z + r * (g.hd + g.out), r * g.n * g.tread); for (const s of [-1, 1]) for (const i of [3, 4]) span(`${g.key}leaf${i}${s}`, s * e[i] - .55, s * e[i] + .55, g.z - 1.95, g.z + .45); }
  // 讲堂
  const L = KODO, X = edges(L.bays), at = (k, x0, x1, z0, z1) => both('kodo' + k, x0, x1, L.z + z0, L.z + z1), q = L.hd + L.out, bay = L.deep[0], rim = L.hw + L.side;
  at('Front', X[7], L.hw + .5, L.hd - .4, L.hd + .4); at('Side', L.hw - .4, L.hw + .5, -L.hd, L.hd); at('Rear', X[5] - .45, L.hw + .5, -L.hd - .4, -L.hd + .4); at('RearDoor', X[5] - .62, X[5] + .5, -L.hd - .4, -L.hd + 1.75);
  at('Edge', L.step, rim + .2, q - .12, q + .2); at('EdgeSide', rim - .12, rim + .2, -q, q); at('EdgeN', L.backStep, rim, -q - .2, -q + .12); for (let i = 2; i < 8; i++) span(`kodoDoor${i}`, X[i] - .62, X[i] + .62, L.z + L.hd - 2, L.z + L.hd + .5); for (const s of [-1, 1]) for (const r of [-1, 1]) dot(`kodoIn${s}${r}`, s * X[7], L.z + r * bay, L.r + .25);
  span('dais', -DAIS.hx - .25, DAIS.hx + .25, L.z + DAIS.z0 - .25, L.z + DAIS.z1 + .25);
  // 塔、校仓、戒坛、石台、松、萩
  const square = (k, p, h) => { blocks[k] = box(p.x, p.z, h, h); }; square('pagoda', PAGODA, PAGODA.half + .3); span('pagodaSteps', PAGODA.x - 2.3, PAGODA.x + 2.3, PAGODA.z + PAGODA.half, PAGODA.z + PAGODA.half + 2); square('kaidan', KAIDAN, KAIDAN.half + .25); blocks.kaidanX = box(KAIDAN.x, KAIDAN.z, KAIDAN.half + .85, 1.15); blocks.kaidanZ = box(KAIDAN.x, KAIDAN.z, 1.15, KAIDAN.half + .85); for (const k of KURA) { span(k.key, k.x - k.hx - .7, k.x + k.hx + 1.1, k.z - k.hz - 1.1, k.z + k.hz + 1.1); span(k.key + 'Steps', k.x - k.hx - 2.95, k.x - k.hx - .7, k.z - 1.05, k.z + 1.05); }
  { const s = SEAT, t = .18, i = .16, a = s.x - s.hx, b = s.x + s.hx, u = s.z - s.hz, v = s.z + s.hz; span('seatW', a - t, a + i, u - t, v + t); span('seatN', a, b + t, u - t, u + i); span('seatS', a, b + t, v - i, v + t); span('seatEN', b - i, b + t, u, s.z - .72); span('seatES', b - i, b + t, s.z + .72, v); } PINES.forEach((p, i) => dot(`pine${i}`, p.x, p.z, p.r + .3)); HAGI.forEach((h, i) => { blocks[`hagi${i}`] = ring(h.x, h.z, h.hx + .2, h.hz + .2, 10); });
  const Y = YARD, n = NANDAIMON.step - .15, R = ROAD;
  return {
    map: TOSHODAIJI_ID,
    walk: [[Y.x0, Y.z0], [Y.x1, Y.z0], [Y.x1, Y.z1], [n, Y.z1], [n, R.z0 + .6], [R.half, R.z0 + .6], [R.half, R.z1], [-R.half, R.z1], [-R.half, R.z0 + .6], [-n, R.z0 + .6], [-n, Y.z1], [Y.x0, Y.z1]],
    spawn: { x: 0, z: 107, r: 1.4 },
    // 沿南边的路走出去就离开（edge：没有牌子）。接山水寺院佛塔正南的湖岸：鉴真渡海去的，所以从水边走（设计）
    objects: { toMountain: { x: 0, z: R.z1 - .7, hw: R.half, hd: .7, to: 'mountain', edge: true } },
    arrive: { mountain: { x: 0, z: 107, r: 1.4 } },
    stops: [{ key: 'court', x: 0, z: 40 }, { key: 'porch', x: -9, z: 5.7 }, { key: 'kondo', x: 0, z: 2.6 }, { key: 'kodo', x: 0, z: -33 }, { key: 'east', x: 66, z: -4 }, { key: 'kaidan', x: -50, z: 12 }], // 直达：预览用
    blocks, regions: {}, courts: 0,
    zones: {
      road: { x0: -R.half, x1: R.half, z0: R.z0, z1: R.z1 }, approach: { x0: -14, x1: 14, z0: 56, z1: 88 }, court: { x0: -inX, x1: inX, z0: 12.4, z1: 44 }, porch: { x0: -K.hw, x1: K.hw, z0: ZS[3], z1: ZS[4] },
      kondo: { x0: -K.hw, x1: K.hw, z0: -K.hd, z1: ZS[3] }, kodo: { x0: -L.hw, x1: L.hw, z0: L.z - L.hd, z1: L.z + L.hd }, east: { x0: 44, x1: Y.x1, z0: -32, z1: 24 }, kaidan: { x0: -72, x1: -48, z0: -8, z1: 18 },
    },
  };
}
