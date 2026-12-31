// 静山寺 · 婆罗浮屠的地图（#778）：约 830 年，刚落成，隐基已经封在石脚里。x 向东，北是 -z，单位米，原点是中央大塔的中心，外院铺石的地面是 0。
// 各环的内外径、层高照 docs/sutra/places/borobudur.md 第三、四节；山丘、东路、田是设计。
// 方的几层用 d = max(|x|, |z|)，圆台用半径 r。层层内收，每个 (x, z) 只属于一环；环和环之间是墙带，只有四面正中的阶梯穿过去。
import { box } from './world.js';

export const BOROBUDUR_ID = 'borobudur';
const F = Object.freeze, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- 各层 ----
export const COURT = 75.8;                                    // 外院铺石的半边
export const FOOT = F({ d: 61.5, y: 1.76 });                  // 石脚（封住隐基的那一圈）：外沿、第二层台的高
export const DECK = F({ out: 54.8, in: 49.3, y: 4.04 });      // 第一平台
export const GALLERIES = F([[48.4, 46.6, 6.08], [42.6, 40.8, 8.4], [36.8, 34.9, 10.7], [31.05, 29.05, 13.3]].map(([out, inn, y]) => F({ out, in: inn, y }))); // 四道廊：地面的外沿、内沿、高
export const ROUNDS = F([[25.6, 19.1, 15.8, 32, 23.3], [19.1, 13.1, 17.6, 24, 16.8], [13.1, 8, 19.2, 16, 10.8]].map(([out, inn, y, n, at]) => F({ out, in: inn, y, n, at }))); // 三层圆台：外、内半径、高、几座塔、塔心的半径
export const MAIN = F({ r: 8, bell: 4.95, top: 16.1 });       // 中央大塔：底座的半径、钟身的半径、总高（从第三圆台起）
export const WAY = F({ half: .81, gate: 2, wall: 1.845 });    // 阶梯：里面的半宽、门的半宽、连两边矮墙的半宽
// 四面正中的阶梯，从外往里：a1 是脚下、a0 是顶上（离塔心多远）、y0 → y1、n 级。前七段在方的几层，后两段在圆台上
export const FLIGHTS = F([[64.2, 61.5, 0, FOOT.y, 8], [58.1, 54.8, FOOT.y, DECK.y, 10], [52.07, 49, DECK.y, 6.08, 9], [46.4, 43.3, 6.08, 8.4, 10], [40.6, 37.5, 8.4, 10.7, 10], [34.75, 31.5, 10.7, 13.3, 11], [28.95, 25.9, 13.3, 15.8, 11], [19.1, 16.7, 15.8, 17.6, 8], [13.1, 11, 17.6, 19.2, 7]].map(([a1, a0, y0, y1, n]) => F({ a1, a0, y0, y1, n })));
export const LEDGE = .17;                                     // 塔、墙脚离人至少多远（和半宽一起定走道的边）
// 圆台上每座塔的角度（0 朝东，往南为正）：四面正中各空出一条阶梯，其余均分
export const stupasOn = ({ n, at }) => { const q = n / 4, open = (WAY.half + .32) / at, step = (Math.PI / 2 - 2 * open) / q; return Array.from({ length: n }, (_, i) => Math.floor(i / q) * Math.PI / 2 + open + step * (i % q + .5)); };
export const STUPA = F({ foot: 1.945, bell: 1.0625, inner: .675, h: 4.03 }); // 漏孔塔：座的半径、壳的外半径、内半径、总高
export const footOf = (k) => (k === 2 ? .92 : k === 1 ? .98 : 1); // 第三圆台要让出阶梯，塔座收一点（设计）

// ---- 地：塔在小山顶上，外院外面缓缓低下去；东路顺着坡下到平原（设计） ----
export const ROAD = F({ half: 2.6, x1: 150, drop: .078 });
const PLAIN = -15;
export function land(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), d = Math.max(ax, az), out = d < COURT ? 0 : Math.hypot(Math.max(0, ax - COURT + 9), Math.max(0, az - COURT + 9)) - 9; if (out <= 0) return -.236;
  const roll = (.6 * Math.sin(.071 * x + .05 * z + 1) + .5 * Math.sin(.083 * z - .046 * x + 2.2)) * smooth(4, 40, out), hill = PLAIN * smooth(0, 118, out) * (.62 + .38 * smooth(0, 40, out)) + roll;
  const road = -.236 - ROAD.drop * Math.max(0, x - COURT) * smooth(COURT, COURT + 8, x), k = x > 0 ? smooth(15, 4.6, az) * smooth(330, 215, x) : 0; return hill + (Math.max(PLAIN + .4, road) - hill) * k;
}

// ---- 高低 ----
export const stepAt = (f, a) => f.y0 + (f.y1 - f.y0) * Math.min(f.n, Math.ceil(clamp((f.a1 - a) / (f.a1 - f.a0)) * f.n)) / f.n;
const RAMP = [[FOOT.d + .1, 0], [FOOT.d - .1, FOOT.y], [DECK.out + .1, FOOT.y], [DECK.out - .1, DECK.y], [DECK.in, DECK.y], ...GALLERIES.flatMap((g) => [[g.out, g.y], [g.in, g.y]]), [25.9, ROUNDS[0].y]]; // 墙带里不能走，高低顺着内插：飞过去的时候不会一跳一跳
export function elevation(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), d = Math.max(ax, az), t = Math.min(ax, az), r = Math.hypot(x, z);
  if (t < WAY.gate && d < FLIGHTS[0].a1 && d >= 25.9) { let y = 0; for (const f of FLIGHTS) { if (d >= f.a1) break; if (d > f.a0) { if (t < WAY.wall) return stepAt(f, d); break; } y = f.y1; } return y; } // 正中的阶梯和门槛
  if (t < WAY.half + .1) for (const f of FLIGHTS.slice(7)) if (d <= f.a1 && d > f.a0) return stepAt(f, d);
  if (r < 13.1) return ROUNDS[2].y; if (r < 19.1) return ROUNDS[1].y; if (d < 25.9) return ROUNDS[0].y;
  if (d >= COURT) return land(x, z); if (d >= RAMP[0][0]) return 0;
  for (let i = 1; i < RAMP.length; i++) if (d >= RAMP[i][0]) { const [a, p] = RAMP[i - 1], [b, q] = RAMP[i]; return q + (p - q) * (d - b) / (a - b || 1); }
  return ROUNDS[0].y;
}
// 在哪一圈：0 到 3 是四道廊，4 是在墙带里的阶梯上，-1 是外面，5 是圆台
export function ringAt(x, z) { const d = Math.max(Math.abs(x), Math.abs(z)); if (d > DECK.in) return -1; if (d < 25.9) return 5; const k = GALLERIES.findIndex((g) => d <= g.out && d >= g.in); return k < 0 ? 4 : k; }

// ---- 走不进去的地方 ----
const W = .62, PAD = .3, N = (v) => +v.toFixed(3);
// 一条墙带在一个角上的那一块：从 x 轴的阶梯边绕到 z 轴的阶梯边。wing：阶梯往外伸出的那一段两边的矮墙
const corner = (sx, sz, inn, out, wing) => { const w2 = WAY.wall + .1, o = wing ? [[wing, W], [wing, w2], [out, w2]] : [[out, W]]; return [...o, [out, out], ...o.map(([a, b]) => [b, a]).reverse(), [W, inn], [inn, inn], [inn, W]].map(([x, z]) => [N(sx * x), N(sz * z)]); };
const arc = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [N(r * Math.cos(t)), N(r * Math.sin(t))]; });
// 圆的墙带、塔的一圈：在两条轴之间的那一截，轴上空出阶梯
const slice = (q, r0, r1, n) => { const a = (r) => Math.asin(W / r), q0 = q * Math.PI / 2, q1 = q0 + Math.PI / 2; return [...arc(r1, q0 + a(r1), q1 - a(r1), n), ...arc(r0, q0 + a(r0), q1 - a(r0), n).reverse()]; };
export function buildBorobudur() {
  const blocks = {}, G = GALLERIES, bands = { foot: [DECK.out - PAD, FOOT.d + PAD, FLIGHTS[0].a1], rail: [G[0].out - PAD, DECK.in + PAD, FLIGHTS[2].a1], wall1: [G[1].out - PAD, G[0].in + PAD], wall2: [G[2].out - PAD, G[1].in + PAD], wall3: [G[3].out - PAD, G[2].in + PAD] };
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => {
    for (const [k, [inn, out, wing]] of Object.entries(bands)) blocks[k + q] = corner(sx, sz, inn, out, wing);
    // 第四廊里面的墙、第一圆台外圈的塔：外边是方的，里边是圆的
    const o = G[3].in + PAD, r = ROUNDS[0].in + 2.2, a = Math.asin(W / r); blocks['wall4' + q] = [[N(sx * o), N(sz * W)], [N(sx * o), N(sz * o)], [N(sx * W), N(sz * o)], ...arc(r, a, Math.PI / 2 - a, 10).reverse().map(([x, z]) => [N(sx * x), N(sz * z)])];
    blocks['round1' + q] = slice(q, ROUNDS[1].in + 1.8, ROUNDS[0].in + .1, 9); blocks['round2' + q] = slice(q, 8.75, ROUNDS[1].in + .1, 7);
  });
  blocks.main = arc(MAIN.r + .45, 0, 2 * Math.PI, 20).slice(0, -1);
  LIONS.forEach((l, i) => { if (l.y !== FOOT.y) blocks['lion' + i] = box(l.x, l.z, .62 * l.s, .62 * l.s); }); // 石脚上面那一对站的地方本来就走不到
  const c = COURT - 1, m = 7.5, e = ROAD.x1;
  return {
    map: BOROBUDUR_ID,
    walk: [[-c, -c], [c, -c], [c, -m], [96, -m], [120, -m - 1.5], [e, -m - 1.5], [e, m + 1.5], [120, m + 1.5], [96, m], [c, m], [c, c], [-c, c]],
    spawn: { x: 139, z: 0, r: 1.4 },
    // 东路往下走到头就离开（edge：没有牌子）。接桑奇西门外下山的路：石塔到石塔，一直朝着日落的方向走（两处实际隔着海，连在一起是设计）
    objects: { toSanchi: { x: e - .7, z: 0, hw: .8, hd: m + 1, to: 'sanchi', edge: true },
      toMaitreya: { x: -c + .7, z: 0, hw: .8, hd: 2.4, to: 'maitreya', edge: true } }, // 外院正西的路口，两头石狮中间：去弥勒楼阁（#794）。第二廊的墙上刻的是善财参学，参到弥勒（连在一起是设计）
    arrive: { sanchi: { x: 139, z: 0, r: 1.4 }, maitreya: { x: -69.5, z: 0, r: 1 } },
    stops: [{ key: 'court', x: 72, z: 0 }, { key: 'gallery1', x: 47.5, z: 6 }, { key: 'gallery2', x: 41.7, z: 6 }, { key: 'terrace', x: 20.2, z: 0 }, { key: 'top', x: 9.4, z: 0 }], // 直达：预览用
    blocks, regions: {}, courts: 0,
    zones: { road: { x0: COURT, x1: e, z0: -m, z1: m }, gallery1: { x0: -G[0].out, x1: G[0].out, z0: -G[0].out, z1: G[0].out }, gallery2: { x0: -G[1].out, x1: G[1].out, z0: -G[1].out, z1: G[1].out }, terrace: { x0: -25.6, x1: 25.6, z0: -25.6, z1: 25.6 } },
  };
}
// 三十二头石狮（依据见 borobudur.md 第三节）。外院四面路口各一对，隔着路相对而坐，中间 7.38 米；往上两段阶梯的脚下、第一道门的两边，各一对小的，脸朝外。yaw：脸朝 (sin, cos)；s：和 1.457 米高的样子比
export const LIONS = F([0, 1, 2, 3].flatMap((k) => [[73.4, 3.69, 0, 1.167, 1], [65.2, 2.35, 0, .647, 0], [59, 2.35, FOOT.y, .647, 0], [50, 2.45, DECK.y, .647, 0]].flatMap(([a, t, y, s, face]) => [-1, 1].map((h) => { const c = [1, 0, -1, 0][k], n = [0, 1, 0, -1][k]; return F({ x: N(a * c - h * t * n), z: N(a * n + h * t * c), y, s, yaw: face ? Math.atan2(h * n, -h * c) : Math.atan2(c, n), k }); }))));
