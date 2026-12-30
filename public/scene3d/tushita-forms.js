// 静山寺 · 兜率天的建筑（tushita-scene.js 用）：宝垣、门楼、宝宫、四十九重的一重、莲花、宝柱、师子座、宝帐、摩尼殿。都在程序里拼，不下载。
// 样子是设计；有几重、几个、多高照经文，尺寸只从 shared/tushita.js 读。依据见 docs/sutra/places/tushita.md。
import * as T from '../vendor/three.module.min.js';
import { elevation, PALACE, WALL, wallRing, TOWER, THRONE, MANI } from '../shared/tushita.js';
import { Mould, TAU, rgb } from './yama-forms.js';

export const METAL = 1, GEM = .5, SOFT = 0, TINT = 2; // 见 tushita-light.js 的 kind
export const GOLD = 0xf2b844, SILVER = 0xdfe9f4, PEARL = 0xf7efe2, LAPIS = 0x1c47b0, CORAL = 0xe2574e, ROSE = 0xf58aa6, JADE = 0x3fb99a, VIOLET = 0x5a45c8, WHITE = 0xffffff;
export const SEVEN = [0xf0b23e, 0xe3ecf6, 0x2a63d8, 0x7fd8ea, 0xfbe9dd, 0xe5485e, 0x2fae84]; // 七宝：经只说「七寶所成」，没有列名；这七色是设计
const { PI, sin, cos, hypot } = Math;
const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

export class Form extends Mould {
  constructor(fin) { super(); this.fin = fin; }
  box(x0, y0, z0, x1, y1, z1, hex, s = METAL, k = 1) {
    const c = rgb(hex, k);
    for (const [a, b, d, e] of this.fin.box(x0, y0, z0, x1, y1, z1)) { this.tri(a, b, d, c, c, c, s); if (e !== d) this.tri(a, d, e, c, c, c, s); }
    return this;
  }
  // 贴在墙上的一块：只有正面、两边和上面
  block(x0, y0, x1, y1, z, hex, s = METAL, z0 = -.3) { const c = rgb(hex); this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, c, s); this.quad([x0, y1, z], [x1, y1, z], [x1, y1, z0], [x0, y1, z0], c, c, s); this.quad([x0, y0, z0], [x0, y0, z], [x0, y1, z], [x0, y1, z0], c, c, s); this.quad([x1, y0, z], [x1, y0, z0], [x1, y1, z0], [x1, y1, z], c, c, s); return this; }
  // 平面上的一块（x, y 的点，凸的，逆时针），立在 z，朝 +z；颜色从下往上由 k 到 k2
  plate(pts, z, hex, s, k = 1, k2 = k) {
    const lo = rgb(hex, k), hi = rgb(hex, k2), ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), c = (p) => lo.map((v, i) => v + (hi[i] - v) * (p[1] - y0) / (y1 - y0 || 1));
    for (let i = 1; i + 1 < pts.length; i++) this.tri([...pts[0], z], [...pts[i], z], [...pts[i + 1], z], c(pts[0]), c(pts[i]), c(pts[i + 1]), s);
    return this;
  }
  gem(x, y, z, w, h, hex, s = GEM) { return this.plate([[x - w, y], [x, y - h], [x + w, y], [x, y + h]], z, hex, s, .85, 1.12); } // 一颗菱形的宝石
  // 一条带子沿着外形走：里外两圈和厚度
  frame(inner, outer, z0, z1, hex, s = METAL) {
    const c = rgb(hex);
    for (let i = 0; i + 1 < inner.length; i++) { const a = inner[i], b = inner[i + 1], d = outer[i], e = outer[i + 1]; this.quad([...a, z1], [...b, z1], [...e, z1], [...d, z1], c, c, s); this.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], c, c, s); this.quad([...d, z1], [...e, z1], [...e, z0], [...d, z0], c, c, s); }
    return this;
  }
  // 一瓣：从 (r0, y0) 弯到 (r1, y1)；w 半宽，cup 两边翘起多少，out 中间鼓出多少，tip 尖多窄。圆滑法线
  petal(a, { x = 0, y = 0, z = 0, r0, r1, y0, y1, w, cup = .25, out = 0, tip = .5, lo, hi, s = SOFT, nu = 2, nv = 4, k0 = 1, k1 = 1 }) {
    const A = rgb(lo, k0), B = rgb(hi, k1), ca = cos(a), sa = sin(a), e = .02;
    const P = (u, v) => {
      const wide = v > .999 ? 0 : w * sin(PI * Math.min(1, .16 + .84 * v)) ** .75 * (1 - tip * v ** 6), bow = sin(PI * v) * out, r = r0 + (r1 - r0) * v + bow - cup * w * u * u * .3, t = u * wide;
      return [x + ca * r - sa * t, y + y0 + (y1 - y0) * v ** 1.35 - bow * .25 + cup * w * u * u * (1 - .3 * v), z + sa * r + ca * t];
    };
    const norm = (u, v) => { v = Math.min(.94, v); const p = P(u, v), q = P(u + e, v), o = P(u, v + e), g = q.map((c, i) => c - p[i]), h = o.map((c, i) => c - p[i]), n = [g[1] * h[2] - g[2] * h[1], g[2] * h[0] - g[0] * h[2], g[0] * h[1] - g[1] * h[0]], l = -hypot(...n) || 1; return n.map((c) => c / l); };
    const G = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv, t = Math.min(1, v * .85 + .25 * Math.abs(u)); G.push([P(u, v), norm(u, v), A.map((c, q) => c + (B[q] - c) * t)]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; for (const t of j === nv - 1 ? [[o, o + 1, o + nu + 1]] : [[o, o + 1, o + nu + 2], [o, o + nu + 2, o + nu + 1]]) for (const q of t) this.vert(...G[q], s); }
    return this;
  }
  bloom(n, o, turn = 0) { for (let i = 0; i < n; i++) this.petal((i + turn) / n * TAU, o); return this; }
  bead(x, y, z, r, hex, s = GEM, k = 1, n = 6) { return this.lathe(x, y - r, z, [[.001, 0], [r * .8, r * .42, hex, k], [r * .8, r * 1.58, hex, k], [.001, r * 2, hex, k]], n, s); }
  // 转、挪以后并进来；turn 把 +z 转向 +x
  join(o, { x = 0, y = 0, z = 0, turn = 0 } = {}) {
    const c = cos(turn), s = sin(turn);
    for (let i = 0; i < o.p.length; i += 3) { const [a, b, d] = [o.p[i], o.p[i + 1], o.p[i + 2]], [e, f, g] = [o.n[i], o.n[i + 1], o.n[i + 2]]; this.p.push(x + a * c + d * s, y + b, z - a * s + d * c); this.n.push(e * c + g * s, f, g * c - e * s); }
    for (const v of o.c) this.c.push(v); for (const v of o.s) this.s.push(v); return this;
  }
}
const four = (m, make) => { for (let k = 0; k < 4; k++) m.join(make(k), { turn: k * PI / 2 }); return m; };

// 尖拱的外形：从左脚上去、过尖顶、到右脚。half 半宽，y0 脚、y1 起拱、y2 尖
const arch = (half, y0, y1, y2, n = 5) => {
  const L = [[-half, y0], ...Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * PI / 2; return [i === n ? 0 : -half * cos(a) ** .9 * (1 - .06 * sin(PI * t)), y1 + (y2 - y1) * (.8 * sin(a) + .2 * t ** 3)]; })];
  return [...L, ...L.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
};
const swell = (pts, d, top = d) => pts.map(([x, y], i) => [x + Math.sign(x) * d, y + (i === 0 || i === pts.length - 1 ? 0 : x === 0 ? top * 1.6 : top * .5)]);
const ccw = (pts) => pts.slice().reverse(); // arch 是顺时针的，面要朝 +z 就倒过来

// ---------- 七重垣 ----------
// 垣身：一圈，朝门的方向留一个口。每一重都是七宝合成（经「一一垣七寶所成」），不是一重一种
export function wallBody(fin, low) {
  const m = new Form(fin), rows = [[0, 0, LAPIS, .8], [0, 2.4, LAPIS], [.5, 2.4, GOLD], [.5, 3, GOLD], [.9, 3, PEARL, .72], [.9, 20.2, PEARL, .98], [.35, 20.2, GOLD, .9], [.35, 21, GOLD], [.8, 21, CORAL, .8], [.8, 22.9, CORAL], [-.1, 23.2, GOLD], [-.4, 24, GOLD], [-.1, 24.3, PEARL], [.5, 24.3, PEARL, .9]];
  for (let i = 0; i < PALACE.rings; i++) {
    const { r0, r1 } = wallRing(i), y = elevation(PALACE.x + (r0 + r1) / 2, PALACE.z) - .4, g = Math.asin(9 / ((r0 + r1) / 2)), n = low ? (i ? 24 : 40) : i ? 44 : 64, a0 = PALACE.gate + g, da = (TAU - 2 * g) / n;
    const from = i ? 4 : 0, line = [...rows.slice(from).map(([d, h, c, k = 1]) => [r1 - d, h, c, k]), ...rows.slice(i === PALACE.rings - 1 ? 0 : 4).reverse().map(([d, h, c, k = 1]) => [r0 + d, h, c, k])]; // 里面几重的脚外面看不到
    for (let j = 1; j < line.length; j++) {
      const [p, h0, was, k0] = line[j - 1], [q, h1, hex, k1] = line[j], c1 = rgb(hex, k1), c0 = was === hex ? rgb(hex, k0) : c1, l = hypot(q - p, h1 - h0); if (l < .01) continue;
      const nr = (h1 - h0) / l, ny = -(q - p) / l, s = hex === GOLD ? METAL : GEM, V = (r, h, t) => [PALACE.x + cos(t) * r, y + h, PALACE.z + sin(t) * r], N = (t) => [cos(t) * nr, ny, sin(t) * nr];
      for (let k = 0; k < n; k++) { const t0 = a0 + da * k, t1 = t0 + da; for (const [r, h, t, c] of [[p, h0, t0, c0], [p, h0, t1, c0], [q, h1, t1, c1], [p, h0, t0, c0], [q, h1, t1, c1], [q, h1, t0, c1]]) m.vert(V(r, h, t), N(t), c, s); }
    }
  }
  return m.done();
}
// 垣顶：七宝一排，莲瓣的雉堞
function crest(m, w, sides = [1, -1]) {
  const e = w / 7;
  for (let i = 0; i < 7; i++) { const x = -w / 2 + e * (i + .5), r = e * .36, c = rgb(SEVEN[i], .8), d = rgb(SEVEN[i], 1.1), P = [[x - r, 21.95, .02], [x, 21.23, .02], [x + r, 21.95, .02], [x, 22.67, .02]]; for (let k = 0; k < 4; k++) m.tri(P[k], P[(k + 1) % 4], [x, 21.95, .36], c, c, d, i < 2 ? METAL : GEM); }
  for (let i = 0; i < 2; i++) for (const s of sides) m.petal(s * PI / 2, { x: (i - .5) * w / 2, z: s > 0 ? .1 : -.5, y: 24.2, r0: 0, r1: .55, y0: 0, y1: 1.9, w: w * .23, cup: 0, out: .16, lo: ROSE, hi: 0xfff3ea, nv: 2 + (sides.length > 1) });
  return m;
}
export const wallTop = (fin, w) => crest(new Form(fin), w, [1]).done(); // 里面几重只露出顶上一截
// 垣面的一间：金柱、宝石的尖拱龛、龛里浮雕的莲和珠。z = 0 是垣面，朝 +z
export function wallBay(fin, w) {
  const m = new Form(fin), h = w / 2, a = arch(h - 1.05, 3.6, 13.2, 18.6), i2 = swell(a, -.42, -.36), e = rgb(WHITE), d = rgb(WHITE, .84), g = rgb(GOLD);
  m.block(-h - .62, 0, -h + .62, 2.9, 1.0, LAPIS, GEM).box(-h - .45, 2.9, -.3, -h + .45, 19.4, .62, GOLD).block(-h - .7, 19.4, -h + .7, 20.6, .95, GOLD);
  for (const y of [6.2, 11, 15.8]) m.gem(-h, y, .66, .3, .75, CORAL);
  m.plate(ccw(a), -.42, WHITE, GEM + TINT, .62, .98).frame(a, swell(a, .34, .42), -.5, .3, GOLD);
  for (let i = 0; i + 1 < i2.length; i++) { const q = swell(i2, .13, .13); m.quad([...i2[i], -.36], [...i2[i + 1], -.36], [...q[i + 1], -.36], [...q[i], -.36], g, g, METAL); }
  for (let k = 0; k < 7; k++) {
    const t = (k - 3) * .36, L = 3.1 - Math.abs(k - 3) * .28, z = .1 - Math.abs(k - 3) * .07, P = (u, v, q) => [sin(t) * v + cos(t) * u, 7.1 + cos(t) * v - sin(t) * u, q], b = P(0, .1, z - .3), r = P(.52, L * .55, z - .28), l = P(-.52, L * .55, z - .28), c = P(0, L * .6, z), o = P(0, L, z - .2);
    m.tri(b, r, c, d, e, e, GEM + TINT); m.tri(b, c, l, d, e, e, GEM + TINT); m.tri(r, o, c, e, g, e, GEM + TINT); m.tri(c, o, l, e, g, e, GEM + TINT);
  }
  m.bead(0, 12.2, -.1, .55, 0xfff0cc, GEM, 1.35, 6).block(-1.3, 5.9, 1.3, 6.7, .05, GOLD, METAL, -.4);
  return crest(m, w).done();
}

// 一座小阁：几根柱、翘起的檐、宝顶。阁里亮着
function pavilion(m, x, y, z, r, h, hex, s, n = 8, posts = true) {
  m.lathe(x, y, z, [[r * 1.12, 0], [r * 1.12, h * .1, GOLD], [r * .62, h * .1, GOLD, .9], [r * .6, h * .8, 0xffd79a, 1.18]], n, GEM);
  if (posts) for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; m.lathe(x + cos(a) * r * .94, y + h * .1, z + sin(a) * r * .94, [[r * .075, 0, GOLD], [r * .06, h * .62, GOLD], [r * .15, h * .74, GOLD]], 5, METAL); }
  m.lathe(x, y + h * .8, z, [[r * 1.02, 0, GOLD], [r * 1.36, h * .02, GOLD], [r * 1.42, h * .1, GOLD]], n, METAL);
  m.lathe(x, y + h * .8, z, [[r * 1.42, h * .1, hex, .72], [r * 1.06, h * .22, hex, .86], [r * .72, h * .46, hex, .98], ...(posts ? [[r * .46, h * .78, hex]] : []), [r * .3, h * .9, hex]], n, s);
  m.lathe(x, y + h * 1.7, z, [[r * .4, 0, GOLD], [r * .2, h * .12, GOLD], ...(posts ? [[r * .27, h * .24, GOLD], [r * .1, h * .4, GOLD]] : []), [r * .02, h * .85, GOLD]], posts ? n : 4, METAL);
  return m.bloom(posts ? n : 0, { x, y: y + h * .88, z, r0: r * 1.3, r1: r * 1.74, y0: 0, y1: h * .22, w: r * .15, cup: 0, lo: GOLD, hi: GOLD, s: METAL, nu: 1, nv: 2 });
}
// 门楼：尖拱的门道，前后两面一样；上面三座小阁。x 横、z 朝外，门道半宽 5.4
export function gatehouse(fin, low) {
  const m = new Form(fin), D = WALL.thick / 2 + .4, W = 11.5, H = 27.5, a = arch(5.4, 0, 11.4, 18.4, 6), o1 = swell(a, .55, .7), o2 = swell(a, 1.15, 1.4), o3 = swell(a, 1.5, 1.8), n = a.length - 1, lo = rgb(PEARL, .9), hi = rgb(PEARL);
  const face = () => {
    const f = new Form(fin), peak = o2[n / 2][1];
    for (let i = 0; i < n; i++) { const p = o2[i], q = o2[i + 1], x = i < n / 2 ? -W : W; f.quad([x, p[1], 0], [...p, 0], [...q, 0], [x, q[1], 0], i === 0 || i === n - 1 ? lo : hi, hi, GEM); }
    for (const e of [-1, 1]) for (const [y0, hex] of [[3.6, WHITE], [9.6, ROSE]]) { if (low && y0 > 5) continue; const b = arch(1.2, y0, y0 + 3.4, y0 + 5.2, 3), g = new Form(fin).plate(ccw(b), .05, hex, hex === WHITE ? GEM + TINT : GEM, .85, 1.15).frame(b, swell(b, .2, .28), 0, .32, GOLD); if (!low) g.bloom(5, { y: y0 + .3, z: .2, r0: .1, r1: .95, y0: 0, y1: 1.5, w: .42, cup: .2, out: .1, lo: 0xffd9a0, hi: 0xffffff, nv: 3 }).bead(0, y0 + 3.3, .3, .34, 0xfff2d6, GEM, 1.3, 5); f.join(g, { x: e * 8.75 }); }
    f.plate([[-W, peak], [W, peak], [W, H - 3.4], [-W, H - 3.4]], 0, PEARL, GEM, 1).frame(a, o1, -.3, .55, GOLD).frame(o1, o2, -.3, .3, WHITE, GEM + TINT).frame(o2, o3, -.3, .62, GOLD);
    if (!low) for (let i = 1; i < n; i++) { const x = (o1[i][0] + o2[i][0]) / 2, y = (o1[i][1] + o2[i][1]) / 2; f.bead(x, y, .36, .24, 0xfff2d6, GEM, 1.25, 4); }
    for (const e of [-1, 1]) {
      f.box(e * W - .9, 0, -.5, e * W + .9, 2.8, 1.1, LAPIS, GEM).lathe(e * W, 2.8, .1, [[.8, 0], [.62, .5, GOLD], [.6, 9, WHITE], [.72, 9.2, GOLD], [.72, 9.7, GOLD], [.58, 9.9, GOLD], [.55, 18.6, WHITE], [1.0, 19.6, GOLD], [1.05, 20.4, GOLD]], 8, GEM + TINT);
      for (const y of [15.6, 19.6]) f.gem(e * 8.6, y, .06, 1, 1.4, WHITE, GEM + TINT);
    }
    return f;
  };
  m.join(face(), { z: D }).join(face(), { z: -D, turn: PI });
  const side = rgb(PEARL, .84), mid = rgb(WHITE); // 门道里面三段，中间一段是宝石
  for (let i = 0; i < n; i++) for (const [z0, z1] of [[-D, -1.1], [-1.1, 1.1], [1.1, D]]) { const c = z0 === -1.1 ? mid : side; m.quad([...a[i], z0], [...a[i + 1], z0], [...a[i + 1], z1], [...a[i], z1], c, c, c === mid ? GEM + TINT : GEM); }
  for (const e of [-1, 1]) m.quad([e * W, 0, D], [e * W, 0, -D], [e * W, H - 3.4, -D], [e * W, H - 3.4, D], lo, hi, GEM);
  // 门道两边：墙脚一道绀琉璃，上面一道金；一格一格的宝龛，龛里一枝莲
  for (const e of [-1, 1]) for (const z of [-1, 1]) {
    const b = arch(.72, 2.2, 6.4, 8.2, 3), g = new Form(fin).block(-1.05, 0, 1.05, 1.1, .06, LAPIS, GEM, -.1).block(-1.05, 1.1, 1.05, 1.35, .1, GOLD, METAL, -.1).plate(ccw(b), .03, WHITE, GEM + TINT, .8, 1.1).frame(b, swell(b, .13, .18), 0, .12, GOLD).block(-1.05, 9.6, 1.05, 9.9, .1, GOLD, METAL, -.1);
    if (!low) g.bloom(5, { y: 2.5, z: .06, r0: .05, r1: .6, y0: 0, y1: 1.6, w: .3, cup: .1, out: .04, lo: 0xffb9a0, hi: 0xfff2f0, nv: 3 }).gem(0, 5.6, .06, .3, .5, 0xfff2d6, GEM);
    m.join(g, { x: e * 5.4, z: z * (D + 1.1) / 2, turn: -e * PI / 2 });
  }
  if (!low) for (const e of [-1, 1]) { const g = new Form(fin); for (const [y, h] of [[2.2, .5], [4.4, .9], [6.6, .5], [8.6, .9]]) g.gem(0, y, .05, h * .36, h * .55, y > 4 && y < 7 ? 0x3f86ea : CORAL, GEM); m.join(g, { x: e * 5.4, turn: -e * PI / 2 }); }
  m.box(-W - .7, H - 3.4, -D - .7, W + .7, H - 2.3, D + .7, GOLD).box(-W - .2, H - 2.3, -D - .2, W + .2, H - .9, D + .2, CORAL, GEM).box(-W - 1.1, H - .9, -D - 1.1, W + 1.1, H, D + 1.1, GOLD);
  for (let i = 0; i < 9; i += low ? 2 : 1) for (const s of [-1, 1]) m.petal(s * PI / 2, { x: (i - 4) * 2.6, y: H, z: s * (D + .5), r0: 0, r1: .5, y0: 0, y1: 1.7, w: 1.1, cup: 0, out: .2, lo: ROSE, hi: 0xfff3ea, nv: 3 });
  pavilion(m, 0, H, 0, 5.4, 6.6, WHITE, GEM + TINT, 8); for (const e of [-1, 1]) pavilion(m, e * 8.6, H, 0, 2.5, 4, WHITE, GEM + TINT, 6, false);
  return m.done();
}
// 夹道口上的花台：上面一丛莲
export function planter(fin) {
  const m = new Form(fin).box(-2.1, 0, -1.3, 2.1, 1.5, 1.3, PEARL, GEM).box(-2.25, 1.3, -1.45, 2.25, 1.7, 1.45, GOLD);
  for (let i = 0; i < 3; i++) m.gem((i - 1) * 1.3, .72, 1.34, .45, .5, SEVEN[i * 2 + 1]);
  for (const [x, z, k] of [[-1.2, .1, .9], [.1, -.2, 1.2], [1.25, .2, .85]]) m.bloom(5, { x, y: 1.6, z, r0: .15 * k, r1: k, y0: 0, y1: .4 * k, w: .4 * k, cup: .4, out: .1, lo: ROSE, hi: 0xfff6f0, nv: 3 }).bloom(4, { x, y: 1.6, z, r0: .1 * k, r1: .6 * k, y0: .1, y1: .85 * k, w: .34 * k, cup: .4, out: .1, lo: ROSE, hi: 0xfff6f0, nv: 3 }, .5); return m.done();
}

// ---------- 莲花 ----------
export function lotus(m, x, y, z, r, lo, hi, n = 9, s = SOFT) {
  m.bloom(n, { x, y, z, r0: r * .15, r1: r, y0: 0, y1: r * .34, w: r * .30, cup: .55, out: r * .10, lo, hi, s });
  m.bloom(n, { x, y, z, r0: r * .13, r1: r * .74, y0: r * .05, y1: r * .66, w: r * .27, cup: .55, out: r * .14, lo, hi, s }, .5);
  m.bloom(n - 2, { x, y, z, r0: r * .10, r1: r * .36, y0: r * .08, y1: r * .82, w: r * .20, cup: .5, out: r * .13, lo, hi, s, nv: 3 });
  return m.lathe(x, y + r * .1, z, [[.001, 0], [r * .13, r * .04, GOLD], [r * .19, r * .22, GOLD, 1.05], [.001, r * .24, 0xffe9a8, 1.2]], 8, METAL);
}
export const smallLotus = (fin) => { const o = { lo: 0xe8b8c4, hi: WHITE, s: SOFT + TINT, nv: 3, cup: .5 }; return new Form(fin).bloom(7, { ...o, r0: .12, r1: 1, y0: 0, y1: .34, w: .36, out: .1 }).bloom(6, { ...o, r0: .1, r1: .62, y0: .06, y1: .68, w: .30, out: .12 }, .5).lathe(0, .1, 0, [[.001, 0], [.16, .1, GOLD, 1.1], [.001, .28, 0xffe9a8, 1.3]], 6, METAL).done(); };

// ---------- 宝宫（一）：天子的宝冠化成（经「我寶冠化成供具」），所以每一层顶上是一圈冠（设计） ----------
export function crownPalace(fin, low) {
  const m = new Form(fin), R = [14.2, 12.0, 9.6, 7.2, 5.0], H = [14, 11.5, 10, 8.5, 7], N = low ? [12, 12, 8, 8, 6] : [16, 16, 12, 12, 8], HUE = [CORAL, 0xf0a03e, ROSE, 0x4a8fe8, 0xfff0dc]; let y = 0;
  m.lathe(0, 0, 0, [[14.9, 0, LAPIS], [14.9, .9, LAPIS], [15, .9, GOLD], [15, 1.3, GOLD], [14.4, 1.3, PEARL]], 32, GEM);
  R.forEach((r, i) => {
    const h = H[i], n = N[i], hue = HUE[i], q = h * .74, half = r * sin(PI / n), ap = r * cos(PI / n);
    m.lathe(0, y, 0, [[r + .5, 1.2, GOLD], [r + .5, 1.8, GOLD], [r * .97, 1.8, PEARL, .8], [r * .97, q, PEARL, .96]], n, GEM);
    for (let k = 0; k < n; k++) {
      const f = new Form(fin), a = arch(half * .56, 2, q * .6, q * .86, 4), t = (k + .5) / n * TAU;
      f.plate(ccw(a), .06, k % 2 ? 0xffd79c : hue, GEM, k % 2 ? 1.03 : .75, k % 2 ? 1.25 : 1).frame(a, swell(a, half * .12, half * .15), 0, .34, GOLD).box(-half - .34, 1.8, -.3, -half + .34, q, .42, GOLD).bead(0, q * .95, .2, half * .11, CORAL, GEM, 1.05, 6);
      m.join(f, { x: sin(t) * ap, y, z: cos(t) * ap, turn: t }).bead(cos(t) * (r + 1.72), y + q + 2.9 + h * .36, sin(t) * (r + 1.72), .3, 0xfff4e0, GEM, 1.2, 5);
    }
    m.lathe(0, y + q, 0, [[r * .97, 0, GOLD], [r + 1.5, .5, GOLD], [r + 1.7, 1.1, GOLD], [r + 1.2, 1.4, hue], [r + .9, 2.1, hue], [r + 1.4, 2.4, GOLD], [r + 1.3, 2.9, GOLD], [r * .7, 3.1, PEARL, .9]], n * 2, GEM);
    m.bloom(n, { y: y + q + 2.7, r0: r + 1.1, r1: r + 1.7, y0: 0, y1: h * .36, w: half * .95, cup: 0, out: .5, tip: .8, lo: GOLD, hi: 0xffe6a6, s: METAL, nv: 3 }, .5).bloom(n, { y: y + q + 2.7, r0: r + .9, r1: r + 1.0, y0: 0, y1: h * .22, w: half * .6, cup: 0, out: .3, lo: hue, hi: 0xfff6ee, s: GEM, nv: 3 });
    y += h;
  });
  m.lathe(0, y, 0, [[3.6, 0, PEARL], [3.6, 3.6, PEARL], [4.6, 4.2, GOLD], [4.7, 4.8, GOLD], [4.1, 6.4, CORAL, .8], [4.0, 8.6, CORAL], [2.9, 11.2, CORAL, 1.02], [1.4, 13, GOLD], [1.7, 13.8, GOLD], [.8, 14.6, GOLD], [1.05, 15.6, GOLD], [.35, 17.4, GOLD], [.05, 24, GOLD]], 20, GEM).bead(0, y + 17.6, 0, .95, 0xfff2d8, GEM, 1.6, 10);
  return { geometry: m.done(), top: y + 17.6 };
}

// ---------- 四十九重宝宫 ----------
// 从下往上每一重的高、层高、半径。每七重一个大檐（设计），整座收成一枝没开的莲
export function tierRows() {
  const n = TOWER.tiers, w = Array.from({ length: n }, (_, i) => (1 - .62 * (i / (n - 1)) ** .9) * (i % 7 === 6 ? 1.25 : 1)), k = (TOWER.top - TOWER.y) / w.reduce((a, b) => a + b); let y = TOWER.y;
  return w.map((v, i) => { const h = v * k, t = i / (n - 1), o = { y, h, t, r: ((TOWER.r - 6) * (1 - t) ** 1.42 + 4.2 * (1 - t * .45)) * (1 + .10 * cos((i % 7) / 6 * PI)) }; y += h; return o; });
}
// 一重：半径 1、高 1。中间是亮着的宝阁，外面一圈栏楯；檐是翘的
export function tier(fin, n, fine) {
  const m = new Form(fin), nn = fine ? n * 2 : n, seg = PI / n, TG = GEM + TINT, lo = rgb(0xffc873, 1.05), hi = rgb(0xfff0cf, 1.38), v = rgb(WHITE);
  m.lathe(0, 0, 0, [[.76, .02, WHITE, .5], [.965, .02, WHITE, .62]], n, TG).lathe(0, 0, 0, [[1.0, .055, GOLD], [.985, .13, GOLD], [.93, .13, GOLD]], nn, METAL).lathe(0, 0, 0, [[.965, .02, WHITE, .8], [1.0, .055, WHITE, 1]], n, TG).lathe(0, .13, 0, [[.80, 0, WHITE, .42], [.80, .48, WHITE, .75]], n, TG);
  for (let k = 0; k < n; k++) { // 每一间：两根细柱中间一扇亮的拱
    const a = (k + .5) / n * TAU, c = cos(a), s = sin(a), half = .80 * sin(seg), ap = .80 * cos(seg) + .006, P = (u, y, d = 0) => [c * (ap + d) - s * u * half, y, s * (ap + d) + c * u * half];
    m.tri(P(-.5, .16), P(.5, .16), P(.5, .42), lo, lo, hi); m.tri(P(-.5, .16), P(.5, .42), P(-.5, .42), lo, hi, hi); m.tri(P(-.5, .42), P(.5, .42), P(0, .57), hi, hi, hi);
    for (const [u0, u1] of [[-1, -.74], [.74, 1]]) m.quad(P(u0, .13, .03), P(u1, .13, .03), P(u1, .6, .03), P(u0, .6, .03), v, v, TG);
  }
  m.lathe(0, .60, 0, [[.80, 0, WHITE, .45], [.985, .03, WHITE, .6]], n, TG).lathe(0, .60, 0, [[1.035, .055, GOLD], [1.03, .10, GOLD]], nn, METAL).lathe(0, .60, 0, [[.985, .03, WHITE, .8], [1.035, .055, WHITE, 1]], n, TG).lathe(0, .70, 0, [[1.03, 0, WHITE, .72], [.93, .06, WHITE, .84], [.84, .17, WHITE, .98], [.78, .30, WHITE]], nn, TG);
  // 栏楯：上下两道、一根根望柱，柱头一颗珠（经「一一欄楯萬億梵摩尼寶所共合成」）
  for (const [y, w] of fine ? [[.36, .016], [.24, .010]] : [[.34, .02]]) m.lathe(0, y, 0, [[.955, -w, GOLD], [.978, 0, GOLD], [.955, w, GOLD]], nn, METAL);
  const posts = n * (fine ? 2 : 1); for (let k = 0; k < posts; k++) { const a = k / posts * TAU; m.lathe(cos(a) * .965, .12, sin(a) * .965, [[.008, 0, WHITE], [.008, .26, WHITE], [.017, .29, 0xcfe4ff, 1.12], [.001, .36, 0xcfe4ff, 1.2]], 3, GEM); }
  return m.done();
}
export const TIER_HUES = [0x4d33c0, 0x3b43d6, 0x2a62e2, 0x2f86ea, 0x48aef0, 0x86cdf6, 0xd6ecff]; // 紫绀往上慢慢变亮
export const PEARL_Y = TOWER.y - 17; // 额珠挂在宫底下多高
// 每七重托着一圈仰莲（设计）：半径 1，瓣尖朝外往上翘
export function crownPetals(fin, low) {
  const o = { cup: -.12, s: GEM + TINT, nu: low ? 2 : 4, nv: low ? 3 : 5 };
  return new Form(fin).bloom(20, { ...o, y: 0, r0: .86, r1: 1.17, y0: -.055, y1: .10, w: .135, out: .06, lo: 0xe7a4e4, hi: WHITE }).bloom(20, { ...o, y: 0, r0: .84, r1: 1.10, y0: -.075, y1: .02, w: .125, out: .05, lo: 0xff9fc6, hi: 0xffeef6 }, .5).done();
}
// 宫底：额珠和托着宫的莲；宫顶：摩尼珠。y 是世界的高
export function towerEnds(fin, low) {
  const m = new Form(fin), R = TOWER.r, y = TOWER.y, t = TOWER.top;
  m.lathe(0, 0, 0, [[R * .99, y, GOLD], [R * .97, y - 1.2, GOLD], [R * .90, y - 1.3, VIOLET, .8], [R * .78, y - 2.6, VIOLET, .7], [R * .55, y - 5, VIOLET, .72], [R * .34, y - 8, 0x6b58e0, .8], [R * .2, y - 11, 0x8a78f0, .9], [4.6, y - 12, GOLD], [4.8, y - 12.8, GOLD], [3.2, y - 13.4, GOLD]], low ? 24 : 48, GEM);
  const under = { cup: -.2, s: GEM, nu: low ? 2 : 4, nv: low ? 4 : 6 };
  m.bloom(24, { ...under, y, r0: R * .66, r1: R * 1.10, y0: -5.4, y1: .9, w: 5.9, out: 2.2, lo: 0x4a35c4, hi: 0xb9a8ff }).bloom(24, { ...under, y, r0: R * .42, r1: R * .86, y0: -8.4, y1: -2.0, w: 4.8, out: 2.0, lo: 0x3a4fd8, hi: 0x9fd0ff }, .5).bloom(16, { ...under, y, r0: 5, r1: R * .52, y0: -12.4, y1: -5.6, w: 4.6, out: 1.6, lo: 0xd8558c, hi: 0xffd4e2 });
  m.lathe(0, PEARL_Y - 4, 0, [[.001, 0], [2.6, .8, 0xdfe6ff, 1.25], [4.1, 2.6, 0xdfe6ff, 1.4], [4.3, 4.2, 0xe9ecff, 1.45], [3.4, 6.2, 0xe9ecff, 1.4], [1.6, 7.5, WHITE, 1.5], [.001, 7.9, WHITE, 1.5]], 24, GEM);
  m.lathe(0, t, 0, [[2.5, -.2, GOLD], [2.9, .3, GOLD], [1.7, .9, GOLD], [1.5, 2.2, GOLD]], 20, METAL).bloom(10, { y: t + 1.6, r0: .9, r1: 3.6, y0: 0, y1: 2.4, w: 1.15, cup: .4, out: .4, lo: ROSE, hi: 0xfff2f2 }).bloom(8, { y: t + 1.8, r0: .8, r1: 2.3, y0: 0, y1: 3.6, w: .9, cup: .4, out: .5, lo: ROSE, hi: 0xfff2f2 }, .5);
  m.lathe(0, t + 3, 0, [[.001, 0], [1.4, .8, 0xe6eeff, 1.5], [1.9, 2.3, 0xe6eeff, 1.6], [1.5, 4.2, WHITE, 1.6], [.6, 6.6, WHITE, 1.6], [.001, TOWER.tip - t - 3, WHITE, 1.6]], 16, GEM);
  return m.done();
}
// 四门：宫的四面各一座门楼，伸出一道桥到花上。z 朝外，y 是世界的高
export function towerGate(fin, low) {
  const m = new Form(fin), f = new Form(fin), y = TOWER.y, r = tierRows()[0].r, a = arch(2.5, 0, 4.4, 7), o = swell(a, .5, .6);
  f.plate(ccw(a), -.3, 0xffd9a0, GEM, 1.1, 1.4).frame(a, o, -.4, .9, GOLD).frame(o, swell(a, .95, 1.1), -.4, .5, CORAL, GEM).box(-5.4, 7.9, -1, 5.4, 8.7, 1.4, GOLD);
  for (const e of [-1, 1]) f.lathe(e * 4.2, 0, .3, [[.7, 0, GOLD], [.5, .5, GOLD], [.46, 6.6, 0xcfe0ff], [.85, 7.4, GOLD], [.9, 7.9, GOLD]], 8, GEM);
  pavilion(f, 0, 8.7, 0, 3.1, 3.4, 0x4a5be8, GEM, 8); m.join(f, { y: y + .3, z: r - 1.4 });
  m.box(-2.6, y - .5, r - 1, 2.6, y + .1, r + 9, GOLD).box(-2.2, y + .1, r - 1, 2.2, y + .22, r + 9, PEARL, GEM);
  for (const e of [-1, 1]) { m.box(e * 2.45 - .1, y + 1.25, r, e * 2.45 + .1, y + 1.5, r + 9, GOLD); for (let i = 0; i < 6; i += low ? 2 : 1) m.lathe(e * 2.45, y, r + .6 + i * 1.6, [[.14, 0, SILVER], [.12, 1.5, SILVER], [.3, 1.8, 0xcfe4ff, 1.15], [.01, 2.4, 0xcfe4ff, 1.2]], 5, GEM); }
  return m.done();
}
// 四门外化出的大花（经「於四門外化生四花，水出華中」）
export function gateFlower(fin, low) {
  const o = { cup: .5, s: SOFT + TINT, nu: low ? 2 : 4, nv: low ? 4 : 6, lo: WHITE, hi: WHITE };
  return new Form(fin).bloom(14, { ...o, r0: 1.4, r1: 8.6, y0: 0, y1: -.6, w: 2.3, out: 1.5, k0: .62 }).bloom(12, { ...o, r0: 1.3, r1: 6.9, y0: .4, y1: 3.2, w: 2.1, out: 1.1, k0: .7 }, .5).bloom(10, { ...o, r0: 1.2, r1: 4.6, y0: .6, y1: 5.2, w: 1.7, out: 1.0, hi: 0xfff6e6, nu: 2, k0: .8 })
    .lathe(0, .6, 0, [[.001, 0], [1.5, .2, GOLD], [1.9, 1.6, GOLD], [1.2, 2.0, 0xffe9a8, 1.25], [.001, 2.1, 0xffe9a8, 1.3]], 12, METAL).lathe(0, 0, 0, [[1.6, .3, JADE], [2.6, -1, JADE, .9], [1.2, -2.6, JADE, .8], [.2, -4, GOLD]], 12, GEM).done();
}

// ---------- 四角宝柱：柱身一节一节，绕着一层一层的小阁，珠串绞着上去（经「一一寶柱有百千樓閣，梵摩尼珠以為絞絡」） ----------
export const PILLAR_H = 92;
export function pillar(fin, low) {
  const m = new Form(fin), rows = [[4.4, 0, LAPIS], [4.4, 1.4, LAPIS], [4.6, 1.4, GOLD], [4.6, 2, GOLD], [3.0, 3.6, GOLD], [2.5, 4.4, WHITE, .8]];
  for (let i = 1; i <= 9; i++) { const y = 4.4 + i * 9, r = 2.5 - i * .1, hex = SEVEN[(i * 2) % 7]; rows.push([r, y - .9, hex], [r + .55, y - .6, GOLD], [r + .55, y, GOLD], [r, y + .3, hex, .8]); }
  return m.lathe(0, 0, 0, [...rows, [2.4, 88, GOLD], [.9, 90, GOLD], [.05, 97, GOLD]], low ? 8 : 12, GEM).bloom(10, { y: 2, r0: 3, r1: 4.6, y0: 0, y1: 1.9, w: 1.3, cup: 0, out: .5, lo: ROSE, hi: 0xfff1ea }).bloom(8, { y: 86, r0: 1.4, r1: 3.8, y0: 0, y1: 2.2, w: 1.3, cup: .3, out: .5, lo: ROSE, hi: 0xfff1ea }).bead(0, 91.4, 0, 1.2, 0xe8f0ff, GEM, 1.5, 12).done();
}
export function strings(low) { // 绞络：两股珠串左右交叉绕上去
  const m = new Mould(), n = low ? 36 : 72;
  for (const d of [1, -1]) for (let i = 0; i < n; i++) { const t = i / n, a = d * t * TAU * 5, r = 3.9 - t * 1.1 + .25 * sin(t * TAU * 18); m.lathe(cos(a) * r, 5.7 + t * 78, sin(a) * r, [[.001, 0], [.36, .36, 0xeaf2ff, 1.06], [.001, .72, 0xeaf2ff, 1.2]], 4, GEM); }
  return m.done();
}
export const kiosk = (fin) => pavilion(new Form(fin), 0, 0, 0, 1, 1.5, WHITE, GEM + TINT, 6, false).lathe(0, -.5, 0, [[.2, 0, GOLD], [1.12, .5, GOLD]], 6, METAL).done();

// ---------- 七宝大师子座和宝帐 ----------
export function throne(fin) {
  const m = new Form(fin), H = THRONE.height, sq = (r, y0, y1, hex, s = GEM) => m.box(-r, y0, -r, r, y1, r, hex, s);
  sq(7, 0, .7, LAPIS); sq(6.7, .7, 1.1, GOLD, METAL); sq(6.2, 1.1, 2.0, CORAL); sq(5.7, 2, 2.4, GOLD, METAL); sq(4.4, 2.4, 6.9, 0x2456cc); sq(5.4, 6.9, 7.3, GOLD, METAL); sq(5.9, 7.3, 8.3, 0x35a98c); sq(6.3, 8.3, 8.9, GOLD, METAL);
  four(m, (k) => {
    const g = new Form(fin), a = arch(.98, 2.9, 5.2, 6.4, 4);
    for (let i = 0; i < 3; i++) g.join(new Form(fin).plate(ccw(a), 4.46, [ROSE, 0xffe0b0, 0x7fd8ea][(i + k) % 3], GEM, .8, 1.12).frame(a, swell(a, .16, .2), 4.4, 4.75, GOLD).bead(0, 4.2, 4.62, .42, 0xfff2d6, GEM, 1.25, 8), { x: (i - 1) * 2.75 });
    for (let i = 0; i < 7; i++) g.bead((i - 3) * 1.6, 1.55, 6.25, .3, SEVEN[i], i < 2 ? METAL : GEM).bead((i - 3) * 1.55, 7.8, 5.95, .3, SEVEN[6 - i], i > 4 ? METAL : GEM);
    return g.lathe(4.5, 2.4, 4.5, [[.75, 0, GOLD], [.5, .5, GOLD], [.45, 3.6, SILVER], [.8, 4.5, GOLD]], 8, METAL);
  });
  m.bloom(20, { y: 8.7, r0: 3.2, r1: 6.3, y0: 0, y1: 1.5, w: 1.05, cup: .2, out: .5, lo: ROSE, hi: 0xfff4ec }).bloom(20, { y: 8.8, r0: 3.0, r1: 5.4, y0: 0, y1: H - 8.6, w: .95, cup: .2, out: .4, lo: 0xf7a0b4, hi: WHITE }, .5).lathe(0, 8.8, 0, [[4.6, 0, GOLD], [4.7, H - 9.0, 0xffeac0], [4.4, H - 8.8, 0xfff6e2], [.001, H - 8.7, 0xfff6e2]], 28, GEM);
  for (const [a, b] of SQUARE) { m.lathe(a * 6.1, 0, b * 6.1, [[.9, 0, JADE], [.5, .8, JADE], [.34, 9.4, JADE, 1.02], [.7, 10.4, JADE]], 8, GEM); lotus(m, a * 6.1, 10.4, b * 6.1, 2.5, 0xf07a9a, 0xfff0ea, 10).bead(a * 6.1, 12.4, b * 6.1, .62, 0xfff4dc, GEM, 1.6, 8); } // 经「座四角頭生四蓮華」
  return m.done();
}
// 帐：四根柱、一圈金的檐、帐顶的莲和珠；网另外画（tentNet）
const EAVE = 17;
export function tentFrame(fin) {
  const m = new Form(fin), p = THRONE.post, t = THRONE.tent;
  for (const [a, b] of SQUARE) {
    const x = a * p, z = b * p; m.box(x - .85, 0, z - .85, x + .85, 1.2, z + .85, LAPIS, GEM).box(x - .9, 1.2, z - .9, x + .9, 1.6, z + .9, GOLD);
    m.lathe(x, 1.6, z, [[.8, 0, GOLD], [.5, .7, GOLD], [.46, 6, CORAL], [.62, 6.2, GOLD], [.62, 6.8, GOLD], [.44, 7, CORAL], [.40, 13.6, CORAL], [.58, 13.8, GOLD], [.42, 14.4, GOLD], [1.0, 15.6, GOLD], [1.05, 16.2, GOLD]], 10, GEM).bloom(8, { x, y: 14.6, z, r0: .5, r1: 1.7, y0: 0, y1: 2, w: .55, cup: .3, out: .3, lo: ROSE, hi: 0xfff4ec });
    m.bead(x, 19.4, z, .7, 0xfff2d8, GEM, 1.5, 8).lathe(x, 17.6, z, [[.9, 0, GOLD], [.3, .9, GOLD], [.4, 1.3, GOLD]], 8, METAL);
  }
  four(m, () => { const f = new Form(fin).box(-p - .3, EAVE, p - .28, p + .3, EAVE + .7, p + .28, GOLD); for (let i = 0; i < 12; i++) f.bead(-p + (i + .5) / 6 * p, EAVE + .35, p + .3, .2, SEVEN[i % 7], GEM, 1.05, 5); return f; });
  return m.lathe(0, t - .6, 0, [[2.6, 0, GOLD], [2.9, .5, GOLD], [1.6, 1, GOLD], [1.2, 1.8, GOLD]], 16, METAL).bloom(10, { y: t + .8, r0: .8, r1: 3, y0: 0, y1: 1.8, w: .95, cup: .4, out: .4, lo: 0xf07a9a, hi: 0xfff2ec }).bead(0, t + 3.6, 0, 1.3, 0xfff4dc, GEM, 1.6, 12).lathe(0, t + 4.7, 0, [[.4, 0, GOLD], [.03, 3, GOLD]], 8, METAL).done();
}
// 帐面：从檐往中间一路收上去，中间往下坠；外面再垂下一圈。flow = 网格的座标
const drape = (u, v) => { const p = THRONE.post, k = 1 - v, r = p * (.17 + .83 * k); return [u * r, EAVE + .6 + (THRONE.tent - EAVE - .6) * v ** 1.25 - sin(PI * v) * 2.4 * (1 - .35 * u * u) + .8 * Math.abs(u) ** 3 * k, r]; };
const hem = (u) => 2.0 + 1.2 * Math.abs(sin(u * PI * 2.5));
const skirt = (u, v) => [u * (THRONE.post + .3), EAVE - v * hem(u), THRONE.post + .3 + .5 * sin(PI * v)];
const quarter = (k, [x, y, z]) => { const c = cos(k * PI / 2), s = sin(k * PI / 2); return [THRONE.x + x * c + z * s, y, THRONE.z - x * s + z * c]; };
export function tentNet() {
  const P = [], N = [], F = [];
  for (const [f, nu, nv, sv] of [[drape, 10, 8, 11], [skirt, 20, 2, 2.4]]) for (let k = 0; k < 4; k++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const u = (i + a) / nu * 2 - 1, v = (j + b) / nv, p = quarter(k, f(u, v)), e = quarter(k, f(u + .01, v)).map((o, t) => o - p[t]), g = quarter(k, f(u, v + .01)).map((o, t) => o - p[t]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = hypot(...n) || 1;
    P.push(...p); N.push(...n.map((o) => o / l)); F.push(u * 10 * (f === drape ? 1.2 - v : 1), v * sv);
  }
  const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['flow', F, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.computeBoundingSphere(); return g;
}
export const bell = () => new Mould().lathe(0, -.9, 0, [[.36, 0], [.30, .14, GOLD], [.20, .5, GOLD], [.08, .66, GOLD], [.03, 1, GOLD]], 5, METAL).lathe(0, -1.08, 0, [[.001, 0], [.09, .1, 0xffe0a0, 1.2], [.001, .22, 0xffe0a0, 1.2]], 3, METAL).done();
// 铃挂在檐下和帐面的网结上（经「以為寶鈴懸寶帳上」）：[x, y, z, 大小]
export function bells(low) {
  const out = [], n = low ? 8 : 12;
  for (let k = 0; k < 4; k++) { for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; out.push([...quarter(k, [u * THRONE.post * .98, EAVE - hem(u), THRONE.post + .3]), .9]); } for (const v of [.18, .42]) for (let i = 0; i < 7; i++) out.push([...quarter(k, drape((i + .5) / 3.5 - 1, v)), .75]); }
  return out;
}

// ---------- 摩尼殿：四面敞开，两重檐，顶是一颗大摩尼珠；殿里是师子床座，空着 ----------
export function maniHall(fin, low) {
  const m = new Form(fin), n = MANI.n, r = MANI.posts, H = 19, f0 = MANI.face, corner = (i) => f0 + (i + .5) / n * TAU;
  for (let i = 0; i < n; i++) { const x = cos(corner(i)) * r, z = sin(corner(i)) * r; m.lathe(x, 0, z, [[1.3, 0, GOLD], [1.3, .5, GOLD], [.95, 1.1, 0xbcd8f4], [.72, 1.6, GOLD], [.72, 2, GOLD], [.64, 2.2, PEARL, .92], [.56, H - 3.2, PEARL], [.74, H - 3, GOLD], [.6, H - 2.4, GOLD], [1.25, H - .6, GOLD], [1.3, H, GOLD]], low ? 8 : 12, GEM).bloom(8, { x, y: H - 2.6, z, r0: .5, r1: 1.7, y0: 0, y1: 1.9, w: .6, cup: .2, out: .3, lo: 0x8fc0f4, hi: WHITE, nv: 3 }); }
  for (let i = 0; i < n; i++) { // 柱子之间的花拱
    const f = new Form(fin), a = arch(r * sin(PI / n) - .5, H - 5.2, H - 4.4, H - .7), b = f0 + i / n * TAU, ap = r * cos(PI / n); f.frame(a, swell(a, .22, .3), -.22, .28, GOLD).bead(0, H + .55, .9, .42, i % 2 ? 0x3f86ea : ROSE, GEM, 1.1, 8);
    for (let j = 1; j + 2 < a.length; j++) f.quad([...a[j], 0], [...a[j + 1], 0], [a[j + 1][0], H, 0], [a[j][0], H, 0], rgb(0xdcebfa, .95), rgb(PEARL), GEM);
    m.join(f, { x: cos(b) * ap, z: sin(b) * ap, turn: PI / 2 - b });
  }
  const roof = (y, r0, r1, h, hex) => {
    const mid = r0 * .62 + r1 * .38, c = rgb(GOLD);
    m.lathe(0, y, 0, [[r0 - 3, -.6, PEARL, .8], [r0 + 1.8, -.5, GOLD], [r0 + 3, .1, GOLD], [r0 + 3.1, .8, GOLD]], n * (low ? 2 : 4), GEM).lathe(0, y, 0, [[r0 + 3.1, .8, hex, .8], [r0 + .6, 1.7, hex, .9], [mid, h * .46, hex], [r0 * .28 + r1 * .72, h * .78, hex], [r1, h, hex]], n * (low ? 2 : 4), GEM);
    for (let i = 0; i < n; i++) { const a = corner(i), P = (q, w, v) => [cos(a) * q - sin(a) * w, y + v, sin(a) * q + cos(a) * w]; for (const [q0, q1, y0, y1] of [[r0 + 3.2, r0 + .7, .95, 1.85], [r0 + .7, mid, 1.85, h * .46 + .15], [mid, r1, h * .46 + .15, h + .1]]) m.quad(P(q0, -.3, y0), P(q0, .3, y0), P(q1, .22, y1), P(q1, -.22, y1), c, c, METAL); m.petal(a, { y: y + .7, r0: r0 + 2.8, r1: r0 + 5.2, y0: 0, y1: 2.6, w: .55, cup: 0, lo: GOLD, hi: GOLD, s: METAL, nu: 1, nv: 3 }); }
  };
  roof(H + 1, r, 11.4, 6.4, 0x9cc7f2); m.lathe(0, H + 7, 0, [[11.4, 0, GOLD], [11.4, .7, GOLD], [10.6, .7, PEARL, .8], [10.6, 5.4, PEARL]], n * 2, GEM);
  for (let i = 0; i < n * 2; i++) { const a = (i + .5) / n / 2 * TAU, q = arch(.86, .9, 3, 4.3, 3), ap = 10.6 * cos(PI / n / 2); m.join(new Form(fin).plate(ccw(q), .05, 0xffdba4, GEM, 1.1, 1.35).frame(q, swell(q, .15, .2), 0, .25, GOLD), { x: cos(a) * ap, y: H + 7, z: sin(a) * ap, turn: PI / 2 - a }); }
  roof(H + 13, 9.6, 5.0, 4.4, 0xf7b9c4); m.lathe(0, H + 17.4, 0, [[5.2, 0, GOLD], [5.4, .6, GOLD], [4.6, 1, GOLD]], 24, METAL).bloom(16, { y: H + 17.8, r0: 3.4, r1: 7.2, y0: 0, y1: 2.8, w: 1.4, cup: .3, out: .5, lo: 0x8fbcf6, hi: WHITE }).bloom(16, { y: H + 18, r0: 3.2, r1: 5.8, y0: 0, y1: 4, w: 1.2, cup: .3, out: .5, lo: 0xf7a6ba, hi: WHITE }, .5);
  m.lathe(0, H + 18.4, 0, [[2, 0, 0xd4e6ff, 1.05], [4.2, 1.6, 0xd4e6ff, 1.1], [5.0, 4, 0xdcecff, 1.16], [4.5, 6.6, 0xe6f2ff, 1.22], [2.8, 9, 0xf4f9ff, 1.3], [1, 10.8, WHITE, 1.4], [.001, 13, WHITE, 1.5]], 28, GEM);
  // 顶棚里面：一朵倒垂的莲
  return m.bloom(16, { y: H + 1, r0: 2, r1: 9, y0: -1.4, y1: -.9, w: 1.9, cup: 0, out: .3, lo: 0xffe6b8, hi: 0xf5a0b4, s: SOFT }).bloom(24, { y: H + .8, r0: 8, r1: 16, y0: -.6, y1: -.2, w: 2.1, cup: 0, out: .3, lo: WHITE, hi: 0x9cc8ff, s: SOFT }, .5).bead(0, H - 1.4, 0, 1, 0xfff4dc, GEM, 1.5, 10).done();
}
// 师子床座：七宝台上一朵大莲，坐得下十六由旬身（16.4 米）的弥勒；座空着。后面是背光
export function lionSeat(fin) {
  const m = new Form(fin), f = MANI.face, b = new Form(fin), point = (a) => Math.max(0, .28 - Math.abs(a)), ring = (R, k = 28) => Array.from({ length: k + 1 }, (_, i) => { const a = (i / k * 2 - 1) * PI * .72; return [sin(a) * R * .92, 9.6 + cos(a) * R + point(a) * R * .8]; });
  m.lathe(0, 0, 0, [[7, 0, LAPIS], [7, .5, LAPIS], [6.8, .5, GOLD], [6.8, .8, GOLD], [6.2, .8, CORAL], [6.2, 1.5, CORAL], [6.5, 1.6, GOLD], [6.5, 1.9, GOLD], [5.4, 2, 0x2f62d6], [5.4, 3.2, 0x2f62d6], [6.4, 3.4, GOLD], [6.4, 3.8, GOLD]], 24, GEM);
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; m.bead(cos(a) * 5.4, 2.6, sin(a) * 5.4, .46, SEVEN[i % 7], i % 7 < 2 ? METAL : GEM, 1.1, 8); }
  m.bloom(18, { y: 3.7, r0: 3.6, r1: 7.0, y0: 0, y1: 1.4, w: 1.3, out: .6, lo: 0xf07a9a, hi: 0xffe9e6 }).bloom(18, { y: 3.8, r0: 3.4, r1: 6.1, y0: 0, y1: 2.1, w: 1.2, out: .5, lo: 0xf7a0b4, hi: WHITE }, .5).lathe(0, 3.8, 0, [[5.0, 0, GOLD], [5.1, 1.5, 0xffe9bc], [4.8, 1.8, 0xfff4dc], [.001, 1.9, 0xfff8ea]], 28, GEM);
  b.frame(ring(5.4), ring(5.8), -.2, .3, GOLD).frame(ring(3.4), ring(5.4), -.1, .05, 0x8fc4ff, GEM).frame(ring(3.0), ring(3.4), -.2, .3, GOLD); // 背光：一圈圈，边上是火焰一样的瓣
  for (let i = 0; i <= 18; i++) { const a = (i / 9 - 1) * PI * .70, R = 5.8 + point(a) * 5, x = sin(a) * R * .92, y = 9.6 + cos(a) * R, w = .5, c = rgb(ROSE), e = rgb(0xfff0d8, 1.01); b.tri([x - cos(a) * w, y + sin(a) * w, .1], [x + cos(a) * w, y - sin(a) * w, .1], [x + sin(a) * 1.5, y + cos(a) * 1.7, 0], c, c, e, SOFT); }
  return m.join(b, { x: -cos(f) * 4.9, z: -sin(f) * 4.9, turn: PI / 2 - f }).done();
}

// 远处的宝宫（经「化作五百萬億寶宮」）：矮矮几圈垣、中间一座塔，真的三维，放在走得到、飞得到的范围外面
export function farPalace(fin) {
  const m = new Form(fin);
  // 一朵大莲托着三重宝宫，一重一个圆顶（设计）
  m.lathe(0, -14, 0, [[8, -22, ROSE, .8], [34, -8, 0xffd3dc, .9], [50, 8, WHITE], [44, 14, WHITE]], 14, GEM).bloom(14, { y: -14, r0: 30, r1: 66, y0: -8, y1: 20, w: 15, cup: -.1, out: 5, lo: 0xffb9c8, hi: WHITE, s: GEM + TINT, nu: 2, nv: 3 });
  for (const [y, r, h] of [[0, 36, 15], [23, 25, 14], [44, 15, 12]]) {
    m.lathe(0, y, 0, [[r + 3, 0, GOLD], [r, 1.2, PEARL, .8], [r, h, WHITE], [r + 4, h + .8, GOLD], [r + 3.4, h + 2.2, GOLD]], 14, GEM).lathe(0, y + h + 2, 0, [[r + 3.4, 0, WHITE, .8], [r * .92, 3.4, WHITE, .92], [r * .7, 8, WHITE]], 14, GEM + TINT);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = r * cos(PI / 14) + .5, w = r * .17; m.tri([cos(a) * q - sin(a) * w, y + 1.5, sin(a) * q + cos(a) * w], [cos(a) * q + sin(a) * w, y + 1.5, sin(a) * q - cos(a) * w], [cos(a) * q, y + h * .86, sin(a) * q], rgb(0xffd79a, 1.1), rgb(0xffd79a, 1.1), rgb(0xfff0cf, 1.3), GEM); }
  }
  m.lathe(0, 60, 0, [[9, -3, WHITE, .9], [11, 4, WHITE], [8, 12, WHITE], [2.4, 19, GOLD], [3, 21, GOLD], [.8, 27, GOLD], [.1, 44, GOLD]], 12, GEM + TINT);
  return m.done();
}
