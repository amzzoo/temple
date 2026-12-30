// 静山寺 · 祇树给孤独园（舍卫城南，佛陀时代）的地图。东是 +x，北是 -z，单位米；舍卫城在北边，园门朝东，从东边走进来往西。
// 律（《四分律》卷五十）：堑、桥、栏楯、篱、墙、祇陀王子的门，阶道边种花树、果树、叶树，井、井屋、转轮，浴室在边屏处，水池有栏，悬经行处有屋覆。
// 律（《十诵律》卷三十四）：金钱侧布其地，余少未足，祇陀王子就在那里起门屋。经：花林堂、讲堂。史：门朝东、精舍在中央（《佛国记》，公元五世纪看到的）。
// 设计（经律只有名称，没有方位、尺寸）：除了「门朝东、香室在中央、浴室在边上、布金的地方挨着门」，各处放在哪里、多大都是设计。逐条见 docs/sutra/places/jeta.md。
import { box, ring } from './world.js';

const F = Object.freeze, at = (x, z, more) => F({ x, z, ...more });
export const JETA_ID = 'jeta';
export const PARK = F({ x0: -56, x1: 36, z0: -48, z1: 48 });                 // 墙里面能走的范围
export const WALL = 1.1;                                                     // 墙的中线离能走的边多远
export const GATE = F({ x: 38.6, z: 0, half: 2.1, x0: PARK.x1, x1: 41.2 });    // 祇陀王子的门屋：门洞半宽、前后
export const MOAT = F({ x0: 42.4, x1: 46.8 });                               // 堑
export const FORE = F({ x0: 47.7, x1: 64, half: 14 });                       // 门外的空地
export const SOUTH = F({ x: 57, half: 2.8, z: 23.4 });                          // 门外大路往南（地上本来就画着这条路）：尽头去桑奇大塔（设计）
export const BODHI = at(52.5, -9.5, { r: 2 });                               // 阿难菩提树（栏在 r 上）
export const GANDHA = at(-20, 0, { hw: 7, hd: 6.5, rise: .9, steps: 2.1, run: 1.8, room: F({ x0: -26.1, x1: -16.15, hd: 4.6 }) }); // 香室：台基、东面的阶、内室
export const KOSAMBA = at(-27, -16, { hw: 3, hd: 2.7 });                       // 拘睒弥室
export const MANGO = at(-17, -15.5, { r: 1.9 });                             // 围着栏的芒果树、石座
export const HALL = at(9, -26, { hw: 11, hd: 6.5, rise: .45, run: 1.3 });      // 讲堂（花林堂）：南面全开
export const SEAT = at(9, -30.4, { hw: 1.5, hd: 1.1 });                      // 堂里佛的座（空着）
export const DINING = at(-13, -37, { hw: 9, hd: 4.4, rise: .3, run: .9 });     // 食堂：南面开
export const KITCHEN = at(-32, -38, { hw: 3.2, hd: 2.7 });                   // 净食厨屋
export const LOGS = at(-36.3, -38.6, { hw: .7, hd: .6 });                     // 厨屋旁的柴
export const LATRINE = at(-51, -43, { hw: 2.2, hd: 1.8 });                   // 厕屋
export const POND = at(9, 26, { hw: 9, hd: 7 });                             // 水池，四边有栏
export const BATH = at(30.5, 32, { r: 3.3 });                                // 浴室：八角
export const WELL = at(24.5, 41.5, { half: 2 });                             // 井屋：四柱，中间是井
export const WALKWAY = at(-20, 36, { hw: 12, hd: 1.35, rise: .6, run: 2.2 });  // 悬经行处：下竖柱，上安木板，屋覆；两头是坡
export const PATH = F({ x0: -38, x1: -9, z: 12.5, half: 1.1 });                // 地上的经行道
export const GOLD = at(26, -13, { r: 6.4 });                                 // 布金的地方
export const CART = at(29.6, -18.6, { hw: 1.9, hd: 1.45 });                    // 运金的牛车（牛不画）
export const TOWERS = F([at(-46, -3), at(-43, -19), at(-47, 11)].map((p) => F({ ...p, hw: 3.6, hd: 3.1 }))); // 重阁：两层的僧房，朝东
export const HUTS = F([[-37, 21, 0], [-46, 24, 1], [-53, 19, 0], [-39, 31, 1], [-50, 33, 0], [-40, 42, 0], [-51, 43, 1], [-53, -30, 0], [-41, -32, 1], [-4, 43, 1], [28, -38, 0]].map(([x, z, round]) => at(x, z, { r: 2.1, round: !!round }))); // 窟屋：一人住的小屋
export const LAMPS = F([[-11, 4.4], [-11, -4.4], [33, 4.2], [33, -4.2], [-3, -17], [21, -17], [-8, 38.6]].map(([x, z]) => at(x, z)));

// 树：阶道两边照律种花树、果树、叶树轮着来；其余照种子撒，避开房舍、路、空地。kind：0 芒果（果）1 娑罗（叶）2 开白花的（花）3 菩提
const keep = [[GANDHA, 10.5, 9.5], [at(-10, 0), 5, 6], [KOSAMBA, 5.4, 5], [MANGO, 4, 4], [HALL, 13.4, 9.6], [at(9, -16), 5, 5], [DINING, 11, 7], [KITCHEN, 5.2, 5], [LATRINE, 4.2, 4], [POND, 11.6, 9.6], [BATH, 5.6, 5.6], [WELL, 4.6, 4.4], [WALKWAY, 16.4, 3.4], [GOLD, 7.4, 7.4], [CART, 3, 3],
  [at((PATH.x0 + PATH.x1) / 2, PATH.z), (PATH.x1 - PATH.x0) / 2 + 1.5, 2.6], ...TOWERS.map((p) => [p, 6.2, 5.6]), ...HUTS.map((p) => [p, 4, 4]), [at(10, 0), 27, 4.6], [at(-32, 0), 5, 24]];
function grove() {
  const out = [], free = (x, z, gap) => !keep.some(([p, a, b]) => Math.abs(x - p.x) < a && Math.abs(z - p.z) < b) && out.every((t) => Math.hypot(t.x - x, t.z - z) > gap);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) out.push(at(31 - i * 8.6 - (s > 0 ? 1.6 : 0), s * 5.9, { kind: (i + (s > 0 ? 1 : 0)) % 3, s: 1.02 + (i * 7 % 5) * .035, avenue: true }));
  let n = 20260; const rnd = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1400 && out.length < 52; i++) {
    const x = Math.round((PARK.x0 + 2 + rnd() * (PARK.x1 - PARK.x0 - 4)) * 10) / 10, z = Math.round((PARK.z0 + 2 + rnd() * (PARK.z1 - PARK.z0 - 4)) * 10) / 10, a = rnd(), s = .82 + rnd() * .42;
    if (free(x, z, 7.4)) out.push(at(x, z, { kind: a < .4 ? 0 : a < .76 ? 1 : 2, s: Math.round(s * 100) / 100 }));
  }
  return out;
}
export const TREES = F(grove());

const inside = (p, x, z, k = 0) => Math.abs(x - p.x) <= p.hw + k && Math.abs(z - p.z) <= p.hd + k;
export function elevation(x, z) {
  const g = GANDHA, e = g.x + g.hw, w = WALKWAY, dx = Math.abs(x - w.x) - w.hw;
  if (inside(g, x, z)) return g.rise;
  if (x > e && x < e + g.run && Math.abs(z - g.z) <= g.steps) return g.rise * (1 - (x - e) / g.run);
  for (const h of [HALL, DINING]) {
    if (inside(h, x, z)) return h.rise;
    const s = z - h.z - h.hd; if (s > 0 && s < h.run && Math.abs(x - h.x) <= h.hw) return h.rise * (1 - s / h.run);
  }
  if (Math.abs(z - w.z) <= w.hd && dx < w.run) return dx <= 0 ? w.rise : w.rise * (1 - dx / w.run);
  return 0;
}

export function buildJeta() {
  const blocks = {}, g = GANDHA, e = g.x + g.hw, side = (key, h, open) => { // 台基三面的矮墙；南面开
    for (const s of [-1, 1]) blocks[`${key}Side${s}`] = box(h.x + s * h.hw, h.z, .35, h.hd + .35);
    blocks[`${key}Back`] = box(h.x, h.z - h.hd, h.hw + .35, .35); if (open) for (const s of [-1, 1]) blocks[`${key}Wing${s}`] = box(h.x + s * h.hw, h.z + h.hd + h.run / 2, .35, h.run / 2);
  };
  // 香室：台边的栏、阶的两边、内室
  for (const s of [-1, 1]) {
    blocks[`gandhaEdge${s}`] = box(g.x, s * g.hd, g.hw + .3, .32); blocks[`gandhaFront${s}`] = box(e, s * (g.hd + g.steps) / 2, .32, (g.hd - g.steps) / 2);
    blocks[`gandhaStep${s}`] = box(e + g.run / 2 + .05, s * (g.steps + .22), g.run / 2 + .08, .26);
  }
  blocks.gandhaBack = box(g.x - g.hw, 0, .32, g.hd + .3);
  blocks.gandhaRoom = box((g.room.x0 + g.room.x1) / 2, 0, (g.room.x1 - g.room.x0) / 2, g.room.hd);
  GANDHA_POSTS.forEach((p, i) => { blocks[`gandhaPost${i}`] = ring(p.x, p.z, .32, .32, 8); });
  side('hall', HALL, true); side('dining', DINING, true);
  HALL_POSTS.forEach((p, i) => { blocks[`hallPost${i}`] = ring(p.x, p.z, .36, .36, 8); }); DINING_POSTS.forEach((p, i) => { blocks[`diningPost${i}`] = ring(p.x, p.z, .32, .32, 8); });
  blocks.seat = box(SEAT.x, SEAT.z, SEAT.hw, SEAT.hd);
  for (const [k, p] of Object.entries({ kosamba: KOSAMBA, kitchen: KITCHEN, latrine: LATRINE, pond: POND, cart: CART, logs: LOGS })) blocks[k] = box(p.x, p.z, p.hw, p.hd);
  TOWERS.forEach((p, i) => { blocks[`tower${i}`] = box(p.x, p.z, p.hw, p.hd); });
  HUTS.forEach((p, i) => { blocks[`hut${i}`] = p.round ? ring(p.x, p.z, p.r + .15, p.r + .15, 12) : box(p.x, p.z, p.r, p.r); });
  blocks.bath = ring(BATH.x, BATH.z, BATH.r + .2, BATH.r + .2, 16);
  blocks.well = box(WELL.x, WELL.z, 1.15, 1.15);
  for (const [i, [a, b]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) blocks[`wellPost${i}`] = box(WELL.x + a * WELL.half, WELL.z + b * WELL.half, .3, .3);
  for (const s of [-1, 1]) blocks[`walkway${s}`] = box(WALKWAY.x, WALKWAY.z + s * (WALKWAY.hd + .1), WALKWAY.hw + WALKWAY.run + .12, .3); // 两边的栏
  for (const [k, p] of [['bodhi', BODHI], ['mango', MANGO]]) blocks[k] = ring(p.x, p.z, p.r, p.r, 12);
  LAMPS.forEach((p, i) => { blocks[`lamp${i}`] = ring(p.x, p.z, .3, .3, 8); });
  TREES.forEach((t, i) => { blocks[`tree${i}`] = ring(t.x, t.z, .88 * t.s, .88 * t.s, 8); });
  const c = GATE.half, r = PARK, f = FORE;
  return {
    map: JETA_ID,
    walk: [[r.x0, r.z0], [r.x1, r.z0], [r.x1, -c], [f.x0, -c], [f.x0, -f.half], [f.x1, -f.half], [f.x1, f.half], [SOUTH.x + SOUTH.half, f.half], [SOUTH.x + SOUTH.half, SOUTH.z], [SOUTH.x - SOUTH.half, SOUTH.z], [SOUTH.x - SOUTH.half, f.half], [f.x0, f.half], [f.x0, c], [r.x1, c], [r.x1, r.z1], [r.x0, r.z1]],
    spawn: { x: 57, z: 0, r: 1.3 },
    // 走回门外的路边就离开（edge：没有牌子）；接哪里由总图定
    objects: { toBamboo: { x: f.x1 - .8, z: 0, hw: .8, hd: f.half, to: 'bamboo', edge: true }, toSanchi: { x: SOUTH.x, z: SOUTH.z - .6, hw: SOUTH.half, hd: .6, to: 'sanchi', edge: true } }, // 南边：大路的尽头，去桑奇大塔；东边尽头：回竹林精舍（两处实际相距很远，连在一起是设计）
    arrive: { bamboo: { x: 57, z: 0, r: 1.3 }, sanchi: { x: 57, z: 14.6, r: .8 } },
    blocks, regions: {}, courts: 0,
    zones: {
      fore: { x0: f.x0, x1: f.x1, z0: -f.half, z1: f.half }, avenue: { x0: -9, x1: r.x1, z0: -4.6, z1: 4.6 },
      gandha: { x0: g.x - g.hw, x1: e, z0: -g.hd, z1: g.hd }, hall: { x0: HALL.x - HALL.hw, x1: HALL.x + HALL.hw, z0: HALL.z - HALL.hd, z1: HALL.z + HALL.hd },
      cells: { x0: r.x0, x1: -34, z0: 14, z1: r.z1 },
    },
  };
}
export const GANDHA_POSTS = F([-5.6, -2.9, 2.9, 5.6].map((z) => at(GANDHA.x + GANDHA.hw - .95, z)));                      // 香室前廊的木柱
export const HALL_POSTS = F([-9.4, -4.7, 4.7, 9.4].flatMap((x) => [-4.2, 0, 5.6].map((z) => at(HALL.x + x, HALL.z + z))));    // 讲堂的木柱，中间一路空着
export const DINING_POSTS = F([-7.6, -2.6, 2.6, 7.6].map((x) => at(DINING.x + x, DINING.z + 3.5)));
