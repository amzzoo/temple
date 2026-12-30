// 静山寺 · 五台山佛光寺的地图（#714）。寺朝西：从西边的山门往东走，一路往上，陡阶上去就是东大殿（唐大中十一年，857）。
// x 向东，北是 -z，单位米，一比一。东大殿的开间、进深、柱高照清华大学 2005–2006 年的测绘结论（营造尺 298 毫米）换算：
//   中五间各 1 丈 7 尺、梢间和进深各间 1 丈 4 尺 8 寸、标准柱高 1 丈 7 尺；佛坛、石经幢、高台照梁思成《记五台山佛光寺建筑》。
// 逐条的网址、作者、数字，哪些是「设计」，见 docs/sutra/places/foguang.md。
// 服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const FOGUANG_ID = 'foguang';
export const CHI = .298;                                                      // 营造尺
export const BAY = 17 * CHI, END = 14.8 * CHI;                                // 中五间、梢间（也是进深每一间）
export const COLUMN = 17 * CHI;                                               // 标准柱高
export const GATE = Object.freeze({ x: -53, hw: 3, hd: 8.6, door: 1.7 });      // 山门：近世重修
export const LOWER = Object.freeze({ x0: -50, x1: -13, half: 13, y: 0 });     // 第一进院
export const STEP1 = Object.freeze({ x0: -13, x1: -10.44, half: 2.6, n: 8 });
export const MID = Object.freeze({ x0: -10.44, x1: 14, half: 13, y: 1.32 });  // 第二进院
export const KILN = Object.freeze({ x0: 14.2, x1: 19, half: 14, arches: 7, step: .28, steps: 5, stepX: 12.6, y: 2.72 }); // 砖砌窑室七券，中间一券是上去的门洞
export const STAIR = Object.freeze({ x0: 19, n: 37, rise: .3, tread: .29, half: 1.6 }); // 37 级，坡度过 45 度
export const TOP = +(KILN.y + STAIR.n * STAIR.rise).toFixed(2);               // 高台的地面
export const TERRACE = Object.freeze({ x0: 30, x1: 61, z0: -26, z1: 30 });    // 高台：台沿到殿约 10 米
export const HALL = Object.freeze({ x: 42 + 2 * END, z: 0, hx: 2 * END, hz: 2.5 * BAY + END, base: .6, out: 2, steps: 4, stepHalf: 2.6 }); // 东大殿：hx、hz 是到檐柱中心
export const FLOOR = +(TOP + HALL.base).toFixed(2);                           // 殿里的地面
export const LINES = Object.freeze([-2.5 * BAY - END, -2.5 * BAY, -1.5 * BAY, -.5 * BAY, .5 * BAY, 1.5 * BAY, 2.5 * BAY, 2.5 * BAY + END]); // 八条柱缝（z）
export const ROWS = Object.freeze([-2, -1, 0, 1, 2].map((i) => HALL.x + i * END)); // 五排柱（x）：前檐、前内柱、中柱、后内柱、后檐
export const ALTAR = Object.freeze({ x0: ROWS[3] - 1.5 * END, x1: ROWS[3] + .35, hz: 2.5 * BAY + .35, h: .74 }); // 佛坛：深一间半、宽五间、高 74 厘米
export const PILLAR857 = Object.freeze({ x: 36.6, z: 0, r: .75, h: 3.24 });   // 大中十一年幢，在殿阶前的中线上
export const PILLAR877 = Object.freeze({ x: -31.5, z: 1.5, r: 1, h: 4.9 });   // 乾符四年幢，稍偏南
export const PAGODA = Object.freeze({ x: 53.5, z: 24.6, r: 2.2 });             // 祖师塔：殿南侧稍东
export const PINES = Object.freeze([-5, 5].map((z) => Object.freeze({ x: 35.4, z, r: .5 }))); // 幢两旁的松
export const BASES = Object.freeze([[-3.5, -6], [3.5, -6], [-3.5, 6], [3.5, 6]].map(([x, z]) => Object.freeze({ x, z, r: .7 }))); // 第二进院的旧柱础
export const WENSHU = Object.freeze({ x: -30, z: -24.6, hw: 16, hd: 8.8, base: .83, out: 1.6 }); // 文殊殿：金代；只看外面

export function elevation(x, z) {
  const a = Math.abs(z);
  if (x >= TERRACE.x0) {
    const front = HALL.x - HALL.hx - HALL.out, foot = front - HALL.steps * .35, side = HALL.hz + HALL.out;
    if (x >= front && a <= side) return FLOOR;
    if (x > foot && x < front && a <= HALL.stepHalf) return TOP + HALL.base * (x - foot) / (front - foot);
    return TOP;
  }
  if (x > STAIR.x0) return a <= STAIR.half ? Math.min(TOP, KILN.y + (x - STAIR.x0) / STAIR.tread * STAIR.rise) : 6.5 + (x - STAIR.x0) * .19;
  if (x >= KILN.x0) return a <= STAIR.half ? KILN.y : KILN.y + 4;
  if (x > KILN.stepX && a <= STAIR.half) return MID.y + (KILN.y - MID.y) * (x - KILN.stepX) / (KILN.x0 - KILN.stepX);
  if (x >= STEP1.x1) return MID.y;
  if (x > STEP1.x0 && a <= STEP1.half + .4) return MID.y * (x - STEP1.x0) / (STEP1.x1 - STEP1.x0);
  return x > STEP1.x0 + 1.2 ? MID.y : LOWER.y;
}

export function buildFoguang() {
  const blocks = {}, front = ROWS[0], plat = front - HALL.out, side = HALL.hz + HALL.out;
  blocks.pillar877 = ring(PILLAR877.x, PILLAR877.z, PILLAR877.r, PILLAR877.r, 8);
  BASES.forEach((b, i) => { blocks[`base${i}`] = ring(b.x, b.z, b.r, b.r, 8); });
  blocks.pillar857 = ring(PILLAR857.x, PILLAR857.z, PILLAR857.r, PILLAR857.r, 8);
  PINES.forEach((p, i) => { blocks[`pine${i}`] = ring(p.x, p.z, p.r, p.r, 8); });
  blocks.pagoda = ring(PAGODA.x, PAGODA.z, PAGODA.r, PAGODA.r, 6);
  for (const s of [-1, 1]) {
    // 台沿的矮墙；殿的台基边（只能从中间的踏道上去）；两山的厚墙；尽间的窗
    const edge = s < 0 ? -TERRACE.z0 : TERRACE.z1;
    blocks[`parapet${s}`] = box(TERRACE.x0 + .3, s * (edge + STAIR.half) / 2, .35, (edge - STAIR.half) / 2);
    blocks[`plinthFront${s}`] = box(plat - .15, s * (side + HALL.stepHalf) / 2, .2, (side - HALL.stepHalf) / 2);
    blocks[`plinthSide${s}`] = box((plat + 60) / 2, s * (side + .15), (60 - plat) / 2, .2);
    blocks[`gable${s}`] = box(HALL.x, s * HALL.hz, HALL.hx + .5, .6);
    blocks[`window${s}`] = box(front, s * (HALL.hz + 2.5 * BAY) / 2, .4, END / 2);
  }
  // 前檐的六根柱，连着门颊和开着的门扇；前内柱
  LINES.slice(1, 7).forEach((z, i) => { blocks[`door${i}`] = box(front + 1, z, 1.35, .78); blocks[`inner${i}`] = ring(ROWS[1], z, .5, .5, 8); });
  blocks.altar = box((ALTAR.x0 + ALTAR.x1) / 2, 0, (ALTAR.x1 - ALTAR.x0) / 2, ALTAR.hz);
  const k = KILN.stepX - .2, c = STAIR.half - .25, s1 = STEP1.half - .35;
  const south = [[GATE.x - 2.4, GATE.door - .2], [LOWER.x0 + .2, GATE.door - .2], [LOWER.x0 + .2, LOWER.half], [STEP1.x0 - .3, LOWER.half], [STEP1.x0 - .3, s1], [STEP1.x1 + .3, s1], [STEP1.x1 + .3, MID.half], [k, MID.half], [k, c], [TERRACE.x0 - .1, c]];
  const back = ROWS[4] - .65;
  return {
    map: FOGUANG_ID,
    walk: [...south, [TERRACE.x0 - .1, TERRACE.z1 - .5], [back, TERRACE.z1 - .5], [back, TERRACE.z0 + .5], [TERRACE.x0 - .1, TERRACE.z0 + .5], ...south.map(([x, z]) => [x, -z]).reverse()],
    spawn: { x: -41, z: 0, r: 1.2 },
    // 从山门出去就离开（edge：没有牌子）。外面接山水寺院云顶塔院西边的山路（设计）
    objects: { toMountain: { x: GATE.x - 1.6, z: 0, hw: .8, hd: 1.5, to: 'mountain', edge: true, seen: 16 } },
    stops: [{ key: 'hall', x: 33, z: -1.2 }], // 直达高台：预览用
    blocks, regions: {}, courts: 0,
    zones: {
      lower: { x0: LOWER.x0, x1: LOWER.x1, z0: -LOWER.half, z1: LOWER.half },
      middle: { x0: MID.x0, x1: MID.x1, z0: -MID.half, z1: MID.half },
      stairs: { x0: STAIR.x0, x1: TERRACE.x0, z0: -STAIR.half, z1: STAIR.half },
      terrace: { ...TERRACE },
      hall: { x0: ROWS[0], x1: ROWS[4], z0: -HALL.hz, z1: HALL.hz },
    },
  };
}
