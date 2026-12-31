// 静山寺 · 桑耶寺的院子：圆墙和四门、四大洲八小洲、日月殿、四座塔、石碑、石料堆、柳树。
// 位置只从 shared/samye.js 读；塔的形照现在的样子（后世重修），见 docs/sutra/places/samye.md。
import { GATE, WALL } from '../shared/samye.js';
import { rnd, span } from './naga-parts.js';
import { PI, Form, Yard, circle, cloud, outline, rect } from './samye-kit.js';
import './samye-hall.js';

const FACE = { white: 0xf3ebdb, red: 0x9d4030, black: 0x35302e, green: 0x4f7d64 };

// 圆墙：四段，中间是四座门；两面都是抹灰的石墙，石板压顶
Yard.prototype.rampart = function () {
  const gap = 4.2 / WALL.r, n = this.low ? 14 : 26, half = WALL.t / 2, h = WALL.h;
  for (let q = 0; q < 4; q++) for (const s of [-1, 1]) {
    const a = q * PI / 2 + gap, b = (q + 1) * PI / 2 - gap, r = WALL.r + s * half, ring = Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [Math.cos(t) * r, Math.sin(t) * r, Math.cos(t) * s, Math.sin(t) * s, (b - a) * r * i / n + q * 31]; });
    this.lime.ink('lime', .97); this.skirt(this.lime, ring, [[-.08, 0, .62], [0, .35, .85], [.05, 1.3, 1], [.12, h - .5, 1], [.14, h - .06, .7]]); this.wood.ink('deepRed', .85); this.skirt(this.wood, ring, [[.12, h - .3], [.06, h - .28], [.06, h - .08], [.1, h - .08]]);
    this.stone.ink('slate'); this.skirt(this.stone, ring, [[.14, h - .1, .5], [-.16, h - .06, .7], [-.18, h + .02, 1], [half - .3, h + .2, 1.05], [half, h + .22, 1]]);
  }
  return this;
};
// 门楼：朝 +z 是外面；open 只有东门
Yard.prototype.gate = function (open) {
  const { hd, hw, half, h } = GATE, y = h - 1.5, L = this.lime, W = this.wood, S = this.stone, mid = (hw + half) / 2, r = (hw - half) / 2;
  for (const s of [-1, 1]) { this.wall(outline(rect(r, hd, s * mid), .22), 0, y, .12); S.ink('stone'); this.skirt(S, outline([[s * (half + .02), -hd - .12], [s * (hw + .14), -hd - .12], [s * (hw + .14), hd + .12], [s * (half + .02), hd + .12]], .2), [[0, 0, .6], [.03, .5, 1], [.2, .56, 1]]); }
  L.ink('lime').box(-half - .2, 4, -hd + .13, half + .2, y + .02, hd - .13, .02, true); W.ink('oldWood', .8).box(-half, 3.86, -hd + .3, half, 4, hd - .3, 0, true); for (let i = 0; i < 6; i++) W.ink('wood').box(-half - .1, 3.68, -hd + .5 + i * .84, half + .1, 3.88, -hd + .68 + i * .84, 0, true);
  this.eave(outline(rect(hw, hd), .15), .1, y, 1.05); for (const s of [0, PI]) this.at(0, 0, 0, s, () => { this.at(0, 0, hd - .02, 0, () => this.doorway(half * 2, 3.2, { out: .26 })); for (const u of [-1, 1]) this.window(u * (mid + .62), 2.1, hd - .06, .55, .95, { lean: .02 }); });
  for (const s of [-1, 1]) if (open) this.leaf(s * (half - .08), .05, -.6, half - .1, 3.1, PI / 2, 1); else this.leaf(s * half / 2, .05, 0, half - .02, 3.6, 0, s); // 开着的门扇贴在门洞两边
  return this;
};

// 一座平顶的殿：corners 是平面的外形，key 是墙色；门朝 +z
Yard.prototype.temple = function (corners, { h = 4.3, key = 'lime', door = 1.7, front = null, lantern = 0, windows = [], taper = .24, band = 1.15 } = {}) {
  const ring = outline(corners, .2), S = this.stone; S.ink('stone'); this.skirt(S, outline(corners.map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x * (1 + .3 / l), z * (1 + .3 / l)]; }), .2), [[0, 0, .6], [.04, .34, 1], [.4, .38, 1]]); this.wall(ring, .3, h, taper, key); this.eave(ring, taper, h, band);
  const z = front ?? Math.max(...corners.map((p) => p[1])); this.at(0, 0, z - .05, 0, () => { this.doorway(door, 2.5, { y: .3, closed: true, rich: false, out: .2 }); S.ink('paleStone').box(-door / 2 - .5, 0, 0, door / 2 + .5, .28, .75, .03).box(-door / 2 - .7, 0, 0, door / 2 + .7, .14, 1.15, .03); });
  for (const [x, at, ry, w = .8] of windows) this.at(x, 0, at, ry, () => this.window(0, 1.75, -taper * .37, w, 1.15, { lean: taper / h, style: 1 }));
  if (lantern) { const top = outline(rect(lantern, lantern), .15); this.wall(top, h + .2, h + 2.5, .1, 'red'); this.eave(top, .1, h + 2.5, .7); for (let s = 0; s < 4; s++) this.at(0, 0, 0, s * PI / 2, () => this.window(0, h + 1.35, lantern - .05, Math.min(1.3, lantern * .7), .8, { style: 1, lean: .04, hood: false })); }
  return this;
};
const TINT = { east: 'lime', south: 'blue', west: 'red', north: 'ochre' };
export const facing = (p) => Math.atan2(-p.x, -p.z); // 门朝大殿
// 四大洲的平面：半月、肩胛骨、圆、方（《王统记》）
Yard.prototype.land = function (p) {
  const r = p.r, key = TINT[p.key], lantern = 1.7, low = this.low;
  if (p.key === 'east') {
    const m = low ? 10 : 18, arc = Array.from({ length: m }, (_, i) => { const t = PI + PI * i / (m - 1); return [Math.cos(t) * r, Math.sin(t) * r + 2.6]; }), back = [-1.9, -1, 0, 1, 1.9].map((a) => { const t = PI * 1.5 + a * .62; return [Math.cos(t) * r, Math.sin(t) * r + 2.6, Math.atan2(Math.cos(t), Math.sin(t))]; });
    return this.temple(arc, { key, front: 2.6, lantern, windows: [[-3.9, 2.6, 0], [3.9, 2.6, 0], ...back] });
  }
  if (p.key === 'south') {
    const side = [-1, 1].flatMap((s) => [.3, .7].map((t) => [s * (3.1 + 2.9 * t), 5 - 8.2 * t, s * Math.atan2(8.2, 2.9)])); // 斜着的两面
    return this.temple([[-3.1, 5], [3.1, 5], [6, -3.2], [4.6, -4.6], [-4.6, -4.6], [-6, -3.2]], { key, front: 5, lantern, windows: [...[-2.6, 0, 2.6].map((x) => [x, -4.6, PI]), ...side] });
  }
  if (p.key === 'west') return this.temple(circle(r, low ? 18 : 32), { key, front: r - .12, lantern, windows: [-2.4, -1.6, -.8, .8, 1.6, 2.4, PI].map((a) => [Math.sin(a) * r, Math.cos(a) * r, a]) });
  const q = 5.4; return this.temple(rect(q, q), { key, lantern, windows: [[-3.4, q, 0], [3.4, q, 0], ...[1, 2, 3].flatMap((s) => [-3, 0, 3].map((u) => { const a = s * PI / 2; return [Math.cos(a) * u + Math.sin(a) * q, -Math.sin(a) * u + Math.cos(a) * q, a]; }))] });
};
Yard.prototype.isle = function (p) { const r = p.r - .1, d = r * .86; return this.temple(rect(r, d), { h: 3.4, key: TINT[p.of], door: 1.3, band: .9, taper: .18, windows: [[-2.2, d, 0, .65], [2.2, d, 0, .65], [r, 0, PI / 2, .65], [-r, 0, -PI / 2, .65], [-1.4, -d, PI, .65], [1.4, -d, PI, .65]] }); };
Yard.prototype.orb = function (p) { const r = p.r; return this.temple(circle(r, this.low ? 14 : 26), { h: 4.6, key: p.key === 'sun' ? 'ochre' : 'lime', door: 1.4, front: r - .08, band: 1, windows: [-1.9, -1.1, 1.1, 1.9, PI].map((a) => [Math.sin(a) * r, Math.cos(a) * r, a, .7]), lantern: 1.25 }); };

// ---- 四座塔（形照现状；都是 1959 年以后毁了、1980 年代起重建的）----
Yard.prototype.tiers = function (key, list, notch = 0) { // 一层层收进去的方台；notch：四角折进去多少
  let y = 0; const L = this.lime, t = notch; for (const [r, h, k = 1] of list) {
    const c = t ? [[-r, -r + t], [-r + t, -r + t], [-r + t, -r], [r - t, -r], [r - t, -r + t], [r, -r + t], [r, r - t], [r - t, r - t], [r - t, r], [-r + t, r], [-r + t, r - t], [-r, r - t]] : rect(r, r), ring = outline(c, .08, 2);
    L.ink(key, k); this.skirt(L, ring, [[0, y, .68], [.03, y + h * .4, .95], [.03, y + h - .22, 1], [-.07, y + h - .18, 1], [-.07, y + h - .04, 1.03], [.02, y + h, 1.05]]); this.lid(L, ring, .02, y + h); y += h;
  } return y;
};
Yard.prototype.rings = function (y, r0, r1, n, h, key = 'copper') { // 相轮
  const M = this.metal, m = this.low ? 10 : key === 'gilt' ? 14 : 18, k = h / n; M.ink(key, .7).lathe(0, 0, [[.07, y - .2], [.07, y]], 6); /* 刹柱露在两段相轮中间的一截：没有它上一段是悬着的 */ for (let i = 0; i < n; i++) { const r = r0 + (r1 - r0) * i / Math.max(1, n - 1), a = y + h * i / n; M.ink(key, .85 + .2 * (i % 2)).lathe(0, 0, this.low ? [[r * .72, a], [r, a + k * .3], [r, a + k * .7], [r * .72, a + k]] : [[r * .7, a], [r * .72, a + k * .18], [r, a + k * .3], [r * 1.02, a + k * .5], [r, a + k * .72], [r * .7, a + k]], m); } return y + h;
};
Yard.prototype.crown = function (y, k = 1) { this.metal.ink('copper').lathe(0, 0, [[.16, 0], [.95, .06], [1.02, .14], [.9, .2], [.3, .3], [.14, .42], [.3, .58], [.36, .76], [.2, .98], [.05, 1.2], [.01, 1.5]].map(([r, h]) => [r * k, y + h * k]), this.low ? 10 : 20); return this; };
Yard.prototype.sunMoon = function (y, r) { // 刹顶：一弯月托着日轮，薄薄一片，朝东南（来人的一面）
  const M = this.metal.ink('gilt', .5), n = this.low ? 8 : 14, t = .11; return this.at(0, y, 0, PI / 4, () => {
    const slab = (pts, mid) => pts.forEach((a, i) => { if (!i) return; const b = pts[i - 1]; for (const s of [-1, 1]) M.face([[...a.slice(0, 2), s * t], [...b.slice(0, 2), s * t], [...(b[2] || mid), s * t], [...(a[2] || mid), s * t]], [0, 0, s]); M.face([[a[0], a[1], -t], [b[0], b[1], -t], [b[0], b[1], t], [a[0], a[1], t]], [a[0] + b[0] - mid[0] * 2, a[1] + b[1] - mid[1] * 2, 0]); });
    slab(Array.from({ length: n + 1 }, (_, i) => { const a = PI * (1.02 + .96 * i / n) + (i / n - .5) * .5, c = Math.cos(a), s = Math.sin(a); return [c * r, r + s * r, [c * r * .86, r * 1.24 + s * r * .84]]; }), [0, r]); const o = r * 1.32, q = r * .66; slab(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI * 2; return [Math.cos(a) * q, o + Math.sin(a) * q]; }), [0, o]);
    M.lathe(0, 0, [[.05, r * 1.95], [.12, r * 2.1], [.08, r * 2.3], [.01, r * 2.6]], 8);
  });
};
Yard.prototype.petals = function (y, r, n, h, key, k = 1.08) { // 一圈莲瓣，前后两层
  const f = this.lime, c = this.low ? [0, 1] : [0, .5, 1]; for (let i = 0; i < n; i++) for (const [o, s] of [[0, 1], [.5, .82]]) {
    const a = (i + o) / n * PI * 2, w = PI / n * .96, P = (t, v) => { const u = a + w * t * (1 - v * v * .9), q = r + (.16 * Math.sin(v * PI * .8) + .1 * v) * s; return [Math.cos(u) * q, y + h * v * s, Math.sin(u) * q]; }, m = [Math.cos(a), .3, Math.sin(a)];
    f.ink(key, k * (o ? .85 : 1)); for (let j = 1; j < c.length; j++) f.face([P(-1, c[j - 1]), P(1, c[j - 1]), P(1, c[j]), P(-1, c[j])], m);
  } return this;
};
Yard.prototype.niche = function (x, y, z, w, h, key) { // 尖拱的龛，里面是空的
  const f = this.lime, r = w / 2, pts = [[x - r, y], ...Array.from({ length: 7 }, (_, i) => { const t = i / 6 * PI; return [x - Math.cos(t) * r, y + h - r + Math.sin(t) * r * (1 + .3 * Math.sin(t) ** 6)]; }), [x + r, y]], o = (p) => [x + (p[0] - x) * 1.2, y + (p[1] - y) * 1.1];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], c = o(a), d = o(b), m = [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y - h / 2]; f.ink('dark', 1.6).face([[x, y + .02, z + .015], [...a, z + .015], [...b, z + .015]], [0, 0, 1]);
    f.ink(key, 1.25).face([[...a, z + .09], [...b, z + .09], [...d, z + .09], [...c, z + .09]], [0, 0, 1]).face([[...a, z + .09], [...b, z + .09], [...b, z], [...a, z]], [-m[0], -m[1], 0]).face([[...c, z + .09], [...d, z + .09], [...d, z - .02], [...c, z - .02]], [m[0], m[1], 0]);
  } return this;
};
Yard.prototype.stupa = function (p) {
  const c = FACE[p.key], L = this.lime, S = this.stone, n = this.low ? 18 : 36, r = p.r, up = (y, fn) => this.at(0, y, 0, 0, fn); let y = 0; S.ink('stone'); this.skirt(S, outline(rect(r + .12, r + .12), .15), [[0, 0, .6], [.04, .26, 1], [.3, .3, 1]]);
  if (p.key === 'white') { // 石砌；塔基的方墙上立着小塔；覆钵又扁又宽；十七环
    const wall = outline(rect(r - .1, r - .1), .12); this.wall(wall, .2, 1.7, .08, c); S.ink('slate', 1.1); this.skirt(S, wall, [[.08, 1.68, .6], [-.08, 1.72, 1], [-.08, 1.8, 1], [.6, 1.86, 1]]); this.lid(S, wall, .5, 1.84);
    up(1.8, () => {
      y = this.tiers(c, [[4.3, .75], [3.75, .6], [3.25, .5]]); this.petals(y - .02, 2.75, 22, .5, c); L.ink(c).lathe(0, 0, [[2.7, y], [2.85, y + .4], [2.62, y + .5], [2.95, y + .8], [3.2, y + 1.35], [3.18, y + 1.9], [2.85, y + 2.4], [2.2, y + 2.78], [1.3, y + 2.98], [.01, y + 3.02]], n); y += 2.95;
      up(y, () => this.tiers(c, [[1, .7], [1.2, .18]])); this.crown(this.rings(y + .86, .85, .3, 17, 4.3), .85);
    });
  } else if (p.key === 'red') { // 形方而实圆，像倒扣的钟；相轮两段，七环、九环
    y = this.tiers(c, [[r - .3, 1], [r - .9, .8]]); this.petals(y - .02, 3.25, 20, .7, 0xc98a63); L.ink(c).lathe(0, 0, [[3.2, y], [3.32, y + .5], [3, y + .62], [3.08, y + 1.6], [2.98, y + 2.8], [2.62, y + 3.7], [1.9, y + 4.3], [1.1, y + 4.55], [.01, y + 4.6]], n, { square: .42 }).ink(0xd6a27a).lathe(0, 0, [[3.12, y + 1.5], [3.2, y + 1.58], [3.2, y + 1.72], [3.1, y + 1.8]], n, { square: .42 }); y += 4.5;
    up(y, () => this.tiers(c, [[.95, .6], [1.1, .16]])); y = this.rings(y + .74, .8, .62, 7, 1.7); this.crown(this.rings(y + .16, .54, .26, 9, 2), .75);
  } else if (p.key === 'black') { // 方座出檐，收四层方阶，上面一口敞口的钟，细长的十三环，顶上日月（照重建以后的样子）
    y = this.tiers(c, [[r - .3, .3], [r - .7, .3], [r - 1.1, .3], [3.25, 2.3]]); L.ink(c, 1.15).box(-3.95, y, -3.95, 3.95, y + .44, 3.95, .04, true); y += .44; up(y, () => { y += this.tiers(c, [[3.4, .4], [3.1, .4], [2.8, .4], [2.5, .4]]); });
    L.ink(c, 1.08).lathe(0, 0, [[2.2, y], [2.26, y + .1], [2.16, y + .3], [1.86, y + .95], [1.55, y + 1.7], [1.27, y + 2.4], [1.06, y + 2.95], [1, y + 3.1], [.01, y + 3.14]], n); y += 3.08;
    L.ink(c, 1.1).box(-.68, y, -.68, .68, y + .2, .68, .02).box(-.98, y + .2, -.98, .98, y + .72, .98, .03, true).box(-.8, y + .72, -.8, .8, y + .92, .8, .02); y = this.rings(y + .92, .88, .5, 13, 3.1, 'gilt'); this.metal.ink('gilt').lathe(0, 0, [[.2, y], [.56, y + .04], [.74, y + .34], [.7, y + .4], [.3, y + .5], [.16, y + .62]], this.low ? 8 : 16); this.sunMoon(y + .6, .62);
  } else { // 四方多角；一层四面各三间龛，二层各一间，合起来十六间；第三层覆钵；九、七、五环
    y = this.tiers(c, [[r - .2, .5], [r - .7, 2.5, 1.04]], .75); for (let s = 0; s < 4; s++) this.at(0, 0, 0, s * PI / 2, () => { for (const x of [-2.7, 0, 2.7]) this.niche(x, .62, r - .74, 1.15, 1.8, c); this.niche(0, y + .12, 3.58, 1.25, 1.5, c); });
    up(y, () => this.tiers(c, [[3.6, 2.1, 1.04]], .7)); y += 2.1; L.ink(c, 1.05).lathe(0, 0, [[2.55, y], [2.7, y + .3], [2.4, y + .42], [2.5, y + .9], [2.42, y + 1.5], [2.05, y + 2.05], [1.35, y + 2.4], [.01, y + 2.5]], n); y += 2.4;
    up(y, () => this.tiers(c, [[.85, .5], [1, .15]])); y = this.rings(y + .62, .76, .64, 9, 1.7); y = this.rings(y + .12, .58, .46, 7, 1.25); this.crown(this.rings(y + .12, .4, .28, 5, .8), .72);
  }
  return this;
};
export function miniStupa(low) { // 墙头的小塔，一百零八座同一个形体
  const y = new Yard(low), f = y.lime, n = low ? 5 : 8; f.ink('lime').box(-.32, 0, -.32, .32, .2, .32, 0).box(-.25, .2, -.25, .25, .34, .25, 0).lathe(0, 0, [[.2, .34], [.25, .48], [.24, .62], [.13, .74], [.08, .76]], n).box(-.09, .74, -.09, .09, .84, .09, 0);
  return f.ink('copper', 1.1).lathe(0, 0, [[.085, .84], [.03, 1.14], [.07, 1.17], [.012, 1.32]], low ? 5 : 7).done();
}
Yard.prototype.stele = function () { // 方柱形的石碑，没有字
  const S = this.stone; S.ink('stone').box(-.75, 0, -.75, .75, .32, .75, .04).box(-.55, .32, -.5, .55, .6, .5, .05); S.ink('paleStone', .95); this.skirt(S, outline(rect(.4, .32), .03, 2), [[0, .58, .8], [.02, 1, 1], [.06, 4.4, 1]]);
  S.box(-.6, 4.4, -.52, .6, 4.56, .52, .03, true).box(-.42, 4.56, -.35, .42, 4.72, .35, .05).lathe(0, 0, [[.2, 4.7], [.24, 4.86], [.1, 5.02], [.01, 5.14]], 10); return this;
};
Yard.prototype.heap = function (r) { for (let i = 0; i < (this.low ? 10 : 22); i++) { const a = rnd() * 6.3, q = r * Math.sqrt(rnd()) * .8, h = (1 - q / r) * .7, s = span(.2, .42); this.at(Math.cos(a) * q, Math.max(0, h * rnd()), Math.sin(a) * q, rnd() * 3, () => this.stone.ink(i % 3 ? 'stone' : 'paleStone', span(.85, 1.1)).box(-s, 0, -s * .7, s, s * span(.5, .8), s * .7, .05, true)); } return this; };

// ---- 柳：扭着长的老干，细叶成簇 ----
export function willow(low, seed) {
  const bark = new Form(), rows = [], P = (i) => cloud(seed * 7 + i * 3.7, i * 1.9) - .5, lean = [P(1) * .9, P(2) * .9], K = low ? 5 : 10, limbs = low ? 6 : 8, k = low ? 3 : 5;
  const up = (t) => [lean[0] * t * t * 1.6 + Math.sin(t * 4 + seed) * .16, 2.7 * t, lean[1] * t * t * 1.6 + Math.cos(t * 4 + seed) * .16], tip = up(1);
  bark.ink(0x80705c).tube(Array.from({ length: K }, (_, i) => up(i / (K - 1))).map((p, i) => (i ? p : [p[0], -.25, p[2]])), Array.from({ length: K }, (_, i) => .56 - .22 * Math.min(1, i / (K - 1) * 1.8)), low ? 8 : 16, (a, v) => 1 + .16 * Math.sin(a * 5 + v * 9) + .06 * Math.sin(a * 11 - v * 13));
  for (let i = 0; i < limbs; i++) {
    const a = i / limbs * PI * 2 + seed + P(i) * .8, out = 1.5 + P(i + 9) * 1.2, h = 1.9 + P(i + 20) * 1.7, pt = (t) => [tip[0] + Math.cos(a + t * .5) * out * t ** .8, tip[1] - .12 + h * t, tip[2] + Math.sin(a + t * .5) * out * t ** .8];
    bark.ink(0x857560, .95).tube(Array.from({ length: k }, (_, j) => pt(j / (k - 1))), Array.from({ length: k }, (_, j) => .2 * (1 - j / (k - 1) * .82)), low ? 5 : 8);
    for (let j = 0; j < 3; j++) { const s = pt(.5 + j * .24), b = a + (j - 1) * 1.1 + P(i * 3 + j), e = [s[0] + Math.cos(b) * 1.05, s[1] + .75 + P(j + i) * .6, s[2] + Math.sin(b) * 1.05]; if (!low) bark.tube([s, e], [.055, .02], 4); rows.push(e, [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2 + .2, (s[2] + e[2]) / 2]); } { const e = pt(1), t = a + .5; rows.push(e); for (const [o, d] of [[.45, .3], [.25, .62]]) rows.push([e[0] + Math.cos(t) * o, e[1] - d, e[2] + Math.sin(t) * o]); } // 梢头垂下来的枝
  }
  const leaf = new Form(), mid = [tip[0], tip[1] + 1.7, tip[2]], nor = (p) => [p[0] - mid[0], (p[1] - mid[1]) * 1.1 + .7, p[2] - mid[2]]; let q = 0;
  for (const c of rows) for (let i = 0; i < (low ? 3 : 7); i++) {
    q++; const a = cloud(q * 1.7 + seed, 3) * 12, b = (cloud(q * 2.3, seed) - .5) * 1.7, w = (low ? 1.05 : .74) * (.75 + cloud(q, 9) * .5), o = [c[0] + P(q) * 1.5, c[1] + P(q + 50) * 1.1, c[2] + P(q + 99) * 1.5], X = [Math.cos(a), Math.sin(b) * .5, Math.sin(a)], Y = [Math.sin(b) * -Math.sin(a) * .7, Math.cos(b), Math.sin(b) * Math.cos(a) * .7];
    const R = (u, v) => [0, 1, 2].map((m) => o[m] + X[m] * u * w + Y[m] * v * w), pts = [R(-1, -1), R(1, -1), R(1, 1), R(-1, 1)]; leaf.ink(0xffffff, Math.min(1, .55 + Math.hypot(...nor(o)) / 4.4) * (.85 + .3 * cloud(q * 3.1, 5))).face(pts, [0, 0, 1], { n: pts.map(nor), uv: [[0, 0], [1, 0], [1, 1], [0, 1]] }); // 里层暗，外层亮
  }
  return { bark: bark.done(), leaf: leaf.done() };
}
