// 静山寺 · 天人手里的东西（#785）：花盘、琵琶。只算顶点，不碰 three；单位是模型的米，原点是手里的那一点。样子是设计。
// 每个顶点：位置、法线、颜色（线性）、金属几成
const { sin, cos, PI } = Math, GOLD = [.80, .56, .23], PETAL = [[.86, .80, .74], [.74, .30, .36], [.82, .60, .22], [.62, .44, .70]], WOOD = [.20, .062, .030], BOARD = [.58, .36, .17], HIDE = [.36, .085, .050];
class Mesh {
  constructor() { this.p = []; this.c = []; this.f = []; }
  add(pts, faces, color, metal) { const n = this.p.length / 3; for (const q of pts) { this.p.push(...q); this.c.push(...color, metal); } for (const f of faces) this.f.push(n + f[0], n + f[1], n + f[2]); }
  spin(profile, k, color, metal, at = [0, 0, 0]) { const pts = [], fs = []; profile.forEach(([r, y]) => { for (let i = 0; i < k; i++) { const a = i / k * PI * 2; pts.push([at[0] + r * sin(a), at[1] + y, at[2] + r * cos(a)]); } }); for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < k; i++) { const a = j * k + i, b = j * k + (i + 1) % k; fs.push([a, b, b + k], [a, b + k, a + k]); } this.add(pts, fs, color, metal); }
  tube(path, radius, k, color, metal) { const pts = [], fs = [], n = path.length; path.forEach((c, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t), y = t.map((v) => v / l), z = Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1], u = unit(cross(y, z)), w = cross(u, y), [ru, rw] = [].concat(typeof radius === 'function' ? radius(i / (n - 1)) : radius, []).concat(typeof radius === 'function' ? radius(i / (n - 1)) : radius).slice(0, 2); for (let j = 0; j < k; j++) { const s = j / k * PI * 2, cu = cos(s) * ru, cw = sin(s) * rw; pts.push([0, 1, 2].map((d) => c[d] + u[d] * cu + w[d] * cw)); } }); for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; fs.push([a, b + k, b], [a, a + k, b + k]); } this.add(pts, fs, color, metal); }
  done() { const n = new Float32Array(this.p.length), p = this.p; for (let i = 0; i < this.f.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => this.f[i + k] * 3), u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), q = cross(u, v); for (const o of [a, b, c]) for (let k = 0; k < 3; k++) n[o + k] += q[k]; } for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; for (let k = 0; k < 3; k++) n[i + k] /= l; } return { position: new Float32Array(p), normal: n, color: new Float32Array(this.c), index: new Uint16Array(this.f) }; }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
function flower(m, at, r, color, tilt) { // 一朵重瓣的花：两圈瓣、一颗心。经里说的是曼陀罗、摩卢迦等名目，样子是设计
  const [tx, tz] = tilt; for (const [k, l, h, ph] of [[7, 1, .32, 0], [5, .62, .62, .4]]) for (let i = 0; i < k; i++) { const a = ph + i / k * PI * 2, d = [sin(a), 0, cos(a)], s = [cos(a), 0, -sin(a)], q = (u, w, y) => { const x = d[0] * u + s[0] * w, z = d[2] * u + s[2] * w; return [at[0] + (x + tx * y) * r, at[1] + (y - (x * tx + z * tz)) * r, at[2] + (z + tz * y) * r]; }; const up = h * l; m.add([q(.08, 0, .10), q(l * .55, -.30 * l, up * .72), q(l * .55, .30 * l, up * .72), q(l, 0, up)], [[0, 1, 2], [1, 3, 2], [0, 2, 1], [1, 2, 3]].slice(0, 2), color.map((v) => v * (l < 1 ? .92 : 1)), 0); }
  m.spin([[0, .34], [.13, .28], [.15, .14]].map(([a, b]) => [a * r, b * r]), 6, [.80, .58, .16], 0, at);
}
export function tray(fine = true) { // 浅盘，高足，盘里一堆花
  const m = new Mesh(), k = fine ? 28 : 12; m.spin([[0, -.052], [.046, -.052], [.040, -.044], [.018, -.034], [.020, -.024], [.075, -.016], [.118, .000], [.132, .012], [.128, .014], [.112, .004], [.060, -.008], [0, -.010]].map(([r, y]) => [r, y]), k, GOLD, 1);
  const spots = [[0, 0, .050]]; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3; spots.push([sin(a) * .064, cos(a) * .064, .043]); } if (fine) for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .8; spots.push([sin(a) * .100, cos(a) * .100, .030]); }
  spots.forEach(([x, z, r], i) => flower(m, [x, .012 + .034 * (1 - Math.hypot(x, z) / .11), z], r, PETAL[i % 4], [x * 4.5, z * 4.5])); return m.done();
}
// 琵琶：梨形、曲项、四弦四柱。经只说「樂器」「或彈或擊」，挑琵琶、样子照唐制，都是设计。y 沿着颈，z 是面板朝外，原点在面板中间
export const LUTE = Object.freeze({ low: -.215, high: .25, neck: .43, bridge: -.150 });
export function lute(fine = true) {
  const m = new Mesh(), n = fine ? 26 : 12, k = fine ? 12 : 6, { low, high, neck } = LUTE, wide = (y) => { const u = (y - low) / (high - low); return u <= .36 ? .160 * Math.sqrt(Math.max(.012, 1 - (1 - u / .36) ** 2)) : .020 + .140 * (.5 + .5 * cos((u - .36) / .64 * PI)) ** .86; };
  const rows = Array.from({ length: n + 1 }, (_, i) => low + (high - low) * (.5 - .5 * cos(PI * i / n))), back = [], fs = [];
  rows.forEach((y) => { const w = wide(y); for (let j = 0; j <= k; j++) { const a = PI * j / k; back.push([-cos(a) * w, y, -sin(a) * w * .40 - .012]); } }); // 背：浅浅鼓起
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; fs.push([a, b, a + 1], [a + 1, b, b + 1]); } m.add(back, fs, WOOD, 0);
  const strip = (at, w0, w1, z, color, metal, y0 = low, y1 = high) => { const p = [], f = []; rows.filter((y) => y >= y0 - 1e-6 && y <= y1 + 1e-6).forEach((y, i) => { const w = wide(y); p.push([at * w * w0, y, z], [at * w * w1, y, z]); if (i) f.push([i * 2 - 2, i * 2 - 1, i * 2], [i * 2 - 1, i * 2 + 1, i * 2]); }); m.add(p, f, color, metal); };
  strip(1, -.92, .92, .004, BOARD, 0); for (const s of [-1, 1]) { strip(s, .92, 1, .005, GOLD, 1); } // 面板浅色，边上一道金
  { const p = [], f = []; rows.forEach((y, i) => { const w = wide(y); p.push([-w, y, -.012], [-w, y, .005], [w, y, .005], [w, y, -.012]); if (i) { const a = i * 4 - 4; f.push([a, a + 1, a + 4], [a + 1, a + 5, a + 4], [a + 2, a + 3, a + 6], [a + 3, a + 7, a + 6]); } }); m.add(p, f, WOOD, 0); } // 侧面
  const slab = (y0, y1, w, z0, z1, color, metal) => m.add([[-w, y0, z0], [w, y0, z0], [w, y1, z0], [-w, y1, z0], [-w, y0, z1], [w, y0, z1], [w, y1, z1], [-w, y1, z1]], [[4, 5, 6], [4, 6, 7], [1, 0, 3], [1, 3, 2], [0, 4, 7], [0, 7, 3], [5, 1, 2], [5, 2, 6], [7, 6, 2], [7, 2, 3], [0, 1, 5], [0, 5, 4]], color, metal);
  slab(-.045, .015, .136, .0045, .0062, HIDE, 0); slab(LUTE.bridge - .009, LUTE.bridge + .009, .062, .005, .017, WOOD, 0); // 捍拨、缚手
  for (const s of [-1, 1]) { const p = [], f = [], q = fine ? 9 : 5; for (let i = 0; i <= q; i++) { const a = -1.15 + 2.3 * i / q, t = .0075 * cos(a * 1.3); for (const e of [-1, 1]) p.push([s * (.052 + .022 * cos(a) + e * t), .070 + .026 * sin(a), .0052]); if (i) f.push([i * 2 - 2, i * 2 - 1, i * 2], [i * 2 - 1, i * 2 + 1, i * 2]); } m.add(p, f, [.03, .012, .008], 0); } // 两个月牙形的音孔
  m.tube([[0, high - .05, -.010], [0, high + .06, -.008], [0, neck, -.008]], (u) => [.0225 - .004 * u, .015], fine ? 10 : 6, WOOD, 0); // 颈
  m.tube([[0, neck - .012, -.004], [0, neck + .016, -.012], [0, neck + .020, -.055], [0, neck + .010, -.150], [0, neck + .012, -.168]], (u) => [.021 - .005 * u, .014], fine ? 10 : 6, WOOD, 0); // 曲项：往后折
  for (let i = 0; i < 4; i++) { const z = -.052 - .024 * i, s = i % 2 ? 1 : -1; m.tube([[-s * .018, neck + .018, z], [s * .052, neck + .020, z], [s * .072, neck + .020, z]], (u) => [.0042 + .0045 * u, .0042 + .0045 * u], fine ? 7 : 4, GOLD, 1); } // 四轸
  for (let i = 0; i < 4; i++) slab(high + .020 + i * .036, high + .025 + i * .036, .020, .004, .0105, GOLD, .6); // 四柱
  for (let i = 0; i < 4; i++) { const x = (i - 1.5); m.tube([[x * .0165, LUTE.bridge, .018], [x * .0095, neck - .002, .013]], fine ? .0011 : .0019, 3, [.86, .80, .62], .3); }
  return m.done();
}
