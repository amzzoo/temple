import { box, ring } from './world.js';

// 同一片山水。坐标以米计，北方为 -z。入口用于快速游览与步行导航。
export const STOPS = [
  { key: 'home',   x: 0,   z: 14, yaw: 0 },
  { key: 'pines',  x: -44, z: 13, yaw: -0.1 },
  { key: 'summit', x: -80, z: 3,  yaw: 0.58, dist: 20 },
  { key: 'grove',  x: 44,  z: 12, yaw: -0.12 },
  { key: 'stupa',  x: 88,  z: -4, yaw: 0.06, dist: 11 },
  { key: 'shore',  x: 109, z: 16, yaw: -1.49, dist: 8 },
  { key: 'tibet',  x: 147, z: 11, yaw: 0.32, dist: 12 },
];
const ramp = x => Math.max(0, Math.min(1, x));
const smooth = x => { const v = ramp(x); return v * v * (3 - 2 * v); };
// 设计：湖岸往水里伸一小段，走到尽头就到须弥山的海边（#673；经文没有写人怎样走到须弥山下）。
// 只加在原来的岸线外面；高度照现有模型那里的湖底斜坡（scripts/temple.py 的 coast），走到水边为止
export const SPIT = Object.freeze({ x: 108, half: 3, z0: 21, z1: 25.6 });
// 设计：云顶塔院西边一条石板山路，弯进松林，走到尽头是佛光寺的山门（#714；真的佛光寺在五台山，这里只是接过去）
export const TRAIL = Object.freeze({ x0: -90, x1: -105.4, half: 1.6 });
export const trailZ = (x) => 2 + 6 * smooth((-96 - x) / 8);
// 塔院西边的山坡（x < -97）：和 scripts/temple.py 的 terrain() 同一个算式，现有的模型就是这样高；重建模型时要减掉（scripts/build-land.mjs）
export function westRise(x, z) {
  const d = -x - 97; if (d <= 0) return 0;
  const wave = Math.sin(.104 * x + .023 * z) + Math.sin(.24 * z + .16 * x) * .44 + .32 * Math.sin(x * .45 + z * .36);
  return smooth(d / 22) * Math.min(1, d / 44) * (26 + wave * 9 + (25 - x) * .095);
}
// 设计：佛塔后面另一条石板山路，往北上山，走到尽头是南宋径山寺的山脚（#736；真的径山在杭州，这里只是接过去）
export const NTRAIL = Object.freeze({ z0: -28.6, z1: -42, half: 1.2 });
export const trailX = (z) => 93.6 + 3 * smooth((-32 - z) / 9);
// 佛塔后面的山坡（65 < x < 111、z < -31）：同样照 scripts/temple.py 的 terrain()，重建模型时要减掉
export function northRise(x, z) {
  const d = -z - 31; if (d <= 0 || x <= 65 || x >= 111) return 0;
  const wave = Math.sin(.104 * x + .023 * z) + Math.sin(.24 * z + .16 * x) * .44 + .32 * Math.sin(x * .45 + z * .36);
  return smooth(d / 22) * Math.min(1, d / 44) * (26 + wave * 9);
}
// 设计：藏寺前院东边一条石板路，沿坡下到湖边，走到尽头是桑耶寺的东门外（#737；真的桑耶寺在雅鲁藏布江北岸，这里只是接过去）
export const SPUR = Object.freeze({ x0: 155, x1: 162.8, z: 12.6, half: 1.2 });
// 前院东边的坡：和 scripts/temple.py 的 terrain() 里 bay 同一个算式，现有的模型就是这样低；重建模型时要加回去（scripts/build-land.mjs）
export const eastDrop = (x, z) => (x > SPUR.x0 && Math.abs(z - SPUR.z) <= SPUR.half + .2 ? 7.94 * smooth((x - 155 - Math.abs(5 * Math.sin(z * .15))) / 9) * smooth((z + 39) / 19) : 0);
// 设计：松风院南边一条小路，走出院子，石板慢慢埋进沙里，走到尽头是敦煌宕泉河的东岸（#738；真的莫高窟在河西走廊西头，这里只是接过去）。地面本来就是平的
export const SANDWAY = Object.freeze({ x: -40, half: 1.2, z0: 17, z1: 23.4 });
// 设计：菩提林北边一条小路，从两座茅屋中间往北，石板渐渐变成山石，走到尽头是嵩岳寺的山路（#763；真的嵩岳寺在河南嵩山太室山南麓，这里只是接过去）。地面本来就是平的
export const HILLWAY = Object.freeze({ x: 42.5, half: 1.2, z0: -9, z1: -17.4 });
// 设计：佛塔正南的湖岸也往水里伸一小段，走到尽头是奈良唐招提寺的南大门外（#777；鉴真渡海去的，所以从水边走。真的在日本奈良，这里只是接过去）。高度和 SPIT 同一道湖底斜坡
export const SAIL = Object.freeze({ x: 88.4, half: 2.4, z0: 21, z1: 25.6 });
// 设计：落日台。湖岸西头一道石桥通到水上的石台，台面和岸一样平；朝着落日往西走，走到台边就到极乐世界（#794；「從是西方過十萬億佛土」，这里只是接过去）
export const SUNSET = Object.freeze({ x0: 71, x1: 79, z0: 26.6, z1: 32.6, z: 29.6, bridge: Object.freeze({ x0: 71.4, x1: 74.2, z0: 21 }) });
// 设计：日出台——藏寺前院东边伸到湖上的一座石台，朝着日出的一面；走到台的尽头是东方净琉璃世界的城外（#794；经只说在东方，过十殑伽沙佛土，没有写人从寺里怎样走去）。台面和前院一样平，底下是石砌的台身
export const DAWN = Object.freeze({ x0: 155, x1: 162.6, z: 3.4, half: 2.4 });
export function elevation(x, z) {
  if (z > 23 && (Math.abs(x - SPIT.x) <= SPIT.half || Math.abs(x - SAIL.x) <= SAIL.half)) return -3 * smooth((Math.min(z, SPIT.z1) - 23) / 8);
  if (x < -14) return 8 * ramp((-x - 14) / 20) + 7 * ramp((-x - 54) / 16) + westRise(x, z);
  const hill = smooth((x - 60) / 14) * smooth((116 - x) / 14) * smooth((10 - z) / 14);
  return 4 * hill + 5 * smooth((x - 115) / 14) + northRise(x, z) - eastDrop(x, z);
}

// 山路的两边：出塔院、转弯、到尽头
const bend = [TRAIL.x0, -96, -98, -100, -102, -104, TRAIL.x1], side = (s) => bend.map((x) => [x, trailZ(x) + s * TRAIL.half]);
const climb = [-29, -32, -34, -35.5, -37, -38.5, -40, NTRAIL.z1], edge = (s) => climb.map((z) => [trailX(z) + s * NTRAIL.half, z]);
export const outline = [
  [-90,-16],[-70,-16],[-70,-3],[-54,8],[-54,-5],[-34,-5],[-34,11],
  [-14,11],[-14,-9],[14,-9],[14,10],[30,10],[30,-9],
  [HILLWAY.x - HILLWAY.half, HILLWAY.z0],[HILLWAY.x - HILLWAY.half, HILLWAY.z1],[HILLWAY.x + HILLWAY.half, HILLWAY.z1],[HILLWAY.x + HILLWAY.half, HILLWAY.z0],
  [58,-9],[58,8],
  [74,8],[74,-29],...edge(-1),...edge(1).reverse(),[102,-29],[102,8],[128,8],[128,-9],[155,-9],
  [DAWN.x0, DAWN.z - DAWN.half],[DAWN.x1, DAWN.z - DAWN.half],[DAWN.x1, DAWN.z + DAWN.half],[DAWN.x0, DAWN.z + DAWN.half],
  [SPUR.x0, SPUR.z - SPUR.half],[SPUR.x1, SPUR.z - SPUR.half],[SPUR.x1, SPUR.z + SPUR.half],[SPUR.x0, SPUR.z + SPUR.half],[155,16],
  [128,16],[115,21],
  [SPIT.x + SPIT.half, SPIT.z0],[SPIT.x + SPIT.half, SPIT.z1],[SPIT.x - SPIT.half, SPIT.z1],[SPIT.x - SPIT.half, SPIT.z0],
  [SAIL.x + SAIL.half, SAIL.z0],[SAIL.x + SAIL.half, SAIL.z1],[SAIL.x - SAIL.half, SAIL.z1],[SAIL.x - SAIL.half, SAIL.z0],
  [SUNSET.bridge.x1, SUNSET.bridge.z0],[SUNSET.bridge.x1, SUNSET.z0],[SUNSET.x1, SUNSET.z0],[SUNSET.x1, SUNSET.z1],[SUNSET.x0, SUNSET.z1],[SUNSET.x0, SUNSET.z0],[SUNSET.bridge.x0, SUNSET.z0],[SUNSET.bridge.x0, SUNSET.bridge.z0],
  [62,21],[58,17],[30,17],[30,15],[14,15],[14,16],
  [3,16],[3,22],[-3,22],[-3,16],[-14,16],[-14,15],[-34,15],[-34,17],
  [SANDWAY.x + SANDWAY.half, SANDWAY.z0],[SANDWAY.x + SANDWAY.half, SANDWAY.z1],[SANDWAY.x - SANDWAY.half, SANDWAY.z1],[SANDWAY.x - SANDWAY.half, SANDWAY.z0],
  [-54,17],[-54,12],[-70,1],[-70,5],[-90,5],
  ...side(1), ...side(-1).reverse(),
];

export const MOUNTAIN_ID = 'mountain';
export function buildMountain() {
  return {
    walk: outline, regions: {}, courts: 0, zones: {}, stops: STOPS,
    spawn: { x: 0, z: 14, r: 1.5 },   // 入寺的位置：山门内侧
    // 物件：上香、敲钟、点灯要站在 reach 米以内（从中心算）
    objects: {
      toNalanda: {x: 0, z: 14, reach: 2.7, to: 'nalanda'},
      burner:    { x: 0,  z: 3,  reach: 2.6 },   // 香炉
      bell:      { x: 9,  z: 7,  reach: 3.6 },   // 钟楼
      lampstand: { x: -5, z: -5, reach: 2.8 },   // 灯台
      toSumeru:  { x: SPIT.x, z: 25, hw: SPIT.half, hd: .6, to: 'sumeru', edge: true }, // 设计：没有牌子，走到岸的尽头就换
      toFoguang: { x: TRAIL.x1 + .6, z: trailZ(TRAIL.x1), hw: .6, hd: TRAIL.half, to: 'foguang', edge: true, seen: 13 }, // 设计：山路的尽头，没有牌子
      toMogao:   { x: SANDWAY.x, z: 22.8, hw: SANDWAY.half, hd: .6, to: 'mogao', edge: true }, // 设计：松风院南边小路的尽头，没有牌子
      toSongyue: { x: HILLWAY.x, z: HILLWAY.z1 + .6, hw: HILLWAY.half, hd: .6, to: 'songyue', edge: true }, // 设计：菩提林北边小路的尽头，没有牌子
      toJingshansong: { x: trailX(NTRAIL.z1), z: NTRAIL.z1 + .6, hw: NTRAIL.half, hd: .6, to: 'jingshansong', edge: true, seen: 13 }, // 设计：佛塔后面山路的尽头，没有牌子
      toToshodaiji: { x: SAIL.x, z: 25, hw: SAIL.half, hd: .6, to: 'toshodaiji', edge: true }, // 设计：没有牌子，走到岸的尽头就换
      toSukhavati: { x: SUNSET.x0 + .6, z: SUNSET.z, hw: .6, hd: 1.7, to: 'sukhavati', edge: true, seen: 13 }, // 设计：落日台的西边，没有牌子
      toSamye:   { x: 162.2, z: SPUR.z, hw: .6, hd: SPUR.half, to: 'samye', edge: true }, // 设计：石板路的尽头，没有牌子
      toVaidurya: { x: 162, z: DAWN.z, hw: .6, hd: DAWN.half, to: 'vaidurya', edge: true }, // 设计：日出台的尽头，没有牌子
    },
    // 从须弥山海边回来，落在岸上、面向陆地，离入口的带子 4 米多（设计）
    // 从佛光寺回来：落在山路口，面向塔院
    arrive: { sukhavati: { x: 77, z: 29.6, r: .7 }, toshodaiji: { x: SAIL.x, z: 19, r: .8 }, songyue: { x: HILLWAY.x, z: -6, r: .6 }, mogao: { x: SANDWAY.x, z: 14.6, r: .8 }, samye: { x: 152.4, z: SPUR.z, r: 1 }, sumeru: { x: SPIT.x, z: 19, r: 1 }, foguang: { x: -95.5, z: 2, r: .8 }, jingshansong: { x: 93.6, z: -32, r: .6 }, vaidurya: { x: 156.6, z: DAWN.z, r: .8 } },
    // 走不进去的地方（已经含人物半径的余量）
    blocks: {
      garden: box(-36, 2, 1.28, 3.27),
      pineTower: ring(-50, 3, 2, 2, 8),
      summitTower: ring(-80, -7, 3.4, 3.4, 10),
      bodhi: ring(41, -2, 2.5, 2.5, 10),
      hutW: box(34, 3, 2.7, 2.7), hutE: box(54, 0, 2.7, 2.7),
      stupa: ring(88, -19, 7.4, 7.4, 16),
      toranaL: box(86.1, -10.7, .64, .64), toranaR: box(89.9, -10.7, .64, .64),
      chortenW: box(134, 0, 1.9, 1.9), chortenE: box(148, 0, 1.9, 1.9),
      wheels: box(130, 2, .9, 5.4),
      burner:    box(0, 3, 0.9, 0.9),
      bell:      box(9, 7, 2.2, 2.2),
      lampstand: box(-5, -5, 1.7, 0.7),
      pagoda:    ring(-9, 3, 1.8, 1.8, 8),       // 石塔
      pool:      ring(-8, 11, 2.6, 1.8, 10),     // 水池
      gateL:     box(-2.5, 16.4, 0.4, 0.4),      // 山门柱
      gateR:     box(2.5, 16.4, 0.4, 0.4),
      lanternL1: box(-2.4, 12.5, 0.35, 0.35),    // 石板路两旁的石灯笼
      lanternR1: box(2.4, 12.5, 0.35, 0.35),
      lanternL2: box(-2.4, 8.5, 0.35, 0.35),
      lanternR2: box(2.4, 8.5, 0.35, 0.35),
    },
  };
}
