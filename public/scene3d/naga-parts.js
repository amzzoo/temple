// 静山寺 · 拼几何的 Mould，和龙宫的小件：栏楯、宝柱、龙、师子座、座、珊瑚、宝珠……都在程序里拼，不用下载。
// Mould、rail、stairPost、fbm… 别的地图（祇园、桑耶、须弥山的海门）也在用，改了要跑它们的测试。
// 龙宫的地形和阶在 naga-land.js，大殿 naga-hall.js，城 naga-city.js；依据和哪些是设计见 docs/sutra/places/naga.md。
import * as T from '../vendor/three.module.min.js';
import { createFinish } from './finish.js';

const C = { gold: 0xe8a03c, deepGold: 0xb87420, silver: 0xd5e0e8, lapis: 0x16459c, navy: 0x0b2358, night: 0x071538, aqua: 0x3fa6b0, jade: 0xb9d8c8, shell: 0xf3ead8, pearl: 0xfff2dc, coral: 0xd23a34, rose: 0xf0a0a0, crystal: 0xbfe6ee, agate: 0x8e2f3a };
// 金属、亮面、发光
const MAT = { gold: [1, 1, 0], deepGold: [1, 1, 0], silver: [.85, 1, 0], lapis: [0, 1, .06], navy: [0, 1, .04], night: [0, 1, .03], aqua: [0, .8, .08], jade: [0, .5, .02], shell: [0, .5, .02], pearl: [0, .8, .55], coral: [0, .5, .04], rose: [0, .4, .04], crystal: [0, 1, .3], agate: [0, .8, .03] };
const PI = Math.PI;

let seed = 1;
export const reseed = (n) => { seed = n; };
export const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
export const span = (a, b) => a + (b - a) * rnd();
export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), u = smooth(0, 1, x - a), v = smooth(0, 1, z - b); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; };
export const fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.1 + 7, z * 2.1) * .3 + noise(x * 4.3, z * 4.3 + 3) * .15;

// ---------- 拼几何：顶点颜色加 mat ----------
const tone = new T.Color(), up3 = [0, 1, 0], UP = [up3, up3, up3, up3];
const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-5;
let fin = createFinish({ lowPower: true }); // 倒角、圆滑、压暗（finish.js）；naga-scene.js 照这台机器换
export const useFinish = (f) => { fin = f; };
export class Mould { // soft：盒子倒角（大件才要）
  constructor(soft = false) { this.soft = soft; this.p = []; this.n = []; this.c = []; this.m = []; this.M = null; this.N = new T.Matrix3(); }
  at(matrix, fn) { this.M = matrix; this.N.getNormalMatrix(matrix); fn(this); this.M = null; return this; }
  ink(key, k = 1, glow) { // key：C 里的名字或颜色
    if (typeof key === 'string') { tone.setHex(C[key]); this.mat = MAT[key]; } else { tone.setHex(key); this.mat = [0, .2, 0]; }
    if (glow !== undefined) this.mat = [this.mat[0], this.mat[1], glow]; this.col = [tone.r * k, tone.g * k, tone.b * k]; return this;
  }
  feel(...mat) { this.mat = mat; return this; }
  v(a, n) { const q = new T.Vector3(...a), w = new T.Vector3(...n); if (this.M) { q.applyMatrix4(this.M); w.applyMatrix3(this.N); } w.normalize(); this.p.push(q.x, q.y, q.z); this.n.push(w.x, w.y, w.z); this.c.push(...this.col); this.m.push(...this.mat); }
  tri(a, b, c, n) { if (!n) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), k = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; n = [k, k, k]; } this.v(a, n[0]); this.v(b, n[1]); this.v(c, n[2]); return this; }
  quad(a, b, c, d, n) { if (!same(a, b)) this.tri(a, b, c, n && [n[0], n[1], n[2]]); if (!same(c, d)) this.tri(a, c, d, n && [n[0], n[2], n[3]]); return this; }
  box(x0, y0, z0, x1, y1, z1, under = true) {
    if (this.soft) { for (const q of fin.box(x0, y0, z0, x1, y1, z1, .045)) this.quad(...q); return this; }
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (under) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  // 旋转体：rows = [[半径, 高, 颜色?, 发光?], …]，由下往上；wave 让边起莲瓣
  lathe(x, z, rows, n = 16, wave = 0) {
    const at = (r, y, i) => { const a = PI * 2 * i / n, q = r * (1 + (i % 2 ? wave : -wave)); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; };
    for (let j = 1; j < rows.length; j++) {
      const [r0, y0] = rows[j - 1], [r1, y1, key, glow] = rows[j]; if (key !== undefined) this.ink(key, 1, glow); const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, N = (k) => { const a = PI * 2 * k / n; return [Math.cos(a) * nr, ny, Math.sin(a) * nr]; };
      for (let i = 0; i < n; i++) this.quad(at(r0, y0, i + 1), at(r0, y0, i), at(r1, y1, i), at(r1, y1, i + 1), [N(i + 1), N(i), N(i), N(i + 1)]);
    }
    return this;
  }
  ball(x, y, z, r, n = 8, sy = 1) {
    const h = Math.max(3, n >> 1), at = (i, j) => { const a = j / h * PI - PI / 2, b = i / n * PI * 2, w = [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; return [[x + w[0] * r, y + w[1] * r * sy, z + w[2] * r], w]; };
    for (let j = 0; j < h; j++) for (let i = 0; i < n; i++) { const [a, b, c, d] = [at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1)]; this.quad(a[0], b[0], c[0], d[0], [a[1], b[1], c[1], d[1]]); } return this;
  }
  tube(points, radii, n = 6, flat = 1) { // flat：截面压扁
    const up = new T.Vector3(0, 1, 0), side = new T.Vector3(1, 0, 0), R = points.map((p, i) => {
      const d = new T.Vector3().subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize(), u = new T.Vector3().crossVectors(d, Math.abs(d.y) > .92 ? side : up).normalize(), v = new T.Vector3().crossVectors(d, u), r = radii[i];
      return Array.from({ length: n + 1 }, (_, k) => { const a = k / n * PI * 2, w = [0, 1, 2].map((q) => u.getComponent(q) * Math.cos(a) + v.getComponent(q) * Math.sin(a) * flat); return [[p.x + w[0] * r, p.y + w[1] * r, p.z + w[2] * r], w]; });
    });
    for (let i = 1; i < R.length; i++) for (let k = 0; k < n; k++) { const [a, b, c, d] = [R[i - 1][k], R[i - 1][k + 1], R[i][k + 1], R[i][k]]; this.quad(a[0], b[0], c[0], d[0], [a[1], b[1], c[1], d[1]]); } return this;
  }
  // 屋顶：檐口外伸、坡面内凹、檐角高高翘起，筒瓦成垄
  roof({ ex, ez, tx, tz, y0, y1, lift = 1.4, pitch = .8, steps = 5, tile = 'navy' }) {
    const at = (s, u, v, up = 0) => { const hx = ex + (tx - ex) * v, hz = ez + (tz - ez) * v, k = Math.abs(u) ** 6 * (1 - v) ** 2, y = y0 + (y1 - y0) * v ** 1.5 + lift * k + up, o = 1 + .035 * k, [a, b] = [[u * hx * o, hz * o], [hx * o, -u * hz * o], [-u * hx * o, -hz * o], [-hx * o, u * hz * o]][s]; return [a, y, b]; };
    for (let s = 0; s < 4; s++) {
      const n = Math.max(4, Math.round(2 * (s % 2 ? ez : ex) / pitch));
      for (let i = 0; i < n; i++) {
        const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, um = (u0 + u1) / 2;
        for (let j = 0; j < steps; j++) { const v0 = j / steps, v1 = (j + 1) / steps; this.ink(tile, 1.1 + v0 * .5).quad(at(s, u0, v0), at(s, um, v0, .17), at(s, um, v1, .17), at(s, u0, v1)).quad(at(s, um, v0, .17), at(s, u1, v0), at(s, u1, v1), at(s, um, v1, .17)); }
        this.ink('gold').tri(at(s, u0, 0), at(s, u1, 0), at(s, um, 0, .2));
      }
      for (let i = 0; i < 16; i++) { const u0 = i / 8 - 1, u1 = (i + 1) / 8 - 1; this.ink('gold').quad(at(s, u0, 0, -.26), at(s, u1, 0, -.26), at(s, u1, 0, .03), at(s, u0, 0, .03)); this.ink('agate', .8).quad(at(s, u0, .5, -.5), at(s, u1, .5, -.5), at(s, u1, 0, -.26), at(s, u0, 0, -.26)); }
      const ridge = Array.from({ length: 7 }, (_, i) => new T.Vector3(...at(s, 1, i / 6, .16))), tip = ridge[0].clone().sub(ridge[1]).setY(0).normalize(); ridge.unshift(ridge[0].clone().addScaledVector(tip, .55).add(new T.Vector3(0, .5, 0))); this.ink('gold').tube(ridge, [.03, .15, .24, .21, .2, .19, .18, .18], 6);
    }
    const [a, b, c, d] = [0, 1, 2, 3].map((s) => at(s, 1, 1, .1)); return this.ink('gold').quad(a, b, c, d);
  }
  done() { const g = new T.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c], ['mat', this.m]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 3)); g.computeBoundingSphere(); return g; }
}
const V = (x, y, z) => new T.Vector3(x, y, z), place = (x, y, z, ry = 0) => new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
// 下载的构件只有颜色：看得出是金的就当金
export function dress(g) {
  const c = g.attributes.color, m = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) { const r = c.getX(i), a = Math.max(r, c.getY(i), c.getZ(i), .001), gold = r === a && c.getY(i) / a > .24 && c.getZ(i) / a < .3; m.set([gold ? 1 : 0, .4, .02], i * 3); }
  g.setAttribute('mat', new T.BufferAttribute(m, 3)); g.deleteAttribute('surface'); return g;
}

// 栏楯一间：望柱（顶上一颗宝珠）、横木、两排花。z 由 0 到 len，drop 是这一间降多少
export function rail(len, drop, low, H = 1) {
  const m = new Mould(), y = (z) => -drop * z / len;
  m.lathe(0, 0, [[.13, -.3], [.13, .12, 'gold'], [.1, .14, 'gold'], [.1, H, 'shell'], [.17, H + .05, 'gold'], [.17, H + .1, 'gold'], [.08, H + .14, 'gold']], low ? 4 : 6); m.ink('pearl').ball(0, H + .27, 0, .15, low ? 6 : 8);
  const bar = (a, b, w) => { const q = (x, h, z) => [x, h + y(z), z], z0 = .1, z1 = len - .1; m.ink('gold').quad(q(-w, b, z0), q(-w, b, z1), q(w, b, z1), q(w, b, z0)); for (const s of [-1, 1]) m.quad(q(s * w, a, z0), q(s * w, a, z1), q(s * w, b, z1), q(s * w, b, z0)); };
  bar(H - .14, H, .075); bar(H * .52, H * .58, .04); bar(.1, .2, .07);
  for (const [c, r, key] of [[H * .36, H * .15, 'coral'], [H * .70, H * .10, 'aqua']].slice(0, low ? 1 : 2)) for (const e of [.27, .5, .73]) { const z = len * e; m.ink(key); for (let i = 0; i < 4; i++) { const a = i * PI / 2, P = (q, d) => [0, c + y(z) + Math.sin(a + d) * q, z + Math.cos(a + d) * q * 1.2]; m.quad(P(.01, 0), P(r * .7, .55), P(r, 0), P(r * .7, -.55)); } }
  return m.done();
}
export function stairPost() { // 阶首的宝柱，托着明珠
  const m = new Mould(); m.lathe(0, 0, [[.42, -.4], [.42, .2, 'gold'], [.3, .35, 'navy'], [.36, .6, 'shell'], [.22, .75, 'gold'], [.2, 2, 'lapis'], [.25, 2.04, 'gold'], [.25, 2.14, 'gold'], [.19, 2.18, 'gold'], [.18, 3.5, 'lapis'], [.24, 3.56, 'gold'], [.18, 3.64, 'gold'], [.55, 4.05, 'jade'], [.3, 4.08, 'gold']], 12, .03); m.ink('pearl', 1, 1.9).ball(0, 4.42, 0, .37, 12);
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, P = (r, y, e = 0) => [Math.cos(a + e) * r, y, Math.sin(a + e) * r]; m.ink('gold').tri(P(.4, 4.1, -.3), P(.4, 4.1, .3), P(.46, 5)); } return m.done();
}

// ---------- 龙：盘在柱上 ----------
// 盘在柱上的龙。m 要是 naga-forms.js 的 Relief（鳍、鬣是薄片，用 thin）
export function dragon(m, r, y0, y1, turns, phase, low) {
  const n = low === 2 ? 34 : low ? 48 : 66, pts = [], rad = []; for (let i = 0; i <= n; i++) { const t = i / n, a = phase + t * turns * PI * 2, q = r + .1 + .07 * Math.sin(t * 21); pts.push(V(Math.cos(a) * q, y0 + (y1 - y0) * t + .16 * Math.sin(t * 17), Math.sin(a) * q)); rad.push(.045 + .15 * smooth(0, .3, t) - .05 * smooth(.86, 1, t)); }
  const end = pts.at(-1), out = V(end.x, 0, end.z).normalize(), off = (p) => V(p.x, 0, p.z).normalize(); for (const [o, h, w] of [[.26, .24, .15], [.52, .30, .145], [.74, .18, .15]]) { pts.push(end.clone().addScaledVector(out, o).add(V(0, h, 0))); rad.push(w); } // 颈往前伸
  m.ink('gold').tube(pts, rad, 7);
  for (let i = 3; i < n; i += 2) { const d = off(pts[i]), e = pts[i].clone().addScaledVector(d, rad[i] * .8), f = pts[i + 1].clone().addScaledVector(d, rad[i] * .8), g = pts[i].clone().lerp(pts[i + 1], 1.1).addScaledVector(d, rad[i] + .13).add(V(0, .08, 0)); m.ink('deepGold').thin(() => m.tri(e.toArray(), f.toArray(), g.toArray())); }
  for (const t of [.3, .62]) for (const s of [-1, 1]) { const p = pts[Math.round(t * n)], d = off(p), w = V(-d.z, 0, d.x), knee = p.clone().addScaledVector(d, .3).addScaledVector(w, s * .22).add(V(0, .12, 0)), foot = knee.clone().addScaledVector(w, s * .22).add(V(0, -.26, 0)); m.ink('gold').tube([p, knee, foot], [.10, .07, .05], 5); for (const e of [-.5, 0, .5]) m.tube([foot, foot.clone().addScaledVector(w, s * .16).addScaledVector(d, e * .22).add(V(0, -.08, 0))], [.035, .004], 4); }
  const head = pts.at(-1); m.at(place(head.x, head.y, head.z, Math.atan2(out.x, out.z)), () => { // 头：额、吻、颔、角、鬣、须
    m.ink('gold').tube([V(0, .03, -.16), V(0, .09, .02), V(0, .08, .18), V(0, .05, .34), V(0, .07, .5), V(0, .04, .57)], [.14, .205, .185, .12, .135, .05], 8, .82).tube([V(0, -.06, -.02), V(0, -.13, .2), V(0, -.13, .44), V(0, -.1, .5)], [.11, .09, .07, .02], 6, .6); m.ink('coral').tube([V(0, -.05, .1), V(0, -.06, .4)], [.05, .035], 5, .5);
    for (const s of [-1, 1]) {
      m.ink('pearl', 1, 1.6).ball(s * .125, .17, .17, .042, 6); m.ink('gold').tube([V(s * .15, .22, .23), V(s * .16, .25, .12), V(s * .13, .22, 0)], [.02, .045, .02], 5).tube([V(s * .09, .08, .52), V(s * .26, 0, .62), V(s * .36, -.2, .52), V(s * .46, -.24, .36)], [.018, .015, .011, .003], 4);
      m.ink('shell').tube([V(s * .08, .22, .02), V(s * .15, .42, -.14), V(s * .19, .52, -.36), V(s * .16, .66, -.46)], [.045, .035, .025, .005], 5).tube([V(s * .15, .42, -.14), V(s * .27, .53, -.12)], [.025, .004], 4); for (const z of [.36, .42, .48]) m.thin(() => m.tri([s * .1, 0, z], [s * .09, 0, z + .03], [s * .095, -.08, z + .015]));
      m.ink('aqua'); for (let i = 0; i < 6; i++) { const a = -.7 + i * .42; m.thin(() => m.tri([s * .13, .1 + Math.sin(a) * .1, -.02], [s * .15, .02 + Math.sin(a) * .12, -.1], [s * (.26 + .1 * Math.cos(a)), .1 + Math.sin(a) * .36, -.42])); }
    }
  });
}

// 师子座：众宝合成，四角有师子；上面叠天缯（silkLayers），后面一轮嵌宝珠的背光
// 师子座的颜色照高精度的那一件（throne-hero.js）远看的平均色，走近换上时看不出变色；红、青两样再往原色调回一些，不然远看发灰（#783）
export const DYE = { step: 0xa78254, edge: 0xc68c3b, waist: 0x565272, rim: 0xc58c40, back: 0x7c2c2a, lip: 0xc08147, red: 0x975a3c, seat: 0xaf7546, up1: 0x3c4676, up2: 0xa87848, down1: 0xa63c32, down2: 0xb85a3c, lion: 0xe09e48, mane: 0xb07833, heart: 0xb58441, petal: 0xf5b130, core: 0xd7825b, ring: 0xc3813b, band: 0x52628a, flame: 0xa85430, arm: 0xc39956, silks: 0xe8a8a0 };
export function throne() {
  const m = new Mould(true), hw = 3, hd = 2.6, dye = (name, key, k = 1, g) => { m.ink(key, 1, g); tone.setHex(DYE[name]); m.col = [tone.r * k, tone.g * k, tone.b * k]; return m; }, tier = (w, d, y0, y1, name, key) => dye(name, key).box(-w, y0, -d, w, y1, d, false);
  tier(hw, hd, 0, .22, 'step', 'navy'); tier(hw - .06, hd - .06, .22, .32, 'edge', 'gold'); tier(hw - .35, hd - .35, .32, .62, 'waist', 'lapis'); tier(hw - .2, hd - .2, .62, .74, 'rim', 'gold'); tier(hw - .75, hd - .7, .74, 1.6, 'back', 'navy'); tier(hw - .5, hd - .45, 1.6, 1.72, 'lip', 'gold'); tier(hw - .35, hd - .3, 1.72, 1.86, 'red', 'coral'); tier(hw - .3, hd - .25, 1.86, 1.96, 'seat', 'gold');
  for (const s of [-1, 1]) {
    for (const [n, L, side] of [[9, hw - .5, 0], [8, hd - .45, 1]]) for (let i = 0; i < n; i++) { const u = ((i + .5) / n * 2 - 1) * L, o = (side ? hw : hd) - .4, P = (d, y, e) => (side ? [s * (o + e), y, u + d] : [u + d, y, s * (o + e)]); dye(i % 2 ? 'up1' : 'up2', 'aqua', 1, .05).quad(P(-.2, .78, -.3), P(0, .74, -.24), P(.2, .78, -.3), P(0, 1.14, -.12)); dye(i % 2 ? 'down1' : 'down2', 'aqua', 1, .05).quad(P(-.2, 1.56, -.3), P(0, 1.6, -.24), P(.2, 1.56, -.3), P(0, 1.22, -.14)); }
    for (const f of [-1, 1]) m.at(place(s * (hw - .5), .74, f * (hd - .6), f > 0 ? 0 : PI), () => lion(m, s, dye));
  }
  const cy = 4.05, z = -hd + .75, P = (t, r, dz = 0) => [Math.cos(t) * r, cy + Math.sin(t) * r * 1.12, z + dz], disc = (r0, r1, dz, name, key, g) => { dye(name, key, 1, g); for (let i = 0; i < 40; i++) { const a = i / 20 * PI, b = (i + 1) / 20 * PI; if (r0) m.quad(P(a, r0, dz), P(a, r1, dz), P(b, r1, dz), P(b, r0, dz)); else m.tri([0, cy, z + dz], P(a, r1, dz), P(b, r1, dz)); } };
  disc(0, 1.2, .03, 'heart', 'agate', .12); for (const [n, r0, r1, name, key, g, dz] of [[16, .3, 1.16, 'petal', 'gold', 0, .05], [8, .1, .62, 'core', 'pearl', .2, .07]]) for (let i = 0; i < n; i++) { const a = i / n * PI * 2, w = PI / n * .8; dye(name, key, 1, g).quad(P(a, r0, dz), P(a - w, r0 + (r1 - r0) * .55, dz), P(a, r1, dz + .02), P(a + w, r0 + (r1 - r0) * .55, dz)); } disc(1.2, 1.3, .05, 'ring', 'gold'); disc(1.3, 1.62, .03, 'band', 'lapis', .1); disc(1.62, 1.72, .05, 'ring', 'gold'); disc(0, 1.72, -.04, 'ring', 'gold');
  for (let i = 0; i < 20; i++) { const a = i / 10 * PI, [x, y] = P(a, 1.46); if (Math.sin(a) > -.86) m.ink(['pearl', 'coral', 'crystal', 'aqua'][i % 4], 1, .6).ball(x, y, z + .07, .075, 6); }
  for (let i = 0; i < 28; i++) { const a = i / 14 * PI; if (Math.sin(a) > -.8) dye('flame', 'gold').quad(P(a - .1, 1.68), P(a + .06, 1.9), P(a + .1, 2.2), P(a + .12, 1.68)); }
  dye('arm', 'gold').box(-.35, 1.9, z - .12, .35, 2.6, z + .02); for (const s of [-1, 1]) { dye('arm', 'gold').tube([V(s * 1.9, 1.95, z), V(s * 1.95, 2.6, z), V(s * 1.6, 3.1, z)], [.09, .08, .05], 6).box(s * 1.85 - .1, 1.96, z, s * 1.85 + .1, 2.42, hd - .5); m.ink('pearl', 1, .8).ball(s * 1.85, 2.55, hd - .55, .13, 8); }
  return m.done();
}
function lion(m, s, dye) { // 蹲着的师子，朝前（+z）
  dye('lion', 'gold').tube([V(0, .16, -.22), V(0, .3, -.12), V(0, .46, .02), V(0, .6, .1)], [.15, .19, .18, .13], 8); dye('mane', 'deepGold').ball(0, .64, .1, .21, 8, 1.05); dye('lion', 'gold').ball(0, .66, .2, .145, 8).tube([V(0, .62, .26), V(0, .61, .38)], [.085, .065], 6);
  for (const e of [-1, 1]) { dye('lion', 'gold').tube([V(e * .1, .42, .12), V(e * .12, .2, .2), V(e * .12, .02, .22)], [.06, .05, .055], 6).ball(e * .16, .12, -.1, .13, 6); m.ink('pearl', 1, .8).ball(e * .06, .71, .32, .022, 4); dye('mane', 'deepGold').tri([e * .08, .8, .14], [e * .17, .76, .14], [e * .15, .9, .1]); }
  dye('mane', 'deepGold').tube([V(0, .16, -.34), V(s * .1, .4, -.42), V(0, .6, -.36)], [.03, .05, .1], 5);
}
// 菩萨、比丘的座：里排低、外排高，一座一色；朝 +x（中道）。一排五座
export function seatRow(high, low) {
  const m = new Mould(), hd = 5.8, y = high ? .62 : .26, hue = high ? ['coral', 'aqua', 'lapis', 'jade', 'agate'] : ['aqua', 'rose', 'jade', 'coral', 'lapis'], n = low ? 7 : 11, b = low ? 5 : 9; m.ink('navy', 1.3).box(-1.38, 0, -hd, 1.38, y - .06, hd, false); m.ink('gold').box(-1.4, y - .06, -hd, 1.4, y, hd, false);
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 2.3, q = Array.from({ length: b + 1 }, (_, k) => { const t = k / b * PI; return [-1.17, y + .62 + Math.sin(t) * .56 * 1.7, z + Math.cos(t) * .56]; }); m.lathe(-.35, z, [[.8, y], [.8, y + .1, 'gold'], [.58, y + .2, 'navy'], [.74, y + .4, 'gold'], [.92, y + .5, 'shell'], [.72, y + .64, hue[i]], [.001, y + .68, hue[i]]], n, .02);
    m.ink('gold').tube([V(-1.17, y, z + .5), ...q.map((p) => V(...p)), V(-1.17, y, z - .5)], Array(b + 3).fill(.055), 4); m.ink('navy', 1.6); for (let k = 1; k < b; k++) m.tri(q[0], q[k], q[k + 1]); m.ink(['aqua', 'gold', 'coral', 'crystal', 'gold'][i], .9); for (let k = 0; k < 7; k++) { const t = k / 6 * PI, C = [-1.14, y + .86, z], D = (r, e) => [-1.14, y + .86 + Math.sin(t + e) * r * 1.35, z + Math.cos(t + e) * r]; m.quad(C, D(.22, -.2), D(.4, 0), D(.22, .2)); }
  }
  return m.done();
}

export function lamp(n = 10) { const m = new Mould(); m.lathe(0, 0, [[.44, 0], [.44, .14, 'gold'], [.26, .3, 'navy'], [.14, .5, 'gold'], [.11, 2.2, 'lapis'], [.2, 2.3, 'gold'], [.12, 2.4, 'gold'], [.5, 2.75, 'jade'], [.3, 2.76, 'gold']], n, .03); m.ink('pearl', 1, 1.9).ball(0, 3.08, 0, .34, n); return m.done(); }
export function pearlChain() { const m = new Mould(); for (const [sag, r, n] of [[1.4, .13, 34], [2.5, .09, 40]]) for (let i = 1; i < n; i++) { const t = i / n * 2 - 1; m.ink(i % 4 ? 'pearl' : 'gold', 1, i % 4 ? 1.2 : 0).ball(t * 9.9, 8.3 - sag * (1 - t * t), 0, i % 4 ? r : r * 1.3, 6); } return m.done(); }

// ---------- 珊瑚、宝珠、海草、礁石、树 ----------
function coralTree(fan, deep = 2, r0 = .085, len0 = deep > 2 ? .42 : .52) {
  const m = new Mould();
  const grow = (p, d, len, r, k) => {
    const mid = p.clone().addScaledVector(d, len * .5).add(V(span(-.1, .1) * len, 0, span(-.1, .1) * len)), end = p.clone().addScaledVector(d, len).add(V(span(-.12, .12) * len, len * .06, span(-.12, .12) * len)); m.ink(0xffffff, 1.28 - .62 * k / deep).feel(0, .35, k ? .05 : .12); if (k > 1) m.tube([p, mid, end], [r, r * .82, r * .66], 6); else m.tube([p, end], [r, r * (k ? .62 : .3)], k ? 4 : 3); // 越往枝梢越浅
    if (!k) return; const turn = rnd() * 6, c = !fan && k > 1 ? 3 : 2; for (let i = 0; i < c; i++) { const a = turn + i / c * PI * 2, e = V(Math.cos(a) * .72, .75, Math.sin(a) * (fan ? .1 : .72)).add(d.clone().multiplyScalar(.5)).normalize(); grow(i ? mid.clone().lerp(end, rnd()) : end, e, len * span(.62, .84), r * .66, k - 1); }
  };
  for (let i = 0; i < (fan ? 2 : 3); i++) { const a = i * 2.1 + rnd(); grow(V(Math.cos(a) * .07, -.1, Math.sin(a) * .07), V(Math.cos(a) * .42, 1, Math.sin(a) * (fan ? .06 : .42)).normalize(), len0, r0, deep); } return m.done();
}
function tubeCoral() { const m = new Mould(); m.ink(0xffffff).feel(0, .2, .04); for (let i = 0; i < 6; i++) { const a = i * 2.4, r = .15 * Math.sqrt(i), h = span(.4, 1); m.lathe(Math.cos(a) * r, Math.sin(a) * r, [[.06, -.1], [.075, h * .6], [.12, h], [.06, h - .03]], 5); } return m.done(); }
export const corals = () => [coralTree(false), coralTree(true, 3), tubeCoral(), coralTree(false, 3)];
export const coralGreat = () => coralTree(false, 4, .074, .36); // 珊瑚园中间的一座
export function clam() { // 开口的大贝，里面托着宝珠
  const m = new Mould(), n = 22, P = (up, i, t) => { const a = PI * (.04 + .92 * i / n), r = t * (1 + (i % 2 ? .05 : -.05) * t), x = Math.cos(a) * r, z = Math.sin(a) * r, h = .42 * Math.sin(t * PI * .5) * (1 - .35 * t) * (i % 2 ? 1 : .86); return up ? [x, .16 + z * .86 + h * .1, -.35 + h * -.75 + z * .34] : [x, .06 + t * t * .3 + (i % 2 ? .03 : 0), -.35 + z]; };
  for (const up of [0, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) m.ink(up ? 'shell' : 'jade', .72 + .075 * j - (i % 2) * .1).quad(P(up, i, j / 4), P(up, i + 1, j / 4), P(up, i + 1, (j + 1) / 4), P(up, i, (j + 1) / 4)); m.ink('pearl', 1, 1.5).ball(0, .42, .1, .27, 12); return m.done();
}
export function kelp() { const m = new Mould(), n = 7; for (let b = 0; b < 3; b++) { const a = b * 2.1, H = [5.6, 4.3, 3.3][b], at = (i, s) => { const t = i / n, w = (.155 * Math.sin(PI * Math.min(1, t * .9 + .1)) + .015) * s, y = t * H, o = .1 + t * .3 + .22 * Math.sin(t * 5 + b); return [Math.cos(a) * o + Math.sin(a + y * .8) * w, y, Math.sin(a) * o + Math.cos(a + y * .8) * w]; }; for (let i = 0; i < n; i++) m.ink(0xffffff, .62 + .75 * i / n).feel(0, .1, .16).quad(at(i, -1), at(i, 1), at(i + 1, 1), at(i + 1, -1)); } return m.done(); }
export function seagrass() { // 一丛矮的海草：一根一根向外弯，叶尖浅
  const m = new Mould(); for (let b = 0; b < 6; b++) { const a = b * 2.4, r = .05 + .035 * b, H = .62 + .38 * ((b * 5) % 6) / 5, x = Math.cos(a), z = Math.sin(a), at = (t, s) => { const o = r + t * t * .30, w = .030 * (1 - t * .75) * s; return [x * o - z * w, t * H, z * o + x * w]; }; for (let i = 0; i < 2; i++) { m.ink(0xffffff, .55 + .45 * i).feel(0, .1, .1).quad(at(i * .4, -1), at(i * .4, 1), at(i * .4 + .4, 1), at(i * .4 + .4, -1)); } m.ink(0xffffff, 1.35).tri(at(.8, -1), at(.8, 1), at(1, 0)); } return m.done();
}
export function rock() { const p = new T.IcosahedronGeometry(1, 1).attributes.position, m = new Mould(), q = []; m.ink(0xffffff).feel(0, .06, 0); for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); q.push(v.multiplyScalar(.68 + .6 * fbm(v.x * 1.5 + 9 + v.y, v.z * 1.5 + 4 - v.y)).toArray()); } for (let i = 0; i < q.length; i += 3) m.tri(q[i], q[i + 1], q[i + 2]); return m.done(); }
export function tree() { // 思夷华树「意乐」：树形、花色是设计
  const m = new Mould(), tips = []; m.ink(0x6a4a34);
  const grow = (p, d, len, r, k) => { const mid = p.clone().addScaledVector(d, len * .5).add(V(span(-.1, .1), span(0, .08), span(-.1, .1)).multiplyScalar(len)), end = p.clone().addScaledVector(d, len); m.tube([p, mid, end], [r, r * .8, r * .62], k > 2 ? 9 : 5); if (k < 2) tips.push(end); if (!k) return; for (let i = 0, a = rnd() * 6; i < 3; i++) { const b = a + i * 2.1, e = V(Math.cos(b) * .85, .38, Math.sin(b) * .85).add(d.clone().multiplyScalar(.62)).normalize(); grow(end, e, len * span(.62, .8), r * .6, k - 1); } };
  grow(V(0, -.5, 0), V(.08, 1, -.05).normalize(), 3.4, .5, 4); return { wood: m.done(), tips };
}
export function tuft() { // 一簇花
  const m = new Mould(); for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1 - (i + .5) / 6, r = Math.sqrt(1 - y * y), c = V(Math.cos(a) * r, y * .75, Math.sin(a) * r), u = V(-Math.sin(a), 0, Math.cos(a)), w = V(0, 0, 0).crossVectors(c, u).normalize(), n = c.clone().normalize().toArray(), P = (b, q) => c.clone().multiplyScalar(.62 + .12 * q).addScaledVector(u, Math.cos(b) * q).addScaledVector(w, Math.sin(b) * q).toArray(); m.ink(0xffffff, .85 + .15 * y).feel(0, .1, .06); for (let k = 0; k < 5; k++) { const b = k / 5 * PI * 2; m.quad(P(0, 0), P(b - .5, .3), P(b, .46), P(b + .5, .3), [n, n, n, n]); } } return m.done();
}
