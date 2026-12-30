// 静山寺 · 须弥山的地图（#668）：从海边走三级七宝阶道，到山腰四天王天，再到山顶（忉利天的入口）。
// 依据和等级见 docs/SUTRA-WORLD.md 第 3 节。格式和 buildWorld() 一样，单位米，北是 -z，往北走就是往上走。
// 经（长阿含经卷十八）：下级阶道广六十由旬、中级四十、上级二十，这里保留 3 : 2 : 1，宽 24、16、8 米；
//   每级有鬼神守护：伽楼罗足、持鬘、喜乐；再上是四天王宫殿；山顶是三十三天宫。
// 设计（经文没有写的）：各段的长度和高度、级与级之间的平台、四座宫殿都放在同一层平台上、从四天王天到山顶的那段阶道。
// 服务器只用平面（walk、blocks）；elevation 只给画面用，走路、寻路、距离都不看高度。
import { box } from './world.js';

export const SUMERU_ID = 'sumeru';
// 由南往北一段接一段：z0（南端）→ z1（北端），half 半宽，y0 → y1 高度；stair 是阶道
export const STAGES = Object.freeze([
  { key: 'shore',  z0: 30,   z1: 14,   half: 15, y0: 0,  y1: 0 },
  { key: 'lower',  z0: 14,   z1: -10,  half: 12, y0: 0,  y1: 6,  stair: true, guard: '伽楼罗足' },
  { key: 'rest1',  z0: -10,  z1: -18,  half: 12, y0: 6,  y1: 6 },
  { key: 'middle', z0: -18,  z1: -38,  half: 8,  y0: 6,  y1: 12, stair: true, guard: '持鬘' },
  { key: 'rest2',  z0: -38,  z1: -46,  half: 8,  y0: 12, y1: 12 },
  { key: 'upper',  z0: -46,  z1: -62,  half: 4,  y0: 12, y1: 18, stair: true, guard: '喜乐' },
  { key: 'kings',  z0: -62,  z1: -106, half: 30, y0: 18, y1: 18 },
  { key: 'crest',  z0: -106, z1: -122, half: 4,  y0: 18, y1: 24, stair: true },
  { key: 'summit', z0: -122, z1: -132, half: 8,  y0: 24, y1: 24 },
].map(Object.freeze));
// 四天王的宫殿：东南西北照经文的方位（长阿含经卷二十）
export const PALACES = Object.freeze({
  east:  { x: 23,  z: -84, king: '提头赖吒' },
  south: { x: 0,   z: -73, king: '毗楼勒' },
  west:  { x: -23, z: -84, king: '毗楼婆叉' },
  north: { x: 0,   z: -95, king: '毗沙门' },
});
export const PALACE_HALF = 4;

// 画面的高度：阶道照坡度，平台是平的；超出两端就用端点的高度
export function elevation(x, z) {
  const s = STAGES.find((k) => z <= k.z0 && z >= k.z1);
  if (!s) return z > STAGES[0].z0 ? STAGES[0].y0 : STAGES.at(-1).y1;
  return s.y0 + (s.y1 - s.y0) * ((s.z0 - z) / (s.z0 - s.z1));
}

export function buildSumeru() {
  const east = STAGES.flatMap((s) => [[s.half, s.z0], [s.half, s.z1]]);
  const blocks = {};
  for (const [k, p] of Object.entries(PALACES)) blocks[`palace_${k}`] = box(p.x, p.z, PALACE_HALF, PALACE_HALF);
  return {
    map: SUMERU_ID,
    fly: true, // 可以飞（#713）
    walk: [...east, ...east.map(([x, z]) => [-x, z]).reverse()],
    spawn: { x: 0, z: 24, r: 1.5 },
    // 走到山顶尽头就到忉利天（edge：没有牌子，走进这条带子就换；和山顶一样宽，贴边走也碰得到）；从忉利天回来落在山顶，不是海边
    // 设计：往海里走到尽头就回湖山的岸边（shared/land.js 的 SPIT；经文没有写人怎样走到山脚）
    objects: {
      toTrayastrimsa: { x: 0, z: -131, hw: 8, hd: 1, to: 'trayastrimsa', edge: true },
      toNaga: { x: 14.4, z: 22, hw: 0.6, hd: 3.2, to: 'naga', edge: true }, // 东岸：三道宝路走进海里，到龙宫（放在这里是设计）
      toMountain: { x: 0, z: 29.2, hw: 15, hd: 0.8, to: 'mountain', edge: true },
    },
    arrive: { trayastrimsa: { x: 0, z: -125, r: 1 }, mountain: { x: 0, z: 24, r: 1.5 }, naga: { x: 11, z: 22, r: 1 } },
    stops: [{ key: 'summit', x: 0, z: -125 }], // 直达山顶（move{visit}，和山水寺院的七站同一条规则）：预览用，不用每次爬 2 分钟
    blocks, regions: {}, courts: 0,
    zones: Object.fromEntries(STAGES.map((s) => [s.key, { x0: -s.half, x1: s.half, z0: s.z1, z1: s.z0 }])),
  };
}
