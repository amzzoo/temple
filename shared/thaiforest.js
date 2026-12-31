// 静山寺 · 泰国东北的森林道场（约 1930–1949 年，雨安居中段，雨后清晨、托钵以前）的地图。x 向东，北是 -z，单位米，原点是会堂正中。
// 有依据的只有几样：雨安居要有屋、不能住伞下；屋的上限长 3 米宽 1.75 米（僧残第六条，一搩手取 25 厘米）；经行道长约 18 米；屋架高约 1 米；有井、有水缸、有会堂。
// 其余的平面、尺寸、朝向都是设计。逐条见 docs/sutra/places/thai-forest.md。服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

const F = Object.freeze, { abs, min, max, hypot, sin, cos, PI } = Math, clamp = (v) => max(0, min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const THAI_ID = 'thaiforest';

// ---------- 会堂：6 × 8 米，四面开，门（踏步）朝东 ----------
export const HALL = F({ x: 0, z: 0, hw: 3, hd: 4, rise: .9, step: 1.1, run: 1.05, n: 3, eave: 3.0, ridge: 5.6, out: 1.15 }); // eave、ridge 从地面算起
export const HALL_POSTS = F([...[-3.7, -1.25, 1.25, 3.7].flatMap((z) => [-2.7, 2.7].map((x) => F([x, z]))), F([0, -3.7]), F([0, 3.7])]);
export const ALTAR = F({ x: -2.05, z: 0, hw: .3, hd: .55, h: .5 });         // 小供台和一盏油灯：不放像（设计）
// ---------- 井、三个水缸（喝、洗脚、洗钵）、放钵的架、晾衣的竹竿 ----------
export const WELL = F({ x: 9.4, z: 9.2, r: .6, high: .45 });
export const JARS = F([F({ x: 6.1, z: 8.1, r: .36 }), F({ x: 6.7, z: 9.2, r: .34 }), F({ x: 6.2, z: 10.4, r: .37 })]);
export const RACK = F({ x: 5.4, z: -4.6, hw: .95, hd: .3, h: .78 });
// ---------- 六间茅篷：自己的坐标 u 往右（面向屋外看出去的左手边是 -u）、v 朝门口。屋 2.85 × 1.75，前廊 1.2，踏步三级 ----------
export const KUTI = F({ hw: .875, back: -2.025, wall: .825, front: 2.025, rise: 1, run: .95, n: 3, step: .5, door: .45, eave: 1.7, ridge: 2.75, out: .6 }); // eave、ridge 从地板算起
const kuti = (x, z, face, path) => F({ x, z, face, open: false, path: F(path) }); // path：经行道的正中 [x, z]，东西向 18 米
export const KUTIS = F([F({ ...kuti(-26, 40.5, 'e', [-27, 34.6]), open: true }), kuti(-56, 19, 'e', [-54.5, 12.6]), kuti(-55, -18, 'e', [-53.5, -11.8]), kuti(-28, -47, 's', [-28, -40]), kuti(8, -50.5, 's', [8, -43.6]), kuti(45, -33, 'w', [43, -26.6])]);
export const WALKWAY = F({ half: 9, wide: .5 });
const OUT = { s: (u, v) => [u, v], e: (u, v) => [v, -u], w: (u, v) => [-v, u] }, IN = { s: (x, z) => [x, z], e: (x, z) => [-z, x], w: (x, z) => [z, -x] };
export const toWorld = (k, u, v) => { const [x, z] = OUT[k.face](u, v); return [+(k.x + x).toFixed(3), +(k.z + z).toFixed(3)]; };
export const toLocal = (k, x, z) => IN[k.face](x - k.x, z - k.z);
export const LATRINES = F([F({ x: 55, z: 21, r: 1.1 }), F({ x: -60, z: 48, r: 1.1 })]);
export const DRYING = F([F({ x: -20.6, z: 45.4, half: 1.5 }), F({ x: 13.6, z: 3.2, half: 1.7 })]); // 晾衣的竹竿，东西向

// ---------- 小径：人走出来的，不铺 ----------
export const GATE = F({ x: 16, half: 2.6, z: 59 });                          // 林边的路口，往南出去
// 点和点之间顺成弯的（Catmull-Rom），每段四小截
const line = (...p) => { const out = [p[0]]; for (let i = 1; i < p.length; i++) { const [a, b, c, d] = [p[max(0, i - 2)], p[i - 1], p[i], p[min(p.length - 1, i + 1)]]; for (let j = 1; j <= 4; j++) { const t = j / 4, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((k) => +(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)).toFixed(2))); } } return F(out.map((q) => F(q))); };
export const TRAILS = F([
  line([16, 66], [16, 56], [14.6, 47], [17.4, 37], [16, 27], [12, 18], [10, 12]),
  line([4, 13], [-7, 18], [-14.5, 26.5], [-24, 30.4], [-36, 27.6], [-43.4, 20], [-43, 8], [-42.6, -4], [-40.6, -17], [-37, -28], [-28, -36], [-14, -35.4], [0, -39.4], [15, -38.4], [26, -31], [28.4, -19], [25, -7], [17, 2], [11, 8]),
  line([-16.6, 28], [-17.8, 35], [-21.4, 40.5]), line([-43.4, 19], [-52, 19]), line([-41, -17], [-51, -18]), line([-28, -36], [-28, -43]), line([8, -39], [8, -46.6]), line([27, -28], [34, -31.6], [41, -33]),
  line([17, 4], [30, 11], [43, 16], [53, 20.4]), line([-38, 27.4], [-47, 36], [-57.6, 46]),
]);
const gap = (x, z, [a, b], [c, d]) => { const p = c - a, q = d - b, t = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)); return hypot(x - a - p * t, z - b - q * t); };
export const toTrail = (x, z) => { let m = 1e9; for (const l of TRAILS) for (let i = 1; i < l.length; i++) m = min(m, gap(x, z, l[i - 1], l[i])); return m; };
// 扫净的沙地：会堂前到井边、每间茅篷前的小院。回传离边多远，里面是负的
export const YARD = F({ x: 7.5, z: 4.6, rx: 13.5, rz: 13.2 });
export function toSand(x, z) {
  let m = (hypot((x - YARD.x) / YARD.rx, (z - YARD.z) / YARD.rz) - 1) * 13 + .7 * sin(x * .5 + z * .31) + .45 * sin(z * .9 - x * .43);
  for (const k of KUTIS) { const [u, v] = toLocal(k, x, z); m = min(m, (hypot(u / 3.7, (v - 1.2) / 5.1) - 1) * 4 + .3 * sin(x * 1.1 + z * .7)); m = min(m, hypot(max(0, abs(x - k.path[0]) - WALKWAY.half), z - k.path[1]) - WALKWAY.wide); }
  return m;
}
export const toWalk = (x, z) => { let m = 1e9; for (const { path: [a, b] } of KUTIS) m = min(m, hypot(max(0, abs(x - a) - WALKWAY.half), z - b) - WALKWAY.wide); return m; };

// ---------- 高低：林地轻轻起伏，沙地、小院、经行道是平的，小径踩低一点；会堂、茅篷的地板抬起来 ----------
export function land(x, z) {
  const still = smooth(0, 7, toSand(x, z)), wave = .34 + .30 * sin(x * .105 + 1.3) * cos(z * .092) + .16 * sin(x * .21 - z * .17 + 2);
  return wave * still - .07 * (1 - smooth(.3, 1.5, toTrail(x, z))) * still + (abs(x) > 62 || abs(z) > 56 ? .03 * max(abs(x) - 62, abs(z) - 56, 0) * still : 0);
}
const climb = (rise, run, n, t) => rise * (1 - clamp(t / run)); // t：离台边多远
export function elevation(x, z) {
  const h = HALL; if (abs(x) <= h.hw && abs(z) <= h.hd) return h.rise;
  if (x > h.hw && x < h.hw + h.run && abs(z) <= h.step) return climb(h.rise, h.run, h.n, x - h.hw);
  const k = KUTIS[0], K = KUTI, [u, v] = toLocal(k, x, z);
  if (abs(u) <= K.hw && v >= K.back && v <= K.front) return K.rise;
  if (abs(u) <= K.step && v > K.front && v < K.front + K.run) return climb(K.rise, K.run, K.n, v - K.front);
  return land(x, z);
}

// ---------- 树：干直、二十到二十八米（资料只说 Shorea obtusa 十到三十米，取多高是设计）。kind：0 娑罗属（主树）1 大叶龙脑香 2 榄仁（小、稀） ----------
export const BOUND = F({ x: 65, z0: -57, z1: 54 });
const busy = (x, z, r) => toSand(x, z) < r + 1.1 || toTrail(x, z) < r + 1.25 || LATRINES.some((p) => hypot(x - p.x, z - p.z) < 3) || DRYING.some((p) => abs(x - p.x) < p.half + 1.4 && abs(z - p.z) < 1.6);
const seen = (x, z) => z > 9 && z < 43 && gap(x, z, [15, 56], [3, 0]) < 2.6; // 刚到时望得见会堂
function forest() { // 先放几棵定好的（到达处两旁、会堂后面），其余照种子撒
  const out = [[7.9, 43.2, .54, 26.5, 1], [20.9, 41.2, .47, 27.5, 0], [4.6, 31.4, .43, 25, 0], [21.6, 30.4, .5, 26, 1], [-7.6, -5.4, .5, 27, 1], [-8.4, 7.2, .42, 25, 0], [22.6, -6.6, .47, 26, 0], [23.4, 14.6, .45, 25.5, 0]].map(([x, z, r, h, kind]) => ({ x, z, r, h, kind, turn: x * 1.7 }));
  let n = 78201; const rnd = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296, r2 = (v) => +v.toFixed(2);
  for (let i = 0; i < 5200 && out.length < 168; i++) {
    const x = r2((rnd() * 2 - 1) * (BOUND.x + 1)), z = r2(BOUND.z0 - 1 + rnd() * (BOUND.z1 - BOUND.z0 + 2)), a = rnd(), kind = a < .56 ? 0 : a < .8 ? 1 : 2, big = rnd(), r = kind === 2 ? .15 + .1 * big : .25 + .24 * big * big + (kind === 1 ? .05 : 0), h = kind === 2 ? 11 + 6 * big : 20 + 8 * (.35 * rnd() + .65 * big), turn = r2(rnd() * 6.28);
    if (busy(x, z, r) || seen(x, z) || out.some((t) => hypot(t.x - x, t.z - z) < 4.3 + 4 * (t.r + r))) continue; out.push({ x, z, r: r2(r), h: r2(h), kind, turn });
  }
  return out.map(F);
}
export const TREES = F(forest());

export function buildThaiForest() {
  const blocks = {}, H = HALL, K = KUTI, k = .3, g = GATE, b = BOUND;
  // 会堂：三面低栏和台边、踏步两旁、柱、供台
  blocks.hallWest = box(-H.hw, 0, k, H.hd + k); for (const s of [-1, 1]) { const m = (H.step + H.hd) / 2; blocks['hallEnd' + s] = box(0, s * H.hd, H.hw + k, k); blocks['hallEast' + s] = box(H.hw, s * (m + .1), k, (H.hd - H.step) / 2 + .1); blocks['hallStep' + s] = box(H.hw + H.run / 2 + .1, s * (H.step + .22), H.run / 2 + .15, .22); }
  HALL_POSTS.forEach(([x, z], i) => { blocks['post' + i] = box(x, z, abs(x) < 1 ? .4 : .3, abs(x) < 1 ? .4 : .3); });
  blocks.altar = box(ALTAR.x - .2, ALTAR.z, ALTAR.hw + .4, ALTAR.hd + k);
  blocks.well = ring(WELL.x, WELL.z, WELL.r + .5, WELL.r + .5, 10); JARS.forEach((j, i) => { blocks['jar' + i] = ring(j.x, j.z, j.r + .28, j.r + .28, 8); }); blocks.rack = box(RACK.x, RACK.z, RACK.hw + .25, RACK.hd + .25);
  // 茅篷：第一间进得去（墙、廊边的栏、踏步两旁）；其余门掩着，整间挡住
  KUTIS.forEach((q, i) => {
    const put = (key, u0, u1, v0, v1) => { const [x0, z0] = toWorld(q, u0, v0), [x1, z1] = toWorld(q, u1, v1); blocks[`kuti${i}${key}`] = box((x0 + x1) / 2, (z0 + z1) / 2, abs(x1 - x0) / 2, abs(z1 - z0) / 2); };
    if (!q.open) return put('', -K.hw - .4, K.hw + .4, K.back - .4, K.front + K.run + .1);
    put('Back', -K.hw - k, K.hw + k, K.back - k, K.back + .38);
    for (const s of [-1, 1]) { put('Side' + s, s * (K.hw - .37), s * (K.hw + k), K.back, K.front + .05); put('Door' + s, s * (K.door - .27), s * K.hw, K.wall - .3, K.wall + .3); put('Step' + s, s * (K.step - .08), s * (K.step + .36), K.front - .1, K.front + K.run); }
    { const [x, z] = toWorld(q, .5, -1.5); blocks[`kuti${i}Shelf`] = box(x, z, .32, .3); }
  });
  LATRINES.forEach((p, i) => { blocks['latrine' + i] = box(p.x, p.z, p.r + .3, p.r + .3); }); DRYING.forEach((p, i) => { blocks['robe' + i] = box(p.x, p.z, p.half + .3, .34); });
  TREES.forEach((t, i) => { if (abs(t.x) < b.x + 1 && t.z > b.z0 - 1 && t.z < b.z1 + 1) blocks['tree' + i] = ring(t.x, t.z, +(t.r * 1.6 + .32).toFixed(2), +(t.r * 1.6 + .32).toFixed(2), 7); });
  return {
    map: THAI_ID,
    walk: [[-b.x, b.z0], [b.x, b.z0], [b.x, b.z1], [g.x + g.half, b.z1], [g.x + g.half, g.z], [g.x - g.half, g.z], [g.x - g.half, b.z1], [-b.x, b.z1]],
    spawn: { x: 15.2, z: 49.4, r: 1.2 },
    objects: { toBamboo: { x: g.x, z: g.z - .7, hw: g.half, hd: .7, to: 'bamboo', edge: true } }, // 林边的路往南出去：回竹林精舍（设计）
    arrive: { bamboo: { x: 15.2, z: 49.4, r: 1.2 } },
    blocks, regions: {}, courts: 0,
    zones: {
      yard: { x0: -4, x1: 20, z0: -8, z1: 17 }, hall: { x0: -H.hw, x1: H.hw, z0: -H.hd, z1: H.hd }, gate: { x0: 10, x1: 22, z0: 40, z1: 58 },
      ...Object.fromEntries(KUTIS.map((q, i) => [`kuti${i + 1}`, { x0: q.x - 5, x1: q.x + 5, z0: q.z - 5, z1: q.z + 5 }])), ...Object.fromEntries(KUTIS.map(({ path: [x, z] }, i) => [`walk${i + 1}`, { x0: x - 9, x1: x + 9, z0: z - .5, z1: z + .5 }])),
    },
  };
}
