// 静山寺 · 须弥山的地图（#668、#710）：从海边走三级七宝阶道，到山腰四天王天，再穿过云层到山顶（忉利天的入口）。
// 依据和等级见 docs/SUTRA-WORLD.md 第 3 节、docs/sutra/scale.md（每处多少米）。格式和 buildWorld() 一样，单位米，北是 -z，往北走就是往上走。
// 经（长阿含经卷十八）：下级阶道广六十由旬、中级四十、上级二十，保留 3 : 2 : 1，宽 25.5、17、8.5 米；
//   每级有鬼神守护：伽楼罗足、持鬘、喜乐；再上是四天王宫殿，在山高的一半（「其四埵出高四萬二千由旬，四天大王所居宮殿」）；山顶是三十三天宫。
// 设计（经文没有写的）：各段的长度、级与级之间的平台、四座宫殿放在同一层平台上、从四天王天到山顶的那段阶道和半路的云海平台、莲池、宝幢。
//   阶道越往上越陡一点（1 : 3.6 → 1 : 2.5）：站在海边，上面每一级都看得到，不会被下面那级的边挡住。
// 走路、寻路、距离只用平面（walk、blocks），不看高度；elevation 给画面和飞（#788）用。
import { box, ring } from './world.js';

export const SUMERU_ID = 'sumeru';
// 由南往北一段接一段：z0（南端）→ z1（北端），half 半宽，y0 → y1 高度；stair 是阶道
export const STAGES = Object.freeze([
  { key: 'shore',  z0: 40,   z1: 0,    half: 24,    y0: 0,   y1: 0 },
  { key: 'lower',  z0: 0,    z1: -58,  half: 12.75, y0: 0,   y1: 16,  stair: true, guard: '伽楼罗足' },
  { key: 'rest1',  z0: -58,  z1: -72,  half: 12.75, y0: 16,  y1: 16 },
  { key: 'middle', z0: -72,  z1: -132, half: 8.5,   y0: 16,  y1: 36,  stair: true, guard: '持鬘' },
  { key: 'rest2',  z0: -132, z1: -146, half: 8.5,   y0: 36,  y1: 36 },
  { key: 'upper',  z0: -146, z1: -206, half: 4.25,  y0: 36,  y1: 60,  stair: true, guard: '喜乐' },
  { key: 'kings',  z0: -206, z1: -306, half: 60,    y0: 60,  y1: 60 },
  { key: 'crest',  z0: -306, z1: -381, half: 4.25,  y0: 60,  y1: 90,  stair: true },
  { key: 'clouds', z0: -381, z1: -397, half: 12,    y0: 90,  y1: 90 },
  { key: 'gate',   z0: -397, z1: -472, half: 4.25,  y0: 90,  y1: 120, stair: true },
  { key: 'summit', z0: -472, z1: -496, half: 10,    y0: 120, y1: 120 },
].map(Object.freeze));
// 四天王的宫殿：东南西北照经文的方位（长阿含经卷二十）；face 是天王面向哪里（设计：南面迎着上来的人，东西两面向着广场）
export const PALACES = Object.freeze({
  east:  { x: 44,  z: -256, king: '提头赖吒', face: -Math.PI / 2 },
  south: { x: 0,   z: -229, king: '毗楼勒', face: 0 },
  west:  { x: -44, z: -256, king: '毗楼婆叉', face: Math.PI / 2 },
  north: { x: 0,   z: -285, king: '毗沙门', face: 0 },
});
// 每座宫殿 22 米见方，四面开门，十字通道走得进去：aisle 通道的半宽，floor 殿里地面多高，ramp 门口的踏步有多深，dais 天王莲座的半径
export const PALACE = Object.freeze({ half: 11, aisle: 5, floor: 1.2, ramp: 3, dais: 2.6 });
export const PALACE_HALF = PALACE.half;
// 四天王天的四个莲池：「花量大小。皆如車輪。光明所照。至半由旬」（起世经卷六）；放在广场四角是设计
export const POOLS = Object.freeze([[-1, -223.5], [1, -223.5], [-1, -288.5], [1, -288.5]].map(([side, z]) => Object.freeze({ x: side * 41, z, hx: 14, hz: 9.5 })));
// 宝幢（设计）：海边阶道口、广场中间两排、山顶门前
export const BANNERS = Object.freeze([[20.6, 4], [13.5, -213], [15.5, -246], [15.5, -268], [13.5, -301], [7.6, -476]].flatMap(([x, z]) => [[-x, z], [x, z]]));

// 守护神的座：每级阶道下端的两旁，站在平台上（设计）；经（长阿含经卷十八）只写住在哪一级
export const GUARDS = Object.freeze({ lower: Object.freeze({ x: 15.7, z: 2.9 }), middle: Object.freeze({ x: 10.7, z: -69.2 }), upper: Object.freeze({ x: 6.45, z: -143.2 }) });

const inAisle = (dx, dz) => Math.min(Math.abs(dx), Math.abs(dz)) <= PALACE.aisle && Math.max(Math.abs(dx), Math.abs(dz)) <= PALACE.half;
// 画面的高度：阶道照坡度，平台是平的，宫殿里高出一层；超出两端就用端点的高度。
// 阶道两旁（走不到的花园、石壁）往外升高：飞过去、镜头转到外面时不会钻进石头里
export function elevation(x, z) {
  const s = STAGES.find((k) => z <= k.z0 && z >= k.z1);
  if (!s) return z > STAGES[0].z0 ? STAGES[0].y0 : STAGES.at(-1).y1;
  let y = s.y0 + (s.y1 - s.y0) * ((s.z0 - z) / (s.z0 - s.z1));
  if (s.key === 'kings') {
    for (const p of Object.values(PALACES)) {
      const dx = x - p.x, dz = z - p.z;
      if (inAisle(dx, dz)) y += PALACE.floor * Math.min(1, (PALACE.half - Math.max(Math.abs(dx), Math.abs(dz))) / PALACE.ramp);
    }
  } else if (s.key !== 'shore' && s.key !== 'summit') y += Math.min(36, Math.max(0, Math.abs(x) - s.half - .6) * .7);
  return y;
}

// 飞的时候地面算多高（#788）：走得到的地方就是 elevation；阶道两旁有高栏、宝树、门楼（离地 10.6 米以内），再往外是石壁。
// 照画面的山石量过（每横着 1 米升 1.4 到 2.6 米），取最陡的，宁可早一点挡住
const airGround = (x, z) => {
  const s = STAGES.find((k) => z <= k.z0 && z >= k.z1), out = s && s.key !== 'kings' && s.key !== 'summit' && !(s.key === 'shore' && z > 12) ? Math.abs(x) - s.half - .6 : 0;
  return elevation(x, z) + (out > 0 ? 11 + Math.min(60, out * 2) : 0);
};
export const FLY_HIGH = 138; // 山顶宫城前面再高 18 米
// 飞不过去的高物。守护神有多高是估的（画面另外载入），其余照画面量
const solids = () => [
  ...Object.values(PALACES).map((p) => ({ x: p.x, z: p.z, hx: 11.2, hz: 11.2, r: 15.9, high: 26.6 })), // 四面的门道也不能飞进去
  ...BANNERS.map(([x, z]) => ({ x, z, r: 1.9, high: 12.3 })),
  ...Object.values(GUARDS).flatMap((g) => [-1, 1].map((s) => ({ x: s * g.x, z: g.z, r: 2.4, high: 8 }))),
];

export function buildSumeru() {
  const east = STAGES.flatMap((s) => [[s.half, s.z0], [s.half, s.z1]]);
  const blocks = {}, { half, aisle, dais } = PALACE, inner = aisle - .8, c = (half + .2 + inner) / 2, h = (half + .2 - inner) / 2; // 门口的宝柱往通道里凸出八十公分
  for (const [k, p] of Object.entries(PALACES)) {
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { blocks[`palace_${k}_${i}`] = box(p.x + a * c, p.z + b * c, h, h); });
    blocks[`dais_${k}`] = ring(p.x, p.z, dais, dais, 8);
  }
  POOLS.forEach((p, i) => { blocks[`pool_${i}`] = box(p.x, p.z, p.hx, p.hz); });
  BANNERS.forEach(([x, z], i) => { blocks[`banner_${i}`] = box(x, z, 1.3, 1.3); });
  for (const [k, g] of Object.entries(GUARDS)) for (const side of [-1, 1]) blocks[`guard_${k}_${side}`] = box(side * g.x, g.z, 2, 2);
  return {
    map: SUMERU_ID,
    fly: true, flyHigh: FLY_HIGH, flySolid: solids(), elevation: airGround, // 可以飞（#713）
    // 飞的活动范围（#718）：凸的一圈，走得到的地方都在里面；两旁的石壁照 airGround 挡着；外面的石壁、四峰、山顶宫城、大海是远景
    flyBounds: [[34, 41], [62, -150], [62, -308], [14, -497], [-14, -497], [-62, -308], [-62, -150], [-34, 41]],
    walk: [...east, ...east.map(([x, z]) => [-x, z]).reverse()],
    spawn: { x: 0, z: 30, r: 1.5 },
    // 走到山顶尽头就到忉利天（edge：没有牌子，走进这条带子就换；和山顶一样宽，贴边走也碰得到）；从忉利天回来落在山顶，不是海边
    // 设计：往海里走到尽头就回湖山的岸边（shared/land.js 的 SPIT；经文没有写人怎样走到山脚）
    objects: {
      toTrayastrimsa: { x: 0, z: -495, hw: 10, hd: 1, to: 'trayastrimsa', edge: true },
      toNaga: { x: 23.4, z: 20, hw: 0.6, hd: 3.2, to: 'naga', edge: true }, // 东岸：三道宝路走进海里，到龙宫（放在这里是设计）
      toMountain: { x: 0, z: 39.2, hw: 24, hd: 0.8, to: 'mountain', edge: true },
    },
    arrive: { trayastrimsa: { x: 0, z: -485, r: 1 }, mountain: { x: 0, z: 30, r: 1.5 }, naga: { x: 18.5, z: 20, r: 1 } },
    stops: [{ key: 'summit', x: 0, z: -485 }], // 直达山顶（move{visit}，和山水寺院的七站同一条规则）：预览用，不用每次爬三分多钟
    blocks, regions: {}, courts: 0,
    zones: Object.fromEntries(STAGES.map((s) => [s.key, { x0: -s.half, x1: s.half, z0: s.z1, z1: s.z0 }])),
  };
}
