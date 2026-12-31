// 静山寺 · 用场景自己那一种材质的高精度件（#783 第 14、15、17 件）：形体照 carve-kit.js 刻，颜色、宝石还是金、凹处多暗写成那个景原来的顶点格式。
// 不另做贴图、不另写材质：花纹、铸金、映天都是原来那一套便宜的（finish.js 的 finTone、castGold），换上时颜色本来就接得上。只有数字，放在 worker 里算。
import { Shape, clamp, mix, smooth } from './carve-kit.js';

// 最外面一格收成窄边：u 从 -1 到 1，边从 edge 开始，一格宽 d
export const hem = (u, edge, d) => (Math.abs(u) > 1 - d / 2 ? Math.sign(u) : u / (1 - d) * edge);
// ink：{ c 颜色, s 哪一种料（1 金银、.5 宝石、.62 刻莲的面）, lift 亮一点 }；龙宫的写 m: [金属, 亮面, 发光]，band: [起点, 高] 是浮雕贴图上的一条
export class Raw extends Shape {
  constructor(gem, tone = 1) { super(); this.gem_ = gem; this.tone = tone; this.who = []; this.base = null; // tone：整件的颜色乘多少，和原来的平均色对上（hero-tone.mjs 量）
    this.raw = []; this.sort = []; this.open = []; this.trim = []; }
  v(p, n, u, v, ink, ao = 1, tint = 1) {
    const id = super.v(p, n, u, v, ink, ao, tint), k = tint * (ink.lift ?? 1) * this.tone; this.who.push(ink); for (const q of ink.rgb) this.raw.push(q * k);
    const m = ink.m ?? (ink.k === 'gem' && this.gem_); // carve-kit.js 的 gem 自己写颜色，只告诉我们是宝石
    if (m) this.sort.push(...m); else this.sort.push(ink.s ?? (ink.k === 'gem' ? .5 : 1)); this.open.push(clamp(ao * this.dim));
    if (m) this.trim.push(...(ink.band ? [u * (ink.rep ?? 1), (ink.band[0] + ink.band[1] * (1 - v)) / 1024] : [0, -1])); return id;
  }
  // 一片上有两种料（莲瓣的金边）：界线要利落。金和玉在一个三角形里渐变，中间会出现一道棕色
  sheet(nu, nv, f, o = {}) { const was = this.base; this.base = o.ink; super.sheet(nu, nv, f, o); this.base = was; return this; }
  tri(a, b, c) {
    const w = this.who, id = [a, b, c]; if (!this.base || w[a] === w[b] && w[b] === w[c]) return super.tri(a, b, c);
    const from = id.find((i) => w[i] !== this.base), ink = w[from]; return super.tri(...id.map((i) => (w[i] === ink ? i : this.#twin(i, from))));
  }
  #twin(i, from) { // 同一个点，换成另一种料
    for (const [list, n, src] of [[this.p, 3, i], [this.n, 3, i], [this.t, 2, i], [this.c, 3, from], [this.k, 4, i], [this.raw, 3, from]]) list.push(...list.slice(src * n, src * n + n));
    const n = this.sort.length / this.who.length; this.sort.push(...this.sort.slice(from * n, from * n + n)); if (this.trim.length) this.trim.push(...this.trim.slice(from * 2, from * 2 + 2)); this.open.push(this.open[i]); this.who.push(this.who[from]); return this.who.length - 1;
  }
  // 同 carve-kit.js 的 petal，边上一道窄窄的金（rim）
  petal({ w, L, curl = 0, cup = .2, belly = .1, ink, rim = null, nu = 4, nv = 6, ao = .45, edge = .86 }) {
    const wide = (v) => w * Math.abs(Math.sin(Math.PI * clamp(.24 + .76 * v ** 1.12))) ** .88 * (v >= 1 ? 0 : 1), side = rim && nu >= 4;
    return this.sheet(nu, nv, (a, t) => { const u = side ? hem(a * 2 - 1, edge, 2 / nu) : a * 2 - 1, v = rim ? t >= 1 ? 1 : t / (1 - 1 / nv) * .84 : t, x = wide(v) * u; return { p: [x, L * v, belly * Math.sin(Math.PI * Math.min(1, v * 1.08)) + curl * v ** 3.2 - cup * w * u * u * (1 - .5 * v)], ao: mix(ao, 1, smooth(0, .5, v)), ink: rim && (t >= 1 || side && Math.abs(u) > edge + .01) ? rim : ink }; }, { ink, flip: true });
  }
  // step：凹处的暗藏在 shine 里，一档多大（finish.js 的 pack：夜摩天 2，兜率天 4）；不写就乘进颜色（龙宫）
  bare(step = 0, shade = .8) {
    const { position, normal, index } = this.done(), n = this.open.length, color = new Float32Array(this.raw), out = { position, normal, index, color };
    if (step) { out.shine = new Float32Array(this.sort); for (let i = 0; i < n; i++) out.shine[i] += step * Math.round(127 * shade * Math.min(1, (1 - this.open[i]) * 1.25)); return out; }
    for (let i = 0; i < n; i++) { const k = 1 - .66 * (1 - this.open[i]); for (let j = 0; j < 3; j++) color[i * 3 + j] *= k; } out.mat = new Float32Array(this.sort); out.uv = new Float32Array(this.trim); return out;
  }
}
// 圆柱上的架子：a 角度、r 离中心、y 高。face：x 顺着绕、y 往上、z 朝外（莲瓣、小阁）；stud：y 朝外（嵌的宝）
export const face = (a, r, y, k = 1, lean = 0) => { const c = Math.cos(a), s = Math.sin(a), q = Math.cos(lean) * k, w = Math.sin(lean) * k; return { o: [c * r, y, s * r], x: [s * k, 0, -c * k], y: [c * w, q, s * w], z: [c * q, -w, s * q] }; };
export const stud = (a, r, y, k = 1) => { const c = Math.cos(a), s = Math.sin(a); return { o: [c * r, y, s * r], x: [s * k, 0, -c * k], y: [c * k, 0, s * k], z: [0, -k, 0] }; };
