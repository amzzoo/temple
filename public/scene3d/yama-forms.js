// 静山寺 · 夜摩天的形体（yama-scene.js 用）：宝石的山、垂枝的宝树、角峰、佛塔、云团、地面。都在程序里拼，不下载。
// 尺寸和位置只从 shared/yama.js 读；经文依据见 docs/sutra/places/yama.md。
import * as T from '../vendor/three.module.min.js';
import { createFinish } from './finish.js';
import { buildYama, elevation, LANDS, ROADS, NORTH, PONDS, GROVES, POOL, HORN, STUPA, POSTS } from '../shared/yama.js';

export const TAU = Math.PI * 2;
// 七宝照经文的次序（卷四十，角峰的七重枸栏）：金、银、毗琉璃、青宝、车𤦲、赤莲花宝、金刚
// 深青、石绿为主，金在边上（像金碧山水），不用粉的、嫩的
export const SEVEN = [0xe0a436, 0xc6d2e0, 0x1f5ca8, 0x1b7c72, 0xeadfce, 0x98343c, 0x8fcfe0];
const [GOLD, SILVER, LAPIS, TEAL, SHELL, RUBY, DIAMOND] = SEVEN;

let seed = 1;
export const seedAt = (n) => { seed = n; };
export const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
export const span = (a, b) => a + (b - a) * rnd();
const tone = new T.Color();
export const rgb = (hex, k = 1) => { tone.setHex(hex); return [tone.r * k, tone.g * k, tone.b * k]; };
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------- 拼几何：颜色和 shine（1 金银、0.5 宝石、0 花叶）写在顶点上，同一种东西并进一个 mesh ----------
let fin = createFinish({ lowPower: true }); // 倒角、圆滑、压暗（finish.js）；yama-scene.js 照这台机器换
export const useFinish = (f) => { fin = f; };
export class Mould {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; }
  vert(p, n, c, s) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.s.push(s); }
  tri(a, b, c, ca, cb = ca, cc = ca, s = .5) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n); if (l < 1e-9) return;
    n[0] /= l; n[1] /= l; n[2] /= l; this.vert(a, n, ca, s); this.vert(b, n, cb, s); this.vert(c, n, cc, s);
  }
  quad(a, b, c, d, lo, hi = lo, s = .5) { this.tri(a, b, c, lo, lo, hi, s); this.tri(a, c, d, lo, hi, hi, s); }
  box(x0, y0, z0, x1, y1, z1, hex, s = 1) {
    const c = rgb(hex); for (const q of fin.box(x0, y0, z0, x1, y1, z1, .06)) this.quad(...q, c, c, s);
  }
  // 旋转体：rows = [[半径, 高, 颜色, 亮度]]；转一圈的方向是圆滑的
  lathe(x, y, z, rows, n = 20, s = 1) {
    const flat = rows.slice(1).map(([r, h], j) => { const dr = r - rows[j][0], dy = h - rows[j][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    const bend = (j, k) => { const a = flat[j], b = flat[k]; if (!b || a[0] * b[0] + a[1] * b[1] < .8) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; }; // 转得不急的两段之间，明暗匀着过去
    for (let j = 1; j < rows.length; j++) {
      const [r0, y0, h0, k0 = 1] = rows[j - 1], [r1, y1, hex, k = 1] = rows[j], n0 = bend(j - 1, j - 2), n1 = bend(j - 1, j), c = rgb(hex, k), lo = h0 === hex ? rgb(hex, k0) : c; // 同一色的上下两圈，亮度匀着过去
      for (let i = 0; i < n; i++) {
        const P = (r, h, q, [nr, ny]) => { const a = q / n * TAU; return [[x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], [Math.cos(a) * nr, ny, Math.sin(a) * nr]]; };
        const a = P(r0, y0, i, n0), b = P(r0, y0, i + 1, n0), d = P(r1, y1, i + 1, n1), e = P(r1, y1, i, n1);
        for (const q of r0 < .002 ? [a, d, e] : r1 < .002 ? [a, b, d] : [a, b, d, a, d, e]) this.vert(q[0], q[1], q === a || q === b ? lo : c, s);
      }
    }
    return this;
  }
  // 一根宝石：六角的柱，斜着收尖；根暗、尖亮
  shard(x, y, z, h, r, hex, { lx = 0, lz = 0, n = 6, tip = .78 } = {}) {
    const lo = rgb(hex, .5), mid = rgb(hex, .92), hi = rgb(hex, 1.12), t = rnd() * TAU, off = [span(-.3, .3), span(-.3, .3)];
    const at = (k, q, i, dy = 0) => { const a = t + i / n * TAU; return [x + lx * q + Math.cos(a) * r * k, y + h * q + dy, z + lz * q + Math.sin(a) * r * k]; };
    const slant = Array.from({ length: n }, () => span(-.05, .05) * h), top = [x + lx + off[0] * r, y + h, z + lz + off[1] * r];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(at(1.12, 0, i), at(1.12, 0, i + 1), at(.86, tip, i + 1, slant[j]), at(.86, tip, i, slant[i]), lo, mid, .45); this.tri(at(.86, tip, i, slant[i]), at(.86, tip, i + 1, slant[j]), top, mid, mid, hi, .45); }
  }
  tube(points, radii, hex, n = 5, s = .3) {
    const up = V(0, 1, 0), side = V(1, 0, 0), c = rgb(hex);
    const rings = points.map((p, i) => {
      const d = V().subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize(), u = V().crossVectors(d, Math.abs(d.y) > .9 ? side : up).normalize(), v = V().crossVectors(d, u);
      return Array.from({ length: n + 1 }, (_, k) => { const a = k / n * TAU, q = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); return [p.clone().addScaledVector(q, radii[i]).toArray(), q.toArray()]; });
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) for (const [a, b] of [[i - 1, k], [i - 1, k + 1], [i, k + 1], [i - 1, k], [i, k + 1], [i, k]]) this.vert(...rings[a][b], c, s);
  }
  // 莲瓣一圈
  petals(x, y, z, r0, r1, rise, n, lo, hi, s = .2, turn = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i + turn) / n * TAU, w = Math.PI / n * 1.25, P = (r, t, h) => [x + Math.cos(a + t) * r, y + h, z + Math.sin(a + t) * r], m = (r0 + r1) / 2;
      const b = P(r0, 0, 0), l = P(m, -w, rise * .62), k = P(m, w, rise * .62), e = P(r1, 0, rise), q = P(m, 0, rise * .36), A = rgb(lo), B = rgb(hi);
      this.tri(b, q, l, A, A, B, s); this.tri(b, k, q, A, B, A, s); this.tri(l, q, e, B, A, B, s); this.tri(q, k, e, A, B, B, s);
    }
    return this;
  }
  done(finish) { // finish：fin.polish 的设定；不给就照自己写的法线（叶、花瓣）
    const g = new T.BufferGeometry();
    for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['shine', this.s, 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n));
    g.computeBoundingSphere(); return finish ? fin.polish(g, finish) : g;
  }
}

// ---------- 云团：几个球并起来的外壳，从中心往外量；下面压平 ----------
export function cumulus(detail, balls = 9) {
  const B = Array.from({ length: balls }, (_, i) => { const a = i / balls * TAU + rnd(), d = i ? span(.3, .68) : 0; return [Math.cos(a) * d, span(-.02, .3) * (1 - d * .5), Math.sin(a) * d * .8, span(.26, .42) * (i ? 1 : 1.5)]; });
  const reach = (x, y, z) => { // 几个球的外缘圆滑地接起来
    let sum = 0;
    for (const [cx, cy, cz, r] of B) { const b = x * cx + y * cy + z * cz, q = b * b - (cx * cx + cy * cy + cz * cz - r * r); if (q > 0) { const t = b + Math.sqrt(q); if (t > 0) sum += Math.exp(t * 14); } }
    return Math.max(.3, Math.log(sum + 1) / 14) * (y < 0 ? 1 + y * .45 : 1);
  };
  const ico = new T.IcosahedronGeometry(1, detail), q = ico.attributes.position, ids = new Map(), P = [], N = [], index = [], a = V(), b = V(), c = V(), u = V(), v = V();
  const put = (o, d) => { o.copy(d).normalize(); return o.multiplyScalar(reach(o.x, o.y, o.z)); };
  for (let i = 0; i < q.count; i++) {
    const k = [q.getX(i), q.getY(i), q.getZ(i)].map((w) => Math.round(w * 1e3)).join(); let id = ids.get(k);
    if (id === undefined) {
      id = P.length / 3; ids.set(k, id); const d = V().fromBufferAttribute(q, i); put(a, d);
      u.set(0, 1, 0); if (Math.abs(d.y) > .9) u.set(1, 0, 0); u.cross(d).normalize(); v.crossVectors(d, u);
      put(b, d.clone().addScaledVector(u, .12)).sub(a); put(c, d.clone().addScaledVector(v, .12)).sub(a); b.cross(c).normalize(); if (b.dot(d) < 0) b.negate();
      P.push(a.x, a.y, a.z); N.push(b.x, b.y, b.z);
    }
    index.push(id);
  }
  ico.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(index); g.computeBoundingSphere(); return g;
}

const world = buildYama();
export function outside(x, z) { // 离能走的边多远；里面是负的
  const w = world.walk; let d = 1e9, inside = false;
  for (let i = 0, j = w.length - 1; i < w.length; j = i++) {
    const [ax, az] = w[j], [bx, bz] = w[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = x - ax - dx * t, ez = z - az - dz * t, e = ex * ex + ez * ez; if (e < d) d = e; // 比平方，不用 hypot（慢十倍）
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  d = Math.sqrt(d); return inside ? -d : d;
}
// 地面：照 elevation 起伏，边上往下沉进云里；rim 是离边的距离，dark 是树下、墙脚、池边的暗处。無影林里不放暗处（「有名無影」）
export function land(step = 2.5) {
  const over = 9, xs = world.walk.map((p) => p[0]), zs = world.walk.map((p) => p[1]), x0 = Math.min(...xs) - over, x1 = Math.max(...xs) + over, z0 = Math.min(...zs) - over, z1 = Math.max(...zs) + over, nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), P = [], R = [], D = [], ids = new Int32Array((nx + 1) * (nz + 1)).fill(-1), index = [];
  const spots = [...GROVES.play.map(([x, z]) => [x, z, 1, 7, .6]), ...GROVES.shade.map(([x, z]) => [x, z, 2, 9, 1]), [STUPA.x, STUPA.z, 9, 5, 1], ...PONDS.map((p) => [p.x, p.z, p.rx, 2.4, .5]), [POOL.x, POOL.z, POOL.r, 3, .5]];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, r = outside(x, z); if (r > over) continue;
    ids[i + j * (nx + 1)] = P.length / 3; P.push(x, elevation(x, z) - Math.max(0, r - 2.6) ** 1.7 * .13, z); R.push(r); let d = 0;
    for (const [a, b, q, soft, k] of spots) { const u = x - a, v = z - b, m = q + 3 * soft, s = u * u + v * v; if (s >= m * m) continue; const e = Math.max(0, Math.sqrt(s) - q) / soft; d = Math.max(d, k * Math.exp(-(e ** 1.5))); } D.push(d);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = [ids[i + j * (nx + 1)], ids[i + 1 + j * (nx + 1)], ids[i + 1 + (j + 1) * (nx + 1)], ids[i + (j + 1) * (nx + 1)]]; if (Math.min(...q) >= 0) index.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('rim', new T.Float32BufferAttribute(R, 1)); g.setAttribute('dark', new T.Float32BufferAttribute(D, 1)); g.setIndex(index); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
// 云的摆法：[x, y, z, 转角, 宽, 高, 深]。沿着边一圈托住地面，底下几层越收越小；山脚下的云；远处零散的几片
export function cloudRows(low) {
  seedAt(4021); const rim = [], under = [], far = [], w = world.walk; let left = 0;
  for (let i = 0; i < w.length; i++) {
    const [ax, az] = w[i], [bx, bz] = w[(i + 1) % w.length], l = Math.hypot(bx - ax, bz - az); if (!l) continue;
    let nx = (bz - az) / l, nz = -(bx - ax) / l; if (outside((ax + bx) / 2 + nx * .3, (az + bz) / 2 + nz * .3) < 0) { nx = -nx; nz = -nz; }
    for (; left < l; left += span(8, 11.5) * (low ? 1.15 : 1)) {
      const x = ax + (bx - ax) * left / l, z = az + (bz - az) * left / l, s = span(8.5, 14), o = s * .74; if (outside(x + nx * o, z + nz * o) < 4) continue;
      rim.push([x + nx * o, elevation(x, z) - s * .6 + span(0, .8), z + nz * o, rnd() * TAU, s, s * span(.62, .8), s]);
    }
    left -= l;
  }
  for (const l of Object.values(LANDS)) for (const [k, y, s, n] of [[.96, -20, 24, 11], [.5, -28, 30, 6]]) for (let i = 0; i < n; i++) { const a = (i + rnd() * .5) / n * TAU, q = s * span(.8, 1.2); under.push([l.x + Math.cos(a) * l.rx * k, l.y + y + span(-2, 2), l.z + Math.sin(a) * l.rz * k, rnd() * TAU, q, q * .8, q]); }
  for (const [x0, z0, x1, z1] of ROADS) for (let i = 0; i < 3; i++) { const t = i / 2, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; under.push([x, elevation(x, z) - 13, z, rnd() * TAU, 16, 11, 16]); }
  for (const h of HILLS) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd() * .4, q = h.r * span(.3, .5), d = h.r * 1.02 + q * .4, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (outside(x, z) > q * .8) far.push([x, h.y + span(1, 9), z, rnd() * TAU, q, q * .5, q]); }
  for (const [x, y, z, s] of [[-190, -26, 40, 40], [180, -30, -40, 42], [-170, -34, 170, 36], [176, -26, 130, 34], [70, 20, -330, 46], [-60, 10, -330, 40], [-230, -10, -120, 48], [230, 0, -230, 46]]) for (let i = 0; i < 3; i++) far.push([x + (i ? span(-1, 1) * s * 1.3 : 0), y + (i ? span(-.3, .05) * s : 0), z + (i ? span(-.7, .7) * s : 0), rnd() * TAU, s * (i ? span(.5, .8) : 1), s * span(.3, .42), s * .8]);
  // 北边升上兜率天的云路（设计）：一团团接成坡，越远越高、越窄，向东弯
  for (let i = 0; i < 16; i++) { const t = i / 15, q = 11 - 5 * t; for (const s of [-1, 1]) far.push([NORTH.x + 46 * t * t + s * (9 - 5 * t), LANDS.stupa.y - 5 + 62 * t ** 1.7 + span(-.6, .6), NORTH.z - 12 - 130 * t, rnd() * TAU, q, q * .55, q]); }
  return { rim, under, far };
}

// ---------- 山 ----------
// 一座山是十来根石柱并起来的：柱身直立，一层层石阶收进去，顶上圆。cols：[角度, 离中心, 半径, 高, 颜色]。回传每根柱子的顶，树、流水接在那里
export function crag(m, { x = 0, y = 0, z = 0, cols, sides = 14, rows = 13, foot = .3 }) {
  const tops = [];
  for (const [ang, d, r, h, hex] of cols) {
    const cx = x + Math.cos(ang) * d, cz = z + Math.sin(ang) * d, lx = Math.cos(ang) * r * .2, lz = Math.sin(ang) * r * .2, f = Array.from({ length: 6 }, () => rnd() * TAU), body = rgb(hex), gold = rgb(GOLD, .8), R = [], C = [];
    let ledge = 1; for (let j = 0; j <= rows; j++) {
      const t = j / rows, cap = j === rows; if (j && j % 3 === 0 && !cap) ledge *= span(.86, .95); // 每三层收进去一阶
      const line = [], tint = [];
      for (let i = 0; i < sides; i++) {
        const a = i / sides * TAU, rough = 1 + .15 * Math.sin(a * 2 + f[0] + t * 1.4) + .11 * Math.sin(a * 3 + f[1] - t * 2.1) + .08 * Math.sin(a * 5 + f[2] + t * 5) + span(-.085, .085);
        const q = r * rough * ledge * (1.12 - .2 * t) * (cap ? .22 : t > .62 ? 1 - .62 * ((t - .62) / .38) ** 1.4 : 1), up = h * (cap ? 1 : t * .965) + (j && !cap ? span(-.018, .018) * h : 0) + (t > .5 ? r * .22 * Math.sin(a + f[3]) * (t - .5) : 0);
        line.push([cx + lx * t + Math.cos(a) * q, y + up, cz + lz * t + Math.sin(a) * q]);
        const k = (.5 + .55 * t) * span(.86, 1.12), g = Math.max(0, 1 - t / foot) * .55; tint.push(body.map((v, n) => Math.min(1, v * k * (1 - g) + gold[n] * g))); // 山脚映着地上的金光（「多有光明，莊嚴山峰」）
      }
      R.push(line); C.push(tint);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const e = (i + 1) % sides, [a, b, c, g] = [R[j][i], R[j + 1][i], R[j + 1][e], R[j][e]], [A, B, D, G] = [C[j][i], C[j + 1][i], C[j + 1][e], C[j][e]]; m.tri(a, b, c, A, B, D, .45); m.tri(a, c, g, A, D, G, .45); }
    const top = [cx + lx, y + h * 1.03, cz + lz]; for (let i = 0; i < sides; i++) { const e = (i + 1) % sides; m.tri(R[rows][i], top, R[rows][e], C[rows][i], body, C[rows][e], .45); }
    tops.push({ x: top[0], y: top[1], z: top[2], r: r * ledge * .4, a: ang, d, body: r, h });
  }
  return tops;
}
// 中间一根最高，外面几圈一圈比一圈矮；颜色以青琉璃、青宝为主，金、银、车𤦲、赤莲花宝间着（经：「七寶莊嚴」）
export function ranges(r, h, n, colors) {
  return Array.from({ length: n }, (_, i) => { if (!i) return [0, 0, r * .46, h, colors[0]]; const q = Math.sqrt(i / n), a = i * 2.39996 + span(-.25, .25); return [a, r * .7 * q, r * span(.2, .33) * (1.25 - .45 * q), h * (1 - q * .88) * span(.72, 1.1) + h * .05, colors[i % colors.length]]; });
}
// 走不到的山。二妙山：「有二妙山圍遶彼地」；伽那山也在山树具足地；y 是山脚
export const HILLS = [{ key: 'west', x: -98, z: -176, r: 46, h: 92, y: 8 }, { key: 'east', x: 144, z: -150, r: 48, h: 84, y: 8 }, { key: 'gana', x: -44, z: -298, r: 50, h: 108, y: 14 }];
export function falls(tops) { // 山上的流水：从石阶上落进爱见池
  const P = [], U = [], I = [], N = [];
  for (const { x, z, y, w, a, b } of tops) {
    const o = P.length / 3, n = 12, out = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i <= n; i++) { const t = i / n, k = Math.min(1, t / .4), push = b * (.42 + .6 * k * k * (3 - 2 * k)) + .5, wide = w * (.7 + .5 * t); for (const s of [-1, 1]) { P.push(x + out[0] * push - out[1] * s * wide / 2, y * (1 - t) - .5 * t, z + out[1] * push + out[0] * s * wide / 2); N.push(out[0], .2, out[1]); U.push(s > 0 ? 1 : 0, (1 - t) * y * .1 + .02); } if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1); }
  }
  return sheet(P, N, U, I);
}
function sheet(P, N, U, I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); return g; }

// ---------- 树：二十二米高（天人 8.2 米，树要遮得住他们）。树冠是一层层摊开的叶云，边上散成叶（着色器里化开）；weep 是垂下来的枝 ----------
export function tree({ fine = 1, hubs = 9, weep = 0, bells = false, wide = 1 } = {}) {
  const crown = new Mould(), trunk = new Mould(), H = [];
  trunk.tube([V(0, -.6, 0), V(.1, .9, 0), V(.35, 4, .1), V(-.25, 7.6, .3), V(.1, 11.5, 0), V(.2, 15.5, 0)], [1.4, .95, .86, .76, .6, .22], 0xffffff, fine > 1 ? 9 : 6, .5);
  for (let i = 0; i < hubs; i++) {
    const t = i / hubs, a = i * 2.39996, d = (6.2 - 4.4 * t) * wide * (i % 2 ? 1 : .74), top = V(Math.cos(a) * d, 11 + 7.6 * t + (i % 3 - 1) * .7, Math.sin(a) * d); H.push([top, (4.5 - 1.3 * t) * wide, 2.9 - .5 * t]);
    trunk.tube([V(.05, 6 + 6.5 * t, .1), V(top.x * .5, top.y - 2.2, top.z * .5), V(top.x * .86, top.y - .4, top.z * .86)], [.42, .27, .12], 0xffffff, fine > 1 ? 5 : 4, .5);
  }
  H.push([V(.2, 18.9, 0), 3.3 * wide, 2.7]);
  const ball = new T.IcosahedronGeometry(1, fine).attributes.position, bump = (x, y, z) => 1 + .2 * Math.sin(x * 1.7 + z * 1.1) * Math.cos(z * 1.9 - y * 1.3) + .08 * Math.sin(x * 9 + y * 7 + z * 8);
  for (const [h, rx, ry] of H) for (let i = 0; i < ball.count; i++) {
    const x = ball.getX(i), y = ball.getY(i), z = ball.getZ(i), k = bump(x + h.x, y + h.y, z + h.z), py = h.y + y * k * ry * (y < 0 ? .55 : 1), px = h.x + x * k * rx, pz = h.z + z * k * rx, n = V(x * .7 + px * .045, y * 1.25 + .15, z * .7 + pz * .045).normalize(), c = Math.min(1.08, .3 + .42 * (y * .5 + .5) + .5 * (py - 9) / 13);
    crown.vert([px, py, pz], [n.x, n.y, n.z], [c, c, c], 0);
  }
  for (let i = 0; i < weep; i++) { // 「樹種種枝」「林樹柔軟」：垂到天人头顶
    const [h, rx] = H[i % hubs], a = i * 2.39996 + 1, x = h.x + Math.cos(a) * rx * .86, z = h.z + Math.sin(a) * rx * .86, end = Math.max(6.2, h.y - span(2.2, 4.2)), n = 6;
    for (let j = 0; j < n; j++) { const t = (j + .3) / n, y = h.y + .3 - (h.y - end) * t, b = a + (j % 2 ? 1.2 : -1.2), l = .92 - .25 * t, ox = x + Math.cos(a) * 1.1 * Math.sqrt(t), oz = z + Math.sin(a) * 1.1 * Math.sqrt(t), k = .5 + .3 * t, c = [k, k, k], dx = Math.cos(b), dz = Math.sin(b), nn = [Math.cos(a) * .8, .6, Math.sin(a) * .8]; for (const [q, w] of [[[0, 0], c], [[.45, .24], c], [[.8, 0], [k * 1.3, k * 1.3, k * 1.3]], [[0, 0], c], [[.8, 0], c], [[.45, -.24], c]]) crown.vert([ox + dx * q[0] * l - dz * q[1] * l, y - q[0] * l * 1.1, oz + dz * q[0] * l + dx * q[1] * l], nn, w, 0); }
    if (bells && i % 3 === 0) crown.lathe(x + Math.cos(a) * 1.1, end - .75, z + Math.sin(a) * 1.1, [[.36, 0], [.26, .34, GOLD, 1.02], [.14, .64, GOLD], [.001, .8, GOLD]], 6, 1);
  }
  return { trunk: trunk.done(), crown: crown.done() };
}
export const lotus = () => new Mould().petals(0, 0, 0, .06, .52, .16, 8, 0xffffff, 0xffffff, .1).petals(0, .04, 0, .05, .4, .32, 8, 0xe8e0e0, 0xffffff, .1, .5).petals(0, .08, 0, .04, .22, .4, 6, 0xdcc8b8, 0xffffff, .1).lathe(0, .1, 0, [[.001, .12], [.1, .16, GOLD, 1.1], [.001, .2, GOLD]], 6, 1).done();
export const pad = () => { const m = new Mould(), c = rgb(0x1c6b58), d = rgb(0x4a9c78), P = (a) => [Math.cos(a) * .55, .05, Math.sin(a) * .55]; for (let i = 0; i < 9; i++) m.tri([0, .02, 0], P((i + .3) / 9.6 * TAU), P((i + 1.3) / 9.6 * TAU), c, d, d, .1); return m.done(); };
export const flower = () => { const m = new Mould(), c = rgb(0x2f7a60); m.tri([-.02, -.1, 0], [.02, -.1, 0], [0, .2, 0], c, c, c, 0); return m.petals(0, .18, 0, .02, .17, .08, 6, 0xffffff, 0xffffff, 0).petals(0, .19, 0, .01, .07, .05, 4, GOLD, 0xfff0b0, 0, .5).done(); };
// 池沿：一圈矮矮的宝石边，池壁沉到水下；全部的池并成一份
export function curbs(rows) {
  const m = new Mould();
  for (const { x, y, z, rx, rz, colors } of rows) { const n = Math.round(Math.max(28, rx * 4)); for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, P = (t, d, h) => [x + Math.cos(t) * (rx + d), y + h, z + Math.sin(t) * (rz + d)], hex = colors[i % colors.length], c = rgb(hex), e = rgb(hex, .6), s = hex === GOLD || hex === SILVER ? 1 : .5;
    for (const [d0, y0, d1, y1, lo, hi] of [[-.6, -1.6, -.6, .16, e, c], [-.6, .16, -.5, .26, c, c], [-.5, .26, .1, .26, c, c], [.1, .26, .2, .16, c, c], [.2, .16, .3, -.3, c, e]]) m.quad(P(a, d0, y0), P(b, d0, y0), P(b, d1, y1), P(a, d1, y1), lo, hi, s);
  } }
  return m.done({ refine: 0, shade: 0 });
}
// 膩青影林中的殿舍：「林中殿舍出青光影，遠去遍滿五百由旬，色如青雲」。样子是设计：层层收上去的石殿
export function shrine() {
  const m = new Mould(), blue = [.5, 1.05, 1.7];
  m.box(-6, -4, -6, 6, .6, 6, SHELL, .5); for (const [w, y0, y1] of [[4.6, .6, 5.2], [3.5, 6.4, 9.2], [2.3, 10.2, 12.2]]) { m.box(-w, y0, -w, w, y1, w, LAPIS, .5); m.box(-w - 1.1, y1, -w - 1.1, w + 1.1, y1 + .5, w + 1.1, GOLD); m.box(-w - .5, y1 + .5, -w - .5, w + .5, y1 + 1.1, w + .5, TEAL, .5); for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const u of [-.52, 0, .52]) { const q = w * .17, c = u * w, h0 = y0 + (y1 - y0) * .14, h1 = y0 + (y1 - y0) * .84, o = w + .04, P = (v, h) => (a ? [a * o, h, c + v] : [c + v, h, b * o]); m.quad(P(-q, h0), P(q, h0), P(q, h1), P(-q, h1), blue, blue, .2); } }
  m.lathe(0, 13.2, 0, [[1.9, 0, TEAL], [1.7, .9, TEAL], [.9, 1.8, GOLD], [.3, 2.4, GOLD], [.001, 4, GOLD]], 12, 1); return m.done({ refine: 0, shade: .5 });
}

// ---------- 角峰（卷四十）：竖着的手臂一样，七宝一节一节，节像臂钏；头上七重枸栏，次序照经文 ----------
function railing(m, y, r, h, hex, n) {
  for (const [q, w] of [[.42, .05], [1, .08]]) m.lathe(0, y + h * q, 0, [[r - w, -w, hex], [r + w, -w, hex], [r + w, w, hex], [r - w, w, hex], [r - w, -w, hex]], Math.max(16, n * 2), 1);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; m.lathe(Math.cos(a) * r, y, Math.sin(a) * r, [[.075, 0, hex], [.075, h, hex], [.12, h + .1, hex], [.001, h + .3, hex, 1.06]], 5, 1); }
}
export function horn() { // 先照 18 米高来拼，再放大到 HORN.height
  const m = new Mould(), S = HORN.height / 18, H = 16.3, body = H * .74, seg = body / 7, r = HORN.r / S, wide = (t) => r * (.98 - .4 * t + .16 * Math.sin(t * Math.PI * 1.15));
  m.lathe(0, -1.4, 0, [[r * 1.02, 0], [r * .98, 1.4, DIAMOND]], 20, .5);
  for (let i = 0; i < 7; i++) {
    const y = i * seg, hex = [LAPIS, SHELL, RUBY, TEAL, SILVER, GOLD, DIAMOND][i], a = wide(i / 7), b = wide((i + 1) / 7), rows = [[a * .96, 0, hex, .6]];
    for (let k = 1; k <= 5; k++) { const t = k / 5; rows.push([(a + (b - a) * t) * (.96 + .1 * Math.sin(t * Math.PI)), seg * t, hex, .7 + .28 * t]); }
    m.lathe(0, y, 0, rows, 22, hex === GOLD || hex === SILVER ? 1 : .5);
    const q = b * 1.06; m.lathe(0, y + seg, 0, [[q * .94, -.24], [q * 1.1, -.17, GOLD], [q * 1.14, 0, GOLD], [q * 1.1, .17, GOLD], [q * .94, .24, GOLD]], 22, 1); // 臂钏
    for (let k = 0; k < 12; k++) { const t = k / 12 * TAU, c = SEVEN[(i + k) % 7]; m.lathe(Math.cos(t) * q * 1.14, y + seg - .09, Math.sin(t) * q * 1.14, [[.001, 0], [.09, .09, c, 1.1], [.001, .18, c, 1.2]], 5, .5); }
  }
  const tier = (H - body) / 7;
  m.lathe(0, body, 0, [[wide(1), 0], [3.1, .5, GOLD], [3.1, .62, GOLD], [0, .64, SHELL]], 28, 1); m.petals(0, body + .05, 0, 1, 3.5, .7, 20, RUBY, 0xd99a92, .3);
  SEVEN.forEach((hex, i) => { const q = 2.95 - i * .34, y = body + .62 + i * tier * .92; if (i) m.lathe(0, y - .1, 0, [[q - .5, -tier * .7], [q + .1, 0, hex], [q + .1, .1, hex], [0, .1, SHELL]], 24, .6); railing(m, y, q, tier * .62, hex, 14 - i); });
  m.lathe(0, H + .1, 0, [[.3, 0], [.55, .35, DIAMOND, 1.25], [.4, .85, DIAMOND, 1.35], [.001, 1.5, DIAMOND, 1.5]], 10, .5);
  const g = m.done({ refine: 0 }); g.scale(S, S, S); g.computeBoundingSphere(); return g;
}

// ---------- 迦那迦牟尼佛塔（卷四十七）：「閻浮那陀金寶妙塔，真珠網覆，有七寶柱而為莊嚴，種種雜寶、種種光明」 ----------
// 塔形是设计：圆的塔身、半球的覆钵、方龛、五重伞盖（印度早期塔的样子，和兜率天、忉利天的楼阁分得开）
const DOME = { y: 7.6, r: 6.7, h: 6.1 }, WALL = 5.2, domeR = (t) => DOME.r * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .1) / .9) ** 2.1));
export function stupa() {
  const m = new Mould(), s = STUPA, out = s.room + s.wall, H = WALL, n = 60, gap = Math.asin(s.door / out), gin = Math.asin(s.door / s.room);
  m.lathe(0, 0, 0, [[10.8, -.5], [10.8, .025, GOLD], [10.2, .035, GOLD], [10.1, .035, 0x163b80], [8.4, .035, 0x163b80], [8.3, .035, GOLD], [0, .035, 0xc4922f]], 56, 1);
  for (const [r, w, k, a, b] of [[5.5, 3.2, 14, SHELL, 0xe0b8ac], [3.6, 1.5, 10, RUBY, 0xd48a80], [1.8, .3, 8, SHELL, 0xf0dcb8]]) for (let i = 0; i < k; i++) { const t = i / k * TAU, q = Math.PI / k * .9, P = (d, e, y) => [Math.cos(t + e) * d, y, Math.sin(t + e) * d], y = .045 + (7 - r) * .003; m.quad(P(w, 0, y), P((r + w) / 2, q, y), P(r, 0, y), P((r + w) / 2, -q, y), rgb(a), rgb(b), .4); } // 地上的莲花
  const ringAt = (r, g, i, y) => { const t = Math.PI / 2 + g + (TAU - 2 * g) * i / n; return [Math.cos(t) * r, y, Math.sin(t) * r]; };
  for (let i = 0; i < n; i++) for (const [r, y0, y1, hex, k] of [[out, 0, .5, 0x163b80, .9], [out + .05, .5, .7, GOLD, 1], [out, .7, 4.4, GOLD, .94], [out + .12, 4.4, H, 0xe8b850, 1], [s.room, 0, .55, 0x163b80, 1], [s.room - .05, .55, .7, GOLD, 1], [s.room - .05, 4.25, 4.45, GOLD, 1], [s.room, 4.45, H, 0x1f4a92, 1]]) {
    const g = r >= out ? gap : gin; m.quad(ringAt(r, g, i, y0), ringAt(r, g, i + 1, y0), ringAt(r, g, i + 1, y1), ringAt(r, g, i, y1), rgb(hex, k * .86), rgb(hex, k), 1);
  }
  for (let i = 0; i < 13; i++) { // 外壁的宝龛：圆拱，中间一块圆宝（「種種雜寶」）
    const t = Math.PI / 2 + gap + (TAU - 2 * gap) * (i + .5) / 13, hex = SEVEN[1 + i % 6], P = (e, y, d) => [Math.cos(t + e / out) * (out + d), y, Math.sin(t + e / out) * (out + d)], pts = (w) => { const q = [P(-w, 1, 0), P(w, 1, 0)]; for (let j = 0; j <= 10; j++) { const a = j / 10 * Math.PI; q.push(P(Math.cos(a) * w, 3 + Math.sin(a) * w, 0)); } return q; }, a = pts(1), b = pts(.82), lift = (q, d) => { const k = (out + d) / out; return [q[0] * k, q[1], q[2] * k]; };
    for (let j = 0; j < a.length; j++) { const e = (j + 1) % a.length; m.quad(lift(a[j], .02), lift(a[e], .02), lift(a[e], .07), lift(a[j], .07), rgb(GOLD, .8), rgb(GOLD), 1); m.quad(lift(a[j], .07), lift(a[e], .07), lift(b[e], .07), lift(b[j], .07), rgb(GOLD), rgb(GOLD), 1); m.quad(lift(b[j], .07), lift(b[e], .07), lift(b[e], .03), lift(b[j], .03), rgb(GOLD, .9), rgb(GOLD, .6), 1); }
    for (let j = 1; j < b.length - 1; j++) m.tri(lift(b[0], .03), lift(b[j], .03), lift(b[j + 1], .03), rgb(hex, .55), rgb(hex, .75), rgb(hex, .8), .5);
    for (let j = 0; j < 10; j++) { const u = j / 10 * TAU, v = (j + 1) / 10 * TAU; m.tri(P(0, 2.5, .26), P(Math.cos(u) * .42, 2.5 + Math.sin(u) * .42, .05), P(Math.cos(v) * .42, 2.5 + Math.sin(v) * .42, .05), rgb(DIAMOND, 1.15), rgb(DIAMOND, .7), rgb(DIAMOND, .7), .5); }
  }
  for (const x of [-1, 1]) { const g = x * (s.door + .02); m.box(Math.min(g, g + x * .5), 0, 5.6, Math.max(g, g + x * .5), 4.3, 6.5, LAPIS, .5); m.box(Math.min(g, g + x * .75), 4.3, 5.5, Math.max(g, g + x * .75), 4.7, 7.3, GOLD); } // 门边
  m.box(-s.door - .75, 4.3, 5.5, s.door + .75, H, 7.3, GOLD);
  POSTS.forEach(([px, pz], i) => { // 七宝柱：七宝各两根
    const x = px - s.x, z = pz - s.z, hex = SEVEN[Math.min(i, 13 - i)], met = hex === GOLD || hex === SILVER ? 1 : .5;
    m.lathe(x, 0, z, [[.52, 0], [.52, .3, GOLD], [.42, .4, GOLD], [.46, .52, GOLD]], 12, 1); m.lathe(x, .52, z, [[.38, 0], [.4, 1.2, hex, .85], [.36, 2.3, hex], [.32, 3.5, hex, 1.05]], 12, met);
    m.lathe(x, 2.3, z, [[.36, 0], [.43, .07, GOLD], [.43, .17, GOLD], [.36, .24, GOLD]], 12, 1); m.lathe(x, 4, z, [[.32, 0], [.46, .1, GOLD], [.38, .25, GOLD], [.74, .72, GOLD], [.74, .92, GOLD]], 12, 1);
  });
  // 藻井、檐、台
  m.lathe(0, 0, 0, [[0, H, 0x17397c], [s.room, H, 0x1f4a92]], 48, .5); m.petals(0, H - .08, 0, .6, 4.2, -.05, 16, GOLD, 0xe8c880, 1); m.petals(0, H - .16, 0, .2, 2.1, -.05, 10, RUBY, 0xd48a80, .4);
  m.lathe(0, 0, 0, [[out, H - .02], [8.4, 4.88, 0x1f4a92], [9.9, 4.88, GOLD], [10.1, 5.05, GOLD], [10.1, 5.4, LAPIS], [10.4, 5.55, GOLD], [10.4, 5.85, GOLD], [8.9, 5.9, SHELL], [8.9, 6.3, TEAL], [9.1, 6.36, GOLD], [9.1, 6.58, GOLD], [7.9, 6.62, SHELL], [7.7, 7.2, RUBY], [7.95, 7.28, GOLD], [7.95, 7.5, GOLD], [6.9, 7.54, GOLD], [6.9, DOME.y, GOLD]], 56, 1);
  m.petals(0, 7.35, 0, 6.6, 7.9, .55, 30, GOLD, 0xf0cc80, .9);
  const rows = []; for (let i = 0; i <= 16; i++) { const t = i / 16; rows.push([Math.max(1.6, domeR(t)), DOME.y + DOME.h * t, GOLD, .86 + .14 * t]); } m.lathe(0, 0, 0, rows, 44, 1);
  for (const t of [.12, .3]) { const r = domeR(t) + .02, y = DOME.y + DOME.h * t; m.lathe(0, y, 0, [[r, -.14], [r + .1, -.08, LAPIS], [r + .1, .08, LAPIS], [r - .06, .14, GOLD]], 44, .5); }
  const top = DOME.y + DOME.h; m.box(-1.9, top - .35, -1.9, 1.9, top - .05, 1.9, GOLD); m.box(-1.45, top - .05, -1.45, 1.45, top + 1.15, 1.45, 0xdba63c); m.box(-1.75, top + 1.15, -1.75, 1.75, top + 1.42, 1.75, GOLD); m.box(-1.35, top + 1.42, -1.35, 1.35, top + 1.62, 1.35, RUBY, .5);
  const y = top + 1.62, tall = s.height - 1.3 - y; m.lathe(0, y, 0, [[.24, 0], [.16, tall, GOLD]], 10, 1);
  for (let i = 0; i < 5; i++) { const r = 1.95 - i * .29, h = y + tall * (i + .9) / 5; m.lathe(0, h, 0, [[.2, -.12], [r, -.2, GOLD, .9], [r + .05, -.05, GOLD], [r * .5, .16, GOLD], [.12, .26, GOLD]], 24, 1); }
  m.lathe(0, s.height - 1.3, 0, [[.16, 0], [.5, .36, DIAMOND, 1.3], [.36, .8, DIAMOND, 1.45], [.001, 1.3, DIAMOND, 1.6]], 12, .5);
  return m.done({ ground: 0, refine: .2, shortest: 1, shade: .5 });
}
// 真珠网：覆钵上两组斜线交织，檐下、伞盖下垂着珠串。[x, y, z, 半径]，以塔的中心为准
export function pearls(low) {
  const at = [], N = low ? 14 : 20, K = low ? 18 : 26, eaves = low ? 36 : 56;
  for (const way of [-1, 1]) for (let i = 0; i < N; i++) for (let k = 0; k <= K; k++) { const t = .02 + .9 * k / K, r = domeR(t) + .07, a = i / N * TAU + way * t * 1.25; at.push([Math.cos(a) * r, DOME.y + DOME.h * t, Math.sin(a) * r, k % 5 ? .075 : .13]); }
  for (let i = 0; i < eaves; i++) { const a = i / eaves * TAU, n = 3 + Math.round((1 - Math.abs((i % 4) - 2) / 2) * 3); for (let k = 0; k < n; k++) at.push([Math.cos(a) * 10.1, 4.95 - k * .18, Math.sin(a) * 10.1, k === n - 1 ? .12 : .07]); }
  return at;
}
export function muralWall() { // 塔里面的壁：从门的西边起往北、往东，五幅（yama-mural.js）
  const s = STUPA, r = s.room - .06, gap = Math.asin(s.door / s.room) + .1, n = 60, P = [], U = [], I = [], N = [];
  for (let i = 0; i <= n; i++) { const t = Math.PI / 2 + gap + (TAU - 2 * gap) * i / n; for (const y of [.7, 4.25]) { P.push(s.x + Math.cos(t) * r, LANDS.stupa.y + y, s.z + Math.sin(t) * r); N.push(-Math.cos(t), 0, -Math.sin(t)); U.push(i / n, y > 1 ? 1 : 0); } if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
  return sheet(P, N, U, I);
}
