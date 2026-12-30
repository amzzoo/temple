// 静山寺 · 兜率天的建筑（tushita-scene.js 用）：宝垣、门楼、宝宫、四十九重的一重、莲花、宝柱、师子座、宝帐、摩尼殿。都在程序里拼，不下载。
// 样子是设计；有几重、几个、多高照经文，尺寸只从 shared/tushita.js 读。依据见 docs/sutra/places/tushita.md。
import * as T from '../vendor/three.module.min.js';
import { elevation, PALACE, WALL, wallRing, TOWER, THRONE, MANI } from '../shared/tushita.js';
import { Mould, TAU, rgb } from './yama-forms.js';

export const METAL = 1, GEM = .5, CARVED = .62, SOFT = 0, TINT = 2; // 见 tushita-light.js 的 kind
// 金、白玉、淡琉璃为主；绀琉璃只做台脚，赤珠只做一颗一颗的点缀（设计）
export const GOLD = 0xdca845, SILVER = 0xdde4ea, PEARL = 0xf1e9da, LAPIS = 0x34558f, CORAL = 0xb5584a, ROSE = 0xeccac2, JADE = 0x8fb0a2, VIOLET = 0x8d9ccb, GLASS = 0xa5c0d0, WHITE = 0xffffff;
export const SEVEN = [0xdca845, 0xdde4ea, 0x4f74b4, 0xb9dbe2, 0xf5e9da, 0xb5584a, 0x74a894]; // 七宝：经只说「七寶所成」，没有列名；这七色是设计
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
  // 左右对称的拱（arch 的点）里面填满
  niche(pts, z, hex, s, k = 1, k2 = k) {
    const n = pts.length - 1, y0 = pts[0][1], y1 = pts[n / 2][1], lo = rgb(hex, k), hi = rgb(hex, k2), c = (y) => lo.map((v, i) => v + (hi[i] - v) * (y - y0) / (y1 - y0 || 1));
    for (let i = 0; i < n / 2; i++) this.quad([...pts[i], z], [...pts[n - i], z], [...pts[n - i - 1], z], [...pts[i + 1], z], c(pts[i][1]), c(pts[i + 1][1]), s);
    return this;
  }
  // 从墙上挑出来的一级：正面、两边、底下（上面看不到）
  step(x0, y0, x1, y1, z, hex, s, z0) { const c = rgb(hex), d = rgb(hex, .7); this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, c, s); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z], [x0, y0, z], d, d, s); this.quad([x0, y0, z0], [x0, y0, z], [x0, y1, z], [x0, y1, z0], c, c, s); this.quad([x1, y0, z], [x1, y0, z0], [x1, y1, z0], [x1, y1, z], c, c, s); return this; }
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
  bead(x, y, z, r, hex, s = GEM, k = 1, n = 6) { if (n > 7) return this.lathe(x, y - r, z, [0, 1, 2, 3, 4, 5, 6].map((i) => [Math.max(.001, sin(i / 6 * PI)) * r, (1 - cos(i / 6 * PI)) * r, hex, k]), n, s); return this.lathe(x, y - r, z, [[.001, 0], [r * .8, r * .42, hex, k], [r * .8, r * 1.58, hex, k], [.001, r * 2, hex, k]], n, s); }
  // 转、挪以后并进来；turn 把 +z 转向 +x
  join(o, { x = 0, y = 0, z = 0, turn = 0 } = {}) {
    const c = cos(turn), s = sin(turn);
    for (let i = 0; i < o.p.length; i += 3) { const [a, b, d] = [o.p[i], o.p[i + 1], o.p[i + 2]], [e, f, g] = [o.n[i], o.n[i + 1], o.n[i + 2]]; this.p.push(x + a * c + d * s, y + b, z - a * s + d * c); this.n.push(e * c + g * s, f, g * c - e * s); }
    for (const v of o.c) this.c.push(v); for (const v of o.s) this.s.push(v); return this;
  }
}
const four = (m, make) => { for (let k = 0; k < 4; k++) m.join(make(k), { turn: k * PI / 2 }); return m; };

// ---------- 印度佛教建筑的几样东西：马蹄形的圆拱（支提窗）、斗托、覆莲、小圆顶、相轮和宝珠。样式是设计 ----------
// 马蹄形的圆拱：从左脚上去、过顶、到右脚。half 是最宽处的半宽，圆弧往脚下收回来一点；y0 脚、y1 圆心最低在哪、y2 顶
export const arch = (half, y0, y1, y2, n = 5, tuck = .6) => {
  const c = Math.max(y1, y2 - half * 1.04), ry = y2 - c, b = Math.min(tuck, Math.asin(Math.min(1, Math.max(0, (c - y0) / ry * .9))));
  const L = [[-half * cos(b), y0], ...Array.from({ length: n + 1 }, (_, i) => { const t = -b + (PI / 2 + b) * i / n; return [i === n ? 0 : -half * cos(t), c + ry * sin(t)]; })];
  return [...L, ...L.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
};
// 往外（负的往里）一圈；顶上多一点，出一个小小的尖
const swell = (pts, d, top = d) => pts.map(([x, y], i) => {
  if (i === 0 || i === pts.length - 1) return [x + Math.sign(x) * d, y];
  const [ax, ay] = pts[i - 1], [bx, by] = pts[i + 1], l = hypot(bx - ax, by - ay) || 1; return x === 0 ? [0, y + top * (top > 0 ? 1.45 : 1)] : [x - (by - ay) / l * d, y + (bx - ax) / l * d];
});
// 支提窗：里面凹进去的底、一道金边、一道素边，两脚往外卷一颗珠，顶上一颗宝珠
export function chaitya(fin, half, y0, y1, y2, hex, { n = 5, deep = .3, proud = .26, s = GEM + TINT, k = .72, k2 = 1, rim = PEARL, bead = true, tuck = .6 } = {}) {
  const f = new Form(fin), a = arch(half, y0, y1, y2, n, tuck), t = half * .11, o = swell(a, t), p = swell(a, t * 2.6, t * 2.8), e = p.length - 1;
  f.niche(a, -deep, hex, s, k, k2).frame(a, o, -deep, proud, GOLD).frame(o, p, -.06, proud * .55, rim, GEM);
  if (bead) { f.bead(0, p[e / 2][1] - t * .2, proud * .4, t * 1.25, GOLD, METAL, 1.05, 6); for (const q of [p[0], p[e]]) f.bead(q[0] * 1.02, q[1] + t * .3, proud * .4, t * 1.35, GOLD, METAL, 1, 5); }
  return f;
}
// 半开的莲，浮雕：几瓣扇开，中间高两边低，瓣尖一点金。L 中间那瓣多长；朝 +z
export function relief(m, x, y, z, L, n = 7, lo = 0xe8d6c6) {
  const d = rgb(lo, .9), e = rgb(0xfffaf2), g = rgb(GOLD), h = (n - 1) / 2;
  for (let k = 0; k < n; k++) {
    const u = k - h, t = u * 1.08 / h, l = L * (1 - Math.abs(u) / h * .28), w = L * .17, o = Math.abs(u) / h * L * .06, P = (a, v, q) => [x + sin(t) * v + cos(t) * a, y + cos(t) * v - sin(t) * a, z + q * L - o], b = P(0, .02 * L, 0), r = P(w, l * .55, .02), f = P(-w, l * .55, .02), c = P(0, l * .6, .1), p = P(0, l, .04);
    m.tri(b, r, c, d, e, e, GEM); m.tri(b, c, f, d, e, e, GEM); m.tri(r, p, c, e, g, e, GEM); m.tri(c, p, f, e, g, e, GEM);
  }
  return m;
}
// 斗托：三级往外挑，托着檐。朝 +z，z0 是墙面；y 是最下面，h 总高，out 挑出多少
export function corbel(m, x, y, z0, w, h, out, steps = 3, hex = GOLD, s = METAL) {
  for (let i = 0; i < steps; i++) { const k = (i + 1) / steps, a = w * (.45 + .55 * k) / 2; m.step(x - a, y + h * i / steps, x + a, y + h * (i + 1) / steps, z0 + out * k, i % 2 ? PEARL : hex, i % 2 ? GEM : s, z0 - .1); }
  return m;
}
// 覆莲：一圈往下翻的花瓣，做柱础、台脚
export const turned = (m, x, y, z, r0, r1, h, n, hex = PEARL, nv = 3) => m.bloom(n, { x, y, z, r0, r1, y0: h, y1: .03, w: PI * (r0 + r1) / 2 / n * 1.08, cup: 0, out: (r1 - r0) * .35, lo: hex, hi: hex, k0: 1, k1: .82, s: GEM, nv, tip: .25 });
// 相轮和宝珠：方台、一层一层越来越小的轮、一颗珠
export function spire(m, x, y, z, r, rings = 5, n = 8) {
  m.lathe(x, y, z, [[r * .8, 0, PEARL], [r * .8, r * .4, PEARL], [r * 1.12, r * .52, GOLD], [r * 1.12, r * .72, GOLD], [r * .3, r * .8, GOLD]], 4, GEM); let h = y + r * .8;
  if (rings) { const rows = []; for (let i = 0; i < rings; i++) { const R = r * (1.02 - .66 * i / rings), t = r * .36; rows.push([R * .42, i * t, GOLD, .7], [R, i * t + t * .22, GOLD], [R, i * t + t * .52, GOLD], [R * .42, i * t + t * .8, GOLD, .8]); } m.lathe(x, h, z, rows, n, METAL); h += rings * r * .36; }
  else { m.lathe(x, h, z, [[r * .9, 0, GOLD, .8], [r * .3, r * 1.7, GOLD]], n, METAL); h += r * 1.7; }
  return m.lathe(x, h, z, [[r * .2, -r * .06, GOLD], [r * .44, r * .1, GOLD], [r * .16, r * .22, GOLD]], n, METAL).bead(x, h + r * .55, z, r * .36, 0xfff3dc, GEM, 1.3, n);
}

// ---------- 七重垣 ----------
// 垣身：一圈，朝门的方向留一个口。每一重都是七宝合成（经「一一垣七寶所成」），不是一重一种
export function wallBody(fin, low) {
  const m = new Form(fin), rows = [[0, 0, LAPIS, .8], [0, 1.1, LAPIS], [.5, 1.1, GOLD], [.5, 1.5, GOLD], [.9, 1.5, PEARL, .74], [.9, 19.6, PEARL, .98], [.62, 19.6, GOLD, .9], [.62, 20.2, GOLD], [.3, 20.2, PEARL, .86], [.3, 20.8, PEARL], [-.1, 20.8, GOLD], [-.1, 21.3, GOLD], [.8, 21.3, GLASS, .85], [.8, 22.9, GLASS], [.1, 23.1, GOLD], [-.3, 23.5, GOLD], [-.3, 24.1, GOLD], [.5, 24.3, PEARL, .9]];
  for (let i = 0; i < PALACE.rings; i++) {
    const { r0, r1 } = wallRing(i), y = elevation(PALACE.x + (r0 + r1) / 2, PALACE.z) - .4, g = Math.asin(9 / ((r0 + r1) / 2)), n = low ? (i ? 24 : 40) : i ? 40 : 64, a0 = PALACE.gate + g, da = (TAU - 2 * g) / n;
    const from = i ? 5 : 0, line = [...rows.slice(from).map(([d, h, c, k = 1]) => [r1 - d, h, c, k]), ...rows.slice(i === PALACE.rings - 1 ? 0 : 5).reverse().map(([d, h, c, k = 1]) => [r0 + d, h, c, k])]; // 里面几重的脚外面看不到
    for (let j = 1; j < line.length; j++) {
      const [p, h0, was, k0] = line[j - 1], [q, h1, hex, k1] = line[j], c1 = rgb(hex, k1), c0 = was === hex ? rgb(hex, k0) : c1, l = hypot(q - p, h1 - h0); if (l < .01) continue;
      const nr = (h1 - h0) / l, ny = -(q - p) / l, s = hex === GOLD ? METAL : GEM, V = (r, h, t) => [PALACE.x + cos(t) * r, y + h, PALACE.z + sin(t) * r], N = (t) => [cos(t) * nr, ny, sin(t) * nr];
      for (let k = 0; k < n; k++) { const t0 = a0 + da * k, t1 = t0 + da; for (const [r, h, t, c] of [[p, h0, t0, c0], [p, h0, t1, c0], [q, h1, t1, c1], [p, h0, t0, c0], [q, h1, t1, c1], [q, h1, t0, c1]]) m.vert(V(r, h, t), N(t), c, s); }
    }
  }
  return m.done();
}
// 垣顶：七宝一排，圆圆的莲瓣
function crest(m, w, sides = [1, -1], n = 7) {
  const e = w / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + e * (i + .5), r = e * .3, hex = SEVEN[Math.round(i * 7 / n) % 7], c = rgb(hex, .8), d = rgb(hex, 1.05), P = [[x - r, 22.1, .02], [x, 21.55, .02], [x + r, 22.1, .02], [x, 22.65, .02]]; for (let k = 0; k < 4; k++) m.tri(P[k], P[(k + 1) % 4], [x, 22.1, .3], c, c, d, i % 7 < 2 ? METAL : GEM); }
  for (let i = 0; i < 3; i++) for (const s of sides) m.petal(s * PI / 2, { x: (i - 1) * w / 3, z: s > 0 ? .1 : -.5, y: 24.1, r0: 0, r1: .35, y0: 0, y1: 1.5, w: w * .165, cup: 0, out: .2, tip: .1, lo: PEARL, hi: 0xfffaf0, s: GEM, nv: 2 + (sides.length > 1) });
  return m;
}
export const wallTop = (fin, w) => crest(new Form(fin), w, [1], 4).done(); // 里面几重只露出顶上一截
// 垣面的一间：绀琉璃的台脚、一排覆莲、柱和斗托、支提窗，窗里宝瓶生出一枝莲。z = 0 是垣面，朝 +z
export function wallBay(fin, w, fine = true) {
  const m = new Form(fin), h = w / 2;
  m.block(-h, 0, h, 1.1, .9, LAPIS, CARVED).block(-h, 1.1, h, 1.45, 1.02, GOLD).block(-h - .5, 2.9, -h + .5, 17.4, .5, PEARL, CARVED);
  if (!fine) { m.block(-h, 1.45, h, 2.9, .6, PEARL, GEM).block(-h - .9, 17.4, -h + .9, 19.6, .9, GOLD); const a = arch(h - 1.05, 3.3, 11, 16.6, 3), o = swell(a, .55); return relief(m.niche(a, .03, WHITE, GEM + TINT, .7, 1).frame(a, o, 0, .25, GOLD).block(-.5, 3.7, .5, 5.9, .3, GOLD), 0, 7.2, .1, 3, 5).done(); }
  for (let i = 0; i < 5; i++) m.petal(PI / 2, { x: (i - 2) * w / 5, y: 1.45, z: .42, r0: .05, r1: .56, y0: 1.2, y1: .02, w: w / 10 * 1.1, cup: 0, out: .24, tip: .2, lo: PEARL, hi: PEARL, k1: .84, s: GEM, nv: 3 });
  m.block(-h, 2.6, h, 2.95, .52, GOLD); corbel(m, -h, 17.4, .3, 1.9, 2.2, .85); corbel(m, 0, 18.2, 0, 1.3, 1.4, .8, 2);
  for (const y of [5.2, 15.4]) m.block(-h - .58, y, -h + .58, y + .3, .6, GOLD); m.gem(-h, 10.3, .54, .26, .42, CORAL);
  m.join(chaitya(fin, h - 1.05, 3.3, 11, 16.6, WHITE, { n: 6, deep: .42 }));
  m.lathe(0, 3.7, -.12, [[.34, 0, GOLD], [.42, .14, GOLD], [.2, .34, GOLD], [.78, 1.1, GOLD], [.72, 1.6, GOLD], [.3, 2.0, GOLD], [.46, 2.25, GOLD]], 7, METAL); // 宝瓶
  for (const s of [-1, 1]) m.petal(PI / 2 - s * 1.35, { x: s * .2, y: 5.8, z: -.1, r0: .1, r1: 1.15, y0: 0, y1: .5, w: .34, cup: .2, out: .15, lo: 0x9fbfb0, hi: 0xc9dccf, s: GEM });
  relief(m, 0, 7.2, -.3, 3);
  return crest(m.block(-.14, 5.8, .14, 7.4, -.1, GOLD, METAL, -.4), w).done();
}

// 一座小阁：台、柱、出檐、圆顶、相轮。阁里亮着。r 台的半径，h 大约是到檐的高
function pavilion(m, x, y, z, r, h, hex, s, n = 8, fine = true) {
  m.lathe(x, y, z, [[r * 1.12, 0], [r * 1.12, h * .1, GOLD], [r * .62, h * .1, GOLD, .9], [r * .6, h * .74, 0xf6d9a6, 1.1]], n, GEM);
  if (fine) for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; m.lathe(x + cos(a) * r * .92, y + h * .1, z + sin(a) * r * .92, [[r * .12, 0, PEARL], [r * .07, h * .07, PEARL], [r * .065, h * .5, PEARL], [r * .17, h * .64, GOLD]], 5, GEM); }
  m.lathe(x, y + h * .72, z, [[r * .9, 0, GOLD, .8], [r * 1.02, h * .03, GOLD], [r * 1.02, h * .08, GOLD], [r * 1.36, h * .02, hex, .8], [r * 1.42, h * .05, GOLD], [r * 1.4, h * .11, GOLD], [r * .98, h * .27, hex, .92]], n, s); // 薄薄挑出来的檐
  if (fine) m.lathe(x, y + h * .98, z, [[r * .86, 0, PEARL, .8], [r * .86, h * .12, PEARL], [r * .98, h * .14, GOLD], [r * .98, h * .19, GOLD]], n, GEM);
  m.lathe(x, y + h * (fine ? 1.16 : .98), z, [[r * .8, 0, hex, .82], [r * .9, h * .13, hex, .92], [r * .84, h * .28, hex], [r * .6, h * .43, hex], [r * .26, h * .52, hex]], fine ? n * 2 : n, s);
  if (fine) for (let k = 0; k < 4; k++) m.join(chaitya(m.fin, r * .34, 0, h * .12, h * .3, 0xf6d9a6, { n: 3, deep: -.02, proud: r * .1, s: GEM, k: 1, k2: 1.12, bead: false }), { x: x + sin(k * PI / 2) * r * .92, y: y + h * 1.17, z: z + cos(k * PI / 2) * r * .92, turn: k * PI / 2 });
  return spire(m, x, y + h * (fine ? 1.66 : 1.48), z, r * .3, fine ? 5 : 0, fine ? 8 : 5);
}
// 门楼：马蹄形的门道，前后两面一样；檐下一排斗托，上面一座大阁两座小阁。x 横、z 朝外，门道脚下半宽 5.2
const GATE = [5.7, 0, 11, 18.2], FOOT = 5.7 * cos(.42);
export function gatehouse(fin, low, far = false) { // far：只剩轮廓、拱、檐、圆顶
  const m = new Form(fin), D = WALL.thick / 2 + .4, W = 11.5, H = 27.5, a = arch(...GATE, far ? 3 : low ? 5 : 8, .42), o1 = swell(a, .42, .45), o2 = swell(a, 1.3, 1.4), o3 = swell(a, 1.62, 1.8), n = a.length - 1, lo = rgb(PEARL, .9), hi = rgb(PEARL);
  const face = () => {
    const f = new Form(fin), peak = o2[n / 2][1];
    for (let i = 0; i < n; i++) { const p = o2[i], q = o2[i + 1], x = i < n / 2 ? -W : W; f.quad([x, p[1], 0], [...p, 0], [...q, 0], [x, q[1], 0], i === 0 || i === n - 1 ? lo : hi, hi, GEM); }
    f.plate([[-W, peak], [W, peak], [W, H - 3.4], [-W, H - 3.4]], 0, PEARL, CARVED, 1).frame(a, o1, -.3, .55, GOLD).frame(o1, o2, -.3, .32, PEARL, GEM).frame(o2, o3, -.3, .6, GOLD).bead(0, o3[n / 2][1] + .1, .4, .55, GOLD, METAL, 1.05, 8);
    if (!low) { for (let i = 1; i < n; i++) { const x = (o1[i][0] + o2[i][0]) / 2, y = (o1[i][1] + o2[i][1]) / 2; f.bead(x, y, .36, .2, SEVEN[i % 7], i % 7 < 2 ? METAL : GEM, 1.05, 5); } for (const q of [o3[0], o3[n]]) f.bead(q[0], .5, .5, .5, GOLD, METAL, 1, 10); }
    for (const e of [-1, 1]) {
      const x = e * 8.8;
      f.block(x - 1.2, 0, x + 1.2, 1.1, .5, LAPIS, CARVED).block(x - 1.2, 1.1, x + 1.2, 1.4, .58, GOLD);
      for (const y of far ? [] : low ? [3] : [3, 11.2]) { const g = chaitya(fin, .82, y, y + 3.4, y + 6.2, y > 5 ? WHITE : 0xf3e6cc, { n: low ? 3 : 4, deep: -.04, proud: .26 }); if (!low) relief(g, 0, y + 1.25, .06, 1.45).lathe(0, y + .15, .02, [[.2, 0, GOLD], [.36, .5, GOLD], [.16, .95, GOLD], [.26, 1.2, GOLD]], 6, METAL); f.join(g, { x }); }
      f.box(e * W - .95, 0, -.5, e * W + .95, 1.1, 1.15, LAPIS, GEM).box(e * W - 1, 1.1, -.5, e * W + 1, 1.45, 1.2, GOLD); if (!low) turned(f, e * W, 1.45, .2, .62, 1.0, .9, 8);
      f.lathe(e * W, 1.45, .2, [[.72, 0], [.62, .9, GOLD], [.62, 1.2, GOLD], [.56, 1.35, PEARL, .92], [.52, 9.2, PEARL], [.68, 9.4, GOLD], [.68, 9.9, GOLD], [.5, 10.1, PEARL], [.48, 18, PEARL], [.62, 18.2, GOLD], [.5, 18.6, GOLD], [1.0, 19.6, GOLD], [.72, 20.4, GOLD], [1.05, 21.2, GOLD], [1.05, 21.8, GOLD]], far ? 5 : low ? 8 : 12, GEM);
    }
    for (let i = 0; i < (far ? 0 : low ? 5 : 9); i++) corbel(f, (i - (low ? 2 : 4)) * (low ? 5 : 2.5), H - 5, 0, 1.25, 1.6, .95, low ? 2 : 3);
    return f;
  };
  m.join(face(), { z: D }).join(face(), { z: -D, turn: PI });
  const side = rgb(PEARL, .84), mid = rgb(GLASS); // 门道里面三段，中间一段是淡琉璃
  for (let i = 0; i < n; i++) for (const [z0, z1] of [[-D, -1.1], [-1.1, 1.1], [1.1, D]]) { const c = z0 === -1.1 ? mid : side; m.quad([...a[i], z0], [...a[i + 1], z0], [...a[i + 1], z1], [...a[i], z1], c, c, i === 0 || i === n - 1 ? CARVED : GEM); }
  for (const e of [-1, 1]) m.quad([e * W, 0, D], [e * W, 0, -D], [e * W, H - 3.4, -D], [e * W, H - 3.4, D], lo, hi, GEM);
  // 门道两边：墙脚一道绀琉璃，上面一道金；一格一格的宝龛，龛里一枝莲
  if (!far) for (const e of [-1, 1]) for (const z of [-1, 1]) {
    const g = new Form(fin).block(-1.05, 0, 1.05, 1.0, .06, LAPIS, CARVED, -.1).block(-1.05, 1.0, 1.05, 1.25, .1, GOLD, METAL, -.1).join(chaitya(fin, .74, 1.8, 5, 7.4, 0xf3e6cc, { n: low ? 3 : 5, deep: -.03, proud: .1, bead: false })).block(-1.05, 9.2, 1.05, 9.5, .1, GOLD, METAL, -.1);
    if (!low) g.lathe(0, 2.1, .02, [[.12, 0, GOLD], [.26, .45, GOLD], [.1, .8, GOLD], [.18, 1, GOLD]], 6, METAL), relief(g, 0, 3.0, .03, 1.3);
    m.join(g, { x: e * FOOT, z: z * (D + 1.1) / 2, turn: -e * PI / 2 });
  }
  // 叠涩檐：一级一级挑出去
  for (const [y0, y1, out, hex, s] of [[H - 3.4, H - 2.7, .5, GOLD, METAL], [H - 2.7, H - 1.9, .9, PEARL, GEM], [H - 1.9, H - 1.3, 1.25, GOLD, METAL], [H - 1.3, H - .5, .7, GLASS, GEM], [H - .5, H, 1.1, GOLD, METAL]]) m.box(-W - out, y0, -D - out, W + out, y1, D + out, hex, s);
  for (let i = 0; i < 11; i += low ? 2 : 1) for (const s of far ? [] : [-1, 1]) m.petal(s * PI / 2, { x: (i - 5) * 2.15, y: H, z: s * (D + .5), r0: 0, r1: .4, y0: 0, y1: 1.3, w: 1.0, cup: 0, out: .2, tip: .1, lo: PEARL, hi: 0xfffaf0, s: GEM, nv: 3 });
  pavilion(m, 0, H, 0, 4.9, 5.6, 0xdfe6e4, GEM, far ? 6 : 8, !low); for (const e of [-1, 1]) pavilion(m, e * 8.4, H, 0, 2.3, 3.6, 0xdfe6e4, GEM, 6, false);
  return m.done();
}
// 夹道口上的花台：上面一丛莲
export function planter(fin) {
  const m = new Form(fin).box(-2.1, 0, -1.3, 2.1, 1.5, 1.3, PEARL, GEM).box(-2.25, 1.3, -1.45, 2.25, 1.7, 1.45, GOLD);
  for (let i = 0; i < 3; i++) m.gem((i - 1) * 1.3, .72, 1.34, .3, .36, SEVEN[i * 2 + 1]);
  for (const [x, z, k] of [[-1.2, .1, .9], [.1, -.2, 1.2], [1.25, .2, .85]]) m.bloom(5, { x, y: 1.6, z, r0: .15 * k, r1: k, y0: 0, y1: .4 * k, w: .4 * k, cup: .4, out: .1, lo: ROSE, hi: 0xfff6f0, nv: 3 }).bloom(4, { x, y: 1.6, z, r0: .1 * k, r1: .6 * k, y0: .1, y1: .85 * k, w: .34 * k, cup: .4, out: .1, lo: ROSE, hi: 0xfff6f0, nv: 3 }, .5); return m.done();
}

// ---------- 莲花 ----------
export function lotus(m, x, y, z, r, lo, hi, n = 9, s = SOFT) {
  m.bloom(n, { x, y, z, r0: r * .15, r1: r, y0: 0, y1: r * .34, w: r * .30, cup: .55, out: r * .10, lo, hi, s });
  m.bloom(n, { x, y, z, r0: r * .13, r1: r * .74, y0: r * .05, y1: r * .66, w: r * .27, cup: .55, out: r * .14, lo, hi, s }, .5);
  m.bloom(n - 2, { x, y, z, r0: r * .10, r1: r * .36, y0: r * .08, y1: r * .82, w: r * .20, cup: .5, out: r * .13, lo, hi, s, nv: 3 });
  return m.lathe(x, y + r * .1, z, [[.001, 0], [r * .13, r * .04, GOLD], [r * .19, r * .22, GOLD, 1.05], [.001, r * .24, 0xffe9a8, 1.2]], 8, METAL);
}
export const lotusFar = (fin) => { const o = { lo: 0xe8b8c4, hi: WHITE, s: SOFT + TINT, nu: 1, nv: 2, cup: .5 }; return new Form(fin).bloom(7, { ...o, r0: .12, r1: 1, y0: 0, y1: .34, w: .36, out: .1 }).bloom(6, { ...o, r0: .1, r1: .62, y0: .06, y1: .68, w: .30, out: .12 }, .5).done(); };
export const smallLotus = (fin) => { const o = { lo: 0xe8b8c4, hi: WHITE, s: SOFT + TINT, nv: 3, cup: .5 }; return new Form(fin).bloom(7, { ...o, r0: .12, r1: 1, y0: 0, y1: .34, w: .36, out: .1 }).bloom(6, { ...o, r0: .1, r1: .62, y0: .06, y1: .68, w: .30, out: .12 }, .5).lathe(0, .1, 0, [[.001, 0], [.16, .1, GOLD, 1.1], [.001, .28, 0xffe9a8, 1.3]], 6, METAL).done(); };

// ---------- 宝宫（一）：天子的宝冠化成（经「我寶冠化成供具」），一层一层往里收，像一顶宝冠；顶上是覆钵、相轮、宝珠（设计） ----------
export function crownPalace(fin, low) {
  const m = new Form(fin), R = [14.2, 12.0, 9.6, 7.2, 5.0], H = [14, 11.5, 10, 8.5, 7], N = low ? [12, 12, 8, 8, 6] : [16, 16, 12, 12, 8]; let y = 0;
  m.lathe(0, 0, 0, [[14.9, 0, LAPIS], [14.9, .9, LAPIS], [15, .9, GOLD], [15, 1.25, GOLD], [14.2, 1.25, PEARL]], 32, GEM);
  R.forEach((r, i) => {
    const h = H[i], n = N[i], q = h * .72, half = r * sin(PI / n), ap = r * cos(PI / n);
    m.lathe(0, y, 0, [[r + .1, 1.2, PEARL], [r + .1, 1.5, PEARL], [r + .3, 2.4, GOLD], [r + .3, 2.7, GOLD], [r * .97, 2.7, PEARL, .8], [r * .97, q, PEARL, .96]], n, GEM);
    if (!low) turned(m, 0, y + 1.25, 0, r + .05, r + .62, 1.1, n * 2, PEARL, 2);
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n * TAU, lit = k % 2, f = chaitya(fin, half * .56, 3, q * .5, q * .9, lit ? 0xf5d8a4 : 0xc3d6df, { n: low ? 3 : 5, deep: -.05, proud: .3, s: GEM, k: lit ? .98 : .8, k2: lit ? 1.12 : 1, bead: !low });
      f.box(-half - .3, 2.7, -.3, -half + .3, q - .9, .4, i ? PEARL : GOLD, i ? GEM : METAL); corbel(f, -half, q - 1, .1, .95, 1.5, .95, low ? 2 : 3); if (!low && !lit) relief(f, 0, q * .36, .02, half * .85);
      m.join(f, { x: sin(t) * ap, y, z: cos(t) * ap, turn: t });
    }
    // 叠涩檐：三级挑出去，上面淡琉璃的坡，坡上一圈莲瓣和几座小支提窗
    m.lathe(0, y + q, 0, [[r * .97, 0, GOLD], [r + .5, .1, GOLD], [r + .5, .5, GOLD], [r + 1, .5, PEARL, .86], [r + 1, .95, PEARL], [r + 1.7, .95, GOLD], [r + 1.7, 1.4, GOLD], [r + 1.5, 1.5, GLASS, .9], [r + .5, 2.3, GLASS], [r + .4, 2.7, GOLD], [r + .4, 3, GOLD], [r * .7, 3.1, PEARL, .9]], n * (low ? 1 : 2), GEM);
    m.bloom(n * 2, { y: y + q + 2.9, r0: r + .1, r1: r + .42, y0: 0, y1: h * .13, w: half * .5, cup: 0, out: .2, tip: .1, lo: PEARL, hi: 0xfffaf0, s: GEM, nv: 2 });
    if (!low) for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; m.join(chaitya(fin, h * .1, 0, h * .05, h * .17, 0xf5d8a4, { n: 3, deep: -.3, proud: .62, s: GEM, k: 1, k2: 1.1, bead: false }), { x: sin(t) * (r + .7), y: y + q + 1.5, z: cos(t) * (r + .7), turn: t }); }
    y += h;
  });
  turned(m, 0, y, 0, 3.9, 4.9, 1.2, 16);
  m.lathe(0, y, 0, [[3.7, 0, PEARL], [3.7, 1.4, PEARL], [4.3, 1.5, GOLD], [4.3, 1.9, GOLD], [4.0, 2, PEARL, .84], [4.45, 3.6, PEARL, .93], [4.3, 5.6, PEARL, .98], [3.5, 7.4, PEARL], [2.2, 8.7, PEARL], [1.6, 9, GOLD]], 24, GEM).lathe(0, y + 3.4, 0, [[4.5, 0, GOLD], [4.62, .2, GOLD], [4.52, .5, GOLD]], 24, METAL); // 覆钵
  spire(m, 0, y + 8.9, 0, 1.75, 7, 14); const top = y + 8.9 + 1.75 * (.8 + 7 * .36 + .9);
  return { geometry: m.done(), top };
}

// ---------- 四十九重宝宫 ----------
// 从下往上每一重的高、层高、半径。每七重一个大檐（设计），整座收成一枝没开的莲
export function tierRows() {
  const n = TOWER.tiers, w = Array.from({ length: n }, (_, i) => (1 - .62 * (i / (n - 1)) ** .9) * (i % 7 === 6 ? 1.25 : 1)), k = (TOWER.top - TOWER.y) / w.reduce((a, b) => a + b); let y = TOWER.y;
  return w.map((v, i) => { const h = v * k, t = i / (n - 1), o = { y, h, t, r: ((TOWER.r - 6) * (1 - t) ** 1.42 + 4.2 * (1 - t * .45)) * (1 + .10 * cos((i % 7) / 6 * PI)) }; y += h; return o; });
}
// 一重：半径 1、高 1。中间是亮着的宝阁，外面一圈栏楯；檐是翘的
export function tier(fin, n, fine) {
  const m = new Form(fin), nn = fine ? n * 2 : n, seg = PI / n, TG = GEM + TINT, lo = rgb(0xf0cf95, 1.03), hi = rgb(0xfdeecd, 1.24), v = rgb(WHITE), curve = fine ? [[-.5, .42], [-.36, .5], [0, .56], [.36, .5], [.5, .42]] : [[-.5, .42], [-.26, .53], [.26, .53], [.5, .42]];
  m.lathe(0, 0, 0, [[.76, .02, WHITE, .5], [.965, .02, WHITE, .62]], n, TG).lathe(0, 0, 0, [[1.0, .055, GOLD], [.985, .13, GOLD], [.93, .13, GOLD]], nn, METAL).lathe(0, 0, 0, [[.965, .02, WHITE, .8], [1.0, .055, WHITE, 1]], n, TG).lathe(0, .13, 0, [[.80, 0, WHITE, .42], [.80, .48, WHITE, .75]], n, TG);
  for (let k = 0; k < n; k++) { // 每一间：两根细柱中间一扇亮的圆拱
    const a = (k + .5) / n * TAU, c = cos(a), s = sin(a), half = .80 * sin(seg), ap = .80 * cos(seg) + .006, P = (u, y, d = 0) => [c * (ap + d) - s * u * half, y, s * (ap + d) + c * u * half];
    m.tri(P(-.5, .16), P(.5, .16), P(.5, .42), lo, lo, hi); m.tri(P(-.5, .16), P(.5, .42), P(-.5, .42), lo, hi, hi); for (let j = 1; j + 1 < curve.length; j++) m.tri(P(...curve[0]), P(...curve[j + 1]), P(...curve[j]), hi, hi, hi);
    for (const [u0, u1] of [[-1, -.74], [.74, 1]]) m.quad(P(u0, .13, .03), P(u1, .13, .03), P(u1, .6, .03), P(u0, .6, .03), v, v, TG);
  }
  m.lathe(0, .60, 0, [[.80, 0, WHITE, .45], [.985, .03, WHITE, .6]], n, TG).lathe(0, .60, 0, [[1.035, .055, GOLD], [1.03, .10, GOLD]], nn, METAL).lathe(0, .60, 0, [[.985, .03, WHITE, .8], [1.035, .055, WHITE, 1]], n, TG).lathe(0, .70, 0, [[1.03, 0, WHITE, .72], [.93, .06, WHITE, .84], [.84, .17, WHITE, .98], [.78, .30, WHITE]], nn, TG);
  // 栏楯：上下两道、一根根望柱，柱头一颗珠（经「一一欄楯萬億梵摩尼寶所共合成」）
  for (const [y, w] of fine ? [[.36, .016], [.24, .010]] : [[.34, .02]]) m.lathe(0, y, 0, [[.955, -w, GOLD], [.978, 0, GOLD], [.955, w, GOLD]], nn, METAL);
  const posts = n * (fine ? 2 : 1); for (let k = 0; k < posts; k++) { const a = k / posts * TAU; m.lathe(cos(a) * .965, .12, sin(a) * .965, [[.008, 0, WHITE], [.008, .26, WHITE], [.017, .29, 0xe6eef4, 1.12], [.001, .36, 0xe6eef4, 1.2]], 3, GEM); }
  return m.done();
}
export const TIER_HUES = [0x8c99cd, 0x9aaad6, 0xaabcdf, 0xbccee8, 0xd0dfee, 0xe3ecf2, 0xf6f4ee]; // 淡淡的紫绀琉璃，往上慢慢变成白玉
export const PEARL_Y = TOWER.y - 17; // 额珠挂在宫底下多高
// 每七重托着一圈仰莲（设计）：半径 1，瓣尖朝外往上翘
export function crownPetals(fin, low) {
  const o = { cup: -.12, s: GEM + TINT, nu: low ? 2 : 4, nv: low ? 3 : 5 };
  return new Form(fin).bloom(20, { ...o, y: 0, r0: .86, r1: 1.17, y0: -.055, y1: .10, w: .135, out: .06, lo: 0xd6d3e8, hi: WHITE }).bloom(20, { ...o, y: 0, r0: .84, r1: 1.10, y0: -.075, y1: .02, w: .125, out: .05, lo: 0xe9c9c6, hi: 0xfff8f2 }, .5).done();
}
// 宫底：额珠和托着宫的莲；宫顶：摩尼珠。y 是世界的高
export function towerEnds(fin, low) {
  const m = new Form(fin), R = TOWER.r, y = TOWER.y, t = TOWER.top;
  m.lathe(0, 0, 0, [[R * .99, y, GOLD], [R * .97, y - 1.2, GOLD], [R * .90, y - 1.3, VIOLET, .8], [R * .78, y - 2.6, VIOLET, .7], [R * .55, y - 5, VIOLET, .72], [R * .34, y - 8, 0x9ba8d4, .84], [R * .2, y - 11, 0xb3bce0, .92], [4.6, y - 12, GOLD], [4.8, y - 12.8, GOLD], [3.2, y - 13.4, GOLD]], low ? 24 : 48, GEM);
  const under = { cup: -.2, s: GEM, nu: low ? 2 : 4, nv: low ? 4 : 6 };
  m.bloom(24, { ...under, y, r0: R * .66, r1: R * 1.10, y0: -5.4, y1: .9, w: 5.9, out: 2.2, lo: 0x8b97c8, hi: 0xe4e6f2 }).bloom(24, { ...under, y, r0: R * .42, r1: R * .86, y0: -8.4, y1: -2.0, w: 4.8, out: 2.0, lo: 0x9db4d4, hi: 0xe6eff3 }, .5).bloom(16, { ...under, y, r0: 5, r1: R * .52, y0: -12.4, y1: -5.6, w: 4.6, out: 1.6, lo: 0xdfb7b0, hi: 0xfff1ea });
  m.lathe(0, PEARL_Y - 4, 0, [[.001, 0], [2.6, .8, 0xe6eaf6, 1.2], [4.1, 2.6, 0xe6eaf6, 1.3], [4.3, 4.2, 0xeef0f8, 1.34], [3.4, 6.2, 0xeef0f8, 1.34], [1.6, 7.5, WHITE, 1.5], [.001, 7.9, WHITE, 1.5]], 24, GEM);
  m.lathe(0, t, 0, [[2.5, -.2, GOLD], [2.9, .3, GOLD], [1.7, .9, GOLD], [1.5, 2.2, GOLD]], 20, METAL).bloom(10, { y: t + 1.6, r0: .9, r1: 3.6, y0: 0, y1: 2.4, w: 1.15, cup: .4, out: .4, lo: ROSE, hi: 0xfffaf4 }).bloom(8, { y: t + 1.8, r0: .8, r1: 2.3, y0: 0, y1: 3.6, w: .9, cup: .4, out: .5, lo: ROSE, hi: 0xfffaf4 }, .5);
  m.lathe(0, t + 3, 0, [[.001, 0], [1.4, .8, 0xeef1f8, 1.36], [1.9, 2.3, 0xeef1f8, 1.42], [1.5, 4.2, WHITE, 1.45], [.6, 6.6, WHITE, 1.45], [.001, TOWER.tip - t - 3, WHITE, 1.45]], 16, GEM);
  return m.done();
}
// 四门：宫的四面各一座门楼，伸出一道桥到花上。z 朝外，y 是世界的高
export function towerGate(fin, low) {
  const m = new Form(fin), f = new Form(fin), y = TOWER.y, r = tierRows()[0].r, a = arch(2.7, 0, 4, 7), o = swell(a, .45);
  f.niche(a, -.3, 0xf6dcae, GEM, 1.04, 1.22).frame(a, o, -.4, .9, GOLD).frame(o, swell(a, .95), -.4, .5, PEARL, GEM).box(-5.4, 7.9, -1, 5.4, 8.7, 1.4, GOLD);
  for (const e of [-1, 1]) f.lathe(e * 4.2, 0, .3, [[.7, 0, GOLD], [.5, .5, GOLD], [.46, 6.6, PEARL], [.85, 7.4, GOLD], [.9, 7.9, GOLD]], 8, GEM);
  for (const e of [-1.5, -.5, .5, 1.5]) corbel(f, e * 2.6, 6.9, .2, 1.1, 1, 1, 2); pavilion(f, 0, 8.7, 0, 3.0, 3.2, 0xd6dfe6, GEM, 8, !low); m.join(f, { y: y + .3, z: r - 1.4 });
  m.box(-2.6, y - .5, r - 1, 2.6, y + .1, r + 9, GOLD).box(-2.2, y + .1, r - 1, 2.2, y + .22, r + 9, PEARL, GEM);
  for (const e of [-1, 1]) { m.box(e * 2.45 - .1, y + 1.25, r, e * 2.45 + .1, y + 1.5, r + 9, GOLD); for (let i = 0; i < 6; i += low ? 2 : 1) m.lathe(e * 2.45, y, r + .6 + i * 1.6, [[.14, 0, SILVER], [.12, 1.5, SILVER], [.3, 1.8, 0xe6eef4, 1.15], [.01, 2.4, 0xe6eef4, 1.2]], 5, GEM); }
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
  const m = new Form(fin), rows = [[4.4, 0, LAPIS], [4.4, 1.1, LAPIS], [4.6, 1.1, GOLD], [4.6, 1.5, GOLD], [3.3, 1.5, PEARL, .8], [3.0, 3.3, GOLD], [3.0, 3.8, GOLD], [2.5, 4.0, PEARL, .84]];
  for (let i = 1; i <= 9; i++) { const y = 4.4 + i * 9, r = 2.5 - i * .1, hex = [PEARL, 0xdfe8ec, 0xf1e6cd][i % 3]; rows.push([r, y - .9, hex], [r + .55, y - .6, GOLD], [r + .55, y, GOLD], [r, y + .3, hex, .8]); }
  turned(m, 0, 1.5, 0, 3.05, 4.4, 1.9, low ? 10 : 16);
  return m.lathe(0, 0, 0, [...rows, [2.4, 88, GOLD], [.9, 89.6, GOLD]], low ? 8 : 12, GEM).bloom(8, { y: 86, r0: 1.4, r1: 3.8, y0: 0, y1: 2.2, w: 1.3, cup: .3, out: .5, lo: ROSE, hi: 0xfffaf4 }).bead(0, 91.4, 0, 1.2, 0xeef1f8, GEM, 1.4, 12).done();
}
export function strings(low) { // 绞络：两股珠串左右交叉绕上去
  const m = new Mould(), n = low ? 36 : 72;
  for (const d of [1, -1]) for (let i = 0; i < n; i++) { const t = i / n, a = d * t * TAU * 5, r = 3.9 - t * 1.1 + .25 * sin(t * TAU * 18); m.lathe(cos(a) * r, 5.7 + t * 78, sin(a) * r, [[.001, 0], [.36, .36, 0xf3efe4, 1.06], [.001, .72, 0xf3efe4, 1.2]], 4, GEM); }
  return m.done();
}
// 柱上的小阁：小，一次车出来，6 面
// 远的：同样的轮廓，少几圈
export const kioskFar = (fin) => new Form(fin).lathe(0, -.5, 0, [[1.12, .44, GOLD], [.62, .56, 0xf6d9a6, 1.04], [.6, 1.5, 0xfbe8c4, 1.14]], 5, GEM).lathe(0, 1.02, 0, [[1.38, 0, GOLD], [.96, .4, WHITE, .92], [.34, 1.15, WHITE], [.05, 2.1, GOLD]], 5, GEM + TINT).done();
export const kiosk = (fin) => new Form(fin).lathe(0, -.5, 0, [[.2, 0, GOLD], [.7, .2, GOLD], [1.12, .44, GOLD], [1.12, .56, GOLD], [.62, .56, 0xf6d9a6, 1.04], [.6, 1.5, 0xfbe8c4, 1.14]], 6, GEM).lathe(0, 1.02, 0, [[1.36, 0, GOLD], [1.38, .1, GOLD], [.9, .32, WHITE, .86], [.96, .5, WHITE, .94], [.8, .86, WHITE], [.3, 1.1, WHITE], [.34, 1.2, GOLD], [.05, 2.1, GOLD]], 6, GEM + TINT).done();

// ---------- 七宝大师子座和宝帐 ----------
export function throne(fin) {
  const m = new Form(fin), H = THRONE.height, sq = (r, y0, y1, hex, s = GEM) => m.box(-r, y0, -r, r, y1, r, hex, s);
  sq(7, 0, .7, LAPIS); sq(6.7, .7, 1.0, GOLD, METAL); sq(5.6, 1, 2.0, PEARL); sq(5.3, 2, 2.2, GOLD, METAL); sq(4.4, 2.2, 6.6, PEARL, CARVED); sq(5, 6.6, 6.9, GOLD, METAL); sq(5.5, 6.9, 7.4, PEARL); sq(6, 7.4, 8.3, GLASS); sq(6.3, 8.3, 8.9, GOLD, METAL); // 台座：下面覆莲，中间束腰，上面一级一级挑出来
  four(m, (k) => {
    const g = new Form(fin);
    for (let i = 0; i < 3; i++) g.join(relief(new Form(fin), 0, 3.4, .02, 1.25), { x: (i - 1) * 2.75, z: 4.4 }).join(chaitya(fin, 1.0, 2.6, 4.4, 5.9, [0xf3e0ba, 0xc3d6df, 0xf3e0ba][i], { deep: -.04, proud: .28, s: GEM, k: .85, k2: 1.05 }), { x: (i - 1) * 2.75, z: 4.4 });
    for (let i = 0; i < 12; i++) g.petal(PI / 2, { x: (i - 5.5) * 1.02, y: 1, z: 5.55, r0: 0, r1: .95, y0: 1, y1: .03, w: .56, cup: 0, out: .3, tip: .2, lo: PEARL, hi: PEARL, k1: .84, s: GEM, nv: 3 });
    for (let i = 0; i < 7; i++) g.bead((i - 3) * 1.55, 7.85, 6.03, .22, SEVEN[6 - i], i > 4 ? METAL : GEM);
    return g.lathe(4.5, 2.4, 4.5, [[.75, 0, GOLD], [.5, .5, GOLD], [.42, 3.0, GOLD], [.8, 4.0, GOLD]], 8, METAL);
  });
  m.bloom(20, { y: 8.7, r0: 3.2, r1: 6.3, y0: 0, y1: 1.5, w: 1.05, cup: .2, out: .5, lo: ROSE, hi: 0xfffaf4 }).bloom(20, { y: 8.8, r0: 3.0, r1: 5.4, y0: 0, y1: H - 8.6, w: .95, cup: .2, out: .4, lo: 0xf0d6cc, hi: WHITE }, .5).lathe(0, 8.8, 0, [[4.6, 0, GOLD], [4.7, H - 9.0, 0xffeac0], [4.4, H - 8.8, 0xfff6e2], [.001, H - 8.7, 0xfff6e2]], 28, GEM);
  for (const [a, b] of SQUARE) { m.lathe(a * 6.1, 0, b * 6.1, [[.9, 0, JADE], [.5, .8, JADE], [.34, 9.4, JADE, 1.02], [.7, 10.4, JADE]], 8, GEM); lotus(m, a * 6.1, 10.4, b * 6.1, 2.5, 0xe9c0b8, 0xfffaf4, 10).bead(a * 6.1, 12.4, b * 6.1, .62, 0xfff4dc, GEM, 1.4, 8); } // 经「座四角頭生四蓮華」
  return m.done();
}
// 帐：四根柱、一圈金的檐、帐顶的莲和珠；网另外画（tentNet）
const EAVE = 17;
export function tentFrame(fin) {
  const m = new Form(fin), p = THRONE.post, t = THRONE.tent;
  for (const [a, b] of SQUARE) {
    const x = a * p, z = b * p; m.box(x - .85, 0, z - .85, x + .85, 1.2, z + .85, LAPIS, GEM).box(x - .9, 1.2, z - .9, x + .9, 1.6, z + .9, GOLD);
    m.lathe(x, 1.6, z, [[.8, 0, GOLD], [.5, .7, GOLD], [.46, 6, PEARL], [.62, 6.2, GOLD], [.62, 6.8, GOLD], [.44, 7, PEARL], [.40, 13.6, PEARL], [.58, 13.8, GOLD], [.42, 14.4, GOLD], [1.0, 15.6, GOLD], [1.05, 16.2, GOLD]], 10, GEM).bloom(8, { x, y: 14.6, z, r0: .5, r1: 1.7, y0: 0, y1: 2, w: .55, cup: .3, out: .3, lo: ROSE, hi: 0xfffaf4 }); turned(m, x, 1.6, z, .55, .95, .8, 8);
    m.bead(x, 19.4, z, .7, 0xfff2d8, GEM, 1.35, 8).lathe(x, 17.6, z, [[.9, 0, GOLD], [.3, .9, GOLD], [.4, 1.3, GOLD]], 8, METAL);
  }
  four(m, () => { const f = new Form(fin).box(-p - .3, EAVE, p - .28, p + .3, EAVE + .7, p + .28, GOLD); for (let i = 0; i < 12; i++) f.bead(-p + (i + .5) / 6 * p, EAVE + .35, p + .3, .2, SEVEN[i % 7], GEM, 1.05, 5); return f; });
  return m.lathe(0, t - .6, 0, [[2.6, 0, GOLD], [2.9, .5, GOLD], [1.6, 1, GOLD], [1.2, 1.8, GOLD]], 16, METAL).bloom(10, { y: t + .8, r0: .8, r1: 3, y0: 0, y1: 1.8, w: .95, cup: .4, out: .4, lo: 0xe9c0b8, hi: 0xfffaf4 }).bead(0, t + 3.6, 0, 1.3, 0xfff4dc, GEM, 1.4, 12).lathe(0, t + 4.7, 0, [[.4, 0, GOLD], [.03, 3, GOLD]], 8, METAL).done();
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
export const bellFar = () => new Mould().lathe(0, -.9, 0, [[.36, 0], [.20, .5, GOLD], [.03, 1, GOLD]], 4, METAL).done();
export const bell = () => new Mould().lathe(0, -.9, 0, [[.36, 0], [.30, .14, GOLD], [.20, .5, GOLD], [.08, .66, GOLD], [.03, 1, GOLD]], 5, METAL).lathe(0, -1.08, 0, [[.001, 0], [.09, .1, 0xffe0a0, 1.2], [.001, .22, 0xffe0a0, 1.2]], 3, METAL).done();
// 铃挂在檐下和帐面的网结上（经「以為寶鈴懸寶帳上」）：[x, y, z, 大小]
export function bells(low) {
  const out = [], n = low ? 8 : 12;
  for (let k = 0; k < 4; k++) { for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; out.push([...quarter(k, [u * THRONE.post * .98, EAVE - hem(u), THRONE.post + .3]), .9]); } for (const v of [.18, .42]) for (let i = 0; i < 7; i++) out.push([...quarter(k, drape((i + .5) / 3.5 - 1, v)), .75]); }
  return out;
}

// ---------- 摩尼殿：四面敞开，两重檐，顶是一颗大摩尼珠；殿里是师子床座，空着 ----------
export function maniHall(fin, low, far = false) { // far：柱头的瓣、斗托、顶棚的莲不要，一百七十米外看不出（九十米处换，看图时看得出跳变）
  const m = new Form(fin), n = MANI.n, r = MANI.posts, H = 19, f0 = MANI.face, corner = (i) => f0 + (i + .5) / n * TAU;
  for (let i = 0; i < n; i++) { const x = cos(corner(i)) * r, z = sin(corner(i)) * r; m.lathe(x, 0, z, [[1.35, 0, LAPIS], [1.35, .4, LAPIS], [1.3, .4, GOLD], [1.3, .6, GOLD], [.72, .6, PEARL, .8], [.72, 1.6, GOLD], [.72, 2, GOLD], [.64, 2.2, PEARL, .92], [.56, H - 3.2, PEARL], [.74, H - 3, GOLD], [.6, H - 2.4, GOLD], [1.25, H - .6, GOLD], [1.3, H, GOLD]], far ? 6 : low ? 8 : 12, GEM); if (!far) m.bloom(8, { x, y: H - 2.6, z, r0: .5, r1: 1.7, y0: 0, y1: 1.9, w: .6, cup: .2, out: .3, lo: 0xcadbe4, hi: WHITE, nv: 3 }), turned(m, x, .6, z, .74, 1.28, .95, low ? 6 : 10); }
  for (let i = 0; i < n; i++) { // 柱子之间的圆拱，拱上一排斗托
    const f = new Form(fin), a = arch(r * sin(PI / n) - .35, H - 5.6, H - 4.2, H - .7, 6), b = f0 + i / n * TAU, ap = r * cos(PI / n); f.frame(a, swell(a, .22, .26), -.22, .3, GOLD).bead(0, H - .2, .4, .34, i % 2 ? 0x4f74b4 : CORAL, GEM, 1.05, 8); for (let q = 0; q < (far ? 0 : low ? 2 : 4); q++) corbel(f, (q - (low ? .5 : 1.5)) * (low ? 5 : 2.6), H - 1, .1, 1, 1.3, 1.6, low ? 2 : 3);
    for (let j = 1; j + 2 < a.length; j++) f.quad([...a[j], 0], [...a[j + 1], 0], [a[j + 1][0], H, 0], [a[j][0], H, 0], rgb(PEARL, .92), rgb(PEARL), GEM);
    m.join(f, { x: cos(b) * ap, z: sin(b) * ap, turn: PI / 2 - b });
  }
  // 殿顶：一级一级往里收的叠涩，每一级一道金边、一圈莲瓣；檐上几座小支提窗
  const roof = (y, r0, r1, h, hex, steps) => {
    const rows = [[r0 - 3, -.6, PEARL, .8], [r0 + 1.6, -.5, GOLD], [r0 + 3, .1, GOLD], [r0 + 3, .7, GOLD]]; let was = r0 + 3;
    for (let i = 0; i < steps; i++) { const R = r0 + 2.6 + (r1 - r0 - 2.6) * (i + 1) / steps, y0 = .7 + (h - .7) * i / steps, d = (h - .7) / steps; rows.push([was - .3, y0 + .05, hex, .84], [R + .55, y0 + d * .62, hex, .96], [R + .55, y0 + d * .72, GOLD], [R + .4, y0 + d, GOLD]); if (!low || !i) m.bloom(n * (i ? 2 : 4), { y: y + y0 + d * .9, r0: R + .2, r1: R + .6, y0: 0, y1: .9, w: PI * R / n / (i ? 2 : 4) * .95, cup: 0, out: .2, tip: .1, lo: PEARL, hi: 0xfffaf0, s: GEM, nv: 2 }); was = R; }
    m.lathe(0, y, 0, rows, n * (low ? 2 : 4), GEM);
    if (!low) for (let i = 0; i < n; i++) { const a = f0 + i / n * TAU, q = r0 + 1.6; m.join(chaitya(fin, h * .16, 0, h * .1, h * .32, 0xf5d8a4, { n: 4, deep: -.5, proud: .7, s: GEM, k: 1, k2: 1.1 }), { x: cos(a) * q, y: y + .9, z: sin(a) * q, turn: PI / 2 - a }); }
  };
  roof(H + 1, r, 11.4, 6.4, GLASS, 3); m.lathe(0, H + 7, 0, [[11.4, 0, GOLD], [11.4, .7, GOLD], [10.6, .7, PEARL, .8], [10.6, 5.4, PEARL]], n * 2, GEM);
  for (let i = 0; i < n * 2; i++) { const a = (i + .5) / n / 2 * TAU, ap = 10.6 * cos(PI / n / 2); m.join(chaitya(fin, .95, .9, 2.6, 4.3, 0xf5dcae, { n: low ? 3 : 4, deep: -.05, proud: .25, s: GEM, k: 1.02, k2: 1.18, bead: false }), { x: cos(a) * ap, y: H + 7, z: sin(a) * ap, turn: PI / 2 - a }); }
  roof(H + 13, 9.6, 5.0, 4.4, 0xdfe6e4, 2); m.lathe(0, H + 17.4, 0, [[5.2, 0, GOLD], [5.4, .6, GOLD], [4.6, 1, GOLD]], 24, METAL).bloom(16, { y: H + 17.8, r0: 3.4, r1: 7.2, y0: 0, y1: 2.8, w: 1.4, cup: .3, out: .5, lo: 0xc4d6e2, hi: WHITE }).bloom(16, { y: H + 18, r0: 3.2, r1: 5.8, y0: 0, y1: 4, w: 1.2, cup: .3, out: .5, lo: 0xecd0c6, hi: WHITE }, .5);
  m.lathe(0, H + 18.4, 0, [[2, 0, 0xdbe6ee, 1.04], [4.2, 1.6, 0xdbe6ee, 1.07], [5.0, 4, 0xe4ecf1, 1.1], [4.5, 6.6, 0xecf1f3, 1.14], [2.8, 9, 0xf5f6f4, 1.2], [1, 10.8, WHITE, 1.26], [.001, 13, WHITE, 1.32]], 28, GEM);
  if (far) return m.done();
  // 顶棚里面：一朵倒垂的莲
  return m.bloom(16, { y: H + 1, r0: 2, r1: 9, y0: -1.4, y1: -.9, w: 1.9, cup: 0, out: .3, lo: 0xf3e0ba, hi: 0xf0d2c8, s: SOFT }).bloom(24, { y: H + .8, r0: 8, r1: 16, y0: -.6, y1: -.2, w: 2.1, cup: 0, out: .3, lo: WHITE, hi: 0xc6d8e3, s: SOFT }, .5).bead(0, H - 1.4, 0, 1, 0xfff4dc, GEM, 1.3, 14).done();
}
// 师子床座：七宝台上一朵大莲，坐得下十六由旬身（16.4 米）的弥勒；座空着。后面是背光
export function lionSeat(fin) {
  const m = new Form(fin), f = MANI.face, b = new Form(fin), point = (a) => Math.max(0, .28 - Math.abs(a)) * .5, ring = (R, k = 28) => Array.from({ length: k + 1 }, (_, i) => { const a = (i / k * 2 - 1) * PI * .72; return [sin(a) * R * .92, 9.6 + cos(a) * R + point(a) * R * .8]; });
  m.lathe(0, 0, 0, [[7, 0, LAPIS], [7, .5, LAPIS], [6.9, .5, GOLD], [6.9, .7, GOLD], [5.6, .7, PEARL], [5.6, 1.6, PEARL], [5.7, 1.6, GOLD], [5.7, 1.9, GOLD], [5.3, 2, PEARL, .86], [5.3, 3.0, PEARL], [5.9, 3.1, PEARL], [6.4, 3.4, GOLD], [6.4, 3.8, GOLD]], 24, GEM);
  turned(m, 0, .7, 0, 5.65, 6.75, .95, 28);
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; m.bead(cos(a) * 5.3, 2.5, sin(a) * 5.4, .46, SEVEN[i % 7], i % 7 < 2 ? METAL : GEM, 1.1, 8); }
  m.bloom(18, { y: 3.7, r0: 3.6, r1: 7.0, y0: 0, y1: 1.4, w: 1.3, out: .6, lo: 0xe9c0b8, hi: 0xfff3ec }).bloom(18, { y: 3.8, r0: 3.4, r1: 6.1, y0: 0, y1: 2.1, w: 1.2, out: .5, lo: 0xf0d6cc, hi: WHITE }, .5).lathe(0, 3.8, 0, [[5.0, 0, GOLD], [5.1, 1.5, 0xffe9bc], [4.8, 1.8, 0xfff4dc], [.001, 1.9, 0xfff8ea]], 28, GEM);
  b.frame(ring(.05), ring(3.0), -.15, .0, 0xf3e4c6, GEM).frame(ring(5.4), ring(5.8), -.2, .3, GOLD).frame(ring(3.4), ring(5.4), -.1, .05, 0xc6d8e3, GEM).frame(ring(3.0), ring(3.4), -.2, .3, GOLD); // 背光：一圈圈，边上是火焰一样的瓣
  { const q = ring(3.0), c = rgb(0xf3e4c6); b.tri([0, 9.6, 0], [...q[0], 0], [...q.at(-1), 0], c, c, c, GEM); }
  for (let i = 0; i <= 18; i++) { const a = (i / 9 - 1) * PI * .70, R = 5.8 + point(a) * 5, x = sin(a) * R * .92, y = 9.6 + cos(a) * R, w = .5, c = rgb(GOLD), e = rgb(0xfff0d8, 1.01); b.tri([x - cos(a) * w, y + sin(a) * w, .1], [x + cos(a) * w, y - sin(a) * w, .1], [x + sin(a) * 1.5, y + cos(a) * 1.7, 0], c, c, e, SOFT); }
  return m.join(b, { x: -cos(f) * 4.9, z: -sin(f) * 4.9, turn: PI / 2 - f }).done();
}

// 远处的宝宫（经「化作五百萬億寶宮」）：矮矮几圈垣、中间一座塔，真的三维，放在走得到、飞得到的范围外面
export function farPalace(fin) {
  const m = new Form(fin);
  // 一朵大莲托着三重宝宫，一重一个圆顶（设计）
  m.lathe(0, -14, 0, [[8, -22, ROSE, .84], [34, -8, 0xf3e6e0, .94], [50, 8, WHITE], [44, 14, WHITE]], 14, GEM).bloom(14, { y: -14, r0: 30, r1: 66, y0: -8, y1: 20, w: 15, cup: -.1, out: 5, lo: 0xe9d2cc, hi: WHITE, s: GEM + TINT, nu: 2, nv: 3 });
  for (const [y, r, h] of [[0, 36, 15], [23, 25, 14], [44, 15, 12]]) {
    m.lathe(0, y, 0, [[r + 3, 0, GOLD], [r, 1.2, PEARL, .8], [r, h, WHITE], [r + 4, h + .8, GOLD], [r + 3.4, h + 2.2, GOLD]], 14, GEM).lathe(0, y + h + 2, 0, [[r + 3.4, 0, WHITE, .8], [r * .92, 3.4, WHITE, .92], [r * .7, 8, WHITE]], 14, GEM + TINT);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = r * cos(PI / 14) + .5, w = r * .17; for (const [u0, u1, v0, v1] of [[1, 1, 1.5, h * .6], [1, .5, h * .6, h * .84]]) m.quad([cos(a) * q - sin(a) * w * u0, y + v0, sin(a) * q + cos(a) * w * u0], [cos(a) * q + sin(a) * w * u0, y + v0, sin(a) * q - cos(a) * w * u0], [cos(a) * q + sin(a) * w * u1, y + v1, sin(a) * q - cos(a) * w * u1], [cos(a) * q - sin(a) * w * u1, y + v1, sin(a) * q + cos(a) * w * u1], rgb(0xf5d8a4, 1.05), rgb(0xfdeecd, 1.15), GEM); }
  }
  m.lathe(0, 60, 0, [[9, -3, WHITE, .9], [11, 3, WHITE], [10.4, 8, WHITE], [6, 14, WHITE], [3, 15.5, WHITE], [3, 17.5, GOLD], [4, 18, GOLD]], 12, GEM + TINT); spire(m, 0, 77.5, 0, 3.6, 0, 6);
  return m.done();
}
