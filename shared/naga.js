// 静山寺 · 龙宫的地图：从海边走下三道宝阶，到海底的宫城和龙王大殿。北是 -z，单位米，往北走就是往下走。
// 经（佛说海龙王经卷三〈请佛品第十〉）：「從海邊化作三寶階金銀、琉璃，下至其宮」；佛走中阶、菩萨在右阶、声闻在左阶；
//   大殿紺琉璃、紫磨黄金杂挍，七宝栏楯，殿上化立师子座，菩萨、比丘各有座，「階級殊別」；海边有思夷华树，名意乐；「到其海城，詣海龍王莊嚴大殿」。
// 设计（经文没有写）：全部尺寸和位置——各段的长度和高度、中途的平台、哪一道用哪一种宝、海城和大殿的大小、侧殿、珊瑚园、明珠庭、龙柱。逐条见 docs/sutra/places/naga.md。
// 左右照往下走（朝北）的方向算：右是东（+x），左是西（-x）。服务器只用平面和飞的高物；elevation 给画面和飞的海面上限用。
import { box, ring } from './world.js';

export const NAGA_ID = 'naga';
const all = (list) => Object.freeze(list.map(Object.freeze)), both = (list) => list.flatMap((p) => [-1, 1].map((s) => ({ ...p, x: s * p.x, side: s })));
export const SEA = -1.4;                                   // 海面
export const FLOOR = -48;                                  // 海底
export const SHORE = Object.freeze({ half: 13, z0: 65, z1: 50 }); // 海边的平台（欣乐园）
export const REST = Object.freeze({ half: 12, z0: -14, z1: -22, y: -22 }); // 半路的平台：停下来看整座海城，抬头是海面
export const STAIRS = Object.freeze({
  z0: SHORE.z1, z1: -86, half: 7.3, rail: 0.45,
  lanes: all([
    { key: 'left', x: -5.35, half: 1.95, stone: '琉璃' }, { key: 'middle', x: 0, half: 2.5, stone: '金' }, { key: 'right', x: 5.35, half: 1.95, stone: '银' },
  ]),
});
export const CITY = Object.freeze({ half: 100, z0: STAIRS.z1, z1: -306 }); // 海城：城墙里面 200 × 220
export const GATE = Object.freeze({ x: 16.2, z: -91, hw: 5.2, hd: 5.2, high: 24 }); // 城门两边的门楼（东西各一座，中间空 22 米）
// 高台：离海底 low 到 high 米；steps：哪一面有阶 [面, 半宽, 往外多远]。后面的压在前面的上面
export const DECKS = all([
  { key: 'dais', x: 0, z: -194, hw: 38, hd: 36, low: 0, high: 1.5, steps: [['s', 9, 4.5], ['e', 4, 4.5], ['w', 4, 4.5], ['n', 4, 4.5]] },
  { key: 'hall', x: 0, z: -200, hw: 30, hd: 22, low: 1.5, high: 3.3, steps: [['s', 9, 5], ['e', 3, 4.4], ['w', 3, 4.4]] },
  { key: 'sideE', x: 73, z: -194, hw: 10, hd: 14, low: 0, high: 1.2, steps: [['w', 3.5, 3.5]] },
  { key: 'sideW', x: -73, z: -194, hw: 10, hd: 14, low: 0, high: 1.2, steps: [['e', 3.5, 3.5]] },
]);
export const DAIS = DECKS[0], HALL = DECKS[1];              // 大殿下面的大台；大殿 60 × 44
const PZ = [-180.5, -188.3, -196.1, -203.9, -211.7, -219.5], PX = [5.5, 12.5, 19.8, 27.5];
export const PILLARS = all(PZ.flatMap((z, i) => PX.filter((x) => i === 0 || i === 5 || x === 27.5 || x === 12.5).flatMap((x) => [-x, x]).map((x) => ({ x, z, dragon: i === 0 && Math.abs(x) < 13, tall: i > 0 && i < 5 && Math.abs(x) === 12.5 })))); // 檐柱、殿里两行高柱
export const THRONE = Object.freeze({ x: 0, z: -213, hw: 5.2, hd: 4.4 });   // 师子座
export const ROWS = all([-190.2, -203.4].flatMap((z) => [-18.6, -8.3, 8.3, 18.6].map((x) => ({ x, z, hw: 1.4, hd: 5.8, high: Math.abs(x) > 12 })))); // 菩萨、比丘的座：两边的一排高一级
export const PLAZA = Object.freeze({ x: 0, z: -126, r: 19 }); // 大道中间的莲花场，东西各通一处景
export const AVENUE = Object.freeze({ half: 8, z0: STAIRS.z1, z1: -153.5 });
export const COLUMNS = all(both([[13.6, -99.5], [14.6, -111.4], [14.6, -140.6], [13.6, -151]].map(([x, z]) => ({ x, z })))); // 大道两边的龙柱
export const LAMPS = all(both([...[-95, -107, -145].map((z) => ({ x: 9.8, z })), { x: 18.8, z: -118 }, { x: 18.8, z: -134 }, { x: 27, z: -121.6 }, { x: 27, z: -130.4 }, { x: 50, z: -188.5 }, { x: 50, z: -199.5 }, { x: 8, z: -240 }, { x: 8, z: -254 }, { x: 20, z: -164 }])); // 明珠灯
export const BANNERS = all(both([-101, -141, -149].map((z) => ({ x: 9.8, z }))));
export const CORAL = Object.freeze({ x: -60, z: -126, r: 7, out: 15.5, small: 3.6, ring: 24 }); // 珊瑚园：中间一座大的，四边四座小的；外圈的路
export const PEARLS = Object.freeze({ x: 60, z: -126, r: 7, out: 17, n: 16, ring: 24 });         // 明珠庭：中间的大贝和宝珠，一圈圆拱的柱廊
const ARCADE = Array.from({ length: PEARLS.n }, (_, i) => { const a = (i + .5) / PEARLS.n * Math.PI * 2; return [PEARLS.x + Math.cos(a) * PEARLS.out, PEARLS.z + Math.sin(a) * PEARLS.out]; }); // 柱廊的柱
export const SIDES = all(both([{ x: 73, z: -194, hw: 10, hd: 14 }]).map((p) => ({ ...p, key: p.side > 0 ? 'sideE' : 'sideW' }))); // 两座侧殿：四面敞开，中间各供一样宝
export const SIDE_AT = all([[-7.6, -11.4], [7.6, -11.4], [-7.6, 11.4], [7.6, 11.4], [-7.6, -4], [-7.6, 4], [7.6, -4], [7.6, 4], [0, -11.4], [0, 11.4]].map(([x, z]) => ({ x, z }))); // 侧殿的柱，从殿的中心量
export const PALACES = all(both([ // 城里的宫（走不进去）；ry：正面朝哪边转
  { x: 36, z: -102, hw: 8, hd: 6, ry: -Math.PI / 2 }, { x: 62, z: -97, hw: 8, hd: 6, ry: 0 }, { x: 90, z: -104, hw: 8, hd: 6, ry: -Math.PI / 2 }, { x: 91, z: -160, hw: 8, hd: 6, ry: -Math.PI / 2 },
  { x: 58, z: -244, hw: 8, hd: 6, ry: 0 }, { x: 88, z: -262, hw: 8, hd: 6, ry: -Math.PI / 2 }, { x: 36, z: -288, hw: 8, hd: 6, ry: 0 },
]).map((p) => ({ ...p, ry: p.ry ? p.side * p.ry : 0 })));
export const KIOSK = Object.freeze({ x: 0, z: -272, r: 6.6 }); // 殿后海草园里的圆亭
export const GROVES = all(both([{ x: 17, z: -262, r: 4 }, { x: 14, z: -284, r: 3.4 }, { x: 36, z: -262, r: 3.4 }])); // 海草的石台
export const TOWERS = all([-1, 1].flatMap((s) => [[102.5, -83.5], [103.4, -160], [103.4, -233], [102.5, -308.5], [60, -82.5]].map(([x, z]) => ({ x: s * x, z })))); // 城墙上的楼（在走得到的地方外面）
export const TREE = Object.freeze({ x: -8.6, z: 52, r: 0.6 });         // 思夷华树「意乐」

const reach = ([side, half, run], d) => { // 一面的阶占的范围，和往台上走的方向
  const [ux, uz] = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[side], edge = ux ? d.hw : d.hd; return { ux, uz, half, run, edge };
};
export function elevation(x, z) {
  if (z >= STAIRS.z0) return 0;
  if (z >= REST.z0) return REST.y * (STAIRS.z0 - z) / (STAIRS.z0 - REST.z0);
  if (z >= REST.z1) return REST.y;
  if (z >= STAIRS.z1) return REST.y + (FLOOR - REST.y) * (REST.z1 - z) / (REST.z1 - STAIRS.z1);
  let h = 0;
  for (const d of DECKS) {
    const dx = x - d.x, dz = z - d.z;
    if (Math.abs(dx) <= d.hw && Math.abs(dz) <= d.hd) { h = d.high; continue; }
    for (const s of d.steps) { const { ux, uz, half, run, edge } = reach(s, d), out = dx * ux + dz * uz - edge, across = Math.abs(dx * uz) + Math.abs(dz * ux); if (out > 0 && out < run && across <= half) h = d.high - (d.high - d.low) * out / run; }
  }
  return FLOOR + h;
}

// 台边的栏楯：有阶的地方断开，阶的两边各一道
function deckBlocks(d, blocks) {
  for (const side of 'snew') {
    const s = d.steps.find((q) => q[0] === side) || [side, 0, 0], { ux, uz, half, run, edge } = reach(s, d), len = ux ? d.hd : d.hw, at = (out, across, ho, ha) => (ux ? box(d.x + ux * out, d.z + across, ho, ha) : box(d.x + across, d.z + uz * out, ha, ho));
    if (!half) { blocks[`${d.key}_${side}`] = at(edge, 0, .45, len + .45); continue; }
    for (const t of [-1, 1]) { blocks[`${d.key}_${side}${t}`] = at(edge, t * (len + .45 + half) / 2, .45, (len + .45 - half) / 2); blocks[`${d.key}_${side}step${t}`] = at(edge + run / 2, t * (half + .25), run / 2, .3); }
  }
}

// ---------- 飞 ----------
export const FLY_HIGH = FLOOR + 41; // 城里最高飞到哪里（绝对高度）：刚好过得了大殿顶，头顶离海面还有 5 米
// 大殿一层层的外形 [半宽 x, 半宽 z, 从多高起, 到多高]，从海底量起。照 public/scene3d/naga-hall.js，test/naga-scene.test.js 拿画面核对
export const TIERS = all([[36.9, 28.6, 12.2, 19.6], [26, 19.6, 17, 28.4], [16.6, 12.4, 25, 38]]);
// 海边在海面上，城在海面下：能飞多高从海边的 SKY 顺着宝阶慢慢低下来，到半路的平台以前就在海面下（起飞、进海都不断，#788）
export const SKY = 12;
export const flyTop = (x, z) => FLY_HIGH + (SKY - FLY_HIGH) * Math.min(1, Math.max(0, (z - REST.z0 - .8) / (SHORE.z1 - REST.z0 - .8)));
function solids() {
  const out = [], slab = (x, z, hx, hz, low, high) => out.push({ x, z, hx, hz, r: Math.hypot(hx, hz), low, high });
  for (const [hx, hz, low, high] of TIERS) slab(HALL.x, HALL.z, hx, hz, low - HALL.high, high - DAIS.high);
  slab(0, -221, 29, 1.6, 0, 19);
  for (const s of [-1, 1]) { slab(s * GATE.x, GATE.z, GATE.hw + .2, GATE.hd + .2, 0, GATE.high + 2); slab(s * GATE.x, GATE.z, GATE.hw + 2.3, GATE.hd + 2.3, 9, GATE.high + 2); slab(s * 61, -84.9, 40, 1.4, 0, 9.4); }
  for (const p of COLUMNS) out.push({ x: p.x, z: p.z, r: 1.7, high: 15.5 });
  for (const p of PALACES) { const turn = Math.abs(Math.sin(p.ry)) > .5; slab(p.x, p.z, turn ? 6.2 : 8.2, turn ? 8.2 : 6.2, 0, 18.2); slab(p.x, p.z, turn ? 8.6 : 10.6, turn ? 10.6 : 8.6, 6, 18.2); }
  for (const p of SIDES) slab(p.x, p.z, 12.6, 16.6, 5.7, 18.2);
  out.push({ x: KIOSK.x, z: KIOSK.z, r: KIOSK.r + 2.4, high: 18.2 }, { x: PEARLS.x, z: PEARLS.z, r: PEARLS.out + 1.6, r0: PEARLS.out - 1.6, low: 5, high: 10 }, { x: PEARLS.x, z: PEARLS.z, r: 7.2, high: 8 });
  for (const [x, z] of ARCADE) out.push({ x, z, r: .6, high: 10 });
  const spot = (list, r, high) => { for (const p of list) out.push({ x: p.x, z: p.z, r: p.r ? p.r + .2 : r, high }); }; // 高度照画面量
  spot(LAMPS, .5, 4.5); spot(BANNERS, 1.2, 9.9); spot(GROVES, 0, 14.4); spot(PILLARS, 1.45, 7.2); spot(SIDES, 2.7, 3.8);
  for (const p of COLUMNS) out.push({ x: p.x, z: p.z, r: 2.6, low: 9, high: 11 }); // 柱上的龙
  for (const s of [-1, 1]) slab(s * 60, -83.5, 3, 4, 0, 16); for (const s of [-1, 1]) slab(s * 99, -85.5, 3, 4, 0, 16); // 城墙的角楼（宽是估的）
  out.push({ x: CORAL.x, z: CORAL.z, r: CORAL.r, high: 7.3 }); for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2; out.push({ x: CORAL.x + Math.cos(a) * CORAL.out, z: CORAL.z + Math.sin(a) * CORAL.out, r: CORAL.small, high: 5 }); }
  out.push({ x: TREE.x, z: TREE.z, r: .05, high: 4 }); // 只算树干（人有 0.8 米宽，贴着树站也起飞得了），树冠穿得过去
  slab(THRONE.x, THRONE.z, THRONE.hw, THRONE.hd, 0, 7); for (const p of SIDES) for (const q of SIDE_AT) out.push({ x: p.x + q.x, z: p.z + q.z, r: .62, high: 6 });
  return out;
}

export function buildNaga() {
  const blocks = {}, spot = (key, list, r, n = 8) => list.forEach((p, i) => { blocks[key + i] = ring(p.x, p.z, r, r, n); });
  // 相邻两道之间的栏楯：上下两段，两头留出可以换道的地方
  for (const s of [-1, 1]) for (const [k, a, b] of [['upper', STAIRS.z0 + .1, REST.z0], ['lower', REST.z1 + .25, STAIRS.z1 + 2]]) blocks[`rail_${k}${s}`] = box(s * 2.95, (a + b) / 2, STAIRS.rail, (a - b) / 2);
  for (const s of [-1, 1]) { blocks[`shoreEdge${s}`] = box(s * 10.25, STAIRS.z0 + .2, 2.95, .4); blocks[`gate${s}`] = box(s * GATE.x, GATE.z, GATE.hw + .3, GATE.hd + .3); } // 海边石台临海的栏楯；门楼
  for (const d of DECKS) deckBlocks(d, blocks);
  blocks.screen = box(0, -220.6, 27.2, .7); blocks.throne = box(THRONE.x, THRONE.z, THRONE.hw, THRONE.hd);
  PILLARS.forEach((p, i) => { const r = 1.45; blocks[`pillar${i}`] = ring(p.x, p.z, r, r, 8); });
  ROWS.forEach((r, i) => { blocks[`seats${i}`] = box(r.x, r.z, r.hw, r.hd); });
  spot('column', COLUMNS, 1.75, 10); spot('lamp', LAMPS, .5); spot('banner', BANNERS, .4); GROVES.forEach((p, i) => { blocks[`grove${i}`] = ring(p.x, p.z, p.r + .2, p.r + .2, 14); });
  PALACES.forEach((p, i) => { const turn = Math.abs(Math.sin(p.ry)) > .5; blocks[`palace${i}`] = box(p.x, p.z, (turn ? p.hd : p.hw) + .3, (turn ? p.hw : p.hd) + .3); });
  SIDES.forEach((p, i) => { SIDE_AT.forEach((q, j) => { blocks[`side${i}_${j}`] = ring(p.x + q.x, p.z + q.z, .62, .62, 8); }); blocks[`treasure${i}`] = ring(p.x, p.z, 2.7, 2.7, 12); });
  blocks.coral = ring(CORAL.x, CORAL.z, CORAL.r + .25, CORAL.r + .25, 20); for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2; blocks[`coral${i}`] = ring(CORAL.x + Math.cos(a) * CORAL.out, CORAL.z + Math.sin(a) * CORAL.out, CORAL.small + .2, CORAL.small + .2, 14); }
  blocks.pearls = ring(PEARLS.x, PEARLS.z, PEARLS.r + .25, PEARLS.r + .25, 20); ARCADE.forEach(([x, z], i) => { blocks[`arcade${i}`] = ring(x, z, .6, .6, 8); });
  blocks.kiosk = ring(KIOSK.x, KIOSK.z, KIOSK.r + .25, KIOSK.r + .25, 18); blocks.tree = ring(TREE.x, TREE.z, TREE.r, TREE.r, 8);
  const east = [[SHORE.half, SHORE.z0], [SHORE.half, SHORE.z1], [STAIRS.half, STAIRS.z0], [STAIRS.half, REST.z0 - .3], [REST.half, REST.z0 - .3], [REST.half, REST.z1 + .3], [STAIRS.half, REST.z1 + .3], [STAIRS.half, STAIRS.z1], [CITY.half, CITY.z0], [CITY.half, CITY.z1]];
  const { hw, hd } = HALL;
  return {
    map: NAGA_ID,
    walk: [...east, ...east.map(([x, z]) => [-x, z]).reverse()],
    spawn: { x: 0, z: 56, r: 1.2 },
    // 飞（#713、#762）：从海边到城里都可以；范围是海边的平台、宝阶两旁，到城的两角、城墙里面
    fly: true, flyHigh: SKY, flyTop, elevation, flySolid: solids(), flyBounds: [[-CITY.half, CITY.z1], [CITY.half, CITY.z1], [CITY.half, CITY.z0], [24, REST.z0], [18, SHORE.z0], [-18, SHORE.z0], [-24, REST.z0], [-CITY.half, CITY.z0]],
    // 走回海边尽头就离开（edge：没有牌子）。龙王住处和须弥山同在大海，所以接须弥山的海边；接哪里由总图定
    objects: { toSumeru: { x: 0, z: 64.2, hw: SHORE.half, hd: 0.8, to: 'sumeru', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: {
      shore: { x0: -SHORE.half, x1: SHORE.half, z0: SHORE.z1, z1: SHORE.z0 },
      stairs: { x0: -STAIRS.half, x1: STAIRS.half, z0: STAIRS.z1, z1: STAIRS.z0 },
      rest: { x0: -REST.half, x1: REST.half, z0: REST.z1, z1: REST.z0 },
      hall: { x0: -hw, x1: hw, z0: HALL.z - hd, z1: HALL.z + hd },
    },
  };
}
