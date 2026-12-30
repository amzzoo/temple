// 静山寺 · 化乐天的宫殿和变化出来的东西（nirmanarati-scene.js 用）：圆殿、拱堂、浮在空中的方塔和重阁、会开合的莲、小亭。都在程序里拼，不下载。
// 经文没有写化乐天的宫殿是什么样，全部是设计；样式沿用兜率天那几样印度佛教的零件（支提窗、斗托、覆莲、叠涩檐、相轮宝珠）。尺寸只从 shared/nirmanarati.js 读。
import * as T from '../vendor/three.module.min.js';
import { HALL, HALL_POSTS, VAULT, VAULT_POSTS, TOWER, CLOUD } from '../shared/nirmanarati.js';
import { TAU, rgb } from './yama-forms.js';
import { Form, arch, chaitya, corbel, relief, spire, turned, GOLD, PEARL, WHITE, METAL, GEM, SOFT, TINT } from './tushita-forms.js';

const { PI, sin, cos } = Math;
// 颇梨、白玉为主，淡淡的粉和水色；金只做线和顶（设计）
const ICE = 0xb9d3dc, BLUSH = 0xe9cfc6, AQUA = 0x8fb7bd, GLOW = 0xf7e2bd;

// 两根柱中间的拱：拱洞上面的墙，前后两面和拱底；half 半宽，y0 起拱、y2 拱顶、top 墙顶
function spandrel(f, half, y0, y1, y2, top, z, hex, n = 5, tuck = .35) {
  const a = arch(half * .86, y0, y1, y2, n, tuck), c = rgb(hex), d = rgb(hex, .74), L = [[-half, y0], ...a.map(([x], i) => [i === 0 ? -half : i === a.length - 1 ? half : x / (half * .86) * half, top]), [half, y0]];
  for (const s of [1, -1]) for (let i = 0; i + 1 < a.length; i++) f.quad([a[i][0], a[i][1], s * z], [a[i + 1][0], a[i + 1][1], s * z], [L[i + 2][0], top, s * z], [L[i + 1][0], top, s * z], c, c, GEM);
  for (let i = 0; i + 1 < a.length; i++) f.quad([...a[i], -z], [...a[i + 1], -z], [...a[i + 1], z], [...a[i], z], d, d, GEM);
  const o = a.map(([x, y], i) => { const k = 1.075; return [x * k, y + (i && i < a.length - 1 ? .28 : 0)]; });
  f.frame(a, o, z, z + .22, GOLD); return f;
}
// 一根柱：覆莲的础、收分的身、仰莲的头
function column(m, x, z, r, h, n, low) {
  m.lathe(x, 0, z, [[r + .55, 0, AQUA], [r + .55, .5, AQUA], [r + .6, .5, GOLD], [r + .6, .8, GOLD], [r + .1, .85, PEARL, .8]], n, GEM);
  if (!low) turned(m, x, .8, z, r + .02, r + .5, .95, n); else m.lathe(x, 0, z, [[r + .5, .85, PEARL, .86], [r + .3, 1.3, PEARL], [r, 1.65, PEARL]], n, GEM); // 粗的也要接到地：倒影照的是粗的
 
  m.lathe(x, 0, z, [[r, 1.6, GOLD], [r, 2.1, GOLD], [r * .95, 2.1, PEARL, .86]], n, METAL).lathe(x, 0, z, [[r * .95, 2.1, PEARL, .9], [r * .93, 6.5, PEARL, .98]], n, GEM); // 圆柱上不用 CARVED：那是照平面算的图样
  m.lathe(x, 0, z, [[r * .98, 6.5, GOLD], [r * .98, 7, GOLD], [r * .9, 7, WHITE, .95], [r * .8, h - 3.4, WHITE], [r * .98, h - 3.3, GOLD], [r * .98, h - 2.8, GOLD], [r * .8, h - 2.7, PEARL, .9], [r * 1.25, h - .8, PEARL], [r * 1.5, h - .7, GOLD], [r * 1.5, h, GOLD]], n, GEM);
  return m.bloom(low ? 6 : 10, { x, y: h - 2.8, z, r0: r * .75, r1: r * 1.75, y0: 0, y1: 1.9, w: r * .55, cup: .15, out: r * .16, lo: BLUSH, hi: 0xfffaf4, s: GEM, nv: 3 });
}

// ---------- 圆殿：十六根柱，一圈拱，大檐，鼓身一圈支提窗，大覆钵，相轮。原点在殿心的地面 ----------
export function hall(fin, low, far = false) {
  const m = new Form(fin), H = HALL, n = H.n, R = H.posts, half = R * sin(PI / n), ap = R * cos(PI / n), seg = low ? 32 : 64;
  if (!far) for (const [x, z] of HALL_POSTS) column(m, x - H.x, z - H.z, H.post, 18, low ? 8 : 12, low);
  else for (const [x, z] of HALL_POSTS) m.lathe(x - H.x, 0, z - H.z, [[2.2, 0, AQUA], [1.6, 1, GOLD], [1.5, 2, WHITE, .95], [1.4, 15, WHITE], [2.4, 18, GOLD]], 5, GEM);
  for (let k = 0; k < n; k++) { // 柱正好在 (i+.5)，拱在两柱中间
    const t = k / n * TAU, f = new Form(fin); spandrel(f, half, 15.4, 16.6, 21, 22.6, 1.05, PEARL, far ? 3 : 5);
    if (!far) { for (const s of [1, -1]) f.gem(s * half * .86, 20.9, 1.12, .34, .5, s > 0 ? 0xc9786a : 0x6f93bd); f.bead(0, 21.5, 1.2, .42, GLOW, GEM, 1.15, 6); for (const u of low ? [0] : [-.5, .5]) corbel(f, u * half * 1.05, 23.2, 1.5, 1.2, 2.2, 3.0, low ? 2 : 3); }
    m.join(f, { x: cos(t) * ap, z: sin(t) * ap, turn: PI / 2 - t });
  }
  // 梁、大檐：外面一级一级挑出去，里面收成藻井
  m.lathe(0, 0, 0, [[R + 1.1, 22.4, GOLD], [R + 1.3, 22.5, GOLD], [R + 1.3, 23, GOLD], [R + 1.1, 23, ICE, .9], [R + 1.1, 24.6, ICE], [R + 1.6, 24.7, GOLD], [R + 1.6, 25.1, GOLD], [R + 3.2, 25.2, PEARL, .8], [R + 4.6, 25.7, PEARL, .92], [R + 5, 25.8, GOLD], [R + 5, 26.5, GOLD], [R + 4.6, 26.6, BLUSH, .95], [R + .6, 28.4, BLUSH], [R + .4, 28.6, GOLD], [R + .4, 29.2, GOLD], [R - 2, 29.3, PEARL]], seg, GEM);
  if (!far) m.bloom(low ? 32 : 64, { y: 28.8, r0: R - .3, r1: R + 1.1, y0: 0, y1: 2.2, w: 1.35, cup: .1, out: .3, tip: .2, lo: PEARL, hi: 0xfffaf4, s: GEM, nv: 2 });
  if (!far) { // 藻井：从下面看得到的里面
    m.lathe(0, 0, 0, [[.001, 37, GLOW, 1.12], [3, 36.9, GLOW, 1.1], [3.2, 36.5, GOLD], [4, 36.4, GOLD], [4.2, 36.7, ICE, .9], [12, 35, ICE, .84], [12.2, 34.6, GOLD], [13, 34.4, GOLD], [13.2, 34.6, PEARL, .86], [21, 29.5, PEARL, .8], [21.3, 29, GOLD], [22.2, 28.6, GOLD], [22.6, 28.8, BLUSH, .8], [R - 1.2, 24, PEARL, .74], [R - 1.1, 22.4, GOLD]], seg, GEM);
    const p = { cup: -.1, s: GEM, nu: 2, nv: 3, out: -.5 };
    m.bloom(16, { ...p, y: 35.6, r0: 4.2, r1: 11.6, y0: .6, y1: -1.0, w: 1.7, lo: BLUSH, hi: WHITE, k0: .82 }).bloom(24, { ...p, y: 33.4, r0: 13.2, r1: 20.6, y0: .5, y1: -4.2, w: 2.0, lo: ICE, hi: WHITE, k0: .8 });
  }
  // 鼓身：一圈支提窗
  m.lathe(0, 0, 0, [[24.6, 29.2, PEARL], [24.6, 30, PEARL], [24.9, 30, GOLD], [24.9, 30.5, GOLD], [23.9, 30.5, PEARL, .84], [23.9, 34.4, PEARL, .98], [24.8, 34.5, GOLD], [24.8, 35, GOLD], [26, 35.1, PEARL, .86], [26, 35.6, PEARL], [26.6, 35.7, GOLD], [26.6, 36.2, GOLD], [24.6, 36.9, ICE]], seg, GEM);
  if (!far) for (let k = 0; k < 32; k++) { const t = k / 32 * TAU; m.join(chaitya(fin, 1.35, 30.6, 32, 34.1, k % 2 ? GLOW : 0xc6d9e0, { n: 3, deep: -.1, proud: .5, s: GEM, k: .92, k2: 1.1, bead: false }), { x: cos(t) * 23.85, z: sin(t) * 23.85, turn: PI / 2 - t }); }
  if (!far) m.bloom(low ? 28 : 44, { y: 36.4, r0: 25.2, r1: 27.6, y0: 0, y1: 2.6, w: 2.0, cup: .1, out: .6, tip: .2, lo: BLUSH, hi: 0xfffaf4, s: GEM, nv: 3 });
  // 大覆钵：比鼓身还宽，鼓出来的（像桑奇大塔那样的半圆，不是西洋的高穹顶），一圈腰箍，一道道的金筋
  const dome = [[25.2, 36.8], [26.8, 40.5], [27, 44], [25.9, 48.4], [23, 52.8], [18.6, 56.8], [13, 59.8], [7.6, 61.6], [5.4, 62.1]], rib = far ? 0 : low ? 12 : 24;
  m.lathe(0, 0, 0, dome.map(([r, y], i) => [r, y, i < 3 ? 0xf2e6da : 0xf8f3ea, .9 + i * .012]), seg, GEM).lathe(0, 0, 0, [[27, 43, GOLD], [27.4, 43.3, GOLD], [27.4, 44.4, GOLD], [26.9, 44.8, GOLD]], seg, METAL);
  for (let k = 0; k < rib; k++) { const t = (k + .5) / rib * TAU, c = cos(t), s = sin(t), g = rgb(GOLD), P = (r, y, w) => [c * r - s * w, y, s * r + c * w]; for (let i = 3; i + 1 < dome.length; i++) { const [r, y] = dome[i], [q, z] = dome[i + 1], w = .26; m.quad(P(r + .14, y, -w), P(r + .14, y, w), P(q + .14, z, w * .8), P(q + .14, z, -w * .8), g, g, METAL); } }
  m.bloom(far ? 12 : 24, { y: 61, r0: 3.4, r1: 10, y0: 1.7, y1: -.9, w: 1.45, cup: -.1, out: .5, lo: PEARL, hi: 0xfffaf4, s: GEM, nv: 3 });
  m.box(-4.4, 62, -4.4, 4.4, 66.6, 4.4, PEARL, GEM).box(-5.2, 66.4, -5.2, 5.2, 67.5, 5.2, GOLD).box(-4.9, 61.8, -4.9, 4.9, 62.6, 4.9, GOLD); // 平头
  if (far) m.lathe(0, 67.4, 0, [[4, 0, GOLD], [1, 19, GOLD], [.05, 22, GOLD]], 6, METAL); else spire(m, 0, 67.3, 0, 3.9, 10, low ? 10 : 16);
  if (!far) for (let k = 0; k < 8; k++) { const t = (k + .5) / 8 * TAU; stupa(m, cos(t) * 28.2, 28.4, sin(t) * 28.2, 1.7, low ? 6 : 10); }
  return m.done();
}
// 小覆钵：檐上、台上用
function stupa(m, x, y, z, r, n = 8) {
  m.lathe(x, y, z, [[r * 1.1, 0, GOLD], [r * 1.1, r * .3, GOLD], [r * .86, r * .34, PEARL, .84], [r * .98, r * .9, PEARL, .95], [r * .82, r * 1.5, PEARL], [r * .4, r * 1.9, PEARL], [r * .42, r * 2, GOLD]], n, GEM); return spire(m, x, y + r * 1.95, z, r * .36, 0, Math.max(5, n - 3));
}

// ---------- 拱堂：长方向是 x，两头敞开。两排柱托着一道圆拱顶，里面一根根的肋 ----------
export function vault(fin, low, far = false) {
  const m = new Form(fin), V = VAULT, L = V.half, e = V.eave, n = far ? 4 : low ? 6 : 9;
  const c0 = cos(-V.turn), s0 = sin(-V.turn);
  for (const [x, z] of VAULT_POSTS) { const a = x - V.x, b = z - V.z, u = a * c0 - b * s0, v = a * s0 + b * c0; if (far) m.lathe(u, 0, v, [[1.5, 0, AQUA], [1, 1, WHITE], [.9, e - 2, WHITE], [1.6, e, GOLD]], 5, GEM); else column(m, u, v, V.post, e, low ? 8 : 10, low); }
  for (const s of [1, -1]) { // 梁：柱上两道，檐挑出来
    m.box(-L - 1, e, s * V.w - 1.5, L + 1, e + 1.2, s * V.w + 1.5, GOLD).box(-L - .8, e + 1.2, s * V.w - 1.3, L + .8, e + 2.6, s * V.w + 1.3, ICE, GEM).box(-L - 1.4, e + 2.6, s * V.w - 1.9, L + 1.4, e + 3.3, s * V.w + 1.9, GOLD);
    if (!far) for (let i = 0; i < 24; i++) m.gem((i - 11.5) * 2.62, e + 1.9, s * V.w + s * 1.34, .4, .42, [0xc9786a, GOLD, 0x6f93bd, 0xf5e9da][i % 4], i % 4 === 1 ? METAL : GEM);
  }
  // 拱顶的断面：马蹄形
  const y0 = e + 3.2, out = arch(V.w + 1.6, y0, y0 + 4, V.top - 1, n, .3), inn = arch(V.w - .3, y0, y0 + 4, V.top - 3, n, .3), N = out.length - 1, seg = far ? 1 : low ? 4 : 8;
  const strip = (pts, x0, x1, hex, k, s) => { for (let i = 0; i < N; i++) { const [a, b] = [pts[i], pts[i + 1]], q = i % 2 ? k : k * .96, c = rgb(hex, q); m.quad([x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], c, c, s); } };
  for (let j = 0; j < seg; j++) { const x0 = -L + j / seg * 2 * L, x1 = -L + (j + 1) / seg * 2 * L; strip(out, x0, x1, 0xf4ece0, 1, GEM); if (!far) strip(inn, x0, x1, 0xf3e3cf, .92, GEM); }
  const rib = (x, w, a, b, hex, s) => { const c = rgb(hex); for (let i = 0; i < N; i++) { const p = a[i], q = a[i + 1], u = b[i], v = b[i + 1]; m.quad([x - w, u[1], u[0]], [x + w, u[1], u[0]], [x + w, v[1], v[0]], [x - w, v[1], v[0]], c, c, s); for (const t of [-1, 1]) m.quad([x + t * w, p[1], p[0]], [x + t * w, q[1], q[0]], [x + t * w, v[1], v[0]], [x + t * w, u[1], u[0]], c, c, s); } };
  const grow = (p, d) => p.map(([x, y], i) => [x * (1 + d / (V.w + 2)), y + (i && i < N ? d * .8 : 0)]);
  if (!far) for (let j = 0; j <= 16; j++) { const x = -L + 1 + j / 16 * (2 * L - 2); rib(x, .34, inn, grow(inn, -.8), j % 4 ? PEARL : GOLD, j % 4 ? GEM : METAL); if (j % 2 === 0) rib(x, .4, out, grow(out, .5), GOLD, METAL); }
  // 两头的门面：三圈，一圈比一圈大；圈上一瓣一瓣的莲
  for (const s of [-1, 1]) {
    const f = new Form(fin), a = inn.map(([x, y]) => [x, y]), b = grow(out, .9), c = grow(out, 2.6), d = grow(out, 3.3);
    f.frame(a, b, -1, .9, PEARL, GEM).frame(b, c, -1, 1.7, ICE, GEM).frame(c, d, -1.2, 2.2, GOLD);
    if (!far) for (let i = 1; i < N; i++) { const p = c[i], q = b[i]; f.bead((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 1.8, .5, [GLOW, 0xc9786a, WHITE, 0x6f93bd][i % 4], GEM, 1.05, 6); }
    if (!far) for (const t of [-1, 1]) corbel(f, t * V.w, e - .2, 1, 2, 3.2, 1.2, 3);
    m.join(f, { x: s * (L + .2), turn: s * PI / 2 }); spire(m, s * (L + .4), V.top + 1.8, 0, 1.5, far ? 0 : 4, 8);
  }
  if (!far) { for (let i = 0; i < 7; i++) stupa(m, (i - 3) * 8.2, V.top - 1.2, 0, 1.25, 8);
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) m.join(chaitya(fin, 1.9, 0, 2.2, 5, i % 2 ? GLOW : 0xc6d9e0, { n: low ? 3 : 5, deep: -1.6, proud: .5, s: GEM, k: .95, k2: 1.12, bead: !low }), { x: (i - 3) * 8.2, y: e + 4.2, z: s * (V.w + 2.3), turn: s > 0 ? 0 : PI }); } // 拱顶上一排小支提窗
  return m.done();
}

// ---------- 方塔：浮在空中。底下一级一级倒收，挂一颗珠；上面七层，越往上越收，四角小塔；顶上宝瓶、相轮 ----------
export function tower(fin, low, far = false) {
  const WALL = 0xebe8e6, NICHE = 0xe9d9d2; // 墙和龛用偏冷的白、淡粉：受了暖光还是白的，金只留檐口、龛边
  const m = new Form(fin), W = TOWER.half, tiers = [[16, 13], [13.6, 10.5], [11.6, 9], [9.7, 8], [7.9, 7], [6.2, 6], [4.7, 5]], sq = (r, y0, y1, hex, s = GEM, k = 1) => m.box(-r, y0, -r, r, y1, r, hex, s, k); let y = TOWER.y;
  [[W + 1.6, 1.1, GOLD, METAL], [W + .8, 1, PEARL], [W - 1, 1.1, ICE], [W - 1.6, .5, WALL], [W - 4, 1.4, BLUSH], [W - 7, 1.5, PEARL], [W - 7.6, .5, WALL], [W - 10.4, 1.6, ICE]].reduce((t, [r, h, hex, s = GEM]) => { m.box(-r, t - h, -r, r, t, r, hex, s, .9); return t - h; }, y);
  if (!far) { const u = { s: GEM, cup: -.15, nv: 3 }; // 从底下看得见（宝地里也照得见）的一面：一朵朝下的莲，两圈往外翻的瓣，角上、边上挂着铃
    m.bloom(16, { ...u, y: y - 8.4, r0: 1.6, r1: 6.6, y0: -.6, y1: .5, w: 1.35, out: -.4, lo: BLUSH, hi: 0xfffaf4 }).bloom(12, { ...u, y: y - 8.9, r0: 1, r1: 4.2, y0: -.5, y1: .2, w: 1.1, out: -.3, lo: 0xe3b9b0, hi: 0xfffaf4 }, .5);
    for (let s = 0; s < 4; s++) { const f = new Form(fin); for (let i = 0; i < 12; i++) f.petal(PI / 2, { x: (i - 5.5) * 2.5, z: W - 1.7, y: y - 3.4, r0: 0, r1: 1.7, y0: -.1, y1: .9, w: 1.3, cup: 0, out: -.3, tip: .2, lo: PEARL, hi: 0xfffaf4, s: GEM, nv: 3 }); for (let i = 0; i < 8; i++) f.petal(PI / 2, { x: (i - 3.5) * 2.3, z: W - 7.8, y: y - 6.6, r0: 0, r1: 1.6, y0: -.1, y1: .8, w: 1.2, cup: 0, out: -.3, tip: .2, lo: ICE, hi: WHITE, s: GEM, nv: 3 }); for (let i = 0; i < 9; i++) f.lathe((i - 4) * 4.3, y - 2.7, W + 1.4, [[.02, 1.7, GOLD], [.1, 1, GOLD], [.34, .8, GOLD], [.5, 0, GOLD]], 5, METAL); m.join(f, { turn: s * PI / 2 }); } }
  m.lathe(0, TOWER.low, 0, [[.001, 0], [.9, .5, GLOW, 1.2], [1.1, 1.3, GLOW, 1.25], [.6, 2.2, GLOW, 1.2], [1.8, 2.6, GOLD]], far ? 6 : 12, GEM);
  tiers.forEach(([r, h], i) => {
    const q = h * .74, k = [5, 5, 3, 3, 3, 1, 1][i], step = 2 * r / k;
    sq(r + .5, y, y + 1, WALL); sq(r + .7, y + 1, y + 1.4, GOLD, METAL); sq(r, y + 1.4, y + q, WALL, GEM, .96);
    sq(r + .5, y + q, y + q + .5, GOLD, METAL); sq(r + 1.2, y + q + .5, y + q + 1, PEARL); sq(r + 1.9, y + q + 1, y + q + 1.5, GOLD, METAL); sq(r + 1.2, y + q + 1.5, y + q + 2.0, i % 2 ? ICE : BLUSH); sq(r + .4, y + q + 2, y + h, PEARL);
    if (!far) for (let s = 0; s < 4; s++) {
      const f = new Form(fin);
      for (let j = 0; j < k; j++) { const x = (j - (k - 1) / 2) * step, mid = j === (k - 1) / 2, w = Math.min(step * .34, h * .26) * (mid ? 1.12 : 1); f.join(chaitya(fin, w, 1.8, q * .46, q * (mid ? .98 : .9), mid || j % 2 ? NICHE : 0xc6d9e0, { n: low ? 3 : 5, deep: -.05, proud: .55, s: GEM, k: .95, k2: 1.12, bead: !low && i < 4 }), { x }); if (!low && i < 4) f.join(relief(new Form(fin), 0, q * .3, .06, w * 1.1, 5), { x }); }
      for (let j = 0; j <= k; j++) { const x = (j - k / 2) * step; f.block(x - .42, 1.4, x + .42, q, .42, WALL, GEM); if (!low) corbel(f, x, q - 1.2, .1, 1, 1.4, 1.3, 2); }
      f.join(chaitya(fin, h * .13, 0, h * .06, h * .24, NICHE, { n: 3, deep: -.4, proud: .5, s: GEM, k: 1, k2: 1.1, bead: false }), { y: q + 2, z: .9 });
      m.join(f, { x: sin(s * PI / 2) * r, y, z: cos(s * PI / 2) * r, turn: s * PI / 2 });
    }
    if (i < 5) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = tiers[i + 1][0] + (r + 1.2 - tiers[i + 1][0]) * .5, t = (r - tiers[i + 1][0]) * .52; far ? m.lathe(a * p, y + h, b * p, [[t, 0, PEARL], [t, 1.4, PEARL], [.05, 4.4, GOLD]], 5, GEM) : stupa(m, a * p, y + h - .2, b * p, t, low ? 6 : 8); }
    y += h;
  });
  const n = far ? 8 : low ? 16 : 32, a = []; // 顶：一圈瓜棱的盘（宝瓶下的扁轮）
  for (let i = 0; i <= 6; i++) { const t = i / 6 * PI; a.push([3.4 + 1.9 * sin(t), y + .8 + 2.6 * (1 - cos(t)) / 2, i % 6 ? PEARL : GOLD, .9 + .1 * sin(t)]); }
  sq(3.6, y, y + .8, GOLD, METAL); m.lathe(0, 0, 0, a, n, GEM); if (!far) for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; m.lathe(cos(t) * 5.15, y + 1.1, sin(t) * 5.15, [[.12, 0, GOLD], [.42, .9, GOLD], [.12, 1.9, GOLD]], 4, METAL); }
  m.lathe(0, y + 3.2, 0, [[3.4, 0, GOLD], [2, .5, GOLD], [2.7, 1.6, PEARL], [3.1, 2.8, PEARL], [2.2, 4, PEARL], [1.5, 4.4, GOLD]], n, GEM); spire(m, 0, y + 7.4, 0, 1.7, far ? 0 : 6, far ? 5 : 12);
  return m.done();
}

// ---------- 云上的重阁：三层圆台，一层一圈柱，顶上覆钵。近处一座、远处好几座共用 ----------
export function cloudPalace(fin, fine) {
  const m = new Form(fin), n = fine ? 32 : 12, R = CLOUD.r, y = CLOUD.y; let h = 0; const at = [[R, 13], [R * .66, 11.5], [R * .4, 10]];
  m.lathe(0, 0, 0, [[.001, CLOUD.low - y, GLOW, 1.2], [1.4, CLOUD.low - y + 1.2, GLOW, 1.2], [1, CLOUD.low - y + 2.4, GOLD], [R * .3, -6.6, ICE, .86], [R * .3 + .5, -6, GOLD], [R * .55, -5.6, BLUSH, .84], [R * .62, -3.6, BLUSH, .9], [R * .64, -3.4, GOLD], [R * .92, -2.8, PEARL, .8], [R * 1.02, -.8, PEARL, .92], [R * 1.05, -.6, GOLD], [R * 1.05, 0, GOLD], [R * .6, .1, PEARL]], n, GEM);
  if (fine) m.bloom(20, { y: -3.2, r0: R * .56, r1: R * 1.0, y0: -1.6, y1: .8, w: 3.1, cup: -.1, out: -.8, lo: BLUSH, hi: 0xfffaf4, s: GEM, nv: 4 }).bloom(14, { y: -6.4, r0: R * .2, r1: R * .56, y0: -1, y1: .9, w: 2.4, cup: -.1, out: -.6, lo: ICE, hi: WHITE, s: GEM, nv: 4 }, .5);
  at.forEach(([r, t], i) => {
    const q = t * .72, k = fine ? [20, 14, 10][i] : 6, i0 = r * .74; m.lathe(0, h, 0, [[i0, 0, PEARL, .7], [i0, q, GLOW, .98]], n, GEM);
    for (let j = 0; j < k; j++) { const a = (j + .5) / k * TAU; m.lathe(cos(a) * r * .92, h, sin(a) * r * .92, [[.8, 0, GOLD], [.5, .6, WHITE, .95], [.42, q - 1.2, WHITE], [.95, q, GOLD]], fine ? 6 : 3, GEM); if (fine) { const b = j / k * TAU, w = i0 * sin(PI / k); m.join(chaitya(fin, w * .6, .4, q * .45, q * .86, j % 2 ? GLOW : 0xc6d9e0, { n: 3, deep: -.02, proud: .3, s: GEM, k: .98, k2: 1.14, bead: false }), { x: cos(b) * i0 * cos(PI / k), y: h, z: sin(b) * i0 * cos(PI / k), turn: PI / 2 - b }); } }
    m.lathe(0, h + q, 0, [[i0, -.1, PEARL, .7], [r, 0, GOLD], [r + .5, .3, GOLD], [r + 1.3, .5, PEARL, .84], [r + 1.7, .7, GOLD], [r + 1.7, 1.2, GOLD], [r + .2, 2, i % 2 ? ICE : BLUSH], [r * .74, 2.6, PEARL], [r * .7, 2.8, PEARL]], n, GEM);
    if (fine) m.bloom(k * 2, { y: h + q + 1.7, r0: r + .1, r1: r + .7, y0: 0, y1: 1.2, w: r * 1.5 / k, cup: .1, out: .2, lo: PEARL, hi: 0xfffaf4, s: GEM, nv: 2 });
    h += t;
  });
  for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU, x = cos(a) * R * .93, z = sin(a) * R * .93; if (fine) stupa(m, x, 12, z, 2.1, 8); else m.lathe(x, 12, z, [[2.1, 0, GOLD], [2, 2.4, PEARL], [.9, 4, GOLD], [.05, 8, GOLD]], 5, GEM); }
  const r = R * .3; m.lathe(0, h, 0, [[r, -.4, PEARL, .86], [r * 1.06, r * .3, PEARL, .94], [r * .98, r * .7, PEARL], [r * .7, r * 1.08, PEARL], [r * .3, r * 1.28, GOLD]], n, GEM); spire(m, 0, h + r * 1.22, 0, 2.3, fine ? 7 : 0, fine ? 10 : 5); return m.done();
}

// ---------- 变化出来的东西 ----------
// 会开合的：同一样东西照两个样子各做一次（顶点一一对应），bud 是合起来的样子，着色器按 grow 从 bud 变到开
export function opening(make) { const g = make(1); g.setAttribute('bud', make(0).attributes.position); return g; }
const between = (a, b, k) => a + (b - a) * k;
// 圆殿正中的大莲：四圈瓣；合起来像一个苞
export const greatLotus = (fin, low) => opening((k) => {
  const m = new Form(fin), o = { s: SOFT, nu: low ? 2 : 4, nv: low ? 4 : 6, lo: 0xe3b9b0, hi: 0xfffaf6 }, ringOf = (n, r0, r1, y1, w, c1, h1, turn) => m.bloom(n, { ...o, y: .8, r0, r1: between(c1, r1, k), y0: .1, y1: between(h1, y1, k), w: between(w * .72, w, k), cup: between(.9, .45, k), out: between(2.1, .9, k) }, turn);
  m.lathe(0, 0, 0, [[7.1, 0, AQUA], [7.1, .5, AQUA], [7.3, .5, GOLD], [7.3, .8, GOLD], [5, .9, PEARL]], low ? 24 : 40, GEM);
  ringOf(14, 1.8, 7.0, 1.3, 1.75, 1.9, 6.2, 0); ringOf(14, 1.6, 6.0, 3.3, 1.6, 1.4, 6.9, .5); ringOf(12, 1.4, 4.5, 5.2, 1.4, 1.0, 7.4, 0); ringOf(9, 1.1, 2.9, 6.4, 1.1, .6, 7.7, .5);
  return m.lathe(0, 1, 0, [[1, 0, GOLD], [1.7, 1.9, GOLD], [1.5, 2.3, 0xffe9a8, 1.15], [.001, 2.4, 0xffe9a8, 1.2]], 14, METAL).bead(0, 4.4, 0, .95, 0xfff4dc, GEM, 1.3, 12).done();
});
// 地上长出来的莲：半径 1 左右，底下两三片圆叶
export const flower = (fin, low) => opening((k) => {
  const m = new Form(fin), o = { s: SOFT + TINT, nu: low ? 2 : 4, nv: low ? 3 : 5, lo: 0xe8c6c0, hi: WHITE }, c = rgb(0x86a89c), d = rgb(0xc3d6c9), N = 15;
  for (let i = 0; i < (low ? 0 : 3); i++) { const a = i * 2.2 + .4, r = between(.1, 1.05, k), s = between(.05, .5, k), P = (t) => [cos(a) * r + cos(t) * s, .05, sin(a) * r + sin(t) * s]; for (let j = 0; j < N; j++) m.tri([cos(a) * r, .035, sin(a) * r], P((j + 1.3) / (N + .6) * TAU), P((j + .3) / (N + .6) * TAU), c, d, d, SOFT); }
  m.bloom(7, { ...o, r0: .1, r1: between(.26, 1, k), y0: 0, y1: between(.95, .32, k), w: between(.24, .36, k), cup: .5, out: between(.3, .1, k) }).bloom(6, { ...o, r0: .08, r1: between(.16, .62, k), y0: .04, y1: between(1.05, .68, k), w: between(.2, .3, k), cup: .5, out: between(.28, .12, k) }, .5);
  return m.lathe(0, .1, 0, [[.001, 0], [.16, .1, GOLD, 1.05], [.001, .28, 0xffe9a8, 1.25]], 5, METAL).done();
});
// 小亭：六根细柱，莲瓣的檐，覆钵顶
export function pavilion(fin) {
  const m = new Form(fin), n = 6, r = 2.9;
  m.lathe(0, 0, 0, [[3.6, .02, GOLD], [3.6, .12, GOLD], [3.4, .13, PEARL], [.001, .14, ICE]], 24, GEM);
  for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU; m.lathe(cos(a) * r, .1, sin(a) * r, [[.42, 0, GOLD], [.24, .4, GOLD], [.2, .5, WHITE, .95], [.17, 3.7, WHITE], [.38, 4.1, GOLD], [.4, 4.4, GOLD]], 8, GEM); const t = k / n * TAU, f = new Form(fin); spandrel(f, r * sin(PI / n), 3.5, 3.7, 4.7, 5, .16, PEARL, 3); m.join(f, { x: cos(t) * r * cos(PI / n), z: sin(t) * r * cos(PI / n), turn: PI / 2 - t }); }
  m.lathe(0, 0, 0, [[r + .2, 4.95, GOLD], [r + .3, 5.2, GOLD], [r + .9, 5.35, PEARL, .86], [r + 1, 5.6, GOLD], [r + .1, 6, BLUSH], [2.4, 6.2, PEARL], [2.5, 6.9, PEARL], [2.1, 7.8, PEARL], [1.1, 8.5, PEARL], [.5, 8.7, GOLD]], 24, GEM).lathe(0, 5, 0, [[r, 0, PEARL, .8], [1.4, 1, GLOW, 1], [.001, 1.2, GLOW, 1.1]], 24, GEM);
  m.bloom(18, { y: 5.5, r0: r + .6, r1: r + 1.2, y0: 0, y1: .7, w: .5, cup: .2, out: .15, lo: BLUSH, hi: 0xfffaf4, nv: 3 }); return spire(m, 0, 8.6, 0, .55, 4, 8).done();
}
// 倒影：同一份几何，包围球翻到地底下
export function below(g) { const o = new T.BufferGeometry(); o.index = g.index; Object.assign(o.attributes, g.attributes); if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere.clone(); o.boundingSphere.center.y *= -1; return o; }
