// 静山寺 · 敦煌莫高窟（唐代的一段崖面）的地图。东是 +x，北是 -z，单位米。崖面在西边、朝东；从东岸过宕泉河走到崖下，进第 45 窟，再上栈道进第 285 窟。
// 真的崖长一千六百多米、高约五十米；这里只取一段，两座窟的远近、栈道、窟檐的大小都是设计。逐条见 docs/sutra/places/mogao.md。
import { box, ring } from './world.js';

const F = Object.freeze, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MOGAO_ID = 'mogao';
export const CLIFF = F({ x: -50, top: 28 });                                  // 崖面（设计：真的约五十米高）
// 一座窟：z 正中，y 地面；由东往西：porch 窟檐的柱、front 崖面、hall 前室的底、way 甬道的底（主室的东壁）、back 主室的西壁
// half 主室南北一半，wall 四壁的高，top 藻井的高，crown 藻井的一半；way 甬道、fore 前室：半宽、高
export const C285 = F({ key: '285', z: -25, y: 8, porch: -48, edge: -45.8, side: 4.7, front: -50, hall: -51.8, way: -53.4, back: -59.8, half: 3.2, wall: 3, top: 4.3, crown: 1.15,
  pass: F({ half: .9, h: 2.6 }), fore: F({ half: 2.6, h: 3.15 }), bays: F([1.8, 2.4, 1.8]), column: 3.2 });
export const C45 = F({ key: '45', z: 18, y: .5, porch: -48, edge: -46, side: 4, front: -50, hall: -51.7, way: -53.3, back: -58.8, half: 2.75, wall: 3.1, top: 4.5, crown: 1,
  pass: F({ half: 1, h: 2.7 }), fore: F({ half: 2.4, h: 3.15 }), bays: F([1.9, 2.5, 1.9]), column: 3.3, steps: F({ x1: -44.8, half: 1.6, n: 3 }) });
// 第 285 窟南北壁各四间小禅室：x 是正中；一间只容一人坐（尺寸是设计）
export const CELL = F({ half: .45, depth: .95, h: 1.5 });
export const CELLS = F([-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => F({ x: +(C285.way - 1.1 - i * 1.4).toFixed(2), z: C285.z + s * C285.half, s }))));
// 栈道：靠着崖一段段上去；half 只有这么宽
export const DECK = F({ x0: -49.7, x1: -47.1 });
export const FLIGHTS = F([[10, 4, 0, 2.7], [1, -5, 2.7, 5.4], [-8, -14, 5.4, 8]].map(([from, to, y0, y1]) => F({ from, to, y0, y1, n: 15 })));
export const REST = F({ z0: -8, z1: -5, x1: -45.8 });                           // 中间歇脚的平台
export const VIEW = F({ z0: -49, z1: -41, x1: -43 });                           // 尽头的观景台：往东看河、看三危山
// 宕泉河：河心随 z 弯；踏脚石一条
export const FORD = F({ z: 33.4, half: 1.1, top: -.72, reach: 5.6 });
export const WATER = -.98;
export const streamX = (z) => -3.5 + 4.2 * Math.sin((z - 33.4) * .045) + 1.3 * Math.sin((z - 33.4) * .13);
export const TREES = F([[-18.5, 27.4, 1], [-20.5, 13, 1.1], [-17.5, 4, .95], [-21, -5, 1.05], [-18, -14, 1.12], [-22, -23, .95], [-19, 43, 1.05], [-27, 45.5, .92], [11, 24, 1.05], [13.5, 14.5, .95], [12, 43.5, 1.1], [18, 50, .95], [25, 11.5, 1.08], [35, 47.5, 1], [38, 14, .92], [-34, -25, .9]].map(([x, z, s]) => F({ x, z, s })));
export const ROCKS = F([[-26, 30, .9], [-37, 40, 1.1], [16, 28.6, .8], [31, 22, .7], [-33, 2, .75]].map(([x, z, r]) => F({ x, z, r }))); // 崖上滚下来的石头
export const JARS = F({ x: -44.2, z: 24.6, r: .9 });                              // 崖脚的水瓮、土坯

export const ground = (x, z) => { // 沙地微微起伏，往河床低下去；崖脚是平的
  const d = Math.abs(x - streamX(z)), bed = 1 - smooth(5.2, 12.5, d), deep = 1 - smooth(2.6, 5.2, d), flat = smooth(-43, -34, x);
  return flat * (.16 * Math.sin(x * .11 + z * .07) + .1 * Math.sin(z * .19 - x * .06)) * (1 - bed) - .92 * bed - .55 * deep;
};
const climb = (z) => { for (const f of FLIGHTS) { if (z > f.from) return f.y0; if (z >= f.to) return f.y0 + (f.y1 - f.y0) * (z - f.from) / (f.to - f.from); } return 8; };
export function elevation(x, z) {
  if (x <= C285.edge && z <= FLIGHTS[0].from && z >= VIEW.z0 - .4 || x <= VIEW.x1 && z <= VIEW.z1 && z >= VIEW.z0 - .4) return climb(z);
  if (Math.abs(z - C45.z) <= C45.side && x <= C45.steps.x1) { if (x <= C45.edge) return C45.y; if (Math.abs(z - C45.z) <= C45.steps.half) return C45.y * (C45.steps.x1 - x) / (C45.steps.x1 - C45.edge); }
  if (Math.abs(z - FORD.z) <= FORD.half + .5 && Math.abs(x - streamX(z)) <= FORD.reach) return FORD.top;
  return ground(x, z);
}

// 一座窟里能走的范围，从窟檐前南边进去、绕一圈、从北边出来；cells：禅室
function inside(c, cells = []) {
  const k = .36, { z } = c, bay = c.bays[1] / 2 - k, h = c.half - k, f = c.fore.half - k, p = c.pass.half - k, room = c.way - k, nook = (list) => list.flatMap(({ x, z: at, s }) => [[x + s * .14, z + s * h], [x + s * .14, at + s * .62], [x - s * .14, at + s * .62], [x - s * .14, z + s * h]]);
  const south = nook(cells.filter((q) => q.s > 0)), north = nook(cells.filter((q) => q.s < 0).reverse());
  return [[c.porch + .45, z + bay], [c.porch - .5, z + bay], [c.porch - .5, z + f], [c.hall + k, z + f], [c.hall + k, z + p], [room, z + p], [room, z + h], ...south, [c.back + k, z + h], [c.back + k, z - h], ...north, [room, z - h], [room, z - p], [c.hall + k, z - p], [c.hall + k, z - f], [c.porch - .5, z - f], [c.porch - .5, z - bay], [c.porch + .45, z - bay]];
}
export function buildMogao() {
  const a = C45, b = C285, w = DECK.x0 + .6, e = DECK.x1 - .4, blocks = {}, ax = a.edge - .35, foot = a.edge + .35, bx = b.edge - .4;
  TREES.forEach((t, i) => { blocks[`tree${i}`] = ring(t.x, t.z, .45 * t.s, .45 * t.s, 8); }); ROCKS.forEach((r, i) => { blocks[`rock${i}`] = ring(r.x, r.z, r.r + .3, r.r + .3, 8); });
  blocks.jars = box(JARS.x, JARS.z, JARS.r + .2, JARS.r + .2);
  return {
    map: MOGAO_ID,
    walk: [
      [-14, 48], [-40, 48], [foot, 44], [foot, a.z + 1.3], [ax, a.z + 1.3], [ax, a.z + a.side - .4], [a.porch + .45, a.z + a.side - .4], ...inside(a), [a.porch + .45, a.z - a.side + .4], [ax, a.z - a.side + .4], [ax, a.z - 1.3], [foot, a.z - 1.3], [foot, 13], // 崖下、第 45 窟
      [w, 13], [w, b.z + 3.5], [b.porch + .45, b.z + 3.5], ...inside(b, CELLS), [b.porch + .45, b.z - 3.5], [w, b.z - 3.5], [w, VIEW.z0 + .4], [VIEW.x1 - .4, VIEW.z0 + .4], [VIEW.x1 - .4, VIEW.z1 - .4], [e, VIEW.z1 - .4], [e, b.z - b.side + .4], [bx, b.z - b.side + .4], [bx, b.z + b.side - .4], [e, b.z + b.side - .4], // 栈道、第 285 窟、观景台
      [e, REST.z0 + .3], [REST.x1 - .4, REST.z0 + .3], [REST.x1 - .4, REST.z1 - .3], [e, REST.z1 - .3], [e, 10.4], [-45.2, 10.4], [-45.2, -16], [-39, -29], [-30.6, -29], [-30.2, -38], [-25.6, -38], [-25.4, -29], [-15, -29], [-13, 29.4], // 下来，崖下的北半边
      [streamX(FORD.z) - FORD.reach, FORD.z - FORD.half], [streamX(FORD.z) + FORD.reach, FORD.z - FORD.half], [6, 29.4], [9, 6], [57, 6], [57, 54], [9, 54], [6, 37.4], [streamX(FORD.z) + FORD.reach, FORD.z + FORD.half], [streamX(FORD.z) - FORD.reach, FORD.z + FORD.half], [-13, 37.4], // 踏脚石、东岸
    ].map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]),
    spawn: { x: 49, z: 32, r: 1.4 },
    objects: { toMountain: { x: 56.2, z: 30, hw: .8, hd: 24, to: 'mountain', edge: true }, // 东岸沙地的尽头：回山水寺院（设计）
      toAjanta: { x: -27.9, z: -37.2, hw: 2.2, hd: .8, to: 'ajanta', edge: true } }, // 崖下往北、顺着河走到尽头：去阿旃陀（设计）
    arrive: { mountain: { x: 49, z: 32, r: 1.4 }, ajanta: { x: -28, z: -27.5, r: 1.2 } },
    blocks, regions: {}, courts: 0,
    zones: {
      east: { x0: 9, x1: 57, z0: 6, z1: 54 }, foot: { x0: -45, x1: -14, z0: -38, z1: 48 }, plank: { x0: DECK.x0, x1: DECK.x1, z0: VIEW.z0, z1: 10 },
      cave45: { x0: a.back, x1: a.way, z0: a.z - a.half, z1: a.z + a.half }, cave285: { x0: b.back, x1: b.way, z0: b.z - b.half, z1: b.z + b.half },
    },
  };
}
