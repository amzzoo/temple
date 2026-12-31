// 静山寺 · 用场景自己那一种材质的高精度件（#783 第 14、15、17 件）：形体照 carve-kit.js 刻，颜色、宝石还是金、凹处多暗写成那个景原来的顶点格式。
// 不另做贴图、不另写材质：花纹、铸金、映天都是原来那一套便宜的（finish.js 的 finTone、castGold），换上时颜色本来就接得上。只有数字，放在 worker 里算。
import { Shape, clamp } from './carve-kit.js';

// ink：{ c 颜色, s 哪一种料（1 金银、.5 宝石、.62 刻莲的面）, lift 亮一点 }；龙宫的写 m: [金属, 亮面, 发光]，band: [起点, 高] 是浮雕贴图上的一条
export class Raw extends Shape {
  constructor(gem) { super(); this.gem_ = gem; this.raw = []; this.sort = []; this.open = []; this.trim = []; }
  v(p, n, u, v, ink, ao = 1, tint = 1) {
    const id = super.v(p, n, u, v, ink, ao, tint), k = tint * (ink.lift ?? 1); for (const q of ink.rgb) this.raw.push(q * k);
    const m = ink.m ?? (ink.k === 'gem' && this.gem_); // carve-kit.js 的 gem 自己写颜色，只告诉我们是宝石
    if (m) this.sort.push(...m); else this.sort.push(ink.s ?? (ink.k === 'gem' ? .5 : 1)); this.open.push(clamp(ao * this.dim));
    if (m) this.trim.push(...(ink.band ? [u * (ink.rep ?? 1), (ink.band[0] + ink.band[1] * (1 - v)) / 1024] : [0, -1])); return id;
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
