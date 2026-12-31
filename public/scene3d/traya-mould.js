// 静山寺 · 忉利天的拼形工具（#710）：盒子、旋转体、尖拱、坡屋顶都并进一份几何，颜色写在顶点上。
// 墙面、瓦、窗、莲瓣这些细的花样不做成面，写成记号（mark = 种类、宽、高；pat = 在那一片上的位置，米），由 traya-look.js 的着色器画，
// 近看有细节、远了自己淡掉，不加三角面。lod：2 近看、1 中距、0 远看，同一段程序出三种。
import * as T from '../vendor/three.module.min.js';
import { chamferBox } from './finish.js';

export const TAU = Math.PI * 2;
// 七宝的颜色
export const C = { gold: 0xe8ba5c, silver: 0xd3dfea, crystal: 0xb9e2ea, lapis: 0x1f56a8, deep: 0x123a78, ruby: 0xc8453f, agate: 0xb9683f, shell: 0xf4ebe0, teal: 0x2f9f9b, rose: 0xe79aae, bronze: 0xb87a34 };
export const SEVEN = [C.gold, C.silver, C.crystal, C.lapis, C.ruby, C.agate, C.shell]; // 照长阿含的次序：金银水精琉璃赤珠马瑙车𤦲
// 花样的种类：瓦、菱格、尖拱龛、尖拱窗、莲瓣带、藻井、镂空的栏楯、拱里的莲、窗棂、一排拱窗、行进的宝珠带、门扇、叶、荷叶
export const K = { tile: 1, diaper: 2, niche: 3, window: 4, petals: 5, coffer: 6, rail: 8, lotus: 11, lattice: 12, arcade: 13, beads: 14, door: 15, leaf: 16, pad: 17 };
const CENTERED = new Set([K.niche, K.window, K.lotus, K.lattice, K.rail, K.arcade, K.door, K.petals, K.beads]);
export const DYE = 50; // 种类加 50：这一片照每一座自己的颜色染（instanceColor）

let seed = 1;
export const seedAt = (n) => { seed = n; };
export const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
export const span = (a, b) => a + (b - a) * rnd();
export const tone = new T.Color();
export const rgb = (hex, k = 1) => { tone.setHex(hex); return [tone.r * k, tone.g * k, tone.b * k]; };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// 印度佛教的圆拱（支提窗）：直边上接大半个圆，圆比门洞宽一点点；tip 让正顶起一个小小的莲瓣尖。半宽 a、起点 base、顶高 top、往里缩 e
export const ROUND = 1.05, TURN_IN = Math.acos(1 / ROUND), RISE = ROUND * (1 + Math.sin(TURN_IN)); // 圆比半宽大多少；圆顶比起拱处高几个半宽
export function archLine(x, base, top, a, e, n, z, tip = 0) {
  const cy = top - ROUND * a, r = a - e, R = ROUND * a - e, f = Math.acos(Math.min(1, r / R)), q = [[x - r, base, z], [x - r, cy - R * Math.sin(f), z]];
  for (let i = 1; i < n; i++) { const t = Math.PI + f - (Math.PI + 2 * f) * i / n; q.push([x + Math.cos(t) * R, cy + Math.sin(t) * R + (2 * i === n ? tip : 0), z]); }
  q.push([x + r, cy - R * Math.sin(f), z], [x + r, base, z]); return q;
}

export class Mould {
  constructor(lod = 2) { this.lod = lod; this.p = []; this.n = []; this.c = []; this.a = []; this.m = []; this.mark = null; this.dye = false; this.f = [0, 0, 0, 1, 0, 1]; }
  // 在 (x, y, z)、转 ry、放大 s 的地方做 fn
  at(x, y, z, ry, fn, s = 1) {
    const [X, Y, Z, c, d, k] = this.f, u = Math.cos(ry), w = Math.sin(ry);
    this.f = [X + (x * c + z * d) * k, Y + y * k, Z + (z * c - x * d) * k, c * u - d * w, d * u + c * w, k * s]; fn(this); this.f = [X, Y, Z, c, d, k]; return this;
  }
  four(r, fn) { for (let i = 0; i < 4; i++) this.at(Math.sin(i * Math.PI / 2) * r, 0, Math.cos(i * Math.PI / 2) * r, i * Math.PI / 2, () => fn(this, i)); return this; } // 四面各做一次，朝外是 +z
  as(mark, fn, dye = this.dye) { const o = this.mark, d = this.dye; this.mark = mark; this.dye = dye; fn(this); this.mark = o; this.dye = d; return this; }
  dyed(fn) { return this.as(this.mark, fn, true); }
  tri(a, b, c, col, ua, ub, uc, na, nb, nc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return; nx /= l; ny /= l; nz /= l;
    const [X, Y, Z, cs, sn, k] = this.f, [kind, hw, hh] = this.mark || [0, 0, 0];
    for (const [q, uv, w] of [[a, ua, na], [b, ub, nb], [c, uc, nc]]) {
      const NX = w ? w[0] : nx, NY = w ? w[1] : ny, NZ = w ? w[2] : nz; // 圆的东西每个角自带法线
      this.p.push(X + (q[0] * cs + q[2] * sn) * k, Y + q[1] * k, Z + (q[2] * cs - q[0] * sn) * k); this.n.push(NX * cs + NZ * sn, NY, NZ * cs - NX * sn); this.c.push(col[0], col[1], col[2]);
      this.a.push(uv ? uv[0] : 0, uv ? uv[1] : 0); this.m.push(kind + (this.dye ? DYE : 0), hw || 0, hh || 0);
    }
  }
  quad(a, b, c, d, hex, k, uv, n) {
    const col = Array.isArray(hex) ? hex : rgb(hex, k);
    if (this.mark && !uv) { // 朝上的面用 (x, z)，立着的面用（横向, 高）；龛、窗从自己的正中算起
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, nz), flat = Math.abs(ny) > l * 1.2;
      uv = [a, b, c, d].map((q) => (flat ? [q[0], -q[2]] : [(q[0] * nz - q[2] * nx) / l, q[1]]));
      if (CENTERED.has(this.mark[0])) for (const i of [0, 1]) { const w = uv.map((q) => q[i]), o = (Math.min(...w) + Math.max(...w)) / 2; for (const q of uv) q[i] -= o; }
    }
    this.tri(a, b, c, col, uv?.[0], uv?.[1], uv?.[2], n?.[0], n?.[1], n?.[2]); this.tri(a, c, d, col, uv?.[0], uv?.[2], uv?.[3], n?.[0], n?.[2], n?.[3]);
  }
  // side、top：那几面的花样；r：倒角多大（米），只有近看的一种才倒
  box(x0, y0, z0, x1, y1, z1, hex, { k = 1, side = null, top = null, r = .06, bottom = y0 > .02 } = {}) {
    const col = Array.isArray(hex) ? hex : rgb(hex, k), small = Math.min(x1 - x0, y1 - y0, z1 - z0), e = this.lod > 1 && small > .16 ? r : 0, keep = this.mark;
    for (const q of chamferBox(x0, y0, z0, x1, y1, z1, e, bottom)) {
      const [a, b, c] = q, nx = Math.abs((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])), ny = Math.abs((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])), nz = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), l = nx + ny + nz;
      this.mark = ny > .99 * l ? top : Math.max(nx, nz) > .99 * l ? side : null; this.quad(...q, col);
    }
    this.mark = keep; return this;
  }
  // 朝 +z 的一片
  pane(x, y, z, w, h, hex, mark, k = 1) { return this.as(mark && [mark, mark === K.diaper ? w / Math.max(2, 2 * Math.round(w / 3)) : w / 2, h / 2], () => this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], hex, k)); }
  // 旋转体：rows = [[半径, 高, 颜色, 花样], ...]；wave 让边缘起莲瓣
  lathe(x, z, rows, n = 16, wave = 0) {
    const keep = this.mark, at = (r, y, i) => { const a = i / n * TAU, q = r * (1 + (i % 2 ? wave : -wave)); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; };
    // 一圈是圆滑的；上下转折急的地方留棱
    const slope = rows.slice(1).map(([r, y], j) => { const a = y - rows[j][1], b = rows[j][0] - r, l = Math.hypot(a, b) || 1; return [a / l, b / l]; }), bend = (j, k) => { const a = slope[j], b = slope[k]; if (!b || a[0] * b[0] + a[1] * b[1] < .72) return a; const p = a[0] + b[0], q = a[1] + b[1], l = Math.hypot(p, q); return [p / l, q / l]; }, N = (i, [p, q]) => { const a = i / n * TAU; return [Math.cos(a) * p, q, Math.sin(a) * p]; };
    for (let j = 1; j < rows.length; j++) {
      const lo = bend(j - 1, j - 2), hi = bend(j - 1, j);
      const [r0, y0] = rows[j - 1], [r1, y1, hex, mark] = rows[j], R = Math.max(r0, r1); this.mark = mark || null;
      for (let i = 0; i < n; i++) { const u = -i / n * TAU * R, w = -(i + 1) / n * TAU * R, l = Math.hypot(r1 - r0, y1 - y0); this.quad(at(r0, y0, i + 1), at(r0, y0, i), at(r1, y1, i), at(r1, y1, i + 1), hex, 1, mark && [[w, -l / 2], [u, -l / 2], [u, l / 2], [w, l / 2]], n > 4 && [N(i + 1, lo), N(i, lo), N(i, hi), N(i + 1, hi)]); }
    }
    this.mark = keep; return this;
  }
  tube(points, radii, hex, n = 6) {
    const up = V(0, 1, 0), side = V(1, 0, 0), rings = points.map((p, i) => {
      const d = V().subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize();
      const u = V().crossVectors(d, Math.abs(d.y) > .9 ? side : up).normalize(), v = V().crossVectors(d, u);
      return Array.from({ length: n + 1 }, (_, k) => { const a = k / n * TAU, r = radii[i]; return [p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r]; });
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) this.quad(rings[i - 1][k], rings[i - 1][k + 1], rings[i][k + 1], rings[i][k], hex);
    return this;
  }
  // 圆拱：朝 +z，底边中点在 (x, y, z)，宽 w、高 h。line：一道道线脚 [往里缩多少, 凸出多少, 颜色]；fill：[颜色, 花样] 里面那一片，null 是空的
  arch(x, y, z, w, h, line, fill, n = this.lod > 1 ? 12 : 6) {
    const rim = (e, d, tip = 0) => archLine(x, y, y + h - w * .05, w / 2, e, n, z + d, tip * w);
    for (let i = 1; i < line.length; i++) { const up = (k) => (k < 2 ? .05 : 0), a = rim(line[i - 1][0], line[i - 1][1], up(i - 1)), b = rim(line[i][0], line[i][1], up(i)); for (let j = 1; j < a.length; j++) this.quad(a[j - 1], b[j - 1], b[j], a[j], line[i][2], line[i][3] || 1); }
    if (fill) { const [e, d] = line.at(-1), q = rim(e, d), mid = [x, y + h * .45, z + d], col = rgb(fill[0]), uv = (p) => [p[0] - x, p[1] - y - h * .5]; this.as(fill[1] && [fill[1], w / 2 - e, h / 2 - e], () => { for (let j = 1; j < q.length; j++) this.tri(q[j - 1], mid, q[j], col, uv(q[j - 1]), uv(mid), uv(q[j])); this.tri(q.at(-1), mid, q[0], col, uv(q.at(-1)), uv(mid), uv(q[0])); }); }
    return this;
  }
  // 四面坡的琉璃瓦顶：檐口外伸、坡面内凹、檐角起翘。瓦是白的，照每一座的 instanceColor 染；ex、ez 是檐口的半宽，tx、tz 是收到的半宽
  roof({ ex, ez = ex, tx, tz = tx, y0, y1, lift = (y1 - y0) * .22, trim = C.gold, under = 0xa8552e }) {
    const lod = this.lod, th = Math.min(.5, ex * .045), run = Math.hypot(ex - tx, y1 - y0), steps = [1, 3, 4][lod], at = (s, u, v, up = 0) => {
      const hx = ex + (tx - ex) * v, hz = ez + (tz - ez) * v, y = y0 + (y1 - y0) * v ** 1.45 + lift * Math.abs(u) ** 4 * (1 - v) ** 2 + up;
      return [[u * hx, y, hz], [hx, y, -u * hz], [-u * hx, y, -hz], [-hx, y, u * hz]][s];
    };
    for (let s = 0; s < 4; s++) {
      const w = s % 2 ? ez : ex, n = [2, 4, 8][lod];
      this.as([K.tile, run, 0], () => { for (let i = 0; i < n; i++) for (let j = 0; j < steps; j++) { const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1, v = j / steps, q = (j + 1) / steps, U = (u, e) => [u * (w + ((s % 2 ? tz : tx) - w) * e), e * run]; this.quad(at(s, a, v), at(s, b, v), at(s, b, q), at(s, a, q), Array(3).fill(.86 + .2 * v), 1, [U(a, v), U(b, v), U(b, q), U(a, q)]); } }, true);
      for (let i = 0; i < n; i++) {
        const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1;
        this.as(lod ? [K.beads, th, 0] : null, () => this.quad(at(s, a, 0, -th), at(s, b, 0, -th), at(s, b, 0, th * .5), at(s, a, 0, th * .5), trim, 1, [[a * w, -th], [b * w, -th], [b * w, th * .5], [a * w, th * .5]]));
        if (lod) this.as([K.beads, th * 1.6, 1], () => this.quad(at(s, a, .6, -th * 2.2), at(s, b, .6, -th * 2.2), at(s, b, 0, -th), at(s, a, 0, -th), under, .8)); // 檐底
      }
      if (lod) { const q = lod > 1 ? 4 : 2, g = Array.from({ length: q + 1 }, (_, i) => V(...at(s, 1, i / q, th * .3))); g[0].addScaledVector(V().subVectors(g[0], g[1]).setY(.3), .12 * q / 4); this.tube(g, g.map((_, i) => th * (i ? .5 : .3)), trim, lod > 1 ? 5 : 3); }
    }
    if (tx > .05) { const y = y1; this.quad([-tx, y, tz], [tx, y, tz], [tx, y, -tz], [-tx, y, -tz], trim); }
    return this;
  }
  // 宝顶：覆莲、宝瓶、相轮、火珠
  finial(x, y, z, s, gem = C.crystal) {
    const n = [4, 6, 12][this.lod]; if (!this.lod) return this.at(x, y, z, 0, () => this.lathe(0, 0, [[.6 * s, 0], [.8 * s, .5 * s, C.gold], [.2 * s, 1.4 * s, C.gold], [.001, 3.4 * s, gem]], n));
    if (this.lod === 1) return this.at(x, y, z, 0, () => this.lathe(0, 0, [[.9 * s, 0], [s, .3 * s, C.gold], [.4 * s, .55 * s, C.gold], [.78 * s, 1.1 * s, C.shell], [.25 * s, 1.5 * s, C.gold], [.3 * s, 2.5 * s, gem], [.001, 3.4 * s, C.gold]], n));
    return this.at(x, y, z, 0, () => this.lathe(0, 0, [[.9 * s, 0], [1.05 * s, .18 * s, C.gold], [.62 * s, .42 * s, C.gold], [.4 * s, .55 * s, C.gold], [.72 * s, .8 * s, C.shell], [.78 * s, 1.1 * s, C.shell], [.3 * s, 1.4 * s, C.gold], [.42 * s, 1.52 * s, C.gold], [.2 * s, 1.68 * s, C.gold], [.34 * s, 1.8 * s, C.gold], [.16 * s, 1.95 * s, C.gold], [.26 * s, 2.05 * s, C.gold], [.12 * s, 2.2 * s, C.gold], [.3 * s, 2.5 * s, gem], [.2 * s, 2.8 * s, gem], [.001, 3.4 * s, C.gold]], n));
  }
  // 柱：覆莲柱础、束腰的柱身、莲花柱头
  column(x, z, y, h, r, hex, mark = [K.diaper, r * .9, 0]) {
    const n = this.lod > 1 && r < .22 ? 8 : [4, 5, 10][this.lod]; if (this.lod < 2 || r < .22) return this.lathe(x, z, [[r * 1.1, y], [r * .95, y + h - r * 2, hex, mark], [r * 1.5, y + h, C.gold]], n);
    return this.lathe(x, z, [[r * 1.7, y], [r * 1.7, y + r * .3, C.deep], [r * 1.5, y + r * .7, C.shell, [K.petals, r * .3, r * .2]], [r * 1.12, y + r * 1.1, C.gold], [r, y + r * 1.45, C.gold], [r * .96, y + h * .3, hex, mark], [r * 1.08, y + h * .3 + r * .2, C.gold], [r * .95, y + h * .3 + r * .6, C.gold], [r * .86, y + h - r * 2.4, hex, mark], [r * 1.35, y + h - r * 1.2, C.shell, [K.petals, r * .3, r * .5]], [r * 1.6, y + h - r * .5, C.gold], [r * 1.6, y + h, C.gold]], n);
  }
  bud(x, y, z, r, hex = C.crystal) { return this.lathe(x, z, [[r * .5, y], [r, y + r * .7, hex], [r * .7, y + r * 1.6, hex], [.001, y + r * 2.5, hex]], this.lod > 1 ? 7 : 4); }
  // 一段栏楯，从 (x0, z0) 到 (x1, z1)：金栏银桄，镂空的花样画在一片上，近看有柱和压顶
  rail(x0, z0, x1, z1, y, h, step = h * 2.2) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / step)), w = h * .055, a = Math.atan2(-dz, dx);
    return this.at(x0, y, z0, a, () => {
      this.pane(l / 2, 0, 0, l, h * .92, C.silver, K.rail);
      if (this.lod) this.box(0, h * .88, -w, l, h, w, C.gold, { r: w * .5 });
      if (this.lod > 1) for (let i = 0; i <= n; i++) { this.box(i / n * l - w * 1.4, 0, -w * 1.4, i / n * l + w * 1.4, h * 1.08, w * 1.4, C.gold, { r: w * .5 }); this.bud(i / n * l, h * 1.06, 0, h * .09); }
    });
  }
  // 凹处压暗：几何占了哪些格子，匀开以后，离表面一点点的地方越挤越暗（檐下、墙角、柱后）
  shade(depth, cells) {
    const P = this.p, N = this.n, col = this.c, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
    const size = hi.map((v, i) => v - lo[i] + .1), c = Math.max(.12, Math.cbrt(size[0] * size[1] * size[2] / cells)), pad = 4, d = size.map((v) => Math.ceil(v / c) + pad * 2), sx = d[0], sy = d[0] * d[1], total = sy * d[2], [lx, ly, lz] = lo;
    let g = new Float32Array(total), q = new Float32Array(total);
    for (let t = 0; t < P.length; t += 9) {
      const ax = (P[t] - lx) / c + pad, ay = (P[t + 1] - ly) / c + pad, az = (P[t + 2] - lz) / c + pad, ux = (P[t + 3] - P[t]) / c, uy = (P[t + 4] - P[t + 1]) / c, uz = (P[t + 5] - P[t + 2]) / c, vx = (P[t + 6] - P[t]) / c, vy = (P[t + 7] - P[t + 1]) / c, vz = (P[t + 8] - P[t + 2]) / c;
      const n = Math.max(1, Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz))), m = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz)));
      for (let i = 0; i <= n; i++) for (let j = 0, e = i / n; j <= m; j++) { const w = j / m; if (e + w > 1.001) break; g[((ax + ux * e + vx * w) | 0) + ((ay + uy * e + vy * w) | 0) * sx + ((az + uz * e + vz * w) | 0) * sy] = 1; }
    }
    for (let turn = 0; turn < 2; turn++) for (const s of [1, sx, sy]) { for (let i = 2 * s; i < total - 2 * s; i++) q[i] = (g[i - 2 * s] + g[i - s] + g[i] + g[i + s] + g[i + 2 * s]) * .2; [g, q] = [q, g]; } // 边上留了空格，绕到另一行也是空的
    for (let i = 0; i < P.length; i += 3) {
      if (col[i] > 1.05) continue; const X = (P[i] - lx) / c + pad + N[i] * 1.7 - .5, Y = (P[i + 1] - ly) / c + pad + N[i + 1] * 1.7 - .5, Z = (P[i + 2] - lz) / c + pad + N[i + 2] * 1.7 - .5, x = X | 0, y = Y | 0, z = Z | 0, a = X - x, b = Y - y, e = Z - z, o = x + y * sx + z * sy;
      const L = (o) => (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[o + sx] * (1 - a) + g[o + sx + 1] * a) * b, w = Math.min(1, Math.max(0, (L(o) * (1 - e) + L(o + sy) * e - .15) / .3)), k = 1 - depth * w * (2 - w); col[i] *= k; col[i + 1] *= k; col[i + 2] *= k;
    }
  }
  done(depth = .74) { // depth 0 不压暗；远看的一种不算
    if (depth && this.lod) this.shade(depth, this.lod > 1 ? 9e4 : 3e4);
    const g = new T.BufferGeometry();
    for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['pat', this.a, 2], ['mark', this.m, 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s));
    g.computeBoundingSphere(); return g;
  }
}
