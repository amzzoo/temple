// 静山寺 · 夜摩天的地图（#706、#710 照 docs/sutra/scale.md 放大）。从忉利天由天众接上来，落在南边最低的云上，往北走、慢慢升高。北是 -z，单位米。
// 《正法念处经》观天品：夜摩天三十二地是并列的地方，不是一座城。这里只取三处，各成一片云，每片只放那一处经文写的东西：
//   云处游行地（卷三十七）、一切观察山峰和爱见池（卷四十）、山树具足地（卷四十的二妙山、常影林、無影林，卷四十一的伽那山，卷四十七的佛塔）。原句见 docs/sutra/places/yama.md。
// 大小：这一层的天人 8.2 米；山峰、角峰五百由旬 → 52 米，佛塔广十由旬 → 14 米（经里差五十倍，照立方根压过还差将近四倍），塔比山矮得多。
// 设计（经文没有写）：三处的先后和远近、连接它们的云路、高低、池和树的位置。
// 服务器只用平面（walk、blocks）；elevation 只给画面用。
import { ring } from './world.js';

export const YAMA_ID = 'yama';
export const DEVA = 8.2; // 天人的身高
const freeze = (o) => Object.freeze(o);
// 三片云。x、z 是中心，rx、rz 是能走到的半径，y 是地面的高度
export const LANDS = freeze({
  roam:  freeze({ x: 0,   z: 132,  rx: 80, rz: 50, y: 0,  name: '云处游行地' }),
  peak:  freeze({ x: -34, z: -12,  rx: 64, rz: 62, y: 14, name: '一切观察山峰' }),
  stupa: freeze({ x: 24,  z: -160, rx: 66, rz: 52, y: 28, name: '山树具足地' }),
});
// 云路（设计）：[南端 x, 南端 z, 北端 x, 北端 z]，half 半宽
export const ROADS = freeze([freeze([10, 88, 10, 28]), freeze([10, -50, 22, -116])]);
export const ROAD_HALF = 8;
const RAMPS = [[92, 46, 0, 14], [-58, -110, 14, 28]]; // 从 z0 升到 z1
export const EDGE_S = LANDS.roam.z + LANDS.roam.rz;
// 最北边上兜率天：带子在这里，从兜率天回来落在 land
export const NORTH = freeze({ x: 24, z: -209.5, hw: 10, hd: 1, land: freeze({ x: 24, z: -199 }) });

const list = (key, rows) => rows.map(([x, z, rx, rz], i) => freeze({ key: key + i, x, z, rx, rz }));
export const PONDS = freeze([
  ...list('pondRoam', [[-40, 128, 20, 13], [36, 112, 13, 9], [28, 160, 11, 7], [-34, 160, 10, 6]]), // 云处游行地：「多有百千妙蓮花池」
  ...list('pondShade', [[-24, -146, 6.5, 5], [-7, -132, 5.5, 4.4], [-28, -168, 5.5, 5], [-11, -184, 6.5, 5], [6, -199, 5, 3.8]]), // 常影林：「彼常影林有五大池」
]);
// 挡路的树干 [x, z, 树干半径]：1.6 是三十米的大树，1.3 二十二米，1 十五米，0.6 八米的花树。
// 戏乐林（云处游行地的东边；落脚处前面两棵大树）、池边、常影林（山树具足地的西边）、無影林（东边）
export const GROVES = freeze(Object.fromEntries(Object.entries({
  play: [[-17, 147, 1.6], [21, 145, 1.6], [52, 130, 1.6], [62, 121, 1], [57, 143, 1.3], [70, 136, 1], [45, 147, .6], [64, 154, 1.3], [48, 163, 1], [-62, 146, 1.6], [-66, 118, 1.3], [-14, 122, .6], [-13, 105, .6], [27, 128, .6], [44, 126, .6], [-48, 147, .6], [-30, 146, .6], [-44, 104, 1]],
  pool: [[23, 6, 1], [22, -30, 1.3], [-70, 34, 1.3], [-88, -30, 1.6], [-30, 42, .6], [-60, -58, 1], [-78, 14, .6], [-6, 38, .6]],
  shade: [[-34, -159, 1.6], [-15, -160, 1.3], [-14, -145, 1.6], [-33, -134, 1.3], [-19, -122, 1], [3, -122, 1.3], [-17, -173, 1.6], [-30, -181, 1], [-20, -197, 1.3], [1, -186, 1.3], [-3, -146, 1], [2, -174, .6], [6, -132, .6]],
  clear: [[50, -139, 1.3], [63, -128, 1], [66, -144, 1.6], [79, -148, 1], [56, -159, 1.3], [72, -164, 1.6], [60, -173, 1], [80, -174, 1.3], [66, -186, 1.3], [49, -190, 1.6], [55, -204, 1], [44, -176, .6], [42, -132, .6]],
}).map(([k, v]) => [k, freeze(v.map(freeze))])));
// 主线（设计）：从落脚处到最北边的一条镶边的路，中心在 pathX(z)；到了山树具足地，横着一条通常影林、無影林
const LINE = [[182, 0], [146, 0], [90, 10], [28, 10], [4, 15], [-30, 15], [-54, 11], [-116, 22], [-140, 24], [-213, 24]];
export const PATH = freeze({ line: freeze(LINE.map(freeze)), half: 3.2, cross: freeze({ z: -152, x0: -38, x1: 75, half: 2.4 }) });
export function pathX(z) { for (let i = 1; i < LINE.length; i++) { const [a, p] = LINE[i - 1], [b, q] = LINE[i]; if (z >= b) { const t = Math.max(0, Math.min(1, (a - z) / (a - b))); return p + (q - p) * t * t * (3 - 2 * t); } } return LINE.at(-1)[1]; }
// 主线两边成对的东西（设计）：圆拱的宝门、宝幢、莲花座上的宝珠。[z]，每一样离路中心 off 米，r 是挡路的半径
const pairs = (off, zs) => freeze(zs.flatMap((z) => [-1, 1].map((s) => freeze([+(pathX(z) + s * off).toFixed(2), z]))));
export const GATES = freeze([88, -44, -114, -204].map((z) => freeze([+pathX(z).toFixed(2), z]))), GATE = freeze({ half: 5.6, r: 1.1 });
export const MASTS = freeze([...pairs(10, [128]), ...pairs(6.3, [70, 26, -72, -132, -186])]), MAST_R = .9;
export const STANDS = freeze([...pairs(5.6, [108, 49, 2, -95]), freeze([-22, -152 + 6]), freeze([74, -156])]), STAND_R = 1.2;
// 爱见池围着山峰；角峰立在池中
export const PEAK = freeze({ x: -34, z: -12, r: 25, height: 52 });
export const POOL = freeze({ x: -34, z: -12, r: 40 });
export const HORN = freeze({ x: -2, z: -16, r: 4.6, height: 52 }); // 经：山高五百由旬，角峰也是五百由旬
// 迦那迦牟尼佛塔：里面走得进去，门朝南；壁上是五道生死的画面
export const STUPA = freeze({ x: 24, z: -164, room: 6.1, wall: 0.9, door: 2.2, posts: 9, post: 0.5, height: 19.6 });
export const POSTS = freeze(Array.from({ length: 14 }, (_, i) => { const a = Math.PI / 2 + (i + .5) / 14 * Math.PI * 2; return freeze([STUPA.x + Math.cos(a) * STUPA.posts, STUPA.z + Math.sin(a) * STUPA.posts]); }));
// 飞的范围（#718）：二妙山、伽那山、四大山都在外面，只看得到
export const FLY_BOUNDS = freeze([[-104, 190], [100, 190], [100, 84], [87, 50], [87, -90], [100, -112], [100, -218], [-48, -218], [-48, -122], [-104, -60]].map(freeze));

// 飞到多高（绝对高度：最高的一片云再往上 32 米）、碰得到的高物（离地几米到几米，照画面量）：山峰、角峰绕过去，佛塔、宝门、树从上面过
export const FLY_HIGH = 60;
const TREE = { 1.6: [7, 9.5, 29], 1.3: [5.5, 7.5, 24], 1: [4.5, 6, 18], .6: [2.4, 3.6, 9.5] }; // 照树干的半径分四种：树冠的半径（取一半枝叶在里面的那一圈，外缘可以擦过）、从多高起、多高
const EDGE_PEAKS = [[-104, 100, 22, 40], [-108, 158, 24, 46], [-62, 74, 15, 30], [104, 104, 23, 44], [112, 158, 25, 48], [58, 70, 14, 27]]; // 云边的六座石峰（画面 yama-scene.js 的 PEAKS，走不到，飞得到）
export const SOLIDS = freeze([{ x: PEAK.x, z: PEAK.z, r: PEAK.r, high: PEAK.height }, { x: HORN.x, z: HORN.z, r: HORN.r + 4, high: HORN.height },
  ...EDGE_PEAKS.map(([x, z, r, high]) => ({ x, z, r, high })), ...Object.values(GROVES).flat().flatMap(([x, z, r]) => { const [wide, low, high] = TREE[r]; return [{ x, z, r, high }, { x, z, r: wide, low, high }]; }),
  ...GATES.flatMap(([x, z]) => [{ x, z, hx: GATE.half + GATE.r, hz: GATE.r, r: GATE.half + GATE.r * 2, low: 7, high: 15.6 }, ...[-1, 1].map((s) => ({ x: x + s * GATE.half, z, r: GATE.r, high: 15.6 }))]),
  ...MASTS.map(([x, z]) => ({ x, z, r: MAST_R, high: 13 })), ...STANDS.map(([x, z]) => ({ x, z, r: STAND_R, high: 3.6 })),
   ...[[10.4, 4.4, 7], [6.9, 0, 14.2], [2, 0, STUPA.height]].map(([r, low, high]) => ({ x: STUPA.x, z: STUPA.z, r, low: Math.max(low, 4.4), high }))].map(freeze));

// 坡的两头收圆，中间匀着走
const ease = (t) => { const e = .2, k = 1 / (1 - e); return t <= 0 ? 0 : t >= 1 ? 1 : t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) ** 2 / (2 * e) : k * (t - e / 2); };
export function elevation(x, z) {
  let y = 0;
  for (const [z0, z1, y0, y1] of RAMPS) if (z < z0) y = y0 + (y1 - y0) * ease((z0 - z) / (z0 - z1));
  return y;
}

// 椭圆上从角 a 到角 b 的一段（角度从东往南量，单位是度）
const arc = (l, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [+(l.x + Math.cos(t) * l.rx).toFixed(2), +(l.z + Math.sin(t) * l.rz).toFixed(2)]; });
const deg = Math.PI / 180, { roam, peak, stupa } = LANDS;
// 直线 x = v 碰到这片云边缘的角；side：-1 北边、1 南边
const meet = (l, v, side) => side * Math.acos((v - l.x) / l.rx) / deg;

export function buildYama() {
  const [, , r1x] = ROADS[0], [ax, , bx] = ROADS[1], h = ROAD_HALF, blocks = {};
  const east = [...arc(roam, 90, meet(roam, r1x + h, -1), 12), ...arc(peak, meet(peak, r1x + h, 1), meet(peak, ax + h, -1), 4), ...arc(stupa, meet(stupa, bx + h, 1), -90, 12)];
  const west = [...arc(stupa, -90, -360 + meet(stupa, bx - h, 1), 12), ...arc(peak, meet(peak, ax - h, -1), -360 + meet(peak, r1x - h, 1), 20), ...arc(roam, meet(roam, r1x - h, -1), -270, 12)];
  for (const p of PONDS) blocks[p.key] = ring(p.x, p.z, p.rx, p.rz, 18);
  for (const [k, spots] of Object.entries(GROVES)) spots.forEach(([x, z, r], i) => { blocks[`tree_${k}${i}`] = ring(x, z, r, r, 10); });
  GATES.forEach(([x, z], i) => { for (const s of [0, 1]) blocks[`gate${i}_${s}`] = ring(x + (s * 2 - 1) * GATE.half, z, GATE.r, GATE.r, 8); });
  MASTS.forEach(([x, z], i) => { blocks[`mast${i}`] = ring(x, z, MAST_R, MAST_R, 8); });
  STANDS.forEach(([x, z], i) => { blocks[`stand${i}`] = ring(x, z, STAND_R, STAND_R, 8); });
  blocks.pool = ring(POOL.x, POOL.z, POOL.r, POOL.r, 36); // 山峰和角峰都在池里面
  // 塔壁：一个缺口朝南的环
  const s = STUPA, out = s.room + s.wall, a = Math.asin(s.door / out), b = Math.asin(s.door / s.room), n = 31, wall = []; // 单数：正北不落在顶点上，墙只有 0.9 米厚，从顶点穿过去查不出来
  const at = (r, g, i) => { const t = Math.PI / 2 + g + (2 * Math.PI - 2 * g) * i / n; return [+(s.x + Math.cos(t) * r).toFixed(2), +(s.z + Math.sin(t) * r).toFixed(2)]; };
  for (let i = 0; i <= n; i++) wall.push(at(out + .08, a, i));
  for (let i = n; i >= 0; i--) wall.push(at(s.room, b, i));
  blocks.stupaWall = wall;
  POSTS.forEach(([x, z], i) => { blocks[`post${i}`] = ring(x, z, s.post, s.post, 6); });
  return {
    map: YAMA_ID,
    fly: true, flyBounds: FLY_BOUNDS.map((p) => [...p]), flyHigh: FLY_HIGH, elevation, flySolid: SOLIDS.map((o) => ({ ...o })), // 可以飞（#713）
    walk: [...east, ...west.slice(1, -1)],
    spawn: { x: 0, z: 167, r: 1.5 },
    // 走到最南边的云边就回忉利天，走到最北边就上兜率天（edge：没有牌子，走进这条带子就换）
    arrive: { tushita: { ...NORTH.land, r: 1.5 } },
    objects: { toTushita: { x: NORTH.x, z: NORTH.z, hw: NORTH.hw, hd: NORTH.hd, to: 'tushita', edge: true }, toTrayastrimsa: { x: 0, z: EDGE_S - 1.5, hw: 10, hd: 1, to: 'trayastrimsa', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: Object.fromEntries(Object.entries(LANDS).map(([k, l]) => [k, { x0: l.x - l.rx, x1: l.x + l.rx, z0: l.z - l.rz, z1: l.z + l.rz }])),
  };
}
