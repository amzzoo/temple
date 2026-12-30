// 静山寺 · 龙宫的地图：从海边走下三道宝阶，到海底的龙王大殿。北是 -z，单位米，往北走就是往下走。
// 经（佛说海龙王经卷三〈请佛品第十〉）：「從海邊化作三寶階金銀、琉璃，下至其宮」；佛走中阶、菩萨在右阶、声闻在左阶；
//   大殿紺琉璃、紫磨黄金杂挍，七宝栏楯，殿上化立师子座，菩萨、比丘各有座，「階級殊別」；海边有思夷华树，名意乐。
// 设计（经文没有写）：各段的长度和高度、中途的平台、哪一道用哪一种宝、海城的大小、珊瑚和宝珠两处、两座侧殿。逐条见 docs/sutra/places/naga.md。
// 左右照往下走（朝北）的方向算：右是东（+x），左是西（-x）。服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const NAGA_ID = 'naga';
export const SEA = -1.4;                                   // 海面
export const FLOOR = -22;                                  // 海底
export const SHORE = Object.freeze({ half: 13, z0: 65, z1: 50 }); // 海边的平台（欣乐园）
export const REST = Object.freeze({ half: 11, z0: 20, z1: 14, y: -11 }); // 半路的平台：停下来抬头看海面
export const STAIRS = Object.freeze({
  z0: SHORE.z1, z1: -16, half: 7.3, rail: 0.45,
  lanes: Object.freeze([
    { key: 'left', x: -5.35, half: 1.95, stone: '琉璃' }, { key: 'middle', x: 0, half: 2.5, stone: '金' }, { key: 'right', x: 5.35, half: 1.95, stone: '银' },
  ].map(Object.freeze)),
});
export const CITY = Object.freeze({ half: 40, z0: STAIRS.z1, z1: -68 }); // 海城：城墙里面
export const HALL = Object.freeze({ x: 0, z: -51, hw: 17, hd: 12, rise: 1.2, steps: 5, stepZ: -35.6 }); // 大殿的台基、正面的阶
export const PILLARS = Object.freeze([-41, -47.7, -54.3, -61].flatMap((z) => [-15, -9.5, -4, 4, 9.5, 15].filter((x) => Math.abs(x) > 14 || z === -41 || z === -61).map((x) => Object.freeze({ x, z, dragon: z === -41 && Math.abs(x) < 10 }))));
export const THRONE = Object.freeze({ x: 0, z: -56, hw: 3, hd: 2.6 });   // 师子座
export const ROWS = Object.freeze([-11.2, -6.9, 6.9, 11.2].map((x) => Object.freeze({ x, z: -51.2, hw: 1.4, hd: 6.2, high: Math.abs(x) > 9 }))); // 菩萨、比丘的座：外面一排高一级
export const BANNERS = Object.freeze([-20, -25, -32].flatMap((z) => [-8.4, 8.4].map((x) => Object.freeze({ x, z }))));
export const LAMPS = Object.freeze([-22.5, -34.5].flatMap((z) => [-8.4, 8.4].map((x) => Object.freeze({ x, z }))));
export const TOWERS = Object.freeze([-1, 1].map((s) => Object.freeze({ x: s * 11.5, z: -18, half: 1.7 }))); // 城门两边的楼
export const CORAL = Object.freeze({ x: -26, z: -31, r: 5 });
export const PEARLS = Object.freeze({ x: 26, z: -31, r: 5 });
export const SIDES = Object.freeze([-1, 1].map((s) => Object.freeze({ x: s * 32, z: -53, hw: 5, hd: 4 })));
export const TREE = Object.freeze({ x: -8.6, z: 52, r: 0.6 });         // 思夷华树「意乐」

export function elevation(x, z) {
  if (z >= STAIRS.z0) return 0;
  if (z >= REST.z0) return REST.y * (STAIRS.z0 - z) / (STAIRS.z0 - REST.z0);
  if (z >= REST.z1) return REST.y;
  if (z >= STAIRS.z1) return REST.y + (FLOOR - REST.y) * (REST.z1 - z) / (REST.z1 - STAIRS.z1);
  const front = HALL.z + HALL.hd;
  if (Math.abs(x - HALL.x) <= HALL.hw && z <= front && z >= HALL.z - HALL.hd) return FLOOR + HALL.rise;
  if (Math.abs(x - HALL.x) <= HALL.steps && z > front && z < HALL.stepZ) return FLOOR + HALL.rise * (HALL.stepZ - z) / (HALL.stepZ - front);
  return FLOOR;
}

export function buildNaga() {
  const blocks = {}, { hw, hd, steps, stepZ } = HALL, front = HALL.z + hd, back = HALL.z - hd;
  // 相邻两道之间的栏楯：上下两段，两头留出可以换道的地方
  for (const s of [-1, 1]) for (const [k, a, b] of [['upper', STAIRS.z0 + .1, REST.z0], ['lower', REST.z1 + .25, STAIRS.z1 + 1]]) blocks[`rail_${k}${s}`] = box(s * 2.95, (a + b) / 2, STAIRS.rail, (a - b) / 2);
  for (const s of [-1, 1]) blocks[`shoreEdge${s}`] = box(s * 10.25, STAIRS.z0 + .2, 2.95, .4); // 海边石台临海的栏楯
  // 大殿：台基边的七宝栏楯、正面阶的两边、柱、后壁、座
  for (const s of [-1, 1]) {
    blocks[`hallFront${s}`] = box(s * (hw + steps + .5) / 2, front + .15, (hw - steps + .7) / 2, .45);
    blocks[`hallSide${s}`] = box(s * (hw + .15), HALL.z, .45, hd);
    blocks[`hallStep${s}`] = box(s * (steps + .1), (front + stepZ) / 2, .3, (stepZ - front) / 2);
  }
  blocks.hallBack = box(0, back - .15, hw + .6, .45);
  blocks.screen = box(0, -60.93, 15, .42);
  PILLARS.forEach((p, i) => { blocks[`pillar${i}`] = ring(p.x, p.z, p.dragon ? 1.25 : .75, p.dragon ? 1.25 : .75, 10); });
  blocks.throne = box(THRONE.x, THRONE.z, THRONE.hw, THRONE.hd);
  ROWS.forEach((r, i) => { blocks[`seats${i}`] = box(r.x, r.z, r.hw, r.hd); });
  BANNERS.forEach((p, i) => { blocks[`banner${i}`] = ring(p.x, p.z, .4, .4, 8); });
  LAMPS.forEach((p, i) => { blocks[`lamp${i}`] = ring(p.x, p.z, .45, .45, 8); });
  TOWERS.forEach((p, i) => { blocks[`tower${i}`] = ring(p.x, p.z, p.half, p.half, 12); });
  SIDES.forEach((p, i) => { blocks[`side${i}`] = box(p.x, p.z, p.hw, p.hd); });
  blocks.coral = ring(CORAL.x, CORAL.z, CORAL.r + .15, CORAL.r + .15, 16);
  blocks.pearls = ring(PEARLS.x, PEARLS.z, PEARLS.r + .15, PEARLS.r + .15, 16);
  blocks.tree = ring(TREE.x, TREE.z, TREE.r, TREE.r, 8);
  const east = [[SHORE.half, SHORE.z0], [SHORE.half, SHORE.z1], [STAIRS.half, STAIRS.z0], [STAIRS.half, REST.z0 - .3], [REST.half, REST.z0 - .3], [REST.half, REST.z1 + .3], [STAIRS.half, REST.z1 + .3], [STAIRS.half, STAIRS.z1], [CITY.half, CITY.z0], [CITY.half, CITY.z1]];
  return {
    map: NAGA_ID,
    walk: [...east, ...east.map(([x, z]) => [-x, z]).reverse()],
    spawn: { x: 0, z: 56, r: 1.2 },
    // 走回海边尽头就离开（edge：没有牌子）。龙王住处和须弥山同在大海，所以接须弥山的海边；接哪里由总图定
    objects: { toSumeru: { x: 0, z: 64.2, hw: SHORE.half, hd: 0.8, to: 'sumeru', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: {
      shore: { x0: -SHORE.half, x1: SHORE.half, z0: SHORE.z1, z1: SHORE.z0 },
      stairs: { x0: -STAIRS.half, x1: STAIRS.half, z0: STAIRS.z1, z1: STAIRS.z0 },
      rest: { x0: -REST.half, x1: REST.half, z0: REST.z1, z1: REST.z0 },
      hall: { x0: -hw, x1: hw, z0: back, z1: front },
    },
  };
}
