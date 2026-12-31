// 静山寺 · 阿旃陀石窟（约 475 年）的地图。东是 +x，北是 -z，单位米。河谷朝东敞开，一道马蹄形的崖从东北绕到西南，谷头是瀑布；窟前的平台高 9 米。
// 真的窟列长约 549 米、崖高约 76 米；这里只取第 16–20 窟一段，崖画成一半高，两头用远景接上。间距、朝向、石阶都是设计，逐条见 docs/sutra/places/ajanta.md。
import { box } from './world.js';

const F = Object.freeze, { abs, min, max, hypot, sin, cos, PI } = Math, smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const AJANTA_ID = 'ajanta';
export const TERRACE = 9, TOP = 38;
// 一座窟：x、z 是窟口正中，turn 0 朝南、1 朝东。自己的座标：u 往右（面向窟里），d 往里多深
export const at = (c, u, d) => (c.turn ? [c.x - d, c.z - u] : [c.x + u, c.z - d]);
export const local = (c, x, z) => (c.turn ? [c.z - z, c.x - x] : [x - c.x, c.z - z]);
// 僧房：porch 廊深，front 前壁的里面，half 大厅一半宽，deep 大厅多深，h 多高；ring 柱圈离墙多远；doors、windows 在前壁的位置
const vihara = (o) => F({ turn: 0, porch: 3, wall: .9, cells: 6, cell: F({ half: .475, h: 1.8, wall: .5, deep: 2.2, room: 1.1, top: 2.05 }), doors: F([[0, .95, 2.65], [-6.6, .62, 2.3], [6.6, .62, 2.3]]), windows: F([[-3.7, .6], [3.7, .6]]), sill: 1, lintel: 2.15, ...o });
// 第 17 窟照 Griffiths 1896 图版 53（平面和各面墙的立面，带比例尺）量：us、ds 是一圈柱的 u 和离前壁多深，cellD 两边小室、backU 后壁小室、end 廊两端小室的门，posts 廊柱，pier 廊两头的石壁从哪里起
export const C17 = vihara({ key: '17', x: -22, z: -30, half: 9.7, deep: 18.9, h: 3.96, porch: 4.05, ph: 4.2, us: F([-5.8, -3.5, -1.34, 1.34, 3.5, 5.8]), ds: F([3.85, 6.1, 8.37, 10.69, 13.07, 15.36]), cellD: F([1.64, 5.02, 7.84, 11.45, 14.39, 17.6]), backU: F([-8, -5.05, 5.05, 8]), end: 2.85, posts: F([-6.6, -3.97, -1.28, 1.28, 3.97, 6.6]), pier: 8.66,
  doors: F([[0, .8, 3], [-7.95, .6, 2.85], [7.8, .6, 2.85]]), windows: F([[-5.65, .73], [5.5, .73]]), sill: 1.25, lintel: 3.25, ante: F({ half: 3, deep: 3.5, post: 1.57 }), shrine: F({ half: 2.7, deep: 6.1, h: 3.7 }), well: F([8.95, 1.86, .36]) });
export const C16 = vihara({ key: '16', x: 7, z: -30, half: 10.1, deep: 19.9, h: 4.65, ph: 3.7, ring: 3.2, ante: null, shrine: F({ half: 3.2, deep: 5, h: 4.4 }) });
// 支提堂：court 前庭（在 d < 0 那一边），nave 中间殿身的一半宽，row 柱的中线，entab 檐部多高，apse 半圆的圆心多深
export const C19 = F({ key: '19', turn: 1, x: -60.1, z: 6, wall: .9, half: 3.66, deep: 14.02, row: 2.1, shaft: 3.35, entab: 1.52, h: 7.42, apse: 11.26, court: F({ half: 5.03, deep: 9.14 }), porch: F({ out: 2.3, half: 1.9, h: 3.55, post: 1.3 }), door: F({ half: .75, h: 2.7 }), window: F({ half: 1.35, sill: 4.1, h: 2.95 }) });
export const inner = (c) => c.porch + c.wall; // 僧房大厅从这么深开始
// 大厅一圈二十根柱、廊前六根：[u, d]
export const ringOf = (c) => (c.us ? { r: c.us[5], a: inner(c) + c.ds[0], b: inner(c) + c.ds[5] } : { r: c.half - c.ring, a: inner(c) + c.ring, b: inner(c) + c.deep - c.ring }); // 一圈柱的中线
export const pillars = (c) => { const { r, a, b } = ringOf(c), out = []; if (c.us) { c.us.forEach((u, i) => { out.push([u, a], [u, b]); if (i && i < 5) out.push([-r, inner(c) + c.ds[i]], [r, inner(c) + c.ds[i]]); }); return out; } for (let i = 0; i < 6; i++) { const u = -r + 2 * r * i / 5; out.push([u, a], [u, b]); if (i && i < 5) { const d = a + (b - a) * i / 5; out.push([-r, d], [r, d]); } } return out; };
export const porchPosts = (c) => (c.posts ? c.posts.map((u) => [u, .52]) : Array.from({ length: 6 }, (_, i) => [(-1 + 2 * (i + .5) / 6) * (c.half - .3), .45]));
export const cellAt = (c) => (c.cellD ? c.cellD.map((d) => inner(c) + d) : Array.from({ length: c.cells }, (_, i) => inner(c) + c.deep * (i + .5) / c.cells)); // 左右两边各六间，门的正中多深
// 支提堂的柱：两边直下去，绕过塔后面，共十七根 [u, d, 往塔心的角度]
export const NAVE = (() => { const n = 17, d0 = 2.55, len = C19.apse - d0, r = C19.row, all = len * 2 + PI * r; return F(Array.from({ length: n }, (_, i) => { const s = all * i / (n - 1); if (s <= len) return [-r, d0 + s, PI / 2]; if (s >= len + PI * r) return [r, d0 + all - s, -PI / 2]; const a = (s - len) / r; return [-cos(a) * r, C19.apse + sin(a) * r, PI / 2 + a]; }).map((q) => F(q.map((v) => +v.toFixed(3))))); })();
export const STUPA = F({ d: C19.apse, r: 1.3 });

// ---------- 河谷 ----------
const RIVER = [[-120, 116], [-64, 90], [-46, 67], [-28, 49], [-8, 39], [16, 34], [44, 33], [76, 35], [120, 33], [200, 36], [340, 44]];
export const riverZ = (x) => { let i = 0; while (i < RIVER.length - 2 && x > RIVER[i + 1][0]) i++; const [p0, p1, p2, p3] = [RIVER[max(0, i - 1)], RIVER[i], RIVER[i + 1], RIVER[min(RIVER.length - 1, i + 2)]], h = p2[0] - p1[0], t = min(1, max(0, (x - p1[0]) / h)), m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[1] + (t3 - t2) * m2; };
export const across = (x, z) => { const s = (riverZ(x + 1) - riverZ(x - 1)) / 2; return (z - riverZ(x)) / hypot(1, s); }; // 离河心多远，北岸是负的
export const WATER = -.95;
// 平台的外沿（走的这一段），从石阶口往西到看瀑布的地方；IN 是同一处崖里面的点，两条线之间铺地
export const EDGE = F([[27.6, -16.6], [20, -19.6], [13, -24], [-34, -24.4], [-44.2, -13], [-44.6, 1], [-44.6, 11], [-44.4, 27], [-39.6, 32], [-41.6, 39], [-50, 41.4]]);
export const INNER = F([[27.6, -33], [20, -33], [13, -33], [-37, -33], [-54, -15.6], [-54, 1], [-54, 11], [-54, 27], [-54, 33], [-55, 38], [-55.5, 41.4]]);
// 崖脚往两头接下去的线：离它越近，土坡越高
const SLOPE = [[300, -88], [200, -72], [120, -56], [72, -42], [40, -31], ...EDGE, [-56, 52], [-70, 66], [-88, 80]];
const beside = (x, z) => { let best = 1e9; for (let i = 1; i < SLOPE.length; i++) { const [ax, az] = SLOPE[i - 1], dx = SLOPE[i][0] - ax, dz = SLOPE[i][1] - az, t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = min(best, hypot(x - ax - dx * t, z - az - dz * t)); } return best; };
const poly = [...EDGE, [-90, 41.4], [-90, -80], [27.6, -80]];
export const onTerrace = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
export const ground = (x, z) => { // 谷底：浅河、平缓的岸，往崖脚升起来的土坡，南边的山
  const a = across(x, z), r = abs(a), bed = 1 - smooth(3.4, 8.2, r), roll = .16 * sin(x * .13 + z * .09) + .1 * sin(z * .23 - x * .07);
  const north = a < 0 && z < 84 ? beside(x, z) : 99, talus = north < 17 ? 7.1 * (1 - smooth(0, 16, north)) ** 1.15 * (1 - smooth(60, 84, z)) : 0, south = a > 0 ? smooth(13, 95, a) * (22 + 7 * sin(x * .031 + 1) + 5 * sin(x * .07 + z * .03)) : 0;
  return .35 + roll * (1 - bed) - 1.75 * bed + talus + south;
};
// 石阶：从河岸顺着崖脚往西上到平台，中间歇一段
const foot = +ground(48, -19).toFixed(2);
export const STAIR = F({ z: -19, half: 1.35, flights: F([{ from: 48, to: 38.6, y0: foot, y1: +((foot + TERRACE) / 2).toFixed(3), n: 22 }, { from: 36.4, to: 27.6, y0: +((foot + TERRACE) / 2).toFixed(3), y1: TERRACE, n: 22 }].map(F)) });
const climb = (x) => { const [a, b] = STAIR.flights; if (x >= a.to) return a.y0 + (a.y1 - a.y0) * min(1, (a.from - x) / (a.from - a.to)); return b.y0 + (b.y1 - b.y0) * min(1, max(0, (b.from - x) / (b.from - b.to))); };
export function elevation(x, z) {
  if (onTerrace(x, z)) return TERRACE;
  if (abs(z - STAIR.z) <= STAIR.half + .35 && x <= 48 && x >= 27) return climb(x);
  return ground(x, z);
}

export const TREES = F([[66, 4, 1.1, 0], [58, -8, .95, 1], [73, -6, 1, 0], [33, 4, 1.05, 1], [21, -3, .8, 0], [8, 4, 1, 0], [-9, 1, .92, 1], [-22, 9, 1.15, 0], [-34, 22, .9, 1], [44, 10, .85, 0]].map(([x, z, s, kind]) => F({ x, z, s, kind }))); // 岸边的树：0 芒果、1 榕（树种是设计）
export const ROCKS = F([[52, 14, .9], [15, 14.5, 1.2], [-4, 17, .8], [71, 14.5, .7], [-41.6, 21, .55], [23.6, -26.8, .7]].map(([x, z, r]) => F({ x, z, r }))); // 崖上掉下来的石头

function hall(c) { // 从廊的左端进去、绕一圈、右端出来
  const k = .34, f = c.porch - k, i = inner(c) + k, w = c.half - k, e = inner(c) + c.deep - k, [, [ld, lh], [rd, rh]] = c.doors, { cell: q } = c;
  const nook = (s, list) => list.flatMap((d) => { const t = s < 0 ? 1 : -1, g = q.half - .31, r = q.room - .3; return [[w, -g], [c.half + q.wall + .3, -g], [c.half + q.wall + .3, -r], [c.half + q.wall + q.deep - .3, -r], [c.half + q.wall + q.deep - .3, r], [c.half + q.wall + .3, r], [c.half + q.wall + .3, g], [w, g]].map(([u, v]) => [s * u, d + v * t]); });
  const l = cellAt(c), A = c.ante, g = q.half - .31, r = q.room - .3, o = e + k + q.wall + .3, far = e + k + q.wall + q.deep - .3, end = (s) => (c.end ? nook(s, [c.end]) : []);
  const behind = (list) => list.flatMap((u) => [[u - g, e], [u - g, o], [u - r, o], [u - r, far], [u + r, far], [u + r, o], [u + g, o], [u + g, e]]), B = c.backU || [], n = A && A.post - .4 - .3; // 前室只从中间两根方柱之间进去
  const back = [...behind(B.filter((u) => u < 0)), ...(A ? [[-n, e], [-n, e + 1.7], [-A.half + k, e + 1.7], [-A.half + k, e + A.deep], [A.half - k, e + A.deep], [A.half - k, e + 1.7], [n, e + 1.7], [n, e]] : []), ...behind(B.filter((u) => u > 0))];
  return [[-w, .2], ...end(-1), [-w, f], [ld - lh + .3, f], [ld - lh + .3, i], [-w, i], ...nook(-1, l), [-w, e], ...back, [w, e], ...nook(1, [...l].reverse()), [w, i], [rd + rh - .3, i], [rd + rh - .3, f], [w, f], ...end(1), [w, .2]].map(([u, d]) => at(c, u, d));
}
function hallBlocks(c, out) {
  const put = (key, u0, u1, d0, d1) => { const [x0, z0] = at(c, u0, d0), [x1, z1] = at(c, u1, d1); out[c.key + key] = box((x0 + x1) / 2, (z0 + z1) / 2, abs(x1 - x0) / 2, abs(z1 - z0) / 2); }, [[, ch], [ld, lh], [rd, rh]] = c.doors, k = .3;
  put('wallL', ld + lh - k, -ch + k, c.porch - k, inner(c) + k); put('wallR', ch - k, rd - rh + k, c.porch - k, inner(c) + k);
  pillars(c).forEach(([u, d], i) => put('pillar' + i, u - .62, u + .62, d - .62, d + .62)); porchPosts(c).forEach(([u, d], i) => put('post' + i, u - .56, u + .56, d - .56, d + .56));
  if (c.pier) for (const s of [-1, 1]) put('pier' + (s < 0 ? 'L' : 'R'), s * (c.pier - .3), s * (c.half + .2), -.3, 1.35);
  if (c.well) { const [u, d, r] = c.well; put('well', u - r - .15, u + r + .15, d - r - .15, d + r + .15); }
}
function chapel() { // 支提堂：门进去，绕侧廊一圈
  const c = C19, k = .3, w = c.half - k, g = c.door.half - k, f = c.wall + k, arc = Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI; return [-cos(a) * w, c.apse + sin(a) * w]; });
  return [[-g, -.3], [-g, f], [-w, f], ...arc, [w, f], [g, f], [g, -.3]];
}

export function buildAjanta() {
  const blocks = {}, C = C19, c = (u, d) => at(C, u, d), ct = C.court, S = STAIR, near = .45;
  TREES.forEach((t, i) => { blocks['tree' + i] = box(t.x, t.z, (t.kind ? .8 : .62) * t.s, (t.kind ? .8 : .62) * t.s); }); ROCKS.forEach((r, i) => { blocks['rock' + i] = box(r.x, r.z, r.r + .25, r.r + .2); });
  hallBlocks(C17, blocks); hallBlocks(C16, blocks);
  NAVE.forEach(([u, d], i) => { const [x, z] = c(u, d); blocks['nave' + i] = box(x, z, .46, .46); }); { const [x, z] = c(0, STUPA.d), r = STUPA.r + .28, q = r * .72; blocks.stupa = [[x - q, z - r], [x + q, z - r], [x + r, z - q], [x + r, z + q], [x + q, z + r], [x - q, z + r], [x - r, z + q], [x - r, z - q]]; }
  for (const s of [-1, 1]) { const [x, z] = c(s * C.porch.post, -C.porch.out + .3); blocks['gate' + (s < 0 ? 'L' : 'R')] = box(x, z, .5, .5); }
  const lip = (i, dx, dz) => [EDGE[i][0] + dx, EDGE[i][1] + dz];
  return {
    map: AJANTA_ID,
    walk: [
      [92.6, 24], [60, 23], [32, 21.5], [6, 23.5], [-16, 30], [-27, 33], [-31, 27], [-27, 14], [-14, 8], [6, 9], [24, 1], [38, -5], [47.6, -13], [48, S.z + S.half], // 河的北岸
      [27.4, S.z + S.half], lip(1, .4, -.5), lip(2, 0, -near), lip(3, 0, -near), lip(4, -near, 0), lip(5, -near, 0), lip(6, -near, 0), lip(7, -near, .2), lip(8, -.7, .1), lip(9, -.4, -near), [-49.6, 40.6], [-49.6, 33], [-50.4, 30], // 石阶、平台的外沿、看瀑布
      [-50.5, 12], c(-ct.half + .4, -ct.deep + .3), c(-ct.half + .4, -.4), c(-C.door.half + .3, -.4), ...chapel().slice(1, -1).map(([u, d]) => c(u, d)), c(C.door.half - .3, -.4), c(ct.half - .4, -.4), c(ct.half - .4, -ct.deep + .3), [-50.5, 0], // 第 19 窟
      [-49.6, -12], [-37.5, -26.6], [-34, -28.9], [C17.x - C17.half + .34, -28.9], ...hall(C17), [C17.x + C17.half - .34, -28.9], [C16.x - C16.half + .34, -28.9], ...hall(C16), [C16.x + C16.half - .34, -28.9], [26.6, -29.4], [26.6, S.z - S.half], [48, S.z - S.half], [54, -22], [70, -20], [92.6, -10],
    ].map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]),
    spawn: { x: 85, z: 9, r: 1.4 },
    objects: { toMogao: { x: 91.8, z: 7, hw: .8, hd: 17, to: 'mogao', edge: true } }, // 谷口：回莫高窟（设计）
    arrive: { mogao: { x: 85, z: 9, r: 1.4 } },
    blocks, regions: {}, courts: 0,
    zones: { bank: { x0: -30, x1: 92, z0: -20, z1: 33 }, terrace: { x0: -50, x1: 27, z0: -30, z1: -20 }, look: { x0: -50, x1: -40, z0: 30, z1: 41 }, cave16: { x0: C16.x - C16.half, x1: C16.x + C16.half, z0: -54, z1: -30 }, cave17: { x0: C17.x - C17.half, x1: C17.x + C17.half, z0: -57.5, z1: -30 }, cave19: { x0: -75, x1: -60, z0: 2, z1: 10 } },
  };
}
