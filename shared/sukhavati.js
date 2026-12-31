// 静山寺 · 极乐世界的地图（#794）。从山水寺院西边水岸的落日台来，一路朝西走。单位米，x 向东，北是 -z。
// 照《佛说阿弥陀经》（T0366）：七重栏楯、七重罗网、七重行树周匝围绕；七宝池，金沙布地，四边阶道，上有楼阁；池中莲花大如车轮；黄金为地。
// 原句、等级见 docs/sutra/places/sukhavati.md。设计（经文没有写）：平面、缩成的米数、桥和池中的平台、台的高低、到达处的高台。
// 平面用 (u, v) 记：u 是从到达处往西走的米数，v 是右手方向（北）为正。池、行树、重阁在能走的范围外面一直延到远处，只在画面里（public/scene3d/sukhavati-far.js）。
import { ring } from './world.js';

export const SUKHAVATI_ID = 'sukhavati';
const freeze = (o) => Object.freeze(o);
export const X0 = 65;
export const at = (u, v) => [+(X0 - u).toFixed(2), +(0 - v).toFixed(2)];
export const uv = (x, z) => [X0 - x, -z];

// 七重：东面和南北两面各七层台，每层一道栏、一面网、一行树，一层比一层高、远（「周匝圍繞」）
export const ROWS = 7;
export const FAN = freeze({ u0: 8.6, u1: 26, top: 9, half0: 10, half1: 30 });   // 进门的七段阶：越往下越宽；七道栏只在两边，正前面整个让开，一眼看到池
export const fanHalf = (u) => FAN.half0 + (FAN.half1 - FAN.half0) * Math.min(1, Math.max(0, (u - FAN.u0) / (FAN.u1 - FAN.u0)));
export const SIDE = freeze({ v0: 54, pitch: 3.2, rise: .55 });                             // 南北两面：第一层从 v0 起
export const railU = (k) => FAN.u0 + .5 + k * (FAN.u1 - FAN.u0) / ROWS;                    // 第 k 道栏（0 最高、最先走过）
export const LOTUS = freeze({ u: 4.6, r: 2.7 });                                             // 到达处一朵打开的大莲

export const POOL = freeze({ u0: 31, u1: 92, half: 38, water: -.9, deep: -2.3 });          // 中央的七宝池
export const STEPS = freeze({ half: 5, run: 2.4, n: 5 });                                  // 四边下水的阶道：半宽、多长、几级
export const STAIR_V = 21, STAIR_U = 78; // 东西两边的在 v 多少，南北两边的在 u 多少
export const STAIRS = freeze([freeze({ side: 'e', at: -STAIR_V }), freeze({ side: 'e', at: STAIR_V }), freeze({ side: 'w', at: -STAIR_V }), freeze({ side: 'w', at: STAIR_V }), freeze({ side: 'n', at: STAIR_U }), freeze({ side: 's', at: STAIR_U })]); // at：东西两边是 v，南北两边是 u
export const BRIDGE = freeze({ half: 3 }), ISLE = freeze({ u: 63, half: 10 });               // 中轴桥和池中的平台（设计，照敦煌水上的台和桥）
export const WALK_V = 52, SHORE = 91; // 两岸走到 u 91 为止；再往西池水绕过宝台，和远处的池连成一片
export const BATHS = freeze([freeze({ u: 42, v: 45 }), freeze({ u: 42, v: -45 })]), BATH = 4.6; // 两个小浴池
export const HOUSE = freeze({ u: 78, v: 45.4, hu: 9, hv: 6, top: 27 });                     // 两座侧阁：半长、半深
export const HOUSE_POSTS = freeze([-1, 1].flatMap((s) => [-3, -2, -1, 0, 1, 2, 3].flatMap((a) => [-2, -1, 0, 1, 2].filter((b) => Math.abs(a) === 3 || Math.abs(b) === 2).map((b) => freeze([HOUSE.u + a / 3 * (HOUSE.hu - .55), s * HOUSE.v + b / 2 * (HOUSE.hv - .55)]))))); // 四面一圈，和画出来的柱同一处

export const DAIS = freeze({ u0: 98, u1: 146, half: 31, y: 1.8, run: 3 });                  // 宝台：前面整面是阶
export const THRONE = freeze({ u: 111, r: 4.6, high: 5.2, post: 6.6, tent: 15 });           // 空着的宝莲台、四柱宝幢
export const SEATS = freeze([freeze({ u: 109.5, v: 15 }), freeze({ u: 109.5, v: -15 })]), SEAT_R = 2.3; // 左右两个小莲座，也空着：佛朝东，佛左（v 正）观世音，v 负大势至
export const HALL = freeze({ u: 135, hu: 9, hv: 27, top: 40 });                             // 后殿
export const HALL_POSTS = freeze([-25.5, -18.5, -11.5, -4.4, 4.4, 11.5, 18.5, 25.5].map((v) => freeze([HALL.u - HALL.hu + .9, v])));
export const TOWERS = freeze([freeze({ u: 128, v: 44 }), freeze({ u: 128, v: -44 })]), TOWER = freeze({ half: 5, top: 30 }); // 角楼：立在水里的高台上，飞廊接后殿
// 站在地上的化鸟（「白鵠」宋元明三本作「白鶴」；孔雀、鹦鹉。位置是设计）。h：脚下离地（鹦鹉停在栏上）；鹤、孔雀挡路
export const BIRDS = freeze([['crane', 55, 8.6, .5], ['crane', 56.6, 7.6, 2.4], ['crane', 71, -8.4, 3.6], ['crane', 29.2, -14.6, .2], ['crane', 88.6, 40.4, 4.2], ['peacock', 28.6, 27, .9], ['peacock', 100.6, -24, 2.6], ['peacock', 60, -41.4, 5.4], ['fan', 102, 24.5, .15],
  ['parrot', 38.6, 2.85, 1.3, 1.06], ['parrot', 39.5, 2.85, 1.8, 1.06], ['parrot', 47.2, -2.85, 4.6, 1.06], ['parrot', 57.4, 9.85, 1.5, 1.06], ['parrot', 67.7, -9.85, 4.9, 1.06], ['parrot', 104.4, 30.8, 2, 1.06]].map(([kind, u, v, turn, h = 0]) => freeze({ kind, u, v, turn, h })));
export const END = 125;                                                                    // 往西走到后殿的檐下

const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
// 地面多高：进门的七段阶（每段先平后降）、宝台前的阶、下水的阶
export function elevation(x, z) {
  const [u, v] = uv(x, z), a = Math.abs(v), run = (FAN.u1 - FAN.u0) / ROWS;
  if (u <= FAN.u0) return FAN.top;
  if (u < FAN.u1) { const k = Math.floor((u - FAN.u0) / run), t = (u - FAN.u0) / run - k; return FAN.top * (1 - (k + lerp(0, 1, (t - .42) / .58)) / ROWS); }
  if (u > DAIS.u0 - DAIS.run) return DAIS.y * lerp(0, 1, (u - DAIS.u0 + DAIS.run) / DAIS.run);
  const low = POOL.water + .14, s = STAIRS.find((q) => (q.side === 'n' || q.side === 's' ? Math.abs(u - q.at) < STEPS.half + .01 && (q.side === 'n') === v > 0 && a < POOL.half && a > POOL.half - STEPS.run - .1 : Math.abs(v - q.at) < STEPS.half + .01 && (q.side === 'e' ? u > POOL.u0 && u < POOL.u0 + STEPS.run + .1 : u < POOL.u1 && u > POOL.u1 - STEPS.run - .1)));
  return s ? low * lerp(0, 1, (s.side === 'e' ? u - POOL.u0 : s.side === 'w' ? POOL.u1 - u : POOL.half - a) / STEPS.run) : 0;
}

const quad = (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
export const FLY_HIGH = 34; // 绝对高度：到天网下为止
export const NET = freeze({ y: 50, u0: -34, u1: 126, half: 78 });

// 碰得到的高物（shared/room.js 的 flySolid，离地几米到几米；方的写 hx、hz）
function solids() {
  const out = [], put = (u, v, hu, hv, low, high) => { const [x, z] = at(u, v); out.push({ x, z, hx: hu, hz: hv, r: Math.hypot(hu, hv), low, high }); }, disc = (u, v, r, low, high) => { const [x, z] = at(u, v); out.push({ x, z, r, low, high }); };
  for (const s of [-1, 1]) put(HOUSE.u, s * HOUSE.v, HOUSE.hu + 2.8, HOUSE.hv + 2.8, 5, HOUSE.top);
  for (const [u, v] of HOUSE_POSTS) disc(u, v, .7, 0, 6);
  for (const t of TOWERS) put(t.u, t.v, TOWER.half + 2, TOWER.half + 2, 0, TOWER.top);
  put(HALL.u, 0, HALL.hu + 4.2, HALL.hv + 4.6, 6.8, HALL.top); put(HALL.u, 0, HALL.hu - .4, HALL.hv - .4, 0, HALL.top);
  for (const [u, v] of HALL_POSTS) disc(u, v, .8, 0, 8);
  disc(THRONE.u, 0, THRONE.r + .4, 0, THRONE.high); disc(THRONE.u, 0, THRONE.post + 1.6, THRONE.tent - 3.6, THRONE.tent + 4);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) disc(THRONE.u + a * THRONE.post * .71, b * THRONE.post * .71, .7, 0, THRONE.tent);
  for (const s of SEATS) disc(s.u, s.v, SEAT_R + .3, 0, 2.6);
  return out;
}

export function buildSukhavati() {
  const blocks = {}, P = POOL, S = STEPS, I = ISLE, B = BRIDGE.half, wet = (key, u0, v0, u1, v1) => { blocks[key] = quad(u0, v0, u1, v1); };
  // 水面：桥、平台、六处阶道留出来，其余都挡住（按横条切开）
  for (const s of [-1, 1]) {
    const w = P.half - S.run, a = STAIR_V - S.half, b = STAIR_V + S.half, n = s > 0 ? 'n' : 's', q = (k, u0, v0, u1, v1) => wet(n + k, u0, Math.min(s * v0, s * v1), u1, Math.max(s * v0, s * v1));
    q('mid0', P.u0 + S.run, B, I.u - I.half, w); q('mid1', I.u + I.half, B, P.u1 - S.run, w); q('isle', I.u - I.half, I.half, I.u + I.half, w); // 池心
    for (const [k, u0, u1] of [['e', P.u0, P.u0 + S.run], ['w', P.u1 - S.run, P.u1]]) { q(k + 0, u0, B, u1, a); q(k + 1, u0, b, u1, P.half); }
    q('n0', P.u0 + S.run, w, STAIR_U - S.half, P.half); q('n1', STAIR_U + S.half, w, P.u1 - S.run, P.half + .1);
  }
  BATHS.forEach((o, i) => { blocks['bath' + i] = quad(o.u - BATH - .4, o.v - BATH - .4, o.u + BATH + .4, o.v + BATH + .4); });
  HOUSE_POSTS.forEach(([u, v], i) => { blocks['post' + i] = ring(...at(u, v), .75, .75, 8); });
  HALL_POSTS.forEach(([u, v], i) => { blocks['pillar' + i] = ring(...at(u, v), .9, .9, 8); });
  blocks.throne = ring(...at(THRONE.u, 0), THRONE.r + .6, THRONE.r + .6, 16);
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { blocks['mast' + i] = ring(...at(THRONE.u + a * THRONE.post * .71, b * THRONE.post * .71), .8, .8, 8); });
  SEATS.forEach((s, i) => { blocks['seat' + i] = ring(...at(s.u, s.v), SEAT_R + .5, SEAT_R + .5, 12); });
  BIRDS.forEach((b, i) => { if (!b.h) { const fan = b.kind === 'fan'; blocks['bird' + i] = ring(...at(b.u, b.v), fan ? 1.3 : 1, fan ? 2.3 : 1, 10); } });
  const zone = (u0, v0, u1, v1) => ({ x0: X0 - u1, x1: X0 - u0, z0: -v1, z1: -v0 }), F = FAN, w = WALK_V, [sx, sz] = at(LOTUS.u + 1.6, 0), [ex, ez] = at(1.4, 0);
  return {
    map: SUKHAVATI_ID, fly: true, flyBounds: quad(1, -53, 130, 53), flyHigh: FLY_HIGH, elevation, flySolid: solids(),
    walk: [at(.4, -F.half0), at(F.u0, -F.half0), at(F.u1, -F.half1), at(F.u1, -w), at(SHORE, -w), at(SHORE, -P.half), at(P.u1 - .1, -P.half), at(P.u1 - .1, -DAIS.half + .8), at(END, -DAIS.half + .8), at(END, DAIS.half - .8), at(P.u1 - .1, DAIS.half - .8), at(P.u1 - .1, P.half), at(SHORE, P.half), at(SHORE, w), at(F.u1, w), at(F.u1, F.half1), at(F.u0, F.half0), at(.4, F.half0)],
    spawn: { x: sx, z: sz, r: 1 }, arrive: { mountain: { x: sx, z: sz, r: 1 } },
    objects: { toMountain: { x: ex, z: ez, hw: .8, hd: 4, to: 'mountain', edge: true } }, // 出口在莲花背后（设计）
    blocks, regions: {}, courts: 0,
    zones: { gate: zone(F.u0, -F.half1, F.u1, F.half1), pool: zone(P.u0, -P.half, P.u1, P.half), throne: zone(DAIS.u0, -20, HALL.u - HALL.hu, 20), north: zone(HOUSE.u - 12, 32, HOUSE.u + 12, 52), south: zone(HOUSE.u - 12, -52, HOUSE.u + 12, -32) },
  };
}
