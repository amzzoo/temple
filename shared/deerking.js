// 静山寺 · 九色鹿本生的地图（#794）：恒水南岸的一段河谷。x 向东（河水往东流），北是 -z，单位米。
// 从西往东沿着河岸走，就是《佛说九色鹿经》的先后：平日饮水 → 水里救人 → 叩头受嘱 → 乌唤熟睡的鹿 → 王车前长跪。再从南边的矮冈走回来，朝北看，整条河岸像一幅横卷。
// 经只说「恒水邊」，河多宽、山、树、每一处隔多远都是设计；逐条见 docs/sutra/places/deerking.md。
import { ring } from './world.js';

export const DEERKING_ID = 'deerking';
const F = Object.freeze, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, r2 = (v) => Math.round(v * 100) / 100;

// ---- 河 ----
export const RIVER = F({ half: 13, water: -.5, bed: -2.6 });                                 // 半宽、水面、河底
export const midstream = (x) => -36 + 4 * Math.sin(x * .045 + .6);
export const bank = (x) => midstream(x) + RIVER.half;                                        // 南岸的水边
// ---- 五处故事：鹿、人站的地方。yaw：朝哪边，0 朝东，往北转为正（形体都朝 +x 做） ----
const at = (x, off) => r2(bank(x) + off);
export const DRINK = F({ x: -37.4, z: at(-37.4, .78), yaw: 1.95, crow: F({ x: -35.2, z: at(-35.2, 3.5) }) });
export const STROLL = F({ x: r2(DRINK.x + Math.sin(DRINK.yaw) * 2), z: r2(DRINK.z + Math.cos(DRINK.yaw) * 2), r: 2 }); // 喝完水往右手边绕的一圈（scripts/deerking/clips.mjs 的 LOOP.R），这一圈里访客走不进去
export const RESCUE = F({ x: -21, z: at(-21, -4.2), yaw: -.42, bed: -1.52, log: F({ x: -25.6, z: at(-25.6, -6.6), yaw: .3 }) });
export const BOW = F({ x: -7.5, z: -14.4, yaw: -.12, man: F({ x: -5.25, z: -13.9, yaw: Math.PI - .1 }) });
export const SLEEP = F({ x: 8.2, z: -9.0, yaw: Math.PI + .22 });
export const KING = F({ x: 30.4, z: -7.6, yaw: Math.PI, deer: F({ x: 23.0, z: -7.4, yaw: .05 }), man: F({ x: 30.2, z: -5.7, yaw: Math.PI + .25 }),
  // 随从：先少放。[x, z, 朝哪边]；一位弓手已经把弓放低（王说了「莫射」）
  men: F([[34.2, -10.4, 3.0], [35.9, -8.2, 3.2], [34.6, -5.4, 3.3], [37.8, -10.2, 3.1], [38.2, -6.6, 3.2], [27.2, -11.6, 3.7]].map(F)) });
// ---- 树、石 ----
export const SHADE = F({ x: 11.8, z: -12.2, s: 1, r: 1.15 });                                 // 乌先在这棵树上看见王军：「烏在樹頭見王軍來」
export const TREES = F([[-36.5, -4.5, .74], [-19.5, -1.5, .60], [21.5, 5.5, .66]].map(([x, z, s]) => F({ x, z, s, r: r2(.8 * s) })));
export const STONES = F([[-41.2, -23.6, .45], [-29.6, -22.2, .75], [-12.8, -20.2, .5], [2.0, -17.6, .7], [18.2, -15.6, .55], [-27.5, 4.6, .6], [29, 5.4, .7]].map(([x, z, r]) => F({ x, z, r })));
// 冈前一排小山头（壁画下沿那一排）：[x, z, 半径, 高]。矮，从冈上看过去不挡故事
export const KNOLLS = F([[-14.6, 2.6, 2.1, 2.2], [-11.4, 3.7, 1.6, 1.5], [-3.4, 2.2, 2.3, 2.4], [-.2, 3.6, 1.6, 1.5], [5.6, 2.8, 2.0, 2.0], [12.8, 2.2, 2.2, 2.3], [16.0, 3.4, 1.5, 1.4]].map(([x, z, r, h]) => F({ x, z, r, h })));

// ---- 地 ----
export const ridge = (x) => smooth(-36, -18, x) * smooth(33, 15, x);
export function land(x, z) {
  const d = z - bank(x), up = 3.1 * ridge(x) * smooth(1.6, 10.6, z), roll = (.09 * Math.sin(.31 * x + .17 * z + 1) + .06 * Math.sin(.43 * z - .22 * x + 2)) * smooth(2.5, 7, d);
  if (d >= 5) return up + roll; if (d >= 0) return RIVER.water + (up + roll - RIVER.water) * smooth(-.6, 5, d) - .02;
  const across = -d / RIVER.half; return RIVER.water - .02 + (RIVER.bed - RIVER.water) * smooth(0, .62, across) * smooth(2, 1.38, across) + (across > 2 ? .5 * smooth(2, 2.4, across) : 0); // 过了对岸又是地
}
export const elevation = (x, z) => land(x, z);

export function buildDeerKing() {
  const blocks = {}, dot = (k, p, r, n = 8) => { blocks[k] = ring(p.x, p.z, r, r, n); }, long = (k, p, a, b) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); blocks[k] = [[1, .55], [.55, 1], [-.55, 1], [-1, .55], [-1, -.55], [-.55, -1], [.55, -1], [1, -.55]].map(([u, v]) => [r2(p.x + u * a * c + v * b * s), r2(p.z - u * a * s + v * b * c)]); };
  long('drink', DRINK, 1.45, .75); dot('stroll', STROLL, STROLL.r + .75, 12); long('bow', BOW, 1.4, .75); dot('bowMan', BOW.man, .85); long('sleep', SLEEP, 1.6, .85); long('kingDeer', KING.deer, 1.5, .8); dot('sickMan', KING.man, .55); long('chariot', { ...KING, x: KING.x - 1.3 }, 3.5, 1.15); KING.men.forEach(([x, z], i) => dot(`man${i}`, { x, z }, .55));
  dot('shade', SHADE, SHADE.r + .3, 10); TREES.forEach((t, i) => dot(`tree${i}`, t, t.r + .25)); STONES.forEach((s, i) => dot(`stone${i}`, s, s.r * 1.25 + .2)); KNOLLS.forEach((k, i) => dot(`knoll${i}`, k, r2(k.r * .92), 10)); dot('crowStone', DRINK.crow, .75);
  const shore = Array.from({ length: 23 }, (_, i) => { const x = -48 + i * 4; return [x, r2(bank(x) + (Math.abs(x - DRINK.x) < 4 ? 1.6 : 1.1))]; });
  return {
    map: DEERKING_ID,
    walk: [...shore, [41.5, -12], [41.5, -3], [37, 4], [30, 9.5], [21, 13], [10, 14.4], [-4, 14.6], [-16, 14], [-26, 11.5], [-35, 7], [-43, 0], [-48, -8], [-50, -15], [-50, -22]],
    spawn: { x: -42.6, z: -20.2, r: 1.1 },
    // 西头溯着河走就离开（edge：没有牌子）。接哪一处由窗口1 定，这里先写灵鹫山（同在恒河中游，设计）
    objects: { toGijjhakuta: { x: -48.9, z: -18.6, hw: .7, hd: 2.8, to: 'gijjhakuta', edge: true } },
    arrive: { gijjhakuta: { x: -42.6, z: -20.2, r: 1.1 } },
    stops: [{ key: 'drink', x: -37, z: -20.8 }, { key: 'rescue', x: -20, z: -21.4 }, { key: 'bow', x: -6.6, z: -11 }, { key: 'sleep', x: 6.4, z: -4.8 }, { key: 'king', x: 24.8, z: -3.2 }, { key: 'scroll', x: 1.5, z: 11.6 }],
    blocks, regions: {}, courts: 0, zones: { shore: { x0: -48, x1: 18, z0: -28, z1: 0 }, king: { x0: 18, x1: 42, z0: -20, z1: 3 }, ridge: { x0: -26, x1: 24, z0: 7, z1: 15 } },
  };
}
