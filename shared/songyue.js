// 静山寺 · 嵩岳寺的地图（#763）：北魏所建，照唐碑（李邕《嵩岳寺碑》）记的样子。x 向东，北是 -z，单位米，原点是十五层塔的中心。
// 方位照碑：塔东七佛殿、塔西定光佛堂、塔南隋塔、塔后无量寿殿；月台（3.83×3.10×0.90）、塔北高出台基 1.01 米的甬道照考古（转述，待核）。
// 其余的尺寸、远近、高低都是设计。逐条见 docs/sutra/places/songyue.md。服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const SONGYUE_ID = 'songyue';
const F = Object.freeze, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- 塔：外廓照 Codex 的样件（底层半宽 5.29、台基 6.17、高 0.85） ----
export const TOWER = F({ r: 5.29, plinth: 6.17, foot: 6.28, base: .85, h: 37.045, room: 2.6, door: .62, deep: 3.29 }); // room：塔心室半宽（内径约 5 米）；door：里面一道小券门的半宽
export const YUETAI = F({ half: 1.915, z0: 6.17, z1: 9.27, y: .9, run: 1.6, n: 5, step: 1.6 });
export const CAUSEWAY = F({ half: 1.5, y: 1.86, z0: -8.2, z1: -26, foot: -6.17, n: 6, cross: -17, crossHalf: 1.4, run: 2, steps: 7 }); // 甬道；cross：两旁各一道小阶，绕塔从这里翻过去（设计）
// ---- 四座房：local 坐标 u 顺着正面、v 朝外；face 是正面朝哪边。大小照 Codex 的 E5（七佛殿，柱网 18×11 米）、E6（无量寿殿，28×17 米）、E8（定光佛堂，12×10 米） ----
// base 台基高、out 台沿比柱网宽、run 踏道长、n 级、step 踏道半宽、foot 柱础的半径、dais 后墙到佛坛的前沿、gate 正中敞开几间
const hall = (o) => { const sum = (l) => l.reduce((a, b) => a + b) / 2; return F({ base: .668, out: 1.5, run: 1.36, n: 4, step: 3, foot: .47, dais: 4.75, inner: [], gate: 3, ...o, bays: F(o.bays), deep: F(o.deep), hw: sum(o.bays), hd: sum(o.deep) }); };
export const SEVEN = hall({ key: 'seven', x: 34, z: 0, y: 0, face: 'w', bays: [3.4, 3.6, 4, 3.6, 3.4], deep: [3.6, 3.8, 3.6], open: true, seats: 7 });
export const DIPA = hall({ key: 'dipa', x: -33, z: 0, y: 0, face: 'e', bays: [3.86, 4.28, 3.86], deep: [3.3, 3.4, 3.3], out: 1.06, step: 2.3, dais: 5.1, gate: 1, open: true, seats: 1 });
export const AMITA = hall({ key: 'amita', x: 0, z: -49, y: 4.2, face: 's', bays: [3.8, 4, 4, 4.4, 4, 4, 3.8], deep: [4.25, 4.25, 4.25, 4.25], base: 1.2, out: 1.6, run: 2.38, n: 7, step: 4.35, foot: .59, dais: 7, inner: [[-10.2, 4.25], [10.2, 4.25]], open: true, seats: 3 });
export const DINING = hall({ key: 'dining', x: -27, z: -30, y: 2.2, face: 's', bays: [3.6, 4.4, 3.6], deep: [4.1, 4.1], step: 2.2, open: false }); // 食堂：位置没写，放西北，是设计；门关着
export const HALLS = F([SEVEN, DIPA, AMITA, DINING]);
export const BELL = F({ x: -21.6, z: -20.4, y: 1.1, hw: 1.52, hd: .96 });         // 食堂前的铁钟（碑：「食堂前古鐵鍾者」）
const TURN = { s: (u, v) => [u, v], w: (u, v) => [-v, u], e: (u, v) => [v, -u] }, BACK = { s: (x, z) => [x, z], w: (x, z) => [z, -x], e: (x, z) => [-z, x] };
export const toWorld = (h, u, v) => { const [x, z] = TURN[h.face](u, v); return [+(h.x + x).toFixed(3), +(h.z + z).toFixed(3)]; };
export const toLocal = (h, x, z) => BACK[h.face](x - h.x, z - h.z);
export const edges = (l) => { let v = -l.reduce((a, b) => a + b) / 2; return [v, ...l.map((w) => (v += w))]; };
export const ZEN = F({ x: -46, z: -31, y: 2.4 });                               // 西方禅院：只露一角
// ---- 逍遥楼、竹管、玉池、跌水、泉：碑和僧传有，位置都是设计。楼、池、管照 Codex 的 E7（24×18 米，两级台地） ----
export const XIAOYAO = F({ x: 34, z: -28, y: 0, terrace: 2.73, upper: 4.95, cliff: -22.85 }); // 南面一道石坎，坎上是池和楼，再往北高一级
export const LOU = F({ x: 38.75, z: -29.45, hx: 4.125, hz: 2.94, y: 3.17 });
export const POOL = F({ x: 31.5, z: -26.78, r: 3.04, water: 3.245 });
export const TAN = F({ x: 31.5, z: -22.33, rx: 2.92, rz: 1.93, water: .27 });    // 跌水下面的小潭
export const SPRING = F({ x: -25, z: -49.5, r: .95, y: 4.4 });
export const SUI = F({ x: -4.6, z: 38, half: 1.75, h: 10.4, base: .7, out: .7 }); // 隋塔：形制没查到，朴素的小砖塔是设计
export const FUSHAN = F({ x: 44, z: 196, y: 31 });                              // 辅山（远景）
export const STREAM = F([[33.6, -22.2], [38.5, -21.6], [44, -20.4], [47.8, -14], [49, -4], [47.6, 14], [44, 34], [35, 54], [26, 72], [23, 96], [18, 130]]);
// ---- 山路 ----
export const PATH = F({ half: 1.35 });
export const pathX = (z) => 7.2 * smooth(21, 60, z);
export const FLIGHTS = F([F({ z0: 50.5, z1: 56.5, n: 10 }), F({ z0: 20, z1: 26, n: 12 }), F({ z0: -32.5, z1: -27, n: 12 })]); // 三段石阶
const AXIS = [[-120, 26], [-80, 10], [-64, 5.6], [-55, 4.3], [-36, 4.1], [-32.5, 3.85], [-27, 1.95], [-17, .7], [-12, 0], [14, 0], [20, -.5], [26, -2.5], [33, -3], [44, -3.9], [50.5, -4.5], [56.5, -6.1], [66, -7.1], [78, -8.3], [110, -13], [150, -15]];
export const axis = (z) => { if (z <= AXIS[0][0]) return AXIS[0][1]; for (let i = 1; i < AXIS.length; i++) if (z <= AXIS[i][0]) { const [a, p] = AXIS[i - 1], [b, q] = AXIS[i]; return p + (q - p) * (z - a) / (b - a); } return AXIS.at(-1)[1]; };
// 平的地方：中心、半宽、多高、边上几米内接回山坡
const FLATS = [[34, 0, 9.4, 13, 0, 6], [-33, 0, 8.6, 9.6, 0, 6], [0, -49, 16.2, 10.8, 4.2, 5], [ZEN.x, ZEN.z, 8, 9, ZEN.y, 5], [SPRING.x, SPRING.z, 2.4, 2, SPRING.y, 4], [DINING.x, DINING.z, 7.4, 6.4, DINING.y, 4.5], [BELL.x, BELL.z, 1.9, 1.5, BELL.y, 2.6]];
const lineGap = (x, z, [a, b], [c, d]) => { const p = c - a, q = d - b, t = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)); return Math.hypot(x - a - p * t, z - b - q * t); };
export const toStream = (x, z) => { let m = 1e9; for (let i = 1; i < STREAM.length; i++) m = Math.min(m, lineGap(x, z, STREAM[i - 1], STREAM[i])); return m; };
// 山坡：向北升约一成；路、塔的四周平顺，别处有起伏，两旁慢慢高起来（浅谷）
export function land(x, z) {
  const a = Math.abs(x), way = 1.9 + 2.7 * smooth(22, 13, z) + 8.4 * smooth(-31, -38, z), still = Math.min(Math.abs(x - pathX(z)) - way, Math.hypot(x, z) - 9.5, Math.abs(z) - 3);
  const m = smooth(0, 7, still), wave = .42 * Math.sin(.21 * x + .13 * z + 1) + .26 * Math.sin(.17 * z - .29 * x + 2) + .13 * Math.sin(.47 * x + .39 * z);
  let h = axis(z) + m * (wave + .045 * Math.max(0, a - 9));
  for (const [cx, cz, rx, rz, y, soft] of FLATS) { const dx = Math.abs(x - cx) - rx, dz = Math.abs(z - cz) - rz; if (dx < soft && dz < soft) h += (y - h) * (1 - smooth(0, soft, Math.hypot(Math.max(0, dx), Math.max(0, dz)))); }
  if (x > 18.5 && x < 53 && z < -15 && z > -44) { // 石坎的两级台地；西边慢慢接回山坡，从那里走得上去
    const X = XIAOYAO, w = smooth(19, 24, x) * (1 - smooth(46, 52, x)) * smooth(-15, -19.5, z) * (1 - smooth(-37, -43, z)); h += (X.terrace * smooth(X.cliff - .4, X.cliff - 1.2, z) + (X.upper - X.terrace) * smooth(-32.8, -33.8, z) - h) * w;
  }
  return h;
}
const onStairs = (h, u, v) => { const top = h.hd + h.out; return Math.abs(u) <= h.step + .1 && v > top && v < top + h.run ? h.y + h.base * (1 - (v - top) / h.run) : null; };
export function elevation(x, z) {
  const a = Math.abs(x), r = Math.hypot(x, z), C = CAUSEWAY, Y = YUETAI;
  if (a <= C.half && z <= C.foot + .3 && z >= C.z1) { const y = z > C.z0 ? TOWER.base + (C.y - TOWER.base) * clamp((C.foot - z) / (C.foot - C.z0)) : C.y; return Math.max(y, land(x, z)); }
  if (a < C.half + C.run && Math.abs(z - C.cross) <= C.crossHalf + .1) { const g = land(C.half + C.run, z); return C.y + (g - C.y) * (a - C.half) / C.run; }
  if (r < TOWER.plinth) return TOWER.base;
  if (a <= Y.half && z > 0 && z < Y.z1 + Y.run) return z <= Y.z1 ? Y.y : Y.y * (1 - (z - Y.z1) / Y.run);
  for (const h of HALLS) { const [u, v] = toLocal(h, x, z); if (Math.abs(u) > h.hw + h.out || Math.abs(v) > h.hd + h.out + h.run) continue; if (Math.abs(v) <= h.hd + h.out) return h.y + h.base; const s = onStairs(h, u, v); if (s !== null) return s; }
  return land(x, z);
}

// ---- 树：[x, z, 大小]。柏为主，少量榆（碑：「委鬱貞柏，掩映天榆」，说的是辅山） ----
export const CYPRESS = F([[-12.5, 17.5, 1.05], [13.4, 18.4, 1.12], [-15.4, -11.4, 1.1], [15.6, -12.6, 1.02], [-10.6, 30.5, .86], [10.4, 33.6, .95], [-17.4, 35.4, 1.1], [16.8, 42, 1.05], [12.2, 52.2, .9], [-3.6, 50.6, .96], [-8.6, -29.6, .82], [9, -30.4, .86], [21.6, 24.4, 1.08], [-21.4, 20.6, 1], [-15.8, -25.4, 1.1], [17.4, -21.6, .92], [-19.6, -44.6, .95]].map(([x, z, s]) => F({ x, z, s, r: .42 * s + .3 })));
export const ELMS = F([[-19.6, 7.4, 1], [19.6, -34.6, .92], [-12.4, 43.6, 1.05], [-31.6, -40.4, 1.1]].map(([x, z, s]) => F({ x, z, s, r: .4 * s + .16 })));
export const STONES = F([[8.8, 24.6, .8], [-7.6, 23.6, .62], [18.6, 31, 1.1], [-22.4, 31.6, 1.2], [-35, -19.4, .8], [20.4, -15.6, .7]].map(([x, z, r]) => F({ x, z, r })));

export function buildSongyue() {
  const blocks = {}, dot = (k, p, r, n = 8) => { blocks[k] = ring(p.x, p.z, r, r, n); }, Y = YUETAI, C = CAUSEWAY, T = TOWER, turned = (r, k) => { const a = (15 + 30 * k) * Math.PI / 180, R = r / Math.cos(Math.PI / 12); return [+(Math.sin(a) * R).toFixed(3), +(Math.cos(a) * R).toFixed(3)]; };
  // 塔的东西两半：外廓、月台和甬道的边、门道、塔心室
  const out = [0, 1, 2, 3, 4, 5].map((k) => turned(T.foot + .27, k)), room = [5, 4, 3, 2, 1, 0].map((k) => turned(T.room - .33, k)), end = Y.z1 + Y.run + .05, turnN = C.cross + C.crossHalf, w = T.door - .13;
  const half = [[Y.half - .3, end], [Y.half + .28, end], [Y.half + .28, 6.7], ...out.slice(1, 5), [1.82, -6.55], [C.half + .32, -6.6], [C.half + .32, turnN], [C.half + C.run, turnN], [C.half + C.run, turnN - .2], [C.half - .2, turnN - .2], [C.half - .2, -6.3], [w, -5.5], [w, -T.room - .05], ...room, [w, T.room + .05], [w, 5.5], [Y.half - .3, 6.2]];
  for (const s of [-1, 1]) {
    blocks[`tower${s}`] = half.map(([x, z]) => [s * x, z]);
    const z = C.cross - C.crossHalf; blocks[`curb${s}`] = [[C.half - .2, z + .2], [C.half + C.run, z + .2], [C.half + C.run, z], [C.half + .32, z], [C.half + .32, -23.8], [C.half - .2, -23.8]].map(([x, q]) => [s * x, q]);
  }
  blocks.sui = box(SUI.x, SUI.z + .35, SUI.half + SUI.out + .3, SUI.half + SUI.out + .65); blocks.cliff = box(34.4, -22.7, 12.2, 1.9); blocks.pool = ring(POOL.x, POOL.z, POOL.r + .6, POOL.r + .6, 14); blocks.tan = ring(TAN.x, TAN.z, TAN.rx + .9, TAN.rz + .9, 12); blocks.spring = ring(SPRING.x, SPRING.z - .55, 2.3, 1.85, 10);
  CYPRESS.forEach((p, i) => dot(`cypress${i}`, p, p.r)); ELMS.forEach((p, i) => dot(`elm${i}`, p, p.r)); STONES.forEach((p, i) => dot(`stone${i}`, p, p.r * 1.3 + .2));
  blocks.dining = box(DINING.x, DINING.z, DINING.hw + DINING.out + .15, DINING.hd + DINING.out + .15); blocks.diningStep = box(DINING.x, DINING.z + DINING.hd + DINING.out + DINING.run / 2 + .1, DINING.step + .1, DINING.run / 2 + .05); blocks.bell = box(BELL.x, BELL.z, BELL.hw + .25, BELL.hd + .25);
  // 敞着的殿：前檐正中的两根柱、两梢间的窗墙
  for (const h of HALLS) if (h.open) {
    const E = edges(h.bays), n = h.bays.length, put = (k, u0, u1, v0, v1) => { const [a, b] = toWorld(h, u0, v0), [c, d] = toWorld(h, u1, v1); blocks[k] = box((a + c) / 2, (b + d) / 2, Math.abs(a - c) / 2, Math.abs(b - d) / 2); }, r = h.foot + .2;
    for (const s of [-1, 1]) put(`${h.key}Window${s}`, s * (h.hw + .1), s * (E[(n + h.gate) / 2] - r), h.hd - r, h.hd + r);
    [...(h.gate > 1 ? [[E[(n - 1) / 2], h.hd], [E[(n + 1) / 2], h.hd]] : []), ...h.inner].forEach(([u, v], i) => { const [x, z] = toWorld(h, u, v); blocks[`${h.key}Post${i}`] = ring(x, z, r, r, 8); });
  }
  // 一座殿在外框上的一圈点：石阶、台沿、门里
  const around = (h) => { const top = h.hd + h.out, s = h.step - .15, e = h.hw + h.out - .35, half_ = [[s, top + h.run + .1], [s, top - .3], [e, top - .3], [e, h.hd + (h.open ? .35 : .5)]]; if (h.open) half_.push([h.hw - .5, h.hd + .34], [h.hw - .5, h.dais - h.hd + .4]); return [...half_, ...half_.map(([u, v]) => [-u, v]).reverse()].map(([u, v]) => toWorld(h, u, v)); };
  const east = around(SEVEN).reverse(), west = around(DIPA).reverse(), north = around(AMITA); // 照外框的方向（从南往东、往北、往西绕一圈）
  if (east[0][1] < 0) east.reverse(); if (west[0][1] > 0) west.reverse(); if (north[0][0] < 0) north.reverse();
  return {
    map: SONGYUE_ID,
    walk: [
      [11.4, 75.6], [11.4, 66], [10.9, 60], [13.6, 56], [18.6, 50], [24, 42], [26.6, 30], [26, 17], [24.8, 13.4], ...east, [24.8, -13.4], [36, -14.6], [40, -15.4], [40, -16.8], [36.4, -17.2], [34, -18.6], [29, -18.6], [25, -19.6], [19.4, -20.4], [19.4, -25.8], [27.6, -25.6], [27.6, -28.4], [24.6, -29.6], [20.2, -32],  [17.4, -36.4], [16.4, -36.2],
      ...north, [-16.4, -36.2], [-16.6, -53], [-20, -55], [-29, -54.6], [-35, -47], [-36.6, -38], [-37, -24], [-32, -16.6], [-24.4, -12], ...west, [-24.4, 12], [-29, 17], [-30.4, 28], [-26, 38.4], [-18, 47.4], [-7, 54], [2.4, 57.6], [3, 66], [3, 75.6],
    ],
    spawn: { x: 7.2, z: 65.2, r: 1 },
    // 往山下走到路的尽头就离开（edge：没有牌子）。接山水寺院菩提林北边的小路（设计）
    objects: { toMountain: { x: 7.2, z: 74.9, hw: 3.8, hd: .6, to: 'mountain', edge: true } },
    arrive: { mountain: { x: 7.2, z: 65.2, r: 1 } },
    stops: [{ key: 'tower', x: 0, z: 15 }, { key: 'room', x: 0, z: 0 }, { key: 'seven', x: 30.6, z: 0 }, { key: 'amita', x: 0, z: -43.4 }, { key: 'pool', x: 25, z: -27 }], // 直达：预览用
    blocks, regions: {}, courts: 0,
    zones: { road: { x0: 3, x1: 11.4, z0: 57, z1: 75.6 }, room: { x0: -T.room, x1: T.room, z0: -T.room, z1: T.room }, tower: { x0: -15, x1: 15, z0: -20, z1: 15 }, pool: { x0: 21.4, x1: 40, z0: -31, z1: -15 }, spring: { x0: -35, x1: -16, z0: -55, z1: -40 } },
  };
}
