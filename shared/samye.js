// 静山寺 · 桑耶寺（吐蕃，779 年前后）的地图。东是 +x，北是 -z，单位米；原点是乌孜大殿的底层正中，大殿朝东，从东门走进来往西。
// 史（后世的书所记）：整座寺照须弥山的世界布置：中央大殿是须弥山，四大洲、八小洲、日月两殿、四座塔，外面一圈墙是铁围山，墙上一百零八座小塔。
// 设计：真的寺院直径三百多米，这里压到 124 米，大殿不缩；各殿的大小、离大殿多远、大殿里面怎样隔，都是设计。逐条见 docs/sutra/places/samye.md。
import { box, ring } from './world.js';

const F = Object.freeze, at = (x, z, more) => F({ x, z, ...more });
export const SAMYE_ID = 'samye';
export const WALL = F({ r: 62, t: 1.3, h: 4 });                              // 圆墙：中线的半径、厚、高
export const RING = 60.7;                                                    // 墙里面能走到的半径
export const GATE = F({ x: 63.5, hd: 2.6, hw: 4.5, half: 1.9, h: 5.8 });       // 东门的门楼：正中、前后一半、左右一半、门洞半宽
export const FORE = F({ x0: 66.5, x1: 92, half: 15 });                       // 门外的沙地
// 大殿：hw 外墙脚的一半，t 外墙厚，floor 殿里的地面；廊 = 外墙里面到 core 外面；core 里面前半是经堂，后半是佛堂
export const UTSE = F({ hw: 17, t: 1.7, floor: 1, core: 12.3, wall: 1, door: 1.5, split: .5, bay: 2.3,
  porch: F({ x1: 22.2, half: 7 }), steps: F({ x1: 24.6, half: 3.2, n: 6 }) });
export const PORCH_POSTS = F([-6, -2.35, 2.35, 6].map((z) => at(21, z)));
export const POSTS = F([3.4, 7.9].flatMap((x) => [-8.4, -4.2, 4.2, 8.4].map((z) => at(x, z)))); // 经堂的柱；中间一路空着
export const SEAT = at(-6.6, 0, { hw: 1.7, hd: 2.7 });                         // 佛堂里空着的座
export const SKYLIGHT = F({ x0: 8.5, x1: 11, half: 3.5 });                    // 经堂上面的天窗
// 四大洲：east 半月、south 肩胛骨、west 圆、north 方；r 是外框的一半
export const LANDS = F([at(45, 0, { key: 'east', r: 6 }), at(0, 45, { key: 'south', r: 6 }), at(-45, 0, { key: 'west', r: 6 }), at(0, -45, { key: 'north', r: 5.6 })]);
export const ISLES = F([[43, -15.5, 'east'], [43, 15.5, 'east'], [-15.5, 43, 'south'], [15.5, 43, 'south'], [-43, -15.5, 'west'], [-43, 15.5, 'west'], [-15.5, -43, 'north'], [15.5, -43, 'north']].map(([x, z, of]) => at(x, z, { of, r: 3.4 })));
export const SUNMOON = F([at(0, -28.5, { key: 'sun', r: 3.8 }), at(0, 28.5, { key: 'moon', r: 3.8 })]);
export const STUPAS = F([at(31, 31, { key: 'white', r: 6 }), at(-31, 31, { key: 'red', r: 5 }), at(-31, -31, { key: 'black', r: 5 }), at(31, -31, { key: 'green', r: 6 })]);
export const PILLAR = at(24.2, 10.4, { r: .75 });                             // 石碑：方柱，没有字
export const HEAPS = F([at(50, -24, { r: 1.5 }), at(-51, 22, { r: 1.4 }), at(20, 52, { r: 1.3 })]); // 修寺剩下的石料

// 柳：墙里沿着墙种，几处两三棵一起；墙外的只是画面
export const TREES = F([[54, -15, 1.05], [53, 20, 1], [46, 29, 1.1], [47, -32, .95], [28, 47, 1.05], [33, 44, .9], [-26, 49, 1], [-34, 44, 1.1], [-54, 13, .95], [-54, -13, 1.1], [-49, -29, 1], [-30, -47, 1.05], [-24, -51, .9], [27, -48, 1.1], [20, -21.5, .92], [37, -17, .85], [-20, 24, .95], [-24.5, -18, .9], [51, -8.8, .85], [7, 55, .95], [-8, -55, 1]].map(([x, z, s]) => at(x, z, { s })));

const U = UTSE, S = U.steps;
export function elevation(x, z) {
  const a = Math.abs(z);
  if (Math.abs(x) <= U.hw && a <= U.hw || x > 0 && x <= U.porch.x1 && a <= U.porch.half) return U.floor;
  if (x > U.porch.x1 && x < S.x1 && a <= S.half) return U.floor * (S.x1 - x) / (S.x1 - U.porch.x1);
  return 0;
}

export function buildSamye() {
  const blocks = {}, k = .35, slab = (key, x0, x1, z0, z1) => { blocks[key] = box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2); };
  // 大殿：外墙、廊里面那一圈墙、经堂和佛堂中间的墙
  const o = U.hw + .8 + k, i = U.hw - U.t - k, c = U.core + k, d = U.core - U.wall - k, gap = U.door - k, bay = U.bay - k;
  slab('utseWest', -o, -i, -o, o); slab('utseNorth', -o, o, -o, -i); slab('utseSouth', -o, o, i, o); slab('coreWest', -c, -d, -c, c); slab('coreNorth', -c, c, -c, -d); slab('coreSouth', -c, c, d, c);
  for (const s of [-1, 1]) {
    const pair = (key, x0, x1, a, b) => slab(key + s, x0, x1, Math.min(s * a, s * b), Math.max(s * a, s * b));
    pair('utseEast', i, o, gap, o); pair('coreEast', d, c, gap, c); pair('split', -.5 - k + U.split, .5 + k + U.split, bay, c);
    pair('porchSide', U.hw, U.porch.x1 + .2, U.porch.half - k, U.porch.half + .5); pair('porchFront', U.porch.x1 - .3, U.porch.x1 + .3, S.half - .3, U.porch.half + .5); pair('steps', U.porch.x1 - .3, S.x1 + .1, S.half - .3, S.half + .75);
  }
  slab('seat', SEAT.x - SEAT.hw, SEAT.x + SEAT.hw, -SEAT.hd, SEAT.hd);
  PORCH_POSTS.forEach((p, n) => { blocks[`porchPost${n}`] = ring(p.x, p.z, .62, .62, 8); }); POSTS.forEach((p, n) => { blocks[`post${n}`] = ring(p.x, p.z, .55, .55, 8); });
  for (const p of LANDS) blocks[p.key + 'Land'] = p.key === 'north' ? box(p.x, p.z, p.r + .7, p.r + .7) : ring(p.x, p.z, p.r + .8, p.r + .8, 16);
  ISLES.forEach((p, n) => { blocks[`isle${n}`] = box(p.x, p.z, p.r + .6, p.r + .6); });
  for (const p of SUNMOON) blocks[p.key] = ring(p.x, p.z, p.r + .7, p.r + .7, 14);
  for (const p of STUPAS) blocks[p.key + 'Stupa'] = box(p.x, p.z, p.r + .5, p.r + .5);
  blocks.pillar = box(PILLAR.x, PILLAR.z, PILLAR.r + .2, PILLAR.r + .2);
  HEAPS.forEach((p, n) => { blocks[`heap${n}`] = ring(p.x, p.z, p.r + .3, p.r + .3, 8); });
  TREES.forEach((t, n) => { blocks[`tree${n}`] = ring(t.x, t.z, .8 * t.s, .8 * t.s, 8); });
  const g = GATE.half - k, a0 = Math.asin(g / RING), N = 48, f = FORE;
  const round = Array.from({ length: N + 1 }, (_, n) => { const a = a0 + (Math.PI * 2 - a0 * 2) * n / N; return [+(Math.cos(a) * RING).toFixed(3), +(Math.sin(a) * RING).toFixed(3)]; }); // 从门洞南边绕一圈到北边
  return {
    map: SAMYE_ID,
    walk: [...round, [f.x0, -g], [f.x0, -f.half], [f.x1, -f.half], [f.x1, f.half], [f.x0, f.half], [f.x0, g]],
    spawn: { x: 85.5, z: 0, r: 1.3 },
    objects: { toMountain: { x: f.x1 - .8, z: 0, hw: .8, hd: f.half, to: 'mountain', edge: true } }, // 沙地东边的尽头：回山水寺院（设计）
    arrive: { mountain: { x: 85.5, z: 0, r: 1.3 } },
    blocks, regions: {}, courts: 0,
    zones: {
      fore: { x0: f.x0, x1: f.x1, z0: -f.half, z1: f.half }, porch: { x0: U.hw, x1: U.porch.x1, z0: -U.porch.half, z1: U.porch.half },
      gallery: { x0: -U.hw + U.t, x1: U.hw - U.t, z0: -U.hw + U.t, z1: U.hw - U.t }, assembly: { x0: 1, x1: U.core - 1, z0: -U.core + 1, z1: U.core - 1 },
    },
  };
}
