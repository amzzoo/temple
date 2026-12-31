// 静山寺 · 毗耶离城维摩诘宅的地图。东是 +x，南是 +z，单位米；原点是丈室西门的门里、地面正中。人从西边的街走进来，一路朝东。
// 经（T475）：「空其室內……唯置一床」「其室廣博，悉皆包容三萬二千師子座，無所妨礙。於毘耶離城……亦不迫迮，悉見如故」。
// 设计：宅院的布局、每样东西多大多远。室里能走的地方照「变大以后」的样子写，一直不变；还小的时候由画面收着（public/scene3d/vimalakirti-grow.js），人还没走到小墙，室就已经大了。
// 宅后面的地方（x > 8）从外面走不到、看不到，所以室里的地可以一直往东排，和外面不冲突。逐条见 docs/sutra/places/vimalakirti.md。
import { box, ring } from './world.js';

const F = Object.freeze, at = (x, z, more) => F({ x, z, ...more });
export const VIMALAKIRTI_ID = 'vimalakirti';
export const FLOOR = .45;                                                  // 台基、丈室的地面
export const ROOM = F({ long: 6, half: 3, high: 3.4, wall: .6 });           // 小室：进深、半宽、高、门墙厚
export const DOOR = F({ half: .8, high: 2.25 });
export const VAST = F({ long: 1340, half: 1275, high: 700 });               // 变大以后
export const TRIGGER = F({ x: 2.7, side: 1.9 });                           // 走到床前（或挨近两边的墙），室就变大
// 师子座：正好三万二千（经的数）。128 排 × 左右各 125 列，中间一条路空着；每一座都朝着丈室的床（设计）
export const SEATS = F({ rows: 128, side: 125, pitch: 10, x0: 26, z0: 10, half: 3.2, high: 12.6 }); // high：八万四千由旬 → 12.6 米（设计：一米半当一万由旬），人在座下要仰头看
export const HALL = F({ x1: 51, half: 25 });                               // 变大以后能走到哪里
export const BED = at(3.95, 1.95, { hx: 1.15, hz: .7, high: .5 });           // 维摩诘的床：在南边（右手），头上的帐子是设计
export const LAMP = at(2.55, 2.62);                                         // 床脚的油灯（设计）
export const FIGURES = F({
  vimalakirti: at(3.7, 1.72, { yaw: -2.3 }), manjusri: at(3.55, -1.65, { yaw: .12 }),
  bodhisattvas: F([at(1.35, -2.35, { yaw: .75 }), at(2.35, -2.5, { yaw: .5 }), at(4.75, -2.35, { yaw: -.25 })]),
  disciples: F([at(2.3, 2.1, { yaw: 1.9 }), at(1.5, 2.45, { yaw: 2.1 }), at(.85, 1.95, { yaw: 1.75 })]),  // 离床最近的是舍利弗
  devi: at(6.6, -.35, { yaw: -1.35, up: .9 }),                              // 天女：变大以后才现身，离地
});
// 宅院
export const HOUSE = F({ x1: 7.4, half: 9, high: 4.3 });
export const PORCH = F({ x0: -3.4, half: 6.6, high: 3.5, step: 1, steps: 3, way: 1.7 });
export const POSTS = F([-6.2, -3.9, -1.9, 1.9, 3.9, 6.2].map((z) => at(-3.05, z)));
export const COURT = F({ x0: -24, x1: PORCH.x0, half: 10, wing: 13.5 });
export const WING_POSTS = F([-1, 1].flatMap((s) => [-21, -17, -13, -9, -5.6].map((x) => at(x, s * 10.3))));
export const GATE = F({ x0: -26.6, x1: -24, half: 1.6, high: 5.4 });
export const STREET = F({ x0: -36, half: 15 });
export const WELL = at(-15.5, 6.2, { r: .95 }), TREE = at(-14.5, -5.6, { r: .55 });
export const JARS = F([at(-13.6, 7.05, { r: .95 }), at(-5.25, 8.7, { r: .95 })]); // 两处陶罐，一处两只

const S = PORCH, foot = S.x0 - S.step;
export function elevation(x, z) {
  if (x >= S.x0 && (x > -ROOM.wall || Math.abs(z) <= S.half)) return FLOOR;
  if (x > foot && x < S.x0 && Math.abs(z) <= S.way) return FLOOR * (x - foot) / S.step;
  return 0;
}
export const FACE = at(3.7, 0);                                            // 座朝着这里
export const seatAt = (row, col) => { const c = col - SEATS.side; const x = SEATS.x0 + row * SEATS.pitch, z = c < 0 ? -(SEATS.z0 + (-1 - c) * SEATS.pitch) : SEATS.z0 + c * SEATS.pitch; return at(x, z, { yaw: Math.atan2(FACE.x - x, FACE.z - z) }); }; // yaw：正面（+z）转到哪边
const foot4 = (p, r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + a * c + b * s, p.z - a * s + b * c]; });

export function buildVimalakirti() {
  const k = .35, g = GATE.half - k, d = DOOR.half - k, h = HALL, c = COURT, s = STREET, w = S.way - k, blocks = {}, person = (key, p) => { blocks[key] = ring(p.x, p.z, .5, .5, 8); };
  blocks.bed = box(BED.x, BED.z, BED.hx + .3, BED.hz + .38); person('manjusri', FIGURES.manjusri);
  blocks.lamp = ring(LAMP.x, LAMP.z, .42, .42, 8);
  FIGURES.bodhisattvas.forEach((p, i) => person(`bodhisattva${i}`, p)); FIGURES.disciples.forEach((p, i) => person(`disciple${i}`, p));
  for (let r = 0; r * SEATS.pitch + SEATS.x0 - SEATS.half * 1.5 < h.x1; r++) for (let i = 0; i * SEATS.pitch + SEATS.z0 - SEATS.half * 1.5 < h.half; i++) for (const q of [SEATS.side + i, SEATS.side - 1 - i]) { const p = seatAt(r, q); blocks[`seat${r}_${q}`] = foot4(p, SEATS.half + k); }
  POSTS.forEach((p, i) => { blocks[`post${i}`] = ring(p.x, p.z, .5, .5, 8); });
  blocks.well = ring(WELL.x, WELL.z, WELL.r + k, WELL.r + k, 12); JARS.forEach((p, i) => { blocks[`jars${i}`] = ring(p.x, p.z, p.r, p.r, 10); }); blocks.tree = ring(TREE.x, TREE.z, TREE.r + .5, TREE.r + .5, 10);
  const half = [ // 南边一半，从街到室的东头；北边照镜子
    [s.x0, s.half], [GATE.x0 - k, s.half], [GATE.x0 - k, g], [GATE.x1 + k, g], [GATE.x1 + k, c.half - k], [foot - .05, c.half - k], [foot - .05, w], [S.x0 + k, w], [S.x0 + k, S.half - k], [-ROOM.wall - k, S.half - k], [-ROOM.wall - k, d], [k, d], [k, h.half], [h.x1, h.half]];
  return {
    map: VIMALAKIRTI_ID,
    walk: [...half, ...half.map(([x, z]) => [x, -z]).reverse()],
    spawn: { x: -31, z: 0, r: 1.3 },
    objects: { toMountain: { x: s.x0 + .8, z: 0, hw: .8, hd: s.half, to: 'mountain', edge: true } }, // 街的西头（设计；和哪里相连由窗口1 定）
    arrive: { mountain: { x: -31, z: 0, r: 1.3 } },
    blocks, regions: {}, courts: 0,
    zones: { street: { x0: s.x0, x1: GATE.x0, z0: -s.half, z1: s.half }, court: { x0: GATE.x1, x1: S.x0, z0: -c.half, z1: c.half }, chamber: { x0: 0, x1: h.x1, z0: -h.half, z1: h.half } },
  };
}
