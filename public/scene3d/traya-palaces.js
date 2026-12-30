// 静山寺 · 忉利天的城和宫殿（#710）：城墙、城门、角楼、善法堂、帝释宫、诸天宫。每一种都收 lod（2 近、1 中、0 远），出一份几何。
// 尺寸只从 shared/trayastrimsa.js 读；经文依据、哪些是设计见 docs/sutra/places/trayastrimsa.md。
// 原点在各自的地面正中；城墙、城门朝 +z 是城外，z = 0 是墙面，能走的地方从 z = OUT 开始。
import { CITY, HALL, PALACE } from '../shared/trayastrimsa.js';
import { C, K, Mould, SEVEN, TAU, RISE, archLine, rgb } from './traya-mould.js';

export const OUT = 1.5;                              // 墙面比门墩、栏楯往里退多少；这一条种花、立栏楯
export const DEEP = CITY.half - CITY.inner;           // 墙厚
const H = CITY.height, PIER = 11;                     // 城门一座占多宽（半宽）
export const BAY = 13;                                // 两座门之间两间墙，一间 13 米
const IN = -DEEP + OUT * 2;                           // 里面那一面墙面的 z
const FRAME = [[0, .1, C.gold], [.05, .42, C.shell], [.24, .46, C.shell], [.3, .3, C.gold], [.62, .34, C.gold], [.68, .08, C.gold]];

// 一层楼：台板、栏楯、廊柱、四面拱窗的内殿、额枋；y 是这一层的地面，回传顶上的高
function storey(m, { hw, hd = hw, y, h, body = C.shell, post = C.ruby, bays = 5, core = .76, rail = true, door = false }) {
  const lod = m.lod, s = h * .09, ch = h - s - h * .13, base = y + s;
  m.box(-hw * 1.04, y, -hd * 1.04, hw * 1.04, base, hd * 1.04, C.gold, { side: [K.petals, s * .55, s / 2], r: s * .12 });
  const cw = hw * core, cd = hd * core;
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? cd : cw, b = i % 2 ? cw : cd, W = i % 2 ? hd : hw, D = i % 2 ? hw : hd;
    m.at(0, 0, 0, i * Math.PI / 2, () => {
      if (lod < 2) m.pane(0, base, b, a * 2, ch, body, K.arcade);
      else { // 一间一间：当心间是门，两旁是窗
        const w = a * 2 / bays; for (let j = 0; j < bays; j++) { const x = -a + (j + .5) * w, mid = door && j === (bays - 1) / 2; m.pane(x, base, b, w, ch, mid ? C.silver : body, mid ? K.door : K.window); m.box(x - w / 2 - w * .06, base, b, x - w / 2 + w * .06, base + ch, b + w * .12, C.gold, { r: .03 }); }
      }
      if (!lod) return;
      if (lod) for (let j = 0; j <= bays; j++) { if (j === bays) continue; m.column(-W * .95 + j / bays * W * 1.9, D * .95, base, ch, hw * .035 + h * .012, post); }
      m.box(-W, base + ch, D - h * .06, W, base + ch + h * .13, D + h * .03, C.lapis, { side: [K.beads, h * .06, 0], r: .05 });
      if (rail && lod) m.rail(-W, D, W, D, base, h * .17);
      if (lod > 1 && h > 5) for (let j = 0, n = bays * 2; j < n; j++) { const x = -W + (j + .5) / n * W * 2; m.box(x - h * .03, y + h, D - h * .05, x + h * .03, y + h * 1.05, D + h * .16, C.gold, { r: .02 }); m.box(x - h * .055, y + h * 1.04, D + h * .02, x + h * .055, y + h * 1.09, D + h * .24, j % 2 ? C.teal : C.ruby, { r: .02 }); } // 斗栱
    });
  }
  return y + h;
}
// 一层层收上去的楼：tiers = [[半宽, 层高, 屋顶高], ...]；回传最上面的高
function tower(m, y, tiers, { body, post, bays = 5, top = 1, gem, door = false, high = false } = {}) {
  const fine = m.lod; tiers.forEach(([hw, h, rise, hd = hw], i) => {
    if (i > (high ? -1 : 0)) m.lod = Math.min(m.lod, 1); // 高处的都离得远，不用最细的
    y = storey(m, { hw, hd, y, h, body, post, bays: Math.max(3, bays - i * 2 + (i ? 0 : 0)), door: door && !i, rail: i > 0 || !door });
    const up = tiers[i + 1], over = hw * .2 + h * .16, tx = up ? up[0] * 1.02 : hw * .05, tz = up ? (up[3] ?? up[0]) * 1.02 : hd * .05;
    m.roof({ ex: hw + over, ez: hd + over, tx, tz, y0: y + (m.lod > 1 ? h * .06 : 0), y1: y + rise, lift: rise * .28 + over * .12 }); y += rise;
  });
  const s = tiers.at(-1)[0] * .22 * top; m.finial(0, y - s * .3, 0, s, gem); m.lod = fine; return y + s * 3.1;
}

// ---------- 城墙：一间 13 米。七道横带照七宝的次序（七重城只画一重，用七道带子记着：设计） ----------
function wallFace(m, w, gold) { // 朝 +z 的一面，墙面在 z = 0
  const lod = m.lod, h = w / 2, main = gold ? C.gold : C.silver, base = gold ? C.lapis : C.teal, wall = main;
  const band = (y0, y1, d, hex, mark, r = .1) => m.box(-h, y0, -.5, h, y1, d, hex, { side: mark, r, bottom: true });
  if (!lod) {
    m.pane(0, 0, .8, w, 1.6, base, K.petals); m.pane(0, 1.6, 0, w, 11, wall, K.arcade); m.pane(0, 12.6, .5, w, 1.6, C.ruby, K.petals); m.pane(0, 14.2, 0, w, 8.3, wall, K.arcade); m.pane(0, 22.5, .5, w, 1.2, C.crystal); m.pane(0, 23.7, 0, w, 4.5, C.agate, K.beads); m.box(-h, 28.2, -.4, h, H, 1.6, main); return;
  }
  band(0, 1.15, .95, base, [K.petals, .62, .58]); band(1.15, 1.6, .7, main, null, .16);                       // 莲座
  m.pane(0, 1.6, 0, w, 11, wall, K.diaper); m.as([K.diaper, 1.5, 0], () => m.quad([-h, 1.6, .01], [h, 1.6, .01], [h, 12.6, .01], [-h, 12.6, .01], wall, .9));
  for (const x of [-w / 4, w / 4]) m.arch(x, 1.7, 0, 5, 10.2, FRAME, [x < 0 ? (gold ? C.lapis : C.ruby) : (gold ? C.teal : C.deep), K.lotus]);
  for (const x of [-h, 0]) { m.box(x - .55, 1.6, -.1, x + .55, 12.7, .62, main, { side: [K.diaper, 1.1, 0], r: .1 }); if (lod > 1) { m.box(x - .72, 1.6, -.1, x + .72, 2.5, .8, C.shell, { side: [K.petals, .24, .45] }); m.box(x - .72, 11.7, -.1, x + .72, 12.6, .85, C.gold, { side: [K.beads, .3, 0] }); } }
  band(12.6, 13.9, .75, gold ? C.ruby : C.lapis, [K.petals, .5, .65]); band(13.9, 14.4, 1.15, C.gold, [K.beads, .25, 0]);
  m.as([K.diaper, 1.1, 0], () => m.quad([-h, 14.4, 0], [h, 14.4, 0], [h, 22.6, 0], [-h, 22.6, 0], gold ? C.lapis : C.teal, .72));  // 第二层：一排透光的拱窗
  for (let i = 0; i < 4; i++) { const x = -h + (i + .5) * w / 4; if (lod > 1) m.arch(x, 14.8, 0, 2.5, 6.9, [[0, .05, C.gold], [.04, .3, C.gold], [.22, .3, C.shell], [.26, .05, C.gold]], [C.shell, K.lattice], 8); else m.pane(x, 14.6, .06, 2.7, 7.2, C.gold, K.window); m.column(x - w / 8, .35, 14.4, 7.8, .26, i % 2 ? C.lapis : C.ruby, [K.diaper, .4, 0]); }
  band(22.4, 23.3, .8, C.crystal, [K.petals, .36, .45]); band(23.3, 23.7, 1, C.gold);
  for (let i = 0; i < 6; i++) { const x = -h + (i + .5) * w / 6; m.pane(x, 23.7, .05, w / 6, 4.6, (gold ? [C.lapis, C.teal] : [C.ruby, C.lapis])[i % 2], K.niche); }
  if (lod > 1) for (let i = 0; i < 6; i++) { const x = -h + i * w / 6; m.box(x - .2, 23.7, 0, x + .2, 28.2, .35, C.gold); m.box(x - .3, 27, 0, x + .3, 28.3, 1.1, C.gold, { r: .12 }); }
  band(28.2, 29, 1.15, C.agate, [K.petals, .4, .4]); band(29, H, 1.75, main, [K.beads, .55, 0], .2);                // 出檐
}
function parapet(m, w, z) { // 墙头：镂空的栏楯和宝珠
  const h = w / 2; m.box(-h, H, z - .22, h, H + .3, z + .22, C.shell); m.pane(0, H + .3, z, w, 1.5, C.crystal, K.rail);
  if (m.lod) { m.box(-h, H + 1.7, z - .12, h, H + 1.95, z + .12, C.gold); for (let i = 0; i < 4; i++) { const x = -h + i * w / 4; m.box(x - .2, H, z - .25, x + .2, H + 2.2, z + .25, C.gold); m.bud(x, H + 2.15, z, .3, i ? C.crystal : C.rose); } }
}
export function wallBay(lod) { // 外面金、里面银：「金城銀門，銀城金門」
  const m = new Mould(lod), h = BAY / 2; wallFace(m, BAY, true); parapet(m, BAY, .9);
  m.at(0, 0, IN, Math.PI, () => { wallFace(m, BAY, false); parapet(m, BAY, .9); });
  m.quad([-h, H, 1.6], [h, H, 1.6], [h, H, IN - 1.6], [-h, H, IN - 1.6], C.shell); return m.done();
}
export function wallFoot(lod) { // 墙脚：栏楯，里面种花树的台
  const m = new Mould(lod), h = BAY / 2; for (const [z, r] of [[OUT - .12, 0], [IN - OUT + .12, Math.PI]]) m.at(0, 0, z, r, () => { m.box(-h, 0, -.3, h, .28, .1, C.shell, { r: .04 }); m.rail(-h, 0, h, 0, .28, .95, 1.6); });
  return m.done();
}

// ---------- 城门：金城银门，高是广的两倍；门两边有楼橹（起世六「其門兩邊，並有樓櫓却敵臺閣」），上面是门楼 ----------
export function gate(lod) {
  const m = new Mould(lod), w = CITY.gateWidth, gh = CITY.gateHeight, a = w / 2, mid = (OUT + IN - OUT) / 2, half = DEEP / 2;
  const n = lod > 1 ? 16 : lod ? 8 : 4, s = gh - RISE * a, rim = (e, z, tip = 0) => archLine(0, 0, gh, a, e, n, z, tip); // 圆拱，正顶起一瓣莲尖
  for (const f of [0, 1]) m.at(0, 0, mid, f * Math.PI, () => { // 外面、里面各一座门面
    const main = f ? C.gold : C.silver, inlay = f ? C.ruby : C.lapis;
    // 门墩：正面留出门洞
    for (const e of [-1, 1]) {
      const x0 = e > 0 ? a : -PIER, x1 = e > 0 ? PIER : -a, c = (x0 + x1) / 2, pw = x1 - x0;
      m.box(x0, 0, half - 1.6, x1, 1.5, half, C.deep, { side: [K.petals, .5, .75], r: .12 }); m.pane(c, 1.5, half - .35, pw, H - 1.5, main, K.diaper);
      if (lod) {
        m.box(x0, 1.5, half - .5, x1, 1.95, half - .05, C.gold, { r: .12 });
        for (const [y, h, hex] of [[2.1, 8.4, inlay], [11.4, 6.6, C.teal], [19, 6.2, f ? C.lapis : C.ruby]]) m.arch(c, y, half - .36, 3.6, h, [[0, .02, C.gold], [.05, .3, C.shell], [.2, .3, C.shell], [.26, .2, C.gold], [.44, .2, C.gold], [.48, .02, C.gold]], [hex, K.lotus], lod > 1 ? 10 : 6);
        for (const y of [10.6, 18.2, 25.4]) m.box(x0, y, half - .4, x1, y + .75, half - .02, C.gold, { side: [K.beads, .36, 0], r: .1 });
        for (const x of [x0 + .28, x1 - .28]) m.box(x - .28, 1.9, half - .4, x + .28, 25.4, half - .1, C.gold, { side: [K.diaper, .56, 0], r: .06 });
      } else m.pane(c, 2, half - .3, pw * .8, 23, inlay, K.niche);
    }
    // 拱：一道道线脚往外凸，走道上头顶以上才伸出来
    const line = lod ? [[-1.7, -.34, C.gold], [-1.62, .2, C.gold], [-1.3, .3, C.shell], [-1.2, .06, C.gold], [-.75, .1, inlay], [-.62, .5, C.gold], [-.25, .55, C.gold], [-.1, .1, C.shell], [0, .02, C.gold]] : [[-1.6, 0, C.gold], [0, .02, C.shell]];
    for (let i = 1; i < line.length; i++) { const z = (d) => half + Math.min(d, 0), up = (k) => (lod && k < 3 ? .8 : 0), A = rim(line[i - 1][0], half + line[i - 1][1], up(i - 1)), B = rim(line[i][0], half + line[i][1], up(i)); for (let j = 1; j < A.length; j++) { const low = (q) => (q[1] < 2.3 ? [q[0], q[1], z(q[2] - half)] : q), [p, q, r, t] = [A[j - 1], B[j - 1], B[j], A[j]].map(low); m.as(i === 4 && lod ? [K.beads, .24, 0] : null, () => m.quad(p, q, r, t, line[i][2])); } }
    // 拱肩：从拱到檐
    const A = rim(-1.7, half - .34, lod ? .8 : 0); for (let j = 1; j < A.length; j++) { const p = A[j - 1], q = A[j]; if (q[1] <= s && p[1] <= s) continue; m.as([K.diaper, 1.4, 0], () => m.quad([p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], H, q[2]], [p[0], H, p[2]], main, .95, [p, q, [q[0], H], [p[0], H]].map((v) => [v[0], v[1]]))); }
    if (lod) for (const e of [-1, 1]) m.arch(e * 5.2, 23.4, half - .33, 2.6, 4.2, [[0, 0, C.gold], [.05, .25, C.shell], [.2, .05, C.gold]], [inlay, K.lotus], 8);
    m.box(-PIER, 28.2, half - 1, PIER, 29, half + .2, C.agate, { side: [K.petals, .45, .4] }); m.box(-PIER, 29, half - 1, PIER, H, half + 1.2, main, { side: [K.beads, .55, 0], r: .2 });
    if (lod) { m.box(-PIER, H, half + .5, PIER, H + .3, half + .9, C.shell); m.pane(0, H + .3, half + .7, PIER * 2, 1.5, C.crystal, K.rail); m.box(-PIER, H + 1.75, half + .58, PIER, H + 2, half + .82, C.gold); }
  });
  // 门道：18 米深，两边是龛，顶上是藻井；一道道金肋
  const seg = lod > 1 ? 5 : lod ? 3 : 1, z0 = mid - half, step = DEEP / seg;
  for (let i = 0; i < seg; i++) {
    const p = rim(0, z0 + i * step), q = rim(0, z0 + (i + 1) * step), u = [0]; for (let j = 1; j < p.length; j++) u.push(u[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
    for (let j = 2; j < p.length - 1; j++) m.as([K.coffer, 1.8, 0], () => m.quad(p[j], p[j - 1], q[j - 1], q[j], C.deep, .8, [[u[j], i * step], [u[j - 1], i * step], [u[j - 1], (i + 1) * step], [u[j], (i + 1) * step]]));
    for (const e of [-1, 1]) m.at(e * a, 0, z0 + (i + .5) * step, -e * Math.PI / 2, () => { m.pane(0, 0, 0, step, 1.5, C.deep, K.petals); m.pane(0, 1.5, 0, step, 9, i % 2 ? C.crystal : C.silver, K.niche); m.pane(0, 10.5, 0, step, 1, C.gold, K.beads); m.pane(0, 11.5, 0, step, s - 11.5, C.shell, lod ? K.window : null); });
    if (lod > 1 && i) { const A = rim(0, z0 + i * step - .3), B = rim(.32, z0 + i * step - .3), D = rim(.32, z0 + i * step + .3), E = rim(0, z0 + i * step + .3); for (let j = 1; j < A.length; j++) { m.quad(A[j], B[j], B[j - 1], A[j - 1], C.gold); m.as([K.beads, .3, 0], () => m.quad(B[j], D[j], D[j - 1], B[j - 1], C.gold)); m.quad(D[j], E[j], E[j - 1], D[j - 1], C.gold); } }
  }
  if (lod) for (const e of [-1, 1]) { m.box(e > 0 ? a - .42 : -a, .05, mid + half - 7.4, e > 0 ? a : .42 - a, 16.5, mid + half - 1.5, C.silver, { r: .04 }); m.at(e * (a - .43), .05, mid + half - 4.45, -e * Math.PI / 2, () => m.pane(0, 0, 0, 5.8, 16.4, C.silver, K.door)); } // 门扇开着，贴在两边
  m.quad([-PIER, H, mid + half - 1], [PIER, H, mid + half - 1], [PIER, H, mid - half + 1], [-PIER, H, mid - half + 1], C.shell);
  // 门楼三重，两旁各一座楼橹
  m.at(0, H, mid, 0, () => { tower(m, 0, [[6.6, 7, 3], [5, 5.6, 2.8], [3.4, 4.4, 3.4]], { body: C.shell, post: C.ruby, bays: 5, top: 1.3, gem: C.rose, high: true }); });
  for (const e of [-1, 1]) m.at(e * 10.2, H, mid + 3.4, 0, () => tower(m, 0, [[2.9, 5.2, 1.8], [2.1, 4, 2.6]], { body: C.crystal, post: C.lapis, bays: 3, top: 1.3, high: true }));
  return m.done();
}

// 城角：实心的台，上面四重角楼
export function corner(lod) {
  const m = new Mould(lod), r = CITY.corner, w = r * 2 - OUT * 2;
  m.four(r - OUT, () => { wallFace(m, w, true); parapet(m, w, .9); }); for (const x of [-1, 1]) for (const z of [-1, 1]) { const q = r - .75; m.box(x * q - .75, 0, z * q - .75, x * q + .75, H + 2.4, z * q + .75, C.silver, { side: [K.diaper, 1.5, 0], r: .15 }); if (lod) m.bud(x * q, H + 2.4, z * q, .7, C.rose); }
  m.quad([-r, H, r], [r, H, r], [r, H, -r], [-r, H, -r], C.shell); m.at(0, H, 0, 0, () => tower(m, 0, [[7, 7.4, 2.8], [5.6, 6.2, 2.6], [4.2, 5.2, 2.4], [2.9, 4.2, 3.4]], { body: C.shell, post: C.lapis, bays: 5, top: 1.4, gem: C.crystal, high: true }));
  return m.done();
}

// ---------- 善法堂：「其堂下基純以真金，上覆琉璃，其堂中柱圍十由旬，高百由旬」 ----------
export function dharmaHall(lod) {
  const m = new Mould(lod), h = HALL.half, t = HALL.wall, d = HALL.door, W = 25, top = HALL.height;
  m.box(-h - 3.4, 0, -h - 3.4, h + 3.4, .03, h + 3.4, C.lapis); m.box(-h - 2.8, 0, -h - 2.8, h + 2.8, .05, h + 2.8, C.gold, { top: [K.beads, .5, 0] }); m.box(-h, .03, -h, h, .07, h, C.gold, { top: [K.diaper, 2.5, 0] });
  for (let i = 0; i < 4; i++) m.at(0, 0, 0, i * Math.PI / 2, () => {
    for (const e of [-1, 1]) {
      const x0 = e > 0 ? d : -h, x1 = e > 0 ? h : -d, c = (x0 + x1) / 2, w = x1 - x0;
      m.box(x0, 0, h - t, x1, 1.7, h, C.deep, { side: [K.petals, .55, .85], r: .1 }); m.box(x0 + .1, 1.7, h - t + .1, x1 - .1, 2.2, h - .1, C.gold, { r: .12 });
      for (const [z, f] of [[h - .35, 0], [h - t + .35, Math.PI]]) m.at(c, 0, z, f, () => { // 外面、里面各一面
        m.pane(0, 2.2, 0, w - .4, W - 2.2, f ? C.crystal : C.shell, lod ? K.diaper : K.arcade);
        if (lod) { m.arch(0, 2.4, .02, w * .74, 13, FRAME, [f ? C.lapis : C.teal, K.lattice]); for (const x of [-1, 1]) m.arch(x * w * .19, 17.2, .02, w * .32, 6.4, FRAME.map(([p, q, k]) => [p * .5, q * .5, k]), [x > 0 ? C.ruby : C.lapis, K.lotus], 8); m.box(-w / 2 + .2, 15.8, 0, w / 2 - .2, 16.8, .32, C.gold, { side: [K.beads, .5, 0], r: .1 }); }
      });
      for (const x of lod ? [x0 + .85, x1 - .85] : [c]) m.column(x, h - t / 2, 0, W, .5, C.lapis, [K.diaper, .6, 0]);
    }
    // 门：头顶以上的金框，垂花
    const g = [[0, W - 3.5], [d * .5, W - 4.4], [d * .82, W - 7]]; for (const e of [-1, 1]) for (let j = 1; j < g.length; j++) { const [xa, ya] = g[j - 1], [xb, yb] = g[j]; for (const [z, f] of [[h - .3, 1], [h - t + .3, -1]]) m.as([K.diaper, .8, 0], () => { const q = [[e * xa, ya, z], [e * xb, yb, z], [e * xb, W, z], [e * xa, W, z]]; m.quad(...(e * f > 0 ? q : q.reverse()), C.gold); }); m.quad([e * xa, ya, h - .3], [e * xa, ya, h - t + .3], [e * xb, yb, h - t + .3], [e * xb, yb, h - .3], C.ruby); }
    if (lod) { for (const x of [-d * .82, d * .82]) { m.box(x - .3, W - 7.6, h - t * .75, x + .3, W, h - t * .25, C.gold, { r: .08 }); m.bud(x, W - 9, h - t / 2, .5, C.crystal); } m.arch(0, W - 3.2, h - .28, 4.4, 3.1, [[0, 0, C.gold], [.05, .3, C.shell], [.3, .05, C.gold]], [C.lapis, K.lotus], 8); }
    // 额枋、斗栱
    m.box(-h, W, h - t, h, W + 1.4, h + .15, C.lapis, { side: [K.beads, .7, 0], r: .1 }); m.box(-h - .2, W + 1.4, h - t, h + .2, W + 2, h + .5, C.gold, { side: [K.petals, .3, .3], r: .1 });
    if (lod > 1) for (let j = 0; j < 15; j++) { const x = -h + (j + .5) / 15 * h * 2; m.box(x - .22, W + 2, h - .6, x + .22, W + 2.5, h + 1.3, C.gold); m.box(x - .4, W + 2.4, h - .2, x + .4, W + 2.9, h + 2.2, j % 2 ? C.teal : C.ruby); m.box(x - .55, W + 2.8, h + .4, x + .55, W + 3.2, h + 3, C.gold); }
  });
  for (const [z, f] of [[-h + .5, 0], [-h + .3, Math.PI]]) m.at(0, 0, z, f, () => { for (let i = 0; i < 9; i++) { const w = d * 2 / 9, x = -d + (i + .5) * w; m.as([K.diaper, .9, 0], () => m.quad([x - w / 2, 2.6 + .5 * Math.abs(i - 4) / 4, i % 2 ? .12 : 0], [x + w / 2, 2.6 + .5 * Math.abs(i - 4) / 4, i % 2 ? 0 : .12], [x + w / 2, W - 3, i % 2 ? 0 : .12], [x - w / 2, W - 3, i % 2 ? .12 : 0], 0x173a6e, i % 2 ? .62 : .5)); } }); // 后殿门头顶以上垂一幅深青的帷：座的背后要暗
  // 天花、藻井：中柱顶到这里
  m.box(-h, top, -h, h, top + .3, h, C.lapis); m.as([K.coffer, 3.02, 0], () => m.quad([-h, top, -h], [h, top, -h], [h, top, h], [-h, top, h], C.lapis)); for (let i = 0; i < 4; i++) m.at(0, 0, 0, i * Math.PI / 2, () => m.pane(0, W + 1.4, -h + t, h * 2 - t * 2, top - W - 1.4, C.ruby, K.petals));
  if (lod > 1) m.lathe(0, HALL.pillarZ, [[5, top - .05], [4.8, top - .9, C.gold], [4.1, top - 1, C.gold], [3.9, top - .7, C.deep, [K.petals, .5, .3]], [2.6, top - .7, C.deep], [2.4, top - 1.6, C.gold], [.6, top - 1.7, C.gold]].map(([r, y, ...q]) => [r, y, ...q]), 24);
  // 屋顶三重：琉璃瓦
  const full = m.lod; let y = W + 2.6; m.roof({ ex: h + 5.4, tx: 12.2, y0: y, y1: y + 6, lift: 2.4 }); y += 6; m.lod = Math.min(1, full);
  y = storey(m, { hw: 11.8, y, h: 5.4, body: C.shell, post: C.ruby, bays: 7, core: .86 }); m.roof({ ex: 15.6, tx: 7.6, y0: y + .3, y1: y + 4.6, lift: 1.9 }); y += 4.6;
  y = storey(m, { hw: 7.3, y, h: 4.4, body: C.crystal, post: C.lapis, bays: 5, core: .86 }); m.roof({ ex: 10, tx: .7, y0: y + .3, y1: y + 6, lift: 1.7 }); m.lod = full; m.finial(0, y + 5.4, 0, 1.9, C.crystal);
  return m.done();
}
export function throne(lod) { // 帝释座：一由旬见方，高到人的头顶以上；靠着中柱
  const m = new Mould(lod), s = HALL.seat, n = lod > 1 ? 24 : 10;
  m.box(-s, 0, -s, s, .5, s, C.deep, { side: [K.petals, .32, .25] }); m.box(-s + .15, .5, -s + .15, s - .15, .72, s - .15, C.gold); m.box(-s + .5, .72, -s + .5, s - .5, 1.5, s - .5, C.lapis, { side: [K.beads, .39, 0] }); m.box(-s + .2, 1.5, -s + .2, s - .2, 1.95, s - .2, C.gold, { side: [K.petals, .25, .22] });
  m.lathe(0, .3, [[2.6, 1.95], [2.75, 2.1, C.gold], [2.5, 2.3, C.gold], [2.85, 2.6, C.ruby, [K.diaper, .5, 0]], [2.75, 2.95, C.ruby], [2, 3.05, C.rose, [K.diaper, .7, 0]], [.01, 3.12, C.rose]], n);
  for (const e of [-1, 1]) { m.box(e * 2.75 - .28, 1.95, -1.6, e * 2.75 + .28, 3.9, 1.6, C.gold, { side: [K.diaper, .5, 0] }); m.finial(e * 2.75, 3.85, 1.35, .3); }
  m.at(0, 0, -1.62, 0, () => m.arch(0, 1.95, 0, 5, 7.6, [[-.5, -.2, C.gold], [-.45, .15, C.gold], [-.1, .25, C.shell], [.1, .05, C.gold], [.3, .2, C.ruby], [.55, .02, C.gold]], [C.lapis, K.lotus])); m.at(0, 0, -1.8, Math.PI, () => m.arch(0, 1.95, 0, 5.8, 7.9, [[0, 0, C.gold]], [C.teal, K.lotus]));
  for (let i = 0; i < (lod ? 13 : 0); i++) { const a = (i / 12) * Math.PI, x = Math.cos(a) * 3.1, y = 6.4 + Math.sin(a) * 3.3; m.at(0, 0, -1.7, 0, () => m.lathe(x, 0, [[.001, y - .3], [.3, y, i % 2 ? C.ruby : C.crystal], [.001, y + .4, C.gold]], 6)); } // 背屏一圈宝珠
  m.lathe(0, HALL.pillarZ, [[1.05, 0], [1.05, .5, 0x6c4a1c], [.66, .8, 0x6c4a1c], [.6, 11.5, 0x2b5560, [K.diaper, .7, 0]], [.72, 11.7, C.gold], [.72, 12.2, C.gold], [.6, 12.4, C.gold], [.55, HALL.height - 1.7, C.crystal, [K.diaper, .7, 0]], [1.1, HALL.height, C.gold]], lod > 1 ? 14 : 8); // 中柱：座后面一段压暗，座才看得出来；上半截照旧是水精
  for (const [a, b, y] of [[s - .18, s - .06, 1.96], [2.86, 2.94, 2.62]]) { const lit = [2.1, 1.55, .72], q = (u, w) => [[-u, y, w], [u, y, w], [u, y, -w], [-u, y, -w]]; if (y < 2) { const A = q(a, a), B = q(b, b); for (let i = 0; i < 4; i++) m.quad(B[i], B[(i + 1) % 4], A[(i + 1) % 4], A[i], lit); } else m.lathe(0, .3, [[a, y - .05], [b, y, lit], [a, y + .05, lit]], n); } // 座缘一圈窄的亮边
  return m.done();
}
export function seat(lod) { // 小天王的座
  const m = new Mould(lod), n = lod > 1 ? 16 : 6; m.lathe(0, 0, lod > 1 ? [[1.02, 0], [1.05, .05, C.gold], [1.05, .13, C.gold], [.95, .19, C.gold, [K.petals, .1, .06]], [.8, .3, C.deep], [.8, .5, C.deep, [K.beads, .1, 0]], [.98, .62, C.gold, [K.petals, .1, .08]], [1.03, .7, C.gold], [1.0, .75, C.gold], [.94, .77, 0x8f2f2e], [1.02, .82, 0xb23a37, [K.diaper, .13, 0]], [1.065, .91, C.ruby, [K.diaper, .13, 0]], [1.06, 1.0, C.ruby, [K.diaper, .13, 0]], [1.0, 1.09, C.ruby, [K.diaper, .13, 0]], [.9, 1.15, C.ruby], [.87, 1.165, C.gold], [.84, 1.16, C.gold], [.7, 1.2, 0xe08a86, [K.diaper, .11, 0]], [.35, 1.235, 0xe08a86, [K.diaper, .11, 0]], [.01, 1.24, 0xe08a86]] : [[1.02, 0], [1.05, .16, C.gold], [.8, .3, C.deep], [1.04, .72, C.gold], [1.06, .98, C.ruby], [.9, 1.16, C.ruby], [.01, 1.24, C.rose]], lod > 1 ? 28 : n); return m.done(); // 近看：圆润收边、一道细压线、淡的织纹
}

// ---------- 帝释宫：「蔽餘天宮」（俱舍十一说殊胜殿），所以全城最高；高多少经文没有写 ----------
export function sakraPalace(lod) {
  const m = new Mould(lod), h = PALACE.half, f = PALACE.front, s = PALACE.steps;
  [[h, 0, 2.2, C.lapis], [h - 2.6, 2.2, 4.3, C.gold], [h - 5.2, 4.3, 6.2, C.silver]].forEach(([r, y0, y1, hex], i) => { m.box(-r, y0, -r, r, y1 - .3, r, hex, { side: [K.petals, .8, (y1 - y0) / 2], r: .12 }); m.box(-r, y1 - .3, -r, r, y1, r, C.gold, { side: [K.beads, .15, 0], top: i > 1 ? [K.diaper, 3, 0] : null, r: .1 }); if (lod) m.four(r - .3, () => (r > s + 3 ? [[-r, -s], [s, r]] : [[-r, r]]).forEach(([a, b]) => m.rail(a, 0, b, 0, y1, 1.15, 2.6))); });
  const n = lod > 1 ? 18 : lod ? 9 : 3; for (let i = 0; i < n; i++) m.box(-s + .4, i ? 0 : 0, h + f - (i + 1) * (f + 5.4) / n, s - .4, (i + 1) * 6.2 / n, h + f - i * (f + 5.4) / n, i % 2 ? C.gold : C.shell, { side: lod ? [K.beads, .17, 0] : null, r: .03 }); // 台阶
  for (const e of [-1, 1]) for (let i = 0; i < 4 && lod; i++) { const z = h + f - .4 - i * 3, y = 6.2 * (i * 3 / (f + 5.4)); m.box(e * (s - .3) - .35, 0, z - .35, e * (s - .3) + .35, y + 1.7, z + .35, C.gold, { side: [K.diaper, .5, 0] }); m.bud(e * (s - .3), y + 1.7, z, .42, C.rose); }
  // 正殿五重，越高越收；四角四座楼，中间用飞廊连着
  m.at(0, 6.2, -2, 0, () => tower(m, 0, [[19, 14, 5, 17], [15, 11, 4.6, 13.4], [11.4, 9.6, 4.4], [8, 8, 4], [5, 6.6, 6]], { body: C.shell, post: C.ruby, bays: 9, top: 1.7, gem: C.rose, door: true }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.at(x * 23.6, 6.2, z * 23.2 - .4, 0, () => tower(m, 0, [[4, 9.4, 2.6], [3.2, 7.6, 2.4], [2.3, 6, 3.4]], { body: C.crystal, post: C.lapis, bays: 3, top: 1.5, high: true }));
  for (const e of [-1, 1]) for (const [y, w, hh] of [[6.2, 19, 7], [18, 19, 5]]) { // 飞廊
    m.at(e * 23.6, y, -.4, 0, () => { m.box(-1.7, hh - .5, -w, 1.7, hh, w, C.gold, { side: [K.beads, .25, 0] }); m.box(-1.5, 0, -w, 1.5, .5, w, C.gold); if (y < 7) for (const q of [-1, 1]) m.at(q * 1.2, .5, 0, q * Math.PI / 2, () => m.pane(0, 0, 0, w * 2, hh - 1, C.shell, K.arcade)); m.roof({ ex: 2.5, ez: w, tx: .2, tz: w - 1, y0: hh, y1: hh + 1.8, lift: .4 }); });
  }
  m.at(0, 6.2, 19.5, 0, () => { storey(m, { hw: 7, hd: 3.4, y: 0, h: 9.6, body: C.gold, post: C.lapis, bays: 5, door: true, core: .6, rail: false }); m.roof({ ex: 9.2, ez: 5.2, tx: 4, tz: .3, y0: 9.9, y1: 14, lift: 1.4 }); m.finial(0, 13.8, 0, .9); }); // 门厅
  return m.done();
}

// ---------- 诸天宫：30 米、15 米（两种样子） ----------
export function palaceBig(lod) {
  const m = new Mould(lod), r = 15;
  m.box(-r, 0, -r, r, 1.5, r, C.lapis, { side: [K.petals, .6, .75] }); m.box(-r + .3, 1.5, -r + .3, r - .3, 1.9, r - .3, C.gold, { side: [K.beads, .2, 0], top: [K.diaper, 2.4, 0] });
  if (lod) m.four(r - .5, () => { m.rail(-r + .5, 0, -3, 0, 1.9, 1.1, 2.4); m.rail(3, 0, r - .5, 0, 1.9, 1.1, 2.4); m.box(-3, 0, -1.2, 3, 1.3, .5, C.shell, { side: [K.beads, .3, 0] }); });
  m.at(0, 1.9, 0, 0, () => tower(m, 0, [[9.6, 8.6, 3], [7.4, 7, 2.8], [5, 5.8, 4.4]], { body: C.shell, post: C.ruby, bays: 5, top: 1.5, gem: C.rose, door: true }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.at(x * 11.8, 1.9, z * 11.8, 0, () => tower(m, 0, [[2.2, 6.2, 1.6], [1.6, 4.6, 2.6]], { body: C.crystal, post: C.lapis, bays: 3, top: 1.4, high: true }));
  return m.done();
}
export function palaceTiled(lod) {
  const m = new Mould(lod), r = 7.5; m.box(-r, 0, -r, r, .9, r, C.gold, { side: [K.petals, .4, .45] });
  if (lod) m.four(r - .3, () => { m.rail(-r + .3, 0, -1.6, 0, .9, .95, 1.8); m.rail(1.6, 0, r - .3, 0, .9, .95, 1.8); });
  m.at(0, .9, 0, 0, () => tower(m, 0, [[5, 5.8, 2.2], [3.5, 4.6, 2], [2.2, 3.4, 2.8]], { body: C.shell, post: C.lapis, bays: 5, top: 1.4, gem: C.crystal, door: true })); return m.done();
}
export function towerHouse(lod) { // 「多層高樓」：五重，细高
  const m = new Mould(lod); m.box(-5, 0, -5, 5, .8, 5, C.lapis, { side: [K.petals, .4, .4] }); m.at(0, .8, 0, 0, () => tower(m, 0, [[3.7, 4.8, 1.3], [3.2, 4, 1.2], [2.7, 3.6, 1.1], [2.2, 3.2, 1], [1.6, 2.7, 2.6]], { body: C.shell, post: C.ruby, bays: 3, top: 1.5, gem: C.rose, door: true })); return m.done();
}
export function courtHouse(lod) { // 「四相應舍」：四面四座相对，中间一口池、一颗宝珠
  const m = new Mould(lod); m.box(-7.4, 0, -7.4, 7.4, .7, 7.4, C.shell, { side: [K.petals, .35, .35], top: [K.diaper, 1.6, 0] });
  for (let i = 0; i < 4; i++) m.at(0, .7, 0, i * Math.PI / 2, () => m.at(0, 0, 4.9, 0, () => tower(m, 0, [[2.9, 4.2, 1.9, 2], ...(i % 2 || !lod ? [] : [[1.5, 2.6, 2, 1.2]])], { body: i % 2 ? C.crystal : C.shell, post: i % 2 ? C.lapis : C.ruby, bays: 3, top: 1.2, gem: C.crystal, door: true })));
  m.lathe(0, 0, [[2, .7], [2, 1.2, C.lapis, [K.petals, .3, .25]], [1.7, 1.3, C.gold], [1.6, 1.1, C.teal], [.4, 1.1, C.teal], [.5, 1.9, C.gold], [.9, 2.3, C.rose], [.001, 3.3, C.crystal]], [6, 8, 16][lod]); return m.done();
}
export const MARKET = 4.2; // 市廊的柱高
export function market(lod) { // 市：36 × 10 米的长廊，六间，两面摆货；帷幔照每一市自己的颜色染
  const m = new Mould(lod), a = 18, b = 5, h = MARKET; m.box(-a, 0, -b, a, .35, b, C.gold, { side: [K.beads, .17, 0], top: [K.diaper, 1.2, 0] });
  for (const z of [-1, 1]) for (let i = 0; i <= 6; i++) m.column(-a + .45 + i * (a * 2 - .9) / 6, z * (b - .5), .35, h, lod ? .2 : .26, i % 2 ? C.lapis : C.ruby);
  for (const z of [-1, 1]) m.box(-a, h + .35, z * (b - .5) - .25, a, h + .85, z * (b - .5) + .25, C.lapis, { side: [K.beads, .25, 0] });
  for (let i = 0; i < 6; i++) { const x = -a + (i + .5) * 6, hi = i % 2; m.at(x, h + .85, 0, 0, () => { if (hi) { storey(m, { hw: 2.4, hd: 3, y: .2, h: 2.4, body: C.shell, post: C.ruby, bays: 3, rail: false }); m.roof({ ex: 3.3, ez: 4.6, tx: .3, tz: 2, y0: 2.6, y1: 4.6, lift: .6 }); if (lod) m.finial(0, 4.5, 0, .5); } else m.roof({ ex: 3, ez: 5.6, tx: .4, tz: 3.6, y0: 0, y1: 1.8, lift: .5 }); });
    for (const z of [-1, 1]) m.at(x, 0, z * (b - .1), z > 0 ? 0 : Math.PI, () => m.dyed(() => { m.as([K.diaper, .8, 0], () => m.quad([-2.7, h - .55, 0], [2.7, h - .55, 0], [2.7, h + .35, -.4], [-2.7, h + .35, -.4], 0xffffff)); if (lod) for (const e of [-1, 1]) m.pane(e * 2.35, .4, -.62, .8, h - .6, 0xffffff, K.diaper, .86); })); } // 檐下的帷
  for (const z of lod ? [-1, 1] : []) m.box(-a + 1, .35, z * 3.4 - .5, a - 1, 1.1, z * 3.4 + .5, C.shell, { side: [K.lotus, .37, .37] }); return m.done(); // 摆货的长台
}
// 货：0 谷米、1 衣服、2 众香、3 饮食、4 花鬘、5 工巧、6 帷幔坐垫、7 市官的案和秤；只有走近了才画
export function goods(kind) {
  const m = new Mould(1), top = 1.1, hue = [C.gold, C.shell, C.ruby, C.teal, C.rose, C.lapis, C.crystal, 0xf0c36a, 0xc9a3e0], pick = (i) => hue[(i * 5 + kind * 2) % hue.length];
  const put = [(i) => m.lathe(0, 0, [[.34, 0], [.46, .34, C.bronze, [K.diaper, .16, 0]], [.4, .36, C.gold], [.24, .56, [0xf3dfae, 0xf7f1e2, 0xd99a4e, 0xe7c46c][i % 4]], [.001, .72, [0xf3dfae, 0xf7f1e2, 0xd99a4e, 0xe7c46c][i % 4]]], 10),
    (i) => { for (let j = 0; j < 4; j++) m.box(-.36, j * .13, -.3, .36, j * .13 + .12, .3, pick(i + j), { side: [K.diaper, .16, 0] }); },
    (i) => { m.lathe(0, 0, [[.2, 0], [.12, .1, C.gold], [.32, .3, C.gold, [K.petals, .09, .1]], [.3, .42, C.gold], [.34, .46, pick(i)], [.16, .66, C.gold, [K.beads, .05, 0]], [.001, .86, C.ruby]], 10); },
    (i) => { m.lathe(0, 0, [[.14, 0], [.44, .2, C.silver], [.4, .22, C.gold]], 10); for (let j = 0; j < 7; j++) { const a = j / 6 * TAU, r = j ? .2 : 0; m.bud(Math.cos(a) * r, j ? .2 : .32, Math.sin(a) * r, .12, [0xe8743b, 0xe9c13d, 0xc93f4b, 0xf2a7a0][(i + j % 2) % 4]); } },
    (i) => { for (let j = 0; j < 2; j++) for (let q = 0; q < 7; q++) { const a = q / 7 * TAU; m.bud(Math.cos(a) * (.36 - j * .09), j * .13, Math.sin(a) * (.36 - j * .09), .09, [C.rose, 0xfff3d8, 0xf0b03c, 0xd9506a][(q + j + i) % 4]); } },
    (i) => { m.finial(0, 0, 0, .28, pick(i)); if (i % 2) m.lathe(0, 0, [[.42, 0], [.42, .06, C.gold], [.3, .08, C.ruby]], 10); },
    (i) => m.lathe(0, 0, [[.36, 0], [.46, .1, pick(i), [K.diaper, .18, 0]], [.4, .22, pick(i), [K.diaper, .18, 0]], [.001, .26, C.gold]], 10),
    (i) => { if (i % 3) { m.box(-.4, 0, -.12, .4, .1, .12, C.agate); m.box(-.36, .1, -.1, .36, .16, .1, C.shell); } else { m.column(0, 0, 0, .9, .04, C.gold, null); m.box(-.5, .84, -.03, .5, .9, .03, C.gold); for (const e of [-1, 1]) m.lathe(e * .46, 0, [[.02, .8], [.18, .42, C.gold], [.001, .36, C.gold]], 6); } }][kind];
  for (const z of [-1, 1]) for (let i = 0; i < 22; i++) if (i % 4 !== 3) m.at(-16.2 + i * 1.55, top, z * 3.4, i * 1.7, () => put(i)); return m.done(0);
}
export function banner() { // 「復於處處竪立幡幢」（立世二，论）
  const m = new Mould(0), n = 6; m.lathe(0, 0, [[.4, 0], [.4, .3, C.shell], [.14, .45, C.gold], [.1, 10.6, C.gold]], 6); m.finial(0, 10.6, 0, .34, C.rose); m.box(-.06, 10, -1.1, .06, 10.14, 1.1, C.gold, { r: 0 });
  m.dyed(() => { for (let i = 0; i < n; i++) for (const f of [1, -1]) { const w = .8 - i / n * .15, x = (k) => Math.sin(k / n * 5) * .28 * k / n, a = 10 - i * 6.4 / n, b = a - 6.4 / n, q = [[x(i + 1), b, -w], [x(i + 1), b, w], [x(i), a, w], [x(i), a, -w]]; m.as([K.diaper, .55, 0], () => m.quad(...(f > 0 ? q : [q[1], q[0], q[3], q[2]]), 0xffffff, i % 2 ? .9 : 1)); } }); return m.done(0);
}
export function palaceDomed(lod) { // 「臺館雲聳」：高台上圆的馆，两圈柱廊、穹顶
  const m = new Mould(lod), r = 7.4, n = [6, 10, 24][lod], ring = (R, y, h, k, hex, w) => { for (let i = 0; i < k && lod; i++) { const a = i / k * TAU; m.column(Math.cos(a) * R, Math.sin(a) * R, y, h, w, hex, [K.diaper, w * .8, 0]); } };
  const wall = (R, y, h, hex) => { const k = lod > 1 ? 12 : 8; for (let i = 0; i < k; i++) { const a = i / k * TAU; m.at(Math.sin(a) * R * Math.cos(Math.PI / k), y, Math.cos(a) * R * Math.cos(Math.PI / k), a, () => m.pane(0, 0, 0, 2 * R * Math.sin(Math.PI / k), h, hex, K.window)); } };
  m.lathe(0, 0, [[r, 0], [r, .5, C.lapis, [K.petals, .35, .25]], [r - .2, .9, C.gold], [r - .9, 1.1, C.shell], [.01, 1.12, C.shell]], n); wall(4.3, 1.1, 6, C.shell); ring(5.7, 1.1, 6, 12, C.ruby, .24);
  m.lathe(0, 0, [[5.9, 7], [6.2, 7.3, C.gold], [6.2, 7.9, C.lapis, [K.beads, .3, 0]]], n); m.dyed(() => m.lathe(0, 0, [[7.2, 7.8], [6.6, 8.3, 0xffffff, [K.tile, 9, 0]], [4.4, 9.4, 0xffffff, [K.tile, 9, 0]]], n)); m.lathe(0, 0, [[4.4, 9.3], [4.5, 9.7, C.gold, [K.beads, .2, 0]], [4.2, 9.8, C.gold]], n);
  wall(3, 9.8, 4, C.crystal); ring(3.7, 9.8, 4, 8, C.lapis, .18); m.lathe(0, 0, [[4, 13.8], [4.3, 14.1, C.gold], [4.2, 14.6, C.gold, [K.petals, .3, .25]], [3.6, 14.8, C.gold]], n);
  m.dyed(() => m.lathe(0, 0, [[3.6, 14.8], [3.95, 15.9, 0xffffff, [K.petals, .5, .6]], [3.7, 17.2, 0xffffff], [2.8, 18.6, 0xffffff], [1.3, 19.6, 0xffffff], [.4, 20.1, 0xffffff]], n)); m.finial(0, 20, 0, .95, C.rose);
  if (lod) for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; m.at(Math.cos(a) * 5.2, 9.2, Math.sin(a) * 5.2, 0, () => { ringSmall(m); }); } return m.done();
}
function ringSmall(m) { for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; m.column(Math.cos(a) * .7, Math.sin(a) * .7, 0, 1.9, .1, C.crystal, null); } m.lathe(0, 0, [[1.1, 1.8], [1.1, 2, C.gold], [.95, 2.5, C.teal], [.5, 3, C.teal], [.12, 3.2, C.gold], [.001, 4, C.gold]], m.lod > 1 ? 10 : 6); }
export function terrace(lod) { // 天宫底下的台，38 × 38 米：莲座、栏楯；四面正中一朵莲，是踏道的位置
  const m = new Mould(lod), r = 19, h = 2.4; m.box(-r, 0, -r, r, .9, r, C.deep, { side: [K.petals, .45, .45], r: .1 }); m.box(-r + .25, .9, -r + .25, r - .25, 1.9, r - .25, C.shell, { side: [K.diaper, 1, 0] }); m.box(-r, 1.9, -r, r, h, r, C.gold, { side: [K.beads, .25, 0], top: [K.diaper, 3, 0], r: .08 });
  if (lod) m.four(r - .25, () => { m.rail(-r + .4, 0, -3.4, 0, h, 1.15, 2.6); m.rail(3.4, 0, r - .4, 0, h, 1.15, 2.6); }); return m.done();
}
export function pond(lod) { // 26 × 9 米的莲池：高起来的池岸，水面另外画
  const m = new Mould(lod), a = 13, b = 4.5, w = .7; for (const [x0, z0, x1, z1] of [[-a, b - w, a, b], [-a, -b, a, -b + w], [-a, -b + w, -a + w, b - w], [a - w, -b + w, a, b - w]]) { m.box(x0, 0, z0, x1, .42, z1, C.teal, { side: [K.petals, .21, .21] }); m.box(x0, .42, z0, x1, .55, z1, C.gold, { r: .04 }); } return m.done();
}

// ---------- 小件 ----------
export function dhvaja(lod) { // 宝幢：一层层的宝盖和垂幔
  const m = new Mould(lod), n = lod > 1 ? 16 : lod ? 8 : 5; m.box(-1.25, 0, -1.25, 1.25, .8, 1.25, C.deep, { side: [K.petals, .35, .4] }); m.box(-1.05, .8, -1.05, 1.05, 1.3, 1.05, C.gold, { side: [K.beads, .25, 0] }); m.column(0, 0, 1.3, 19, .42, C.lapis, [K.diaper, .5, 0]);
  [[7.2, 1.5, C.ruby], [10.8, 1.75, C.teal], [14.6, 2, C.shell]].forEach(([y, r, hex]) => m.lathe(0, 0, [[r * .86, y], [r * .9, y + 1.9, hex, [K.diaper, .55, 0]], [r, y + 2, C.gold], [r * 1.06, y + 2.35, C.gold, [K.beads, .17, 0]], [r * .7, y + 2.8, C.gold], [.4, y + 3.1, C.gold]], n)); m.finial(0, 20.1, 0, 1.1, C.rose); return m.done();
}
export function planter(lod) { // 行树的台，一格 5.5 × 3 米，树种在中间：「七重欄楯」
  const m = new Mould(lod); m.box(-2.75, 0, -1.4, 2.75, .5, 1.4, C.shell, { side: [K.petals, .25, .25], r: .05 }); if (lod) { m.box(-2.75, .5, -1.25, 2.75, .56, 1.25, 0x5a9a78); for (const e of [-1, 1]) m.at(0, .5, e * 1.3, e < 0 ? Math.PI : 0, () => m.rail(-2.75, 0, 2.75, 0, 0, .85, 2.75)); } return m.done();
}
export function stoneStack(key, lod) { // 照每一座的颜色染：plain 的东园天金、北园车𤦲；jewel 夹七宝的压线，南园七宝、西园天金七宝。 石垛：「其垛柔軟，軟若天衣」，做成一层层织锦的软垫；大小照五十由旬
  const band = { plain: [0xffffff], jewel: [C.ruby, C.gold, C.teal, C.lapis, C.gold, C.agate, C.crystal] }[key], silk = [0xe9e4da, 0xffffff, 0xf3e6dc];
  const n = lod ? 9 : 4, H = 7, m = new Mould(lod), k = [12, 20, 48][lod], rows = [[11.7, 0], [11.9, .12, C.gold], [11.9, .42, C.gold, [K.beads, .16, 0]], [11.6, .55, C.gold]], R = (y) => 11.4 * Math.sqrt(Math.max(0, 1 - ((y - .5) / H) ** 2.1)); // 整个是一座圆圆的软丘
  for (let i = 0; i < n; i++) { const y0 = .5 + H * (i / n) ** .92, y1 = .5 + H * ((i + 1) / n) ** .92, h = y1 - y0, hex = silk[i % silk.length], mark = lod ? [K.diaper, 1.5 - i * .08, 0] : null, r = (t) => R(y0 + h * t);
    rows.push([r(0) - .02, y0 + h * .05, hex], [r(.3) + .13, y0 + h * .32, hex, mark], [r(.62) + .12, y0 + h * .64, hex, mark], [r(.88), y0 + h * .88, hex, mark]); if (lod && i < n - 1) rows.push([r(.94) + .06, y0 + h * .95, key === 'plain' ? 0xffffff : band[i % band.length], [K.beads, .12, 0]]); }
  rows.push([.01, .5 + H, band[0]]); return m.as(null, () => m.lathe(0, 0, rows, k), true).done();
}
export function parasol(lod) { // 悬在石垛上空的宝盖
  const silk = 0xf7e6cc, m = new Mould(lod), n = [8, 16, 32][lod];
  m.lathe(0, 0, [[8.2, 0], [8.5, .5, C.gold, [K.beads, .28, 0]], [8.2, 1.1, C.lapis, [K.petals, .5, .35]], [6.4, 2.4, silk, [K.diaper, 1.4, 0]], [3.8, 3.3, silk, [K.diaper, 1.4, 0]], [3.7, 3.6, C.gold], [4, 4.4, C.ruby, [K.petals, .4, .4]], [3.2, 5.1, silk], [1.1, 6, silk], [.9, 6.4, C.gold], [1.2, 7.1, C.crystal], [.3, 7.9, C.gold], [.001, 9.8, C.gold]], n);
  const rim = (i) => [Math.cos(i / n * TAU) * 8.15, .35, Math.sin(i / n * TAU) * 8.15]; m.as([K.lotus, 8.4, 8.4], () => { for (let i = 0; i < n; i++) { const a = rim(i), b = rim(i + 1); m.tri([0, 1.1, 0], a, b, rgb(C.deep), [0, 0], [a[0], a[2]], [b[0], b[2]]); } }); // 盖里面：一整朵宝相花，低到檐口，流苏挡不住
  for (let i = 0; i < n && lod; i++) { const a = i / n * TAU, x = Math.cos(a) * 8.2, z = Math.sin(a) * 8.2, l = i % 4 ? .8 : 1.7; m.box(x - .05, -l, z - .05, x + .05, 0, z + .05, C.gold, { r: 0 }); m.lathe(x, z, [[.001, -l - .5], [.22, -l - .1, i % 4 ? C.shell : C.ruby], [.001, -l + .4, C.gold]], 5); } return m.done();
}
