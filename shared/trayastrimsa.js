// 静山寺 · 忉利天（三十三天）的地图（#672）。从须弥山顶（shared/sumeru.js）走进来；北是 -z，单位米。
// 布局整份照《长阿含经》卷二十〈忉利天品〉，不和《俱舍论》卷十一混用（两部的善法堂、宝树方位不同，见 docs/SUTRA-WORLD.md）：
//   善法堂在善见城内，堂北是帝释宫；四园：东麤涩、南画乐、西杂、北大喜，每园两座石垛；
//   难陀池在麤涩、画乐两园之间（东南）；昼度树在杂、大喜两园之间（西北）；处处有阶道相通。
// 设计（经文没有写）：缩成的米数、城墙只画一重、伊罗钵龙宫放在东北、从南边走进来。
// 下来的三道宝阶（摩诃摩耶经卷上）：中金、右琉璃、左玛瑙；朝东下去照《大唐西域记》卷四「南北列，東面下」。
//   左右以往下走（朝东）的方向算：右是南、左是北，这一点是设计。
// 服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const TRAYA_ID = 'trayastrimsa';
export const GROUND_HALF = 84;
export const CITY = Object.freeze({ half: 40, gate: 4, wall: 0.8 });   // 善见城：四面各一门，门洞半宽 4
export const HALL = Object.freeze({ x: 0, z: 0, half: 11, pillar: 1.2 }); // 善法堂：中柱，柱下帝释座
export const PALACE = Object.freeze({ x: 0, z: -27, hw: 9, hd: 6 });   // 帝释宫
export const GARDENS = Object.freeze({
  east:  { x: 64,  z: 0,   name: '麤涩园', stones: ['贤', '善贤'] },
  south: { x: 0,   z: 64,  name: '画乐园', stones: ['昼', '善昼'] },
  west:  { x: -64, z: 0,   name: '杂园',   stones: ['善见', '顺善见'] },
  north: { x: 0,   z: -64, name: '大喜园', stones: ['喜', '大喜'] },
});
export const GARDEN_HALF = 14, STONE_OFF = 7, STONE_R = 1.8;
export const POOL = Object.freeze({ x: 62, z: 62, half: 9 });          // 难陀池
export const TREE = Object.freeze({ x: -62, z: -62, r: 2 });           // 昼度树的树干
export const NAGA = Object.freeze({ x: 62, z: -62, half: 8 });         // 伊罗钵龙宫
// 三道宝阶：从东边往下，南北并列
export const STAIRS = Object.freeze({
  x0: GROUND_HALF, x1: GROUND_HALF + 24, drop: 8, half: 2.2,
  lanes: Object.freeze([
    { key: 'left', z: 21, stone: '玛瑙' }, { key: 'middle', z: 27, stone: '阎浮檀金' }, { key: 'right', z: 33, stone: '琉璃' },
  ].map(Object.freeze)),
});

export function elevation(x) {
  const { x0, x1, drop } = STAIRS;
  return x <= x0 ? 0 : -drop * Math.min(1, (x - x0) / (x1 - x0));
}

export function buildTrayastrimsa() {
  const blocks = {}, G = GROUND_HALF, { half: C, gate, wall } = CITY, mid = (C + gate) / 2, len = (C - gate) / 2;
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    blocks[`wallX${s}${e}`] = box(e * mid, s * C, len, wall);
    blocks[`wallZ${s}${e}`] = box(s * C, e * mid, wall, len);
    blocks[`hallPost${s}${e}`] = box(s * HALL.half, e * HALL.half, 0.6, 0.6);
  }
  blocks.hallPillar = ring(HALL.x, HALL.z, HALL.pillar, HALL.pillar, 12);
  blocks.palace = box(PALACE.x, PALACE.z, PALACE.hw, PALACE.hd);
  for (const [k, g] of Object.entries(GARDENS)) for (const s of [-1, 1]) {
    // 两座石垛分在路的两旁：东西两园南北分开，南北两园东西分开
    const [x, z] = g.x ? [g.x, s * STONE_OFF] : [s * STONE_OFF, g.z];
    blocks[`stone_${k}${s < 0 ? 0 : 1}`] = ring(x, z, STONE_R, STONE_R, 10);
  }
  blocks.pool = box(POOL.x, POOL.z, POOL.half, POOL.half);
  blocks.tree = ring(TREE.x, TREE.z, TREE.r, TREE.r, 12);
  blocks.naga = box(NAGA.x, NAGA.z, NAGA.half, NAGA.half);
  const { x0, x1, half, lanes } = STAIRS, za = lanes[0].z - half, zb = lanes[2].z + half;
  // 相邻两道之间的栏杆
  for (let i = 0; i < 2; i++) {
    const a = lanes[i].z + half, b = lanes[i + 1].z - half;
    blocks[`rail${i}`] = box((x0 + x1 - 3) / 2, (a + b) / 2, (x1 - x0 - 3) / 2, (b - a) / 2);
  }
  return {
    map: TRAYA_ID,
    fly: true, // 可以飞（#713）
    walk: [[-G, -G], [G, -G], [G, za], [x1, za], [x1, zb], [G, zb], [G, G], [-G, G]],
    spawn: { x: 0, z: 76, r: 1.5 },
    // 走到南边尽头就回须弥山顶；北边尽头有云路升上去，到夜摩天（edge：没有牌子，走进这条带子就换）
    // 设计：经文没有写从忉利天走上去的路。夜摩天在虚空中（俱舍十一），所以接在云上
    objects: { toSumeru: { x: 0, z: 83, hw: 8, hd: 1, to: 'sumeru', edge: true }, toYama: { x: 0, z: -83, hw: 8, hd: 1, to: 'yama', edge: true } },
    arrive: { yama: { x: 0, z: -77, r: 1 } },
    stops: [{ key: 'north', x: 0, z: -77 }], // 直达北边：预览用（同须弥山的 summit）
    blocks, regions: {}, courts: 0,
    zones: {
      city: { x0: -C, x1: C, z0: -C, z1: C },
      hall: { x0: -HALL.half, x1: HALL.half, z0: -HALL.half, z1: HALL.half },
      ...Object.fromEntries(Object.entries(GARDENS).map(([k, g]) => [`garden_${k}`, { x0: g.x - GARDEN_HALF, x1: g.x + GARDEN_HALF, z0: g.z - GARDEN_HALF, z1: g.z + GARDEN_HALF }])),
      stairs: { x0, x1, z0: za, z1: zb },
    },
  };
}
