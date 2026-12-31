// 静山寺 · 弥勒楼阁的地图（#794）：善财童子参弥勒，《华严经·入法界品》。x 向东，北是 -z，单位米。
// 经（八十卷本 T279 卷七十七、七十九）：「於此南方，有國名：海岸，有園名：大莊嚴，其中有一廣大樓閣」；「彈指出聲，其門即開，命善財入。善財心喜，入已還閉。見其樓閣廣博無量同於虛空」。
// 门在 x = 0。门外（x < 0）是园子和楼阁的正面；门里（x > 0）比外面大得多。两边用同一套座标，画面走过门才换（maitreya-scene.js）。
// 尺寸、平面、座在哪里、几条路都是设计，依据见 docs/sutra/places/maitreya-tower.md。服务器只用平面；elevation、flySolid 只给画面和飞行用。
import { box, ring } from './world.js';

export const MAITREYA_ID = 'maitreya';
const F = Object.freeze, N = (v) => +v.toFixed(3);
export const DOOR = F({ half: 2.1, top: 5.4, lane: 1.55, swap: .9 });            // 门洞半宽、多高、能走的半宽；人过了 x = swap 就算进去了
export const YARD = F({ y: -1.2, x0: -13.4, x1: -9.8, stair: 6, west: -86, road: 5, court: 20, from: -34 }); // 门外：园子的地比楼阁的台低；踏道；大路、门前的场子
export const POOL = F({ x: -24, z: 14.4, hx: 7.2, hz: 3.5, curb: .42, water: .27, rail: .75 });    // 门前场子两边的宝池：中心、半长、半宽、石沿、水面、栏楯离池边多远
// 花坛 [x, z, 半长, 半宽]：大路两边、台脚、场子的外沿
export const BEDS = F([-1, 1].flatMap((s) => [...Array.from({ length: 8 }, (_, i) => [-81.5 + i * 6.2, s * 6.15, 2.5, .75]), [-12.05, s * 10.4, .85, 3.2], [-12.05, s * 18, .85, 3.2], [-12.05, s * 25.6, .85, 3.2], [-19.6, s * 21.1, 2.6, .7], [-27.6, s * 21.1, 2.6, .7]]).map(F));
export const TOWER = F({ x: 10.5, half: 10.5, top: 46 });                          // 从外面看的楼阁：中心、底层半宽、多高
export const WING = F({ x: 11, z: 25, r: 5.2, top: 25 });                          // 两边的小阁
export const AVENUE = F({ half: 4.4, x1: 40 }), PLAZA = F({ x: 62, r: 25 });
export const SEAT = F({ x: 67, r: 5.4, y: 1.15, top: 2.3 });                       // 空座：弥勒不画成佛，只有座和光（设计）
export const SIDE = F({ x: 62, z: 42, r: 7.2, lane: 2.3, core: 2.5 });             // 南北两座走得进去的楼阁，里面还有楼阁
export const CROWN = F({ x: 168, top: 128 });                                      // 「見一樓閣，高廣嚴飾，最上無比」
export const CHILD = F({ out: F({ x: -5.6, z: 1.25 }), in: F({ x: 57.2, z: 2.6 }), high: 1.06 }); // 善财：门外、门里各站在哪里
// 近处的一圈楼阁：[x, y, z, 大小, 样子]；样子 0 八角、1 四面出抱厦、2 六角。立在地上的（y = 0）挡路，其余停在空中：「廣博嚴麗皆同虛空，不相障礙」
export const NEAR = F([
  [14, 0, 14.5, 1, 1], [31, 0, 16, 1.12, 0], [92, 0, 32, 1.35, 1], [30, 0, 42, 1.4, 2], [104, 0, 13, 1.1, 0], [18, 17, 27, .95, 2],
  [45, 20, 34, 1.1, 0], [80, 23, 47, 1.25, 2], [112, 27, 27, 1.35, 1], [58, 45, 57, 1.35, 1], [94, 49, 22, 1.05, 0], [6, 33, 40, 1.2, 0],
].flatMap(([x, y, z, s, k]) => [[x, y, z, s, k], [x + (y ? 3 : 0), y ? y + 4 : 0, -z, s, k]]).map(F));
export const FOOT = 4.9; // 样子的台脚半径（大小为 1 时）

export function elevation(x, z) {
  if (x > YARD.x1) return 0; if (x <= YARD.x0 || Math.abs(z) > YARD.stair + .6) return YARD.y;
  return YARD.y * (1 - Math.ceil((x - YARD.x0) / (YARD.x1 - YARD.x0) * 8 - 1e-6) / 8);
}
export const FLY_HIGH = 78;
function solids() {
  const at = (x, z, hx, hz, high, low = 0) => ({ x, z, hx, hz, r: N(Math.hypot(hx, hz)), low, high }), d = DOOR, t = TOWER;
  const out = [at(.6, 0, 1.6, d.half + 1, 90, d.top)]; for (const s of [-1, 1]) out.push(at(.6, s * (d.half + 5), 1.6, 5, 90));
  out.push(at(SEAT.x, 0, 2.2, 2.2, SEAT.top + 1));
  for (const [x, y, z, s] of NEAR) out.push({ x, z, r: N(4.6 * s), low: y, high: y + 13 * s }, { x, z, r: N(2.2 * s), low: y + 12 * s, high: y + 17 * s });
  for (const s of [-1, 1]) out.push({ x: SIDE.x, z: s * SIDE.z, r: SIDE.r + 1.4, low: 6.4, high: 20 }, { x: SIDE.x, z: s * SIDE.z, r: SIDE.core, low: 0, high: 6.4 });
  return out;
}
const arc = (cx, cz, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [N(cx + r * Math.cos(t)), N(cz + r * Math.sin(t))]; });
// 走进去的那两座：八根柱
export const sidePosts = (s) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [N(SIDE.x + Math.cos(a) * SIDE.r * .94), N(s * SIDE.z + Math.sin(a) * SIDE.r * .94)]; });

export function buildMaitreya() {
  const blocks = {}, y = YARD, a = AVENUE, p = PLAZA, half = Math.PI / 2, lane = Math.asin(SIDE.lane / p.r), open = Math.asin(a.half / p.r), sl = Math.asin(SIDE.lane / (SIDE.r - .3));
  const wide = 12; // 台上（门前）能走的半宽
  // 南边一半：从门到广场的东端；北边照着对称
  const south = [[y.west, y.road], [y.from, y.road], [y.from, y.court], [y.x0, y.court], [y.x0, y.stair - .4], [y.x1, y.stair - .4], [y.x1, wide], [-1.6, wide], [-1.6, DOOR.lane], [1.6, DOOR.lane], [1.6, a.half], ...arc(p.x, 0, p.r, Math.PI - open, half + lane, 12), ...arc(SIDE.x, SIDE.z, SIDE.r - .3, 1.5 * Math.PI - sl, -half + sl, 22), ...arc(p.x, 0, p.r, half - lane, 0, 14)];
  const north = south.slice(0, -1).reverse().map(([x, z]) => [x, -z]);
  blocks.seat = ring(SEAT.x, 0, SEAT.r + .55, SEAT.r + .55, 20);
  blocks.child = ring(CHILD.out.x, CHILD.out.z, .42, .42, 8); blocks.child2 = ring(CHILD.in.x, CHILD.in.z, .42, .42, 8);
  for (const s of [-1, 1]) blocks['pool' + (s < 0 ? 'N' : 'S')] = box(POOL.x, s * POOL.z, POOL.hx + POOL.rail + .15, POOL.hz + POOL.rail + .15); // 宝池连栏楯
  for (const s of [-1, 1]) blocks['porch' + (s < 0 ? 'N' : 'S')] = box(-4.2, s * 3.7, .95, .95), blocks['cheek' + (s < 0 ? 'N' : 'S')] = box((y.x0 + y.x1) / 2, s * (y.stair + .25), 2.5, .55); // 门前抱厦的柱；踏道两边的垂带
  for (const s of [-1, 1]) { const k = s < 0 ? 'N' : 'S'; blocks['core' + k] = ring(SIDE.x, s * SIDE.z, SIDE.core + .4, SIDE.core + .4, 12); sidePosts(s).forEach(([x, z], i) => { blocks[`post${k}${i}`] = box(x, z, .42, .42); }); }
  const zone = (x, z, r) => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r }), b = DOOR.lane + .3;
  return {
    map: MAITREYA_ID, fly: true, flyHigh: FLY_HIGH, elevation, flySolid: solids(),
    // 飞也只能从门里过：里外是两个地方
    flyBounds: [[y.west - 4, -34], [-1.6, -34], [-1.6, -b], [1.8, -b], [1.8, -58], [134, -58], [134, 58], [1.8, 58], [1.8, b], [-1.6, b], [-1.6, 34], [y.west - 4, 34]],
    walk: [...south, ...north],
    spawn: { x: -76, z: 0, r: 1.4 }, arrive: { borobudur: { x: -76, z: 0, r: 1.4 } },
    objects: { toBorobudur: { x: y.west + 1, z: 0, hw: 1, hd: y.road + 1, to: 'borobudur', edge: true } }, // 回婆罗浮屠：那里第二廊的墙上刻的就是善财参学（连在一起是设计）
    stops: [{ key: 'door', x: -9, z: 0 }, { key: 'inside', x: 6, z: 0 }, { key: 'plaza', x: 50, z: 0 }, { key: 'side', x: 62, z: 36.6 }],
    blocks, regions: {}, courts: 0,
    zones: { door: zone(-5, 0, 5), inside: { x0: 1, x1: 90, z0: -52, z1: 52 }, seat: zone(SEAT.x, 0, 9) },
  };
}
