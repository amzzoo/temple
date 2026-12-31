// 静山寺 · 兜率天的地图（#716）。从夜摩天的最北边、最高的云上来，落在南边的莲花坡上。北是 -z，单位米。
// 照《观弥勒菩萨上生兜率天经》（T0452）。经里分两处：外面是天子的宝宫（一）；里面是牢度跋提造的宫、园渠、座、柱（二到五），放在一处讲：
//   一、天子的宝冠化成的宝宫，七重垣；二、牢度跋提的额珠在空中化成的四十九重宝宫；三、园里的八色琉璃渠，水往上涌、四门外化出四朵花；
//   四、七宝大师子座和宝帐；五、宫四角的宝柱；六、七宝台内摩尼殿上的师子床座（弥勒的座，空着）。原句见 docs/sutra/places/tushita.md。
// 设计（经文没有写）：师子座在塔心正南 108 米、紧贴园子南边（经文、窥基都是和宫、园、柱一处，没有写在哪一边、多远）、摩尼殿另立一座、彼此的方位和远近、莲花坡、台、缩成的米数、垣是圆的、渠是旋着进去的。
// 尺度照 docs/sutra/scale.md：兜率天人 10.3 米；垣高 62、厚 14 由旬 → 25.7、5.8 米；大师子座高 4 由旬 → 10.3 米；弥勒身长 16 由旬 → 16.4 米。
// 服务器只用平面（walk、blocks）；elevation 只给画面用。
import { box, ring } from './world.js';

export const TUSHITA_ID = 'tushita';
const freeze = (o) => Object.freeze(o);
export const DEVA = 10.3, MAITREYA = 16.4;
// 莲花坡：落脚的地方，高出来，一眼看得到全景
export const HILL = freeze({ x: 0, z: 230, flat: 20, foot: 90, y: 16 });
// 宝宫：外面七重垣，一重比一重高一点（设计），门都朝东南开成一直线。court 是最里面那块平地的半径，gate 是门的朝向（从东往南量），half 是能走的半宽
export const PALACE = freeze({ x: -128, z: 58, court: 27, pitch: 10.6, rings: 7, gate: Math.PI / 4, half: 4.4, y: 18, body: 15 });
export const WALL = freeze({ height: 25.7, thick: 5.8 });
// 第 i 重垣（0 是最外面）：里外两面的半径
export const wallRing = (i) => { const r = PALACE.court + (PALACE.rings - 1 - i) * PALACE.pitch; return { r0: r, r1: r + WALL.thick }; };
export const WALL_OUT = wallRing(0).r1;
// 四十九重宝宫浮在园子上面，人从底下走过去
export const TOWER = freeze({ x: 30, z: -148, tiers: 49, r: 42, y: 30, top: 136, tip: 150 });
export const GARDEN = 92;       // 园子的半径
export const BASIN = freeze({ r: 24 }); // 中间的水池：八色的水从这里往上涌
// 八色渠：从园边旋着流进中间的水池。half 半宽；gap 是渠上一圈平桥
export const CANAL = freeze({ n: 8, half: 2.2, from: 24, to: GARDEN - 4, swirl: 1.1, gap: freeze([39, 46]) });
export const FLOWERS = 58, FLOWER_POOL = 6.5; // 四门外四朵花：离塔心多远；花下面接水的圆池
export const PILLARS = 66, PILLAR_R = 4.6;    // 四角的宝柱
const swirl = (r) => CANAL.swirl * (r - CANAL.from) / (CANAL.to - CANAL.from);
// 第 k 条渠在半径 r 处的角度：让两条渠的正中间在半径 FLOWERS 处正对四方、四角
export const canalAngle = (k, r) => (k + .5) / CANAL.n * Math.PI * 2 + swirl(r) - swirl(FLOWERS);
export const around = (o, a, r) => [+(o.x + Math.cos(a) * r).toFixed(2), +(o.z + Math.sin(a) * r).toFixed(2)];
export const FLOWER_AT = freeze([0, 1, 2, 3].map((i) => freeze(around(TOWER, i * Math.PI / 2, FLOWERS))));
export const PILLAR_AT = freeze([0, 1, 2, 3].map((i) => freeze(around(TOWER, (i + .5) * Math.PI / 2, PILLARS))));
// 七宝大师子座：四角四朵莲花，四根帐柱撑着宝帐；朝南。和四十九重宫同在一条南北线上，莲花坡上来一眼看到座、后面是宫。court 是座下圆的前庭的半径，北边接上园子
export const THRONE = freeze({ x: TOWER.x, z: TOWER.z + 108, half: 7, height: DEVA, post: 12.5, tent: 27, court: 24 });
export const TENT_POSTS = freeze([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => freeze([THRONE.x + a * THRONE.post, THRONE.z + b * THRONE.post])));
// 七宝台和摩尼殿：台是缓坡，殿四面敞开，正中是师子床座（空着）
export const MANI = freeze({ x: 142, z: 2, flat: 31, foot: 57, y: 7, posts: 21, n: 12, seat: 7.2, face: Math.PI * .82 });
export const MANI_POSTS = freeze(Array.from({ length: MANI.n }, (_, i) => freeze(around(MANI, MANI.face + (i + .5) / MANI.n * Math.PI * 2, MANI.posts))));
// 地上的行树：大道两边和几处林子
const row = (x0, z0, x1, z1, n) => Array.from({ length: n }, (_, i) => freeze([+(x0 + (x1 - x0) * i / (n - 1)).toFixed(1), +(z0 + (z1 - z0) * i / (n - 1)).toFixed(1)]));
export const TREES = freeze([
  ...row(-7, 122, 2, 6, 7), ...row(31, 122, 48, 6, 7), // 大道两边：大道从莲花坡直通师子座，两行离路心一样远、越近座越开，不挡座
  ...row(62, 138, 118, 84, 4), ...row(92, 150, 140, 104, 3), ...row(88, 6, 96, -34, 3), // 东南的林子
  ...row(-64, -58, -96, -92, 3), ...row(-100, -62, -140, -78, 3), ...row(172, -72, 146, -110, 3), ...row(190, 74, 206, 34, 3),
]);
export const TRUNK = 1.7;

const ease = (t) => { const e = .2, k = 1 / (1 - e); return t <= 0 ? 0 : t >= 1 ? 1 : t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) ** 2 / (2 * e) : k * (t - e / 2); };
const mound = (o, x, z) => { const d = Math.hypot(x - o.x, z - o.z); return d >= o.foot ? 0 : o.y * ease((o.foot - d) / (o.foot - o.flat)); };
const RISE = freeze({ x: PALACE.x, z: PALACE.z, flat: PALACE.court + 1.5, foot: WALL_OUT + 5, y: PALACE.y });
export const elevation = (x, z) => Math.max(mound(HILL, x, z), mound(RISE, x, z), mound(MANI, x, z));

// 岛的边：东西约 470 米、南北约 490 米；最南边是平的一段，接回夜摩天的带子
export const EDGE_S = 249;
export const SHORE = freeze(Array.from({ length: 44 }, (_, i) => {
  const a = i / 44 * Math.PI * 2 + Math.PI / 44, w = 1 + .018 * Math.sin(a * 5 + 1) + .012 * Math.sin(a * 9 + 2), c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 2.6 + Math.abs(s) ** 2.6) ** (-1 / 2.6);
  return freeze([+(c * q * 236 * w).toFixed(1), +Math.min(EDGE_S, s * q * 246 * w).toFixed(1)]);
}));
// 飞也不出这个方框；远处的宝宫（画面，FAR_FROM 米以外）都在它外面，飞不到（#718）
export const FLY_BOUNDS = freeze({ x0: -245, x1: 245, z0: -255, z1: EDGE_S });
export const FLY_HIGH = 40; // 最高飞到离地几米：七重垣（25.7 米）和门楼上面过得去，四十九重和宝柱要绕
export const FAR_FROM = 420;
export const UP = freeze({ x: -116, z: -225.5 }); // 上化乐天的地方：西北的岛边，离落脚处最远（设计）

// 飞不过去的高物（shared/room.js 的 flySolid）：离地几米到几米，照画面量。树冠取一半枝叶在里面的那一圈，外缘可以擦过
function solids() {
  const gap = freeze({ a: PALACE.gate, hw: PALACE.half, low: 14 }), out = [];
  for (let i = 0; i < PALACE.rings; i++) out.push({ x: PALACE.x, z: PALACE.z, ...swap(wallRing(i)), high: 37, gap }); // 墙头有树，到 37 米
  out.push({ x: PALACE.x, z: PALACE.z, r0: PALACE.court - .7, r: WALL_OUT + 3.6, high: 12, gap }); // 门道两边、夹道里的墙脚
  for (let i = 0; i < PALACE.rings; i++) { const { r0, r1 } = wallRing(i), [x, z] = around(PALACE, PALACE.gate, (r0 + r1) / 2); out.push({ x, z, r: 14, low: 14, high: 45 }); } // 门楼顶上的阁
  out.push({ x: PALACE.x, z: PALACE.z, r: PALACE.body + 1.5, high: 90 });
  out.push({ x: TOWER.x, z: TOWER.z, r: TOWER.r + 5, low: 14, high: 200 }, { x: TOWER.x, z: TOWER.z, r: 7, low: 8, high: 200 }); // 宫底下挂着的珠
  for (const [x, z] of FLOWER_AT) out.push({ x, z, r: 10, high: 36 });
  for (const [x, z] of PILLAR_AT) out.push({ x, z, r: PILLAR_R + 1, high: 100 });
  out.push({ x: THRONE.x, z: THRONE.z, r: 9, high: 15 }, { x: THRONE.x, z: THRONE.z, r: 18, low: 14, high: THRONE.tent + 8 });
  out.push({ x: MANI.x, z: MANI.z, r: MANI.posts + 4, low: 12, high: 52 }, { x: MANI.x, z: MANI.z, r: MANI.seat + 1, high: 12 });
  for (const [x, z] of MANI_POSTS) out.push({ x, z, r: 1.6, high: 14 });
  for (const [x, z] of TENT_POSTS) out.push({ x, z, r: 1.3, high: 16.5 });
  out.push({ x: TOWER.x, z: TOWER.z, r: BASIN.r + .9, high: 12 }); // 池里往上涌的八色水
  for (const [x, z] of TREES) out.push({ x, z, r: TRUNK * 1.4, high: 28 }, { x, z, r: 7, low: 10, high: 28 });
  return out;
}
const swap = ({ r0, r1 }) => ({ r0, r: r1 });

export function buildTushita() {
  const blocks = {}, P = PALACE, B = FLY_BOUNDS, h = P.half, n = 30;
  // 七重垣和中间的夹道合起来是一个缺口朝门的环；门道两边是平行的墙
  const at = (r, i) => { const g = Math.asin(h / r); return around(P, P.gate + g + (Math.PI * 2 - 2 * g) * i / n, r); };
  blocks.walls = [...Array.from({ length: n + 1 }, (_, i) => at(WALL_OUT + 3.6, i)), ...Array.from({ length: n + 1 }, (_, i) => at(P.court - .7, n - i))];
  blocks.palace = ring(P.x, P.z, P.body + 1, P.body + 1, 12);
  blocks.basin = ring(TOWER.x, TOWER.z, BASIN.r + .9, BASIN.r + .9, 20);
  for (let k = 0; k < CANAL.n; k++) for (const [key, r0, r1, m] of [['in', CANAL.from - 1.5, CANAL.gap[0] + .4, 3], ['out', CANAL.gap[1] - .4, CANAL.to + 3.2, 8]]) {
    const side = (s) => Array.from({ length: m + 1 }, (_, i) => { const r = r0 + (r1 - r0) * i / m; return around(TOWER, canalAngle(k, r) + s * (CANAL.half * 1.22 + .6) / r, r); }); // 渠是斜着走的，横着量要宽一点；加上渠沿
    blocks[`canal_${key}${k}`] = [...side(-1), ...side(1).reverse()];
  }
  FLOWER_AT.forEach(([x, z], i) => { blocks[`fall${i}`] = ring(x, z, FLOWER_POOL + .6, FLOWER_POOL + .6, 10); });
  PILLAR_AT.forEach(([x, z], i) => { blocks[`pillar${i}`] = ring(x, z, PILLAR_R + .5, PILLAR_R + .5, 8); });
  blocks.throne = box(THRONE.x, THRONE.z, THRONE.half, THRONE.half);
  TENT_POSTS.forEach(([x, z], i) => { blocks[`tent${i}`] = box(x, z, .9, .9); });
  blocks.seat = ring(MANI.x, MANI.z, MANI.seat + .3, MANI.seat + .3, 10);
  MANI_POSTS.forEach(([x, z], i) => { blocks[`post${i}`] = ring(x, z, 1.55, 1.55, 6); });
  TREES.forEach(([x, z], i) => { blocks[`tree${i}`] = box(x, z, TRUNK, TRUNK); });
  const zone = (o, r) => ({ x0: o.x - r, x1: o.x + r, z0: o.z - r, z1: o.z + r });
  return {
    map: TUSHITA_ID, fly: true, flyBounds: [[B.x0, B.z0], [B.x1, B.z0], [B.x1, B.z1], [B.x0, B.z1]], flyHigh: FLY_HIGH, elevation, flySolid: solids(), // 可以飞（#713）
    walk: SHORE.map((p) => [...p]),
    spawn: { x: 0, z: 234, r: 1.5 }, arrive: { yama: { x: 0, z: 234, r: 1.5 }, nirmanarati: { x: UP.x + 4, z: UP.z + 11, r: 1.5 } },
    // 走到最南边就回夜摩天，走到西北的岛边就上化乐天（edge：没有牌子，走进这条带子就换）。yaw：从这里进来先朝师子座看，座和后面的四十九重宫在画面正中
    objects: { toYama: { x: 0, z: 245.5, hw: 10, hd: 1.5, to: 'yama', edge: true, yaw: +Math.atan2(-THRONE.x, 234 - THRONE.z).toFixed(3) }, toNirmanarati: { ...UP, hw: 8, hd: 1.5, to: 'nirmanarati', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: { hill: zone(HILL, 30), palace: zone(P, WALL_OUT), garden: zone(TOWER, GARDEN), throne: zone(THRONE, THRONE.court), mani: zone(MANI, MANI.flat) },
  };
}
