// 静山寺 · 忉利天的地、池、平台外缘（#710）。位置只从 shared/trayastrimsa.js 读；路怎么连、外缘的样子是设计。
import * as T from '../vendor/three.module.min.js';
import { CITY, GARDENS, GROUND_HALF as G, HALL, NAGA, PALACE, PONDS, POOL, SHORE, STAIRS, TREE } from '../shared/trayastrimsa.js';
import { EDGE_Z } from './jeweled-stairs.js';
import { summit } from './traya-summit.js';
import { C, K, Mould, SEVEN, TAU, rgb } from './traya-mould.js';
import { PLAN, texture } from './traya-look.js';

export const RIM = G + 8, CLOUD_Y = -23.5, SOUTH = 8; // 平台画到 RIM；G 以外不能走。SOUTH：南北入口的半宽
const [LANE0, LANE1] = EDGE_Z, g = GARDENS.east.x, W = CITY.half, h = HALL.half, front = PALACE.z + PALACE.half + PALACE.front;
// 阶道 [x0, z0, x1, z1, 半宽]。堂北到帝释宫、堂东到麤涩园各有「二階道」（长阿含二十）
export const ROADS = (() => {
  const out = [[0, h, 0, RIM, 6], [-g, 0, -h, 0, 5], [0, -RIM, 0, -104, 6], [-46, -28, 46, -28, 2.4], [-46, -105, 46, -105, 3.2], [-g, 48, g, 48, 3.4], [-107, 93, 107, 93, 1.7], [-107, -93, -48, -93, 1.7], [48, -93, 107, -93, 1.7], [93, -107, 93, 107, 1.7], [-93, -107, -93, 107, 1.7]], span = (a, b) => [Math.min(a, b), Math.max(a, b)];
  for (const s of [-1, 1]) {
    out.push([h, s * 3.4, g, s * 3.4, 2.6], [s * 3.4, front - .5, s * 3.4, -h, 2.4], [-22, s * 22, 22, s * 22, 2.4], [s * 22, -22, s * 22, 22, 2.4], [s * 46, -105, s * 46, -28, 3], [s * 48, -28, s * 48, 126, 3.4]);
    const [a, b] = span(s * 33, s * g); out.push([a, -48, b, -48, 3.4]);
    for (const e of [-1, 1]) { const [p, q] = span(e * 92, e * g), [r, t] = span(e * 100, e * g); out.push([s * 96, p, s * 96, q, 3], [p, s * 96, q, s * 96, 3], [s * 48, r, s * 48, t, 3]); }
  }
  out.push([-g, -g, SHORE - 2, -g, 4.5], [-g, g, g - 16, g, 4.5], [-g, -g, -g, g, 4.5], [g, 2 - SHORE, g, g - 16, 4.5], [g, STAIRS.lanes[1].z, STAIRS.x0, STAIRS.lanes[1].z, 8.5]);
  return out;
})();
const gapTo = ([x0, z0, x1, z1, w], x, z) => { const qx = Math.max(x0 - x, x - x1) - (x0 === x1 ? w : 0), qz = Math.max(z0 - z, z - z1) - (x0 === x1 ? 0 : w); const ox = Math.max(qx, 0), oz = Math.max(qz, 0); return Math.min(Math.max(qx, qz), 0) + Math.sqrt(ox * ox + oz * oz); };
export const roadGap = (x, z) => ROADS.reduce((d, r) => Math.min(d, gapTo(r, x, z)), 99); // 离最近的阶道边多远，里面是负的
// 地面图：红 = 离阶道边的距离（-8 到 8 米），绿 = 高墙、宫殿、树冠底下的暗处
export function* planTexture(n, trees) {
  const d = new Float32Array(n * n).fill(8), a = new Float32Array(n * n), s = PLAN * 2 / n, clip = (v) => Math.min(n - 1, Math.max(0, Math.round((v + PLAN) / s)));
  const over = (x0, z0, x1, z1, fn) => { for (let j = clip(z0); j <= clip(z1); j++) for (let i = clip(x0); i <= clip(x1); i++) fn(i + j * n, (i + .5) * s - PLAN, (j + .5) * s - PLAN); };
  for (const r of ROADS) yield over(r[0] - r[4] - 8, r[1] - r[4] - 8, r[2] + r[4] + 8, r[3] + r[4] + 8, (k, x, z) => { const v = gapTo(r, x, z); if (v < d[k]) d[k] = v; });
  const dark = (cx, cz, hx, hz, soft, deep) => over(cx - hx - soft, cz - hz - soft, cx + hx + soft, cz + hz + soft, (k, x, z) => { const ox = Math.max(Math.abs(x - cx) - hx, 0), oz = Math.max(Math.abs(z - cz) - hz, 0), q = Math.sqrt(ox * ox + oz * oz) / soft; if (q < 1) a[k] = Math.max(a[k], deep * (1 - q) ** 2); });
  const m = (W + CITY.inner) / 2, t = (W - CITY.inner) / 2; for (const e of [-1, 1]) { dark(0, e * m, W, t, 9, .75); dark(e * m, 0, t, W, 9, .75); } dark(0, PALACE.z, PALACE.half, PALACE.half, 7, .6); dark(0, 0, h, h, 5, .45); dark(TREE.x, TREE.z, 3, 3, 13, .5);
  let c = 0; for (const q of trees) { if (++c % 16 === 0) yield; dark(q.x, q.z, .3, .3, q.s * 1.7, .5); } yield;
  const px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { px[i * 4] = Math.round((d[i] / 16 + .5) * 255); px[i * 4 + 1] = Math.round(a[i] * 255); px[i * 4 + 3] = 255; } return texture(px, n, n, T.RGBAFormat);
}

export function ground() { // 难陀池是挖下去的；宝阶、东北的龙宫那两块空出来
  const at = (list) => list.map(([x, z]) => new T.Vector2(x, -z)), p = POOL, q = p.half - .5, land = new T.Shape(at([[-RIM, -RIM], [SHORE, -RIM], [SHORE, -SHORE], [RIM, -SHORE], [RIM, LANE0], [G, LANE0], [G, LANE1], [RIM, LANE1], [RIM, RIM], [-RIM, RIM]]));
  land.holes.push(new T.Path(at([[p.x - q, p.z - q], [p.x + q, p.z - q], [p.x + q, p.z + q], [p.x - q, p.z + q]]))); return new T.ShapeGeometry(land).rotateX(-Math.PI / 2);
}
export function water() { // 所有的水面并成一片
  const P = [], N = [], ix = [], sheet = (x, y, z, hx, hz) => { const o = P.length / 3; P.push(x - hx, y, z - hz, x + hx, y, z - hz, x + hx, y, z + hz, x - hx, y, z + hz); for (let i = 0; i < 4; i++) N.push(0, 1, 0); ix.push(o, o + 2, o + 1, o, o + 3, o + 2); };
  sheet(POOL.x, -.8, POOL.z, POOL.half - 1, POOL.half - 1); sheet(NAGA.x, -.45, NAGA.z, NAGA.half + .6, NAGA.half + .6); for (const c of PONDS) sheet(c.x, .34, c.z, c.hx - .6, c.hz - .6);
  const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(P, 3)); w.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); w.setIndex(ix); return w;
}
// 难陀池的莲：九朵 [x, z, 盛开时的半径, 转角, 开几分]（从池心算，米）。「其一花葉蔭一由旬」（长阿含经卷二十），一由旬 6.5 米，大小 5.2–6.8 米、怎么排是设计；次序定颜色（lotus-far.js 的 kinds）
export const BLOOMS = [[-8.2, -6.9, 3.4, .4, .97], [-8.3, 6.1, 3, 2.1, .8], [1.8, 7.8, 3.2, 4.4, .92], [8.9, 3.4, 2.6, 1.2, 1], [-3.4, 10.2, 2.7, 3.3, .42], [7.6, -5.2, 3.2, 5.5, .84], [-3.2, -.4, 2.7, .9, 1], [-.6, -8.9, 2.9, 3.9, .78], [3.6, .9, 2.8, 2.7, .5]];
// 花下的荷叶 [x, z, 半径]：并在池子这一份形体里，一直都在，不多画一次
const PADS = [[-5, -5, 1.9], [-9.6, -3, 1.8], [2.6, -9.6, 1.9], [-3.6, -9.9, 1.7], [10.2, -2.4, 1.7], [5.4, -2.4, 1.8], [-5.8, 1.2, 1.7], [9.6, 6.3, 1.9], [4.7, 9.2, 2.1], [-.5, 5.1, 1.8], [-9.9, 9, 1.9], [-5.5, 7.4, 1.8], [5.4, 1.9, 1.9], [-1.9, 10.4, 1.5], [-5, 10.9, 1.5]];
function pads(m) { const n = m.lod > 1 ? 18 : 10, tint = [0x2f7d46, 0x3b8a4a, 0x2a7050]; // 一片一把扇子，边比当中高一点，像浅碟；缺的那一格是叶的缺口
  m.as([K.pad, 1, 1], () => PADS.forEach(([x, z, r], i) => { const y = -.77 + i * .008, col = rgb(tint[i % 3]), rim = (k) => { const a = i * 2.4 + k / n * TAU, c = Math.cos(a), s = Math.sin(a); return [[x + c * r, y + .05 * r, z + s * r], [c, s], [-c * .22, .975, -s * .22]]; };
    for (let k = 0; k < n - 1; k++) { const [a, ua, na] = rim(k), [b, ub, nb] = rim(k + 1); m.tri([x, y, z], b, a, col, [0, 0], ub, ua, [0, 1, 0], nb, na); } })); }
export function nandaPool(lod) { // 「其池四面有四梯陛」，七宝砌岸
  const m = new Mould(lod), top = POOL.half - .5;
  for (let i = 0; i < 2; i++) { // 水面 −0.8，水不透明：底下三层岸、池底、两级阶看不到，不做
    const a = top - i * .45, y = -(i + 1) * .4; for (let s = 0; s < 4; s++) m.at(0, 0, 0, s * Math.PI / 2, () => m.at(0, 0, -a, 0, () => { m.pane(0, y, 0, a * 2, .4, SEVEN[(i * 2) % 7], K.petals); m.quad([-a + .45, y, .45], [a - .45, y, .45], [a, y, 0], [-a, y, 0], SEVEN[(i * 2 + 1) % 7]); }));
  }
  pads(m);
  m.four(top + .25, () => { m.rail(-top, 0, -3, 0, 0, 1.05, 2.4); m.rail(3, 0, top, 0, 0, 1.05, 2.4); for (let i = 0; i < 4; i++) m.box(-2.8, -2, -.72 - i * .42, 2.8, -.1 - i * .2, -.3 - i * .42, i % 2 ? C.gold : C.shell); });
  return m.done();
}

// 平台外缘：须弥四面各一宝（长阿含十八：北金、东银、西水精、南琉璃），一层层没进云里
export function skirt() {
  const m = new Mould(1), side = { n: C.gold, e: C.silver, w: 0xb5dfe8, s: 0x3f78b8 }, gem = { n: C.ruby, e: C.lapis, w: C.teal, s: C.shell };
  const rows = [[0, 0], [.7, -.5], [.7, -1.5, K.petals], [-.3, -2.1], [-.3, -6, K.niche], [2.6, -7], [2.6, -8.2, K.petals], [1.8, -8.8], [1.8, -14.5, K.niche], [6, -16], [6, -17.4, K.petals], [5.2, -18], [5.2, CLOUD_Y]];
  const run = (x0, z0, x1, z1, key) => { // 从 (x0, z0) 到 (x1, z1)，外面在 +z 那一边
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 13)), w = l / n;
    m.at(x0, 0, z0, Math.atan2(-(z1 - z0), x1 - x0), () => { for (let i = 0; i < n; i++) for (let j = 1; j < rows.length; j++) {
      const [a, y] = rows[j - 1], [b, q, mark] = rows[j], hex = mark === K.petals || !mark && j % 4 === 1 ? C.gold : mark === K.niche && i % 3 === 0 ? gem[key] : side[key];
      m.as(mark ? [mark, w / 2 - (mark === K.niche ? .4 : 0), (y - q) / 2] : null, () => m.quad([i * w, q, b], [i * w + w, q, b], [i * w + w, y, a], [i * w, y, a], hex, i % 2 ? 1 : .92));
      if (mark === K.niche) m.box(i * w - .45, q, a - .6, i * w + .45, y, a + .75, C.gold, { r: 0 });
    } });
  };
  run(-RIM, RIM, RIM, RIM, 's'); run(RIM, RIM, RIM, LANE1, 'e'); run(RIM, LANE0, RIM, -SHORE, 'e'); run(SHORE, -RIM, -RIM, -RIM, 'n'); run(-RIM, -RIM, -RIM, RIM, 'w');
  const X = NAGA.x + NAGA.half, Z = NAGA.z - NAGA.half; run(X, -SHORE, X, Z, 'e'); run(X, Z, SHORE, Z, 'n'); run(SHORE, Z, SHORE, -RIM, 'w'); run(RIM, -SHORE, X, -SHORE, 's');
  // 宝阶顶端底下的石座、缺口两侧：封住地面收边的地方
  for (const [y0, y1, hex, d] of [[CLOUD_Y, 0, C.silver, 0], [-2.1, -1, C.gold, .02], [-6, -2.8, C.lapis, .02], [-8.2, -7, C.gold, .02], [-14, -9.2, C.lapis, .02], [-17.4, -16, C.gold, .02]]) {
    m.quad([G + d, y0, LANE1], [G + d, y0, LANE0], [G + d, y1, LANE0], [G + d, y1, LANE1], hex);
    for (const [z, e] of [[LANE0, 1], [LANE1, -1]]) { const q = [[G, y0, z + d * e], [RIM, y0, z + d * e], [RIM, y1, z + d * e], [G, y1, z + d * e]]; m.quad(...(e > 0 ? q : q.reverse()), hex); }
  }
  for (const z of [LANE0 - 1.7, LANE1 + 1.7]) { m.box(RIM - 1.6, CLOUD_Y, z - 1.7, RIM + 7, .5, z + 1.7, C.silver, { side: [K.petals, .9, 1.2] }); m.box(RIM - 1.9, .5, z - 1.9, RIM + 7.3, 1.1, z + 1.9, C.gold); m.finial(RIM + 3, 1.1, z, .95, C.crystal); } // 阶首两座石台，收住外缘的断口
  summit(m, RIM, CLOUD_Y); // 南边：下到须弥山
  return m.done(0);
}
export function rimRail(lod) { const m = new Mould(lod); m.box(-2, 0, -.2, 2, .2, .2, C.shell, { r: .03 }); m.rail(-2, 0, 2, 0, .2, 1.1, 4); return m.done(); } // 平台边的栏楯，一段 4 米
export function rimRows() { // [x, y, z, 转角, sx, sy, sz]
  const out = [], e = G + .5, t = Math.PI / 2, S = SOUTH + .4, line = (x0, z0, x1, z1, a) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 4)); for (let i = 0; i < n; i++) { const k = (i + .5) / n; out.push([x0 + (x1 - x0) * k, 0, z0 + (z1 - z0) * k, a, l / n / 4, 1, 1]); } };
  for (const s of [-1, 1]) { line(s * S, e, s * e, e, 0); line(s * S, e, s * S, RIM + 1, t); line(s * S, -e, s * S, -RIM, t); }
  line(-S, -e, -e, -e, 0); line(S, -e, SHORE + .5, -e, 0); line(-e, -e, -e, e, t); line(e, -.5 - SHORE, e, LANE0, t); line(e, LANE1, e, e, t); line(SHORE + .5, -e, SHORE + .5, -SHORE - .5, t); line(SHORE + .5, -SHORE - .5, e, -SHORE - .5, 0); return out;
}
