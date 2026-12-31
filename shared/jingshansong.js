// 静山寺 · 南宋径山寺（1201 年重建以后，#736）的地图。寺朝南：从南边山脚两条石阶路往北走上去。x 向东，北是 -z，单位米。
// 依据、哪些是推和设计，见 docs/sutra/places/jingshan-song.md。僧堂照《大宋名蓝图》径山寺僧堂图上写的尺寸（1 尺取 0.31 米）：
//   柱间、柱径、单、函柜、窗、每人的位置都是原来的大小，只少了几间（内堂 9 间减成 5 间、梁行 4 间减成 3 间；外堂 11 间减成 7 间）。
// 服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const JINGSHANSONG_ID = 'jingshansong';
const F = Object.freeze;
export const CHI = .31;
// ---- 双径：山脚的空地分成两条，绕过长满杉和竹的小丘，在山门前合起来。每一级石阶都是东西向的，高低只看 z ----
export const FOOT = F({ y: -5.5, x: 9, z0: 59.5, z1: 66 });
export const PATHS = F({ z0: 46, z1: 59.5, half: 1.4, n: 34 });
export const pathX = (z, side) => { const s = Math.max(0, Math.min(1, (PATHS.z1 - z) / (PATHS.z1 - PATHS.z0))); return side * (3.1 + (side < 0 ? 8.6 : 9.8) * Math.sin(Math.PI * s) ** .8 * (1 + .16 * side * Math.sin(2 * Math.PI * s))); };
export const PLAZA = F({ x: 18.6, z0: 39.4, z1: 46, y: 0 });
// ---- 五凤楼：九间，中三间是门道 ----
export const GATE = F({ z: 31.5, bays: F([3.4, 3.8, 4.2, 4.4, 4.8, 4.4, 4.2, 3.8, 3.4]), deep: F([3.2, 3.6, 3.2]), y: 1, out: 1.3, half: 6.5, step: 1.6 });
export const WINGS = F({ x: 23.6, z: 33, half: 3.4, que: 43.4, queHalf: 2.7 });                     // 两旁的垛楼、往南伸的阙
export const COURT = F({ x: 22, z0: -20, z1: 25.2, y: 1 });
// ---- 长廊：东西各一条，每间 4 米。open：朝院子不设栏的间 ----
export const CORRIDOR = F({ x: 24, half: 1.75, col: 22.4, wall: 25.9, z0: -22, z1: 26, bay: 4, y: 1.15 });
export const DOOR_W = F({ z: -12, half: 1.6 }), DOOR_E = F({ z: 12, half: 1.6 });                   // 长廊后墙的门：西边去僧堂，东边去钟楼
// ---- 普光明殿：七间，重檐；台三面可以走 ----
export const HALL = F({ x: 0, z: -10, bays: F([3.5, 4.2, 4.6, 5, 4.6, 4.2, 3.5]), deep: F([3.4, 5, 5, 3.4]), y: 3, px: 17.5, z0: -20.5, z1: .5 });
export const YUETAI = F({ x: 9, z1: 6.5, run: 4, half: 3.2 });
export const SIDE = F({ x0: 17.5, x1: 22.2, z0: -25, z1: -20 });                                    // 殿两旁上到后院的石阶
export const REAR = F({ x: 28, z0: -36, z1: -25, y: 3 });
export const DHARMA = F({ x: 0, z: -46, bays: F([3.2, 3.8, 4.2, 4.6, 4.2, 3.8, 3.2]), deep: F([3.6, 4.4, 3.6]), y: 4.2, px: 15.2, z1: -38, run: 2, half: 3.2 }); // 法堂，上层是方丈
export const BELL = F({ x: 37, z: 12, half: 4.4, y: 1, x0: 27.4, x1: 46.6, z0: 2.4, z1: 21.6 });     // 钟楼，在它自己的院里
export const NE = F({ x0: 28, x1: 46.6, z0: -46.4, z1: -33.2 });                                    // 东北：井和龙王殿
export const KITCHEN = F({ x: 37, z: -27.6, hw: 8, hd: 3.9 });                                      // 香积厨
export const WELL = F({ x: 33.4, z: -41.6, r: .95 });
// 龙王殿：「开拓旧址，首于东偏为龙王殿，以严香火之奉」；大小、三间两进、朝南、殿前的香炉都是设计。y 是殿里的地面
export const LONGWANG = F({ x: 42.2, z: -43.2, bays: F([1.9, 2.5, 1.9]), deep: F([2.2, 2.2]), y: 3.5, out: .8, half: 1.66, run: .8, burner: F({ x: 42.2, z: -37.6, r: .62 }) });
export const LAMPS = F([[-5, 13.4], [5, 13.4], [-11.6, 42.6], [11.6, 42.6]].map(([x, z]) => F({ x, z, r: .42 })));
export const BURNER = F({ x: 0, z: 13.4, r: .75 });
export const CEDARS = F([[-13.6, 15.6, 1], [13.2, 17.4, 1.08], [-14.8, 5.4, .86], [14.9, 6.2, .92], [44, 5, .9], [-23.6, -33.2, .95], [24.6, -30.6, .85], [7.2, 63.6, 1.1], [-7.4, 62.4, .95]].map(([x, z, s]) => F({ x, z, s, r: .8 * s })));

// ---- 僧堂（海会堂）：朝东。y 是堂里的地面，z 是中轴 ----
const Y = 1.3, Z = -12, BAY = 20.6 * CHI, DEEP = 24.6 * CHI, EAST = -39.2, HALF = 2.5 * BAY;
export const SEAT = 2.5 * CHI;                                                                      // 一人的位置，也是一扇窗
export const DAN = F({ deep: 7 * CHI, rim: 1 * CHI, h: 1.6 * CHI });                                // 单：深 7 尺，前缘 1 尺，足高 1 尺 6 寸
export const BOX = F({ w: 2.02 * CHI, d: 2.63 * CHI, h: 2.2 * CHI });                               // 函柜
export const SENG = F({ y: Y, z: Z, half: HALF, bay: BAY, deep: DEEP, col: 1.4 * CHI / 2, rows: F([3, 2, 1, 0].map((i) => EAST - i * DEEP)), lines: F([-2.5, -1.5, -.5, .5, 1.5, 2.5].map((i) => Z + i * BAY)), window: 6.25 * CHI });
export const OUTER = F({ x0: -34.7, x1: -29.2, bays: 7, bay: 2 * HALF / 7, dan: 3 * CHI });          // 外堂；外单深 3 尺
export const LINK = F({ half: 2.4 });                                                                // 明楼（中间）
export const SAINT = F({ x: -48.7, z: Z, half: 1.1 }), HEARTH = F({ x: -54.4, z: Z, r: 1.12 });      // 圣僧的位置（空着）；背后的圆围炉
const wallIn = .18, seats = 10;
export const DANS = F([-1, 1].flatMap((s) => {
  const [w, a, b, e] = SENG.rows, z = (d) => Z + s * d, n = 3.3, far = n + seats * SEAT, row = (x0, x1, face) => F({ x0, x1, z0: Math.min(z(n), z(far)), z1: Math.max(z(n), z(far)), face, seats, wall: x0 < w + 1 || x1 > e - 1 });
  const back = HALF - wallIn, front = back - DAN.deep, len = 29 * SEAT, mid = (w + e) / 2;
  return [row(w + wallIn, w + wallIn + DAN.deep, 'e'), row(a - DAN.deep, a, 'w'), row(a, a + DAN.deep, 'e'), row(b - DAN.deep, b, 'w'), row(b, b + DAN.deep, 'e'), row(e - wallIn - DAN.deep, e - wallIn, 'w'),
    F({ x0: mid - len / 2, x1: mid + len / 2, z0: Math.min(z(front), z(back)), z1: Math.max(z(front), z(back)), face: s < 0 ? 's' : 'n', seats: 29, wall: true })];
}));
export const PLACES = DANS.reduce((n, d) => n + d.seats, 0);                                         // 内堂坐得下几位

const ramp = (v) => Math.max(0, Math.min(1, v));
export function elevation(x, z) {
  const a = Math.abs(x), c = CORRIDOR;
  if (z > PLAZA.z1 - .01) return FOOT.y * ramp((z - PATHS.z0) / (PATHS.z1 - PATHS.z0));
  if (z > COURT.z1) return a < GATE.half + .4 ? GATE.y * ramp((PLAZA.z0 - z) / GATE.step) : z > PLAZA.z0 - GATE.step ? 0 : GATE.y;
  if (x < -c.wall && z < 5 && z > (x > -29.1 ? -21 : -29)) return x > -29.1 ? c.y + (Y - c.y) * ramp((-c.wall - x) / 3) : Y;
  if (a > COURT.x + .1 && a <= c.wall && z > c.z0) return c.y;
  if (a > c.wall && z > -21) return COURT.y;
  if (a <= HALL.px && z <= HALL.z1 && z >= HALL.z0) return HALL.y;
  if (a <= YUETAI.x && z > 0 && z <= YUETAI.z1) return HALL.y;
  if (a <= YUETAI.half + .4 && z > YUETAI.z1 && z < YUETAI.z1 + YUETAI.run) return HALL.y - (HALL.y - COURT.y) * (z - YUETAI.z1) / YUETAI.run;
  if (z > SIDE.z1) return COURT.y;
  if (a > HALL.px && z > SIDE.z0) return COURT.y + (REAR.y - COURT.y) * (SIDE.z1 - z) / (SIDE.z1 - SIDE.z0);
  if (a <= DHARMA.px && z <= DHARMA.z1) return DHARMA.y;
  if (a <= DHARMA.half + .4 && z < DHARMA.z1 + DHARMA.run) return DHARMA.y - (DHARMA.y - REAR.y) * (z - DHARMA.z1) / DHARMA.run;
  return REAR.y;
}

export function buildJingshansong() {
  const blocks = {}, span = (k, x0, x1, z0, z1, g = 0) => { blocks[k] = box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + g, (z1 - z0) / 2 + g); }, dot = (k, p, r) => { blocks[k] = ring(p.x, p.z, r, r, 8); };
  // 双径中间的小丘
  const zs = Array.from({ length: 13 }, (_, i) => PATHS.z0 + 1.2 + i * (PATHS.z1 - PATHS.z0 - 2.4) / 12), inner = (s) => zs.map((z) => [pathX(z, s) - s * PATHS.half, z]);
  blocks.knoll = [...inner(-1), ...inner(1).reverse()];
  // 五凤楼门道里的柱
  const w = GATE.bays, x1 = w[4] / 2, front = GATE.z + 5, back = GATE.z - 5; for (const s of [-1, 1]) for (const [i, z] of [front, front - GATE.deep[0], back + GATE.deep[2], back].entries()) dot(`gate${s}${i}`, { x: s * x1, z }, .42);
  // 长廊朝院子的一排：坐栏连着柱；走得过去的间只有柱
  const c = CORRIDOR; for (const s of [-1, 1]) { const x = s * c.col, open = s < 0 ? [[14, 18], [-14, -10]] : [[10, 18], [-14, -10]]; let z = c.z1 - 1; for (const [a, b] of open) { span(`rail${s}${b}`, x - .28, x + .28, b - .25, z); z = a + .25; } span(`rail${s}end`, x - .28, x + .28, c.z0, z); } dot('railE14', { x: c.col, z: 14 }, .3);
  // 普光明殿：殿身、台沿的石栏、两旁石阶靠殿的一边
  const hw = HALL.bays.reduce((a, b) => a + b) / 2, hd = HALL.deep.reduce((a, b) => a + b) / 2, y = YUETAI; span('hall', -hw, hw, HALL.z - hd, HALL.z + hd, .35);
  for (const s of [-1, 1]) {
    const q = (k, a, b, z0, z1) => span(k + s, Math.min(s * a, s * b), Math.max(s * a, s * b), z0, z1);
    q('hallSide', HALL.px - .3, HALL.px + .3, SIDE.z0, HALL.z1); q('hallFront', y.x - .3, HALL.px, HALL.z1 - .3, HALL.z1 + .3); q('yueSide', y.x - .3, y.x + .3, HALL.z1, y.z1); q('yueFront', y.half + .1, y.x + .3, y.z1 - .3, y.z1 + .3); q('yueStep', y.half + .1, y.half + .6, y.z1, y.z1 + y.run + .1);
    q('dharmaFront', DHARMA.half + .1, DHARMA.px, DHARMA.z1 - .25, DHARMA.z1 + .35); q('dharmaStep', DHARMA.half + .1, DHARMA.half + .6, DHARMA.z1, DHARMA.z1 + DHARMA.run + .1);
  }
  for (const [k, l] of Object.entries({ lamp: LAMPS, cedar: CEDARS })) l.forEach((p, i) => dot(k + i, p, p.r + .1)); dot('burner', BURNER, BURNER.r + .15); dot('well', WELL, WELL.r + .5);
  const l = LONGWANG, lx = l.bays.reduce((a, b) => a + b) / 2 + l.out + .15, lz = l.deep.reduce((a, b) => a + b) / 2 + l.out + .15; span('longwang', l.x - lx, NE.x1 + .2, l.z - lz, l.z + lz); span('longwangStep', l.x - l.half - .5, l.x + l.half + .5, l.z + lz - .1, l.z + lz + l.run); dot('longwangBurner', l.burner, l.burner.r + .15);
  span('bell', BELL.x - BELL.half, BELL.x + BELL.half, BELL.z - BELL.half, BELL.z + BELL.half, .9); span('bellStep', BELL.x - 1.9, BELL.x + 1.9, BELL.z + BELL.half, BELL.z + BELL.half + 1.75); span('kitchen', KITCHEN.x - KITCHEN.hw, KITCHEN.x + KITCHEN.hw, KITCHEN.z - KITCHEN.hd, KITCHEN.z + KITCHEN.hd, .9);
  // 僧堂：单、圣僧、围炉、中间两排柱、外单
  DANS.forEach((d, i) => span(`dan${i}`, d.x0, d.x1, d.z0, d.z1, .12)); span('saint', SAINT.x - SAINT.half, SAINT.x + SAINT.half, Z - SAINT.half, Z + SAINT.half, .22); dot('hearth', HEARTH, HEARTH.r + .25);
  for (const i of [1, 2]) for (const s of [-1, 1]) dot(`post${i}${s}`, { x: SENG.rows[i], z: Z + s * BAY / 2 }, SENG.col + .14);
  const o = OUTER, od = o.x1 - .2 - o.dan - .12, L = LINK.half - .3, D = DOOR_W.half - .1, dz = o.bay / 2 + .1, e = SENG.rows[3] - .28, wst = SENG.rows[0] + .3, N = HALF - .3, R = REAR, K = c.wall - .5, out = (s) => Array.from({ length: 13 }, (_, i) => { const z = PATHS.z1 - .1 - i * (PATHS.z1 - PATHS.z0 - .2) / 12; return [+(pathX(z, s) + s * PATHS.half).toFixed(2), +z.toFixed(2)]; });
  return {
    map: JINGSHANSONG_ID,
    walk: [
      [-FOOT.x, FOOT.z1], [-FOOT.x, FOOT.z0], ...out(-1), [-PLAZA.x, PLAZA.z1], [-PLAZA.x, PLAZA.z0 + .1], [-GATE.half, PLAZA.z0 + .1], [-GATE.half, COURT.z1], [-K, COURT.z1], [-K, Z + D],
      // 僧堂：过廊 → 外堂 → 明楼 → 内堂，再出来
      [-29, Z + D], [-29.7, Z + D], [-29.7, Z + dz], [od, Z + dz], [od, Z + N], [o.x0 + .3, Z + N], [o.x0 + .3, Z + L], [e, Z + L], [e, Z + N], [wst, Z + N], [wst, Z - N], [e, Z - N], [e, Z - L], [o.x0 + .3, Z - L], [o.x0 + .3, Z - N], [od, Z - N], [od, Z - dz], [-29.7, Z - dz], [-29.7, Z - D], [-29, Z - D],
      [-K, Z - D], [-K, c.z0 + .5], [-SIDE.x1 + .2, c.z0 + .5], [-SIDE.x1 + .2, R.z1], [-R.x, R.z1], [-R.x, R.z0], [-DHARMA.half - .1, R.z0], [-DHARMA.half - .1, DHARMA.z1], [-DHARMA.px + .5, DHARMA.z1], [-DHARMA.px + .5, DHARMA.z1 - 1.5], [DHARMA.px - .5, DHARMA.z1 - 1.5], [DHARMA.px - .5, DHARMA.z1], [DHARMA.half + .1, DHARMA.z1], [DHARMA.half + .1, R.z0],
      [NE.x0 + 1, R.z0], [NE.x0 + 1, NE.z0], [NE.x1, NE.z0], [NE.x1, NE.z1], [R.x, NE.z1], [R.x, R.z1], [SIDE.x1 - .2, R.z1], [SIDE.x1 - .2, c.z0 + .5], [K, c.z0 + .5],
      [K, DOOR_E.z - DOOR_E.half + .1], [BELL.x0, DOOR_E.z - DOOR_E.half + .1], [BELL.x0, BELL.z0], [BELL.x1, BELL.z0], [BELL.x1, BELL.z1], [BELL.x0, BELL.z1], [BELL.x0, DOOR_E.z + DOOR_E.half - .1], [K, DOOR_E.z + DOOR_E.half - .1],
      [K, COURT.z1], [GATE.half, COURT.z1], [GATE.half, PLAZA.z0 + .1], [PLAZA.x, PLAZA.z0 + .1], [PLAZA.x, PLAZA.z1], ...out(1).reverse(), [FOOT.x, FOOT.z0], [FOOT.x, FOOT.z1],
    ],
    spawn: { x: 0, z: 61.6, r: 1 },
    // 往山下走到路边就离开（edge：没有牌子）。接山水寺院佛塔后山的石阶路（设计）
    objects: { toMountain: { x: 0, z: FOOT.z1 - .5, hw: 5, hd: .5, to: 'mountain', edge: true } },
    arrive: { mountain: { x: 0, z: 61.6, r: 1 } },
    stops: [{ key: 'gate', x: 0, z: 43 }, { key: 'court', x: 3, z: 20 }, { key: 'sengtang', x: -42.6, z: Z + 2 }, { key: 'rear', x: 0, z: -30 }], // 直达：预览用
    blocks, regions: {}, courts: 0,
    zones: {
      foot: { x0: -FOOT.x, x1: FOOT.x, z0: FOOT.z0, z1: FOOT.z1 }, plaza: { x0: -PLAZA.x, x1: PLAZA.x, z0: PLAZA.z0, z1: PLAZA.z1 }, court: { x0: -COURT.x, x1: COURT.x, z0: YUETAI.z1, z1: COURT.z1 },
      sengtang: { x0: SENG.rows[0], x1: o.x1, z0: Z - HALF, z1: Z + HALF }, rear: { x0: -R.x, x1: R.x, z0: R.z0, z1: R.z1 }, well: { ...NE }, bell: { x0: BELL.x0, x1: BELL.x1, z0: BELL.z0, z1: BELL.z1 },
    },
  };
}
