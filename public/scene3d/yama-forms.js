// 静山寺 · 夜摩天的形体（yama-scene.js 用）：宝石的山、垂枝的宝树、角峰、佛塔、云团、地面。都在程序里拼，不下载。
// 尺寸和位置只从 shared/yama.js 读；经文依据见 docs/sutra/places/yama.md。
import * as T from '../vendor/three.module.min.js';
import { createFinish } from './finish.js';
import { buildYama, elevation, LANDS, PONDS, GROVE, PEAK, HORN, STUPA, POSTS } from '../shared/yama.js';

export const TAU = Math.PI * 2;
// 七宝照经文的次序（卷四十，角峰的七重枸栏）：金、银、毗琉璃、青宝、车𤦲、赤莲花宝、金刚
export const SEVEN = [0xf0b23e, 0xd4e0ee, 0x2f7fd0, 0x23a596, 0xf6ece0, 0xe0526a, 0xa9e4f2];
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
    const [ax, az] = w[j], [bx, bz] = w[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}
// 地面：照 elevation 起伏，边上往下沉进云里；rim 是离边的距离，dark 是树下、墙脚的暗处
export function land() {
  const step = 1.25, over = 3.6, x0 = -37, x1 = 33, z0 = -97, z1 = 67, nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), P = [], R = [], D = [], ids = new Int32Array((nx + 1) * (nz + 1)).fill(-1), index = [];
  const spots = [...GROVE.map(([x, z]) => [x, z, .3, 2.4, .7]), [STUPA.x, STUPA.z, 8, 3.5, 1], ...POSTS.map(([x, z]) => [x, z, .4, .9, .6]), ...PONDS.map((p) => [p.x, p.z, p.rx, 1.4, .5])];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, r = outside(x, z); if (r > over) continue;
    ids[i + j * (nx + 1)] = P.length / 3; P.push(x, elevation(x, z) - Math.max(0, r) ** 1.7 * .16, z); R.push(r);
    D.push(Math.min(1, spots.reduce((s, [a, b, q, soft, k]) => Math.max(s, k * Math.exp(-((Math.max(0, Math.hypot(x - a, z - b) - q) / soft) ** 1.5))), 0)));
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = [ids[i + j * (nx + 1)], ids[i + 1 + j * (nx + 1)], ids[i + 1 + (j + 1) * (nx + 1)], ids[i + (j + 1) * (nx + 1)]]; if (Math.min(...q) >= 0) index.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('rim', new T.Float32BufferAttribute(R, 1)); g.setAttribute('dark', new T.Float32BufferAttribute(D, 1)); g.setIndex(index); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
// 云的摆法：[x, y, z, 转角, 宽, 高, 深]。沿着边一圈托住地面，底下几层越收越小，远处零散的几片
const FAR = [[-70, -14, -40, 15], [66, -4, -62, 13], [-96, 4, -110, 20], [92, -22, 10, 18], [-62, -26, 46, 14], [60, -30, 58, 13], [30, 2, -150, 24], [-40, -8, -150, 22], [120, 10, -110, 24], [-140, -6, 0, 24], [-20, -40, 110, 22], [150, -12, -30, 26], [36, 0, -82, 12], [-22, 0, -78, 8]]; // 最后两片托着伽那山
export function cloudRows(low) {
  seedAt(4021); const rim = [], under = [], far = [], w = world.walk; let left = 0;
  for (let i = 0; i < w.length; i++) {
    const [ax, az] = w[i], [bx, bz] = w[(i + 1) % w.length], l = Math.hypot(bx - ax, bz - az); if (!l) continue;
    let nx = (bz - az) / l, nz = -(bx - ax) / l; if (outside((ax + bx) / 2 + nx * .3, (az + bz) / 2 + nz * .3) < 0) { nx = -nx; nz = -nz; }
    for (; left < l; left += span(3.3, 4.6)) {
      const x = ax + (bx - ax) * left / l, z = az + (bz - az) * left / l, s = span(3.4, 5.2), o = s * .72; if (outside(x + nx * o, z + nz * o) < 1.6) continue;
      rim.push([x + nx * o, elevation(x, z) - s * .62 + span(.1, .5), z + nz * o, rnd() * TAU, s, s * span(.85, 1.05), s]);
    }
    left -= l;
  }
  for (const l of Object.values(LANDS)) for (const [k, y, s, n] of [[.98, -7.8, 8, 11], [.62, -10.5, 9.5, 8], [.24, -16, 9.5, 4]]) for (let i = 0; i < n; i++) { const a = (i + rnd() * .5) / n * TAU, q = s * span(.8, 1.2); under.push([l.x + Math.cos(a) * l.rx * k, l.y + y + span(-1, 1), l.z + Math.sin(a) * l.rz * k, rnd() * TAU, q, q * .9, q]); }
  for (const [x0, z0, x1, z1] of [[3.5, 26, 3.5, 14], [4, -24, 8, -36], [8, -78, 8, -90]]) for (let i = 0; i < 3; i++) { const t = i / 2, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; under.push([x, elevation(x, z) - 5.6, z, rnd() * TAU, 6.5, 5, 6.5]); }
  for (const [x, y, z, s] of FAR) for (let i = 0; i < (low ? 3 : 4); i++) far.push([x + (i ? span(-1, 1) * s * 1.5 : 0), y + (i ? span(-.35, .05) * s : 0), z + (i ? span(-.7, .7) * s : 0), rnd() * TAU, s * (i ? span(.5, .8) : 1), s * span(.45, .62) * (i ? .8 : 1), s * .8]);
  return { rim, under, far };
}

// ---------- 山、树、花、池 ----------
// 宝石的山：一簇簇六角的宝石，中间高、外面低。bend 小于 1 山更尖
export function mountain(m, { x = 0, y = 0, z = 0, r, h, n, bend = 1.25, colors = SEVEN, fat = .2 }) {
  for (let i = 0; i < n; i++) {
    const q = Math.sqrt((i + .4) / n), a = i * 2.39996 + span(-.2, .2), d = q * r * .86, px = Math.cos(a) * d, pz = Math.sin(a) * d;
    const up = i ? Math.max(h * (1 - q ** bend) * span(.82, 1.02), h * .1) : h, w = r * fat * span(.7, 1.15) * (1 - .25 * q), hex = colors[Math.floor((((a % TAU) / TAU * 1.5 + q * 2.2 + rnd() * .9) * colors.length / 2)) % colors.length];
    m.shard(x + px, y, z + pz, up, w, hex, { lx: Math.cos(a) * q * w * .9, lz: Math.sin(a) * q * w * .9, tip: span(.7, .88) });
  }
}
// 林树柔软、枝上有宝铃（卷三十七）：枝条垂下来，梢上一个铃。垂到头顶以上为止
export function tree(strands, leaves, bells) {
  const crown = new Mould(), trunk = new Mould(), hubs = [], stem = [V(0, -.3, 0), V(.1, 1.1, .05), V(-.12, 2.2, .1), V(.05, 3.3, -.02), V(.1, 4.2, .05)];
  trunk.tube(stem, [.45, .29, .25, .2, .1], 0xffffff, 7, .5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + span(-.2, .2), d = i % 2 ? 1.7 : 1.15, top = V(Math.cos(a) * d, i % 2 ? 4.5 : 5.4, Math.sin(a) * d); trunk.tube([V(0, 2.9 + i * .1, 0), V(top.x * .45, top.y - .5, top.z * .45), top], [.12, .09, .05], 0xffffff, 5, .5); hubs.push(top); }
  hubs.push(V(0, 5.9, 0));
  // 整个树冠照一团来受光，不是一片叶一个方向
  const round = (from, k) => { for (let i = from; i < crown.n.length; i += 3) { const d = V(crown.p[i], crown.p[i + 1] - 3.9, crown.p[i + 2]).normalize().multiplyScalar(k).add(V(crown.n[i], Math.abs(crown.n[i + 1]), crown.n[i + 2]).multiplyScalar(1 - k)).normalize(); crown.n.splice(i, 3, d.x, d.y, d.z); } };
  const clump = new T.IcosahedronGeometry(1, 1).attributes.position, lump = (x, y, z) => .8 + .2 * Math.sin(x * 5 + 1) * Math.cos(z * 6 - y * 4) + .12 * Math.sin(y * 9 + x * 7); // 枝头的花叶团，叶子从上面垂下来
  for (const h of hubs) { const from = crown.n.length, q = Array.from({ length: clump.count }, (_, i) => { const x = clump.getX(i), y = clump.getY(i), z = clump.getZ(i), r = lump(x + h.x, y, z + h.z); return [h.x + x * r, h.y - .1 + y * r * .66, h.z + z * r]; }), c = [.66, .66, .66], d = [.96, .96, .96]; for (let i = 0; i < q.length; i += 3) crown.tri(q[i], q[i + 1], q[i + 2], ...[0, 1, 2].map((j) => (q[i + j][1] > h.y + .1 ? d : c)), 0); round(from, .62); }
  for (let i = 0; i < strands; i++) {
    const hub = hubs[i % hubs.length], a = i * 2.39996, out = span(.25, 1.25), end = Math.max(2.9, hub.y - span(1.1, 2.7)), reach = (t) => out * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2);
    const at = (t) => V(hub.x + Math.cos(a) * reach(t), hub.y + .5 * Math.sin(Math.min(1, t * 2.6) * Math.PI) * out - (hub.y - end) * t ** 1.7, hub.z + Math.sin(a) * reach(t));
    for (let j = 0; j < leaves; j++) {
      const p = at((j + .6) / leaves), b = a + (j % 2 ? 1 : -1) * 1.15 + span(-.4, .4), l = span(.3, .44), w = .1, k = .66 + .5 * (p.y - 2.3) / 3.6 + span(-.07, .1), c = [k, k, k], cx = Math.cos(b), cz = Math.sin(b), from = crown.n.length;
      const base = [p.x, p.y, p.z], tip = [p.x + cx * l * .72, p.y - l * .95, p.z + cz * l * .72], side = (s) => [p.x + cx * l * .4 - cz * w * s, p.y - l * .36, p.z + cz * l * .4 + cx * w * s];
      crown.tri(base, side(1), tip, c, c, c.map((v) => v * 1.12), 0); crown.tri(base, tip, side(-1), c, c, c, 0); round(from, .7);
    }
    if (bells && i % 3 === 0) { const e = at(1); crown.lathe(e.x, e.y - .24, e.z, [[.105, 0], [.075, .1, GOLD, 1.02], [.04, .19, GOLD], [.001, .24, GOLD]], 5, 1); }
  }
  return { trunk: trunk.done({ ground: 0, refine: 0 }), crown: crown.done() };
}
export const lotus = () => new Mould().petals(0, 0, 0, .06, .52, .16, 8, 0xffffff, 0xffffff, .1).petals(0, .04, 0, .05, .4, .32, 8, 0xfff2f2, 0xffffff, .1, .5).petals(0, .08, 0, .04, .22, .4, 6, 0xffe6d8, 0xffffff, .1).lathe(0, .1, 0, [[.001, .12], [.1, .16, GOLD, 1.1], [.001, .2, GOLD]], 6, 1).done();
export const pad = () => { const m = new Mould(), c = rgb(0x2f9c7c), d = rgb(0x69c79a), P = (a) => [Math.cos(a) * .55, .05, Math.sin(a) * .55]; for (let i = 0; i < 9; i++) m.tri([0, .02, 0], P((i + .3) / 9.6 * TAU), P((i + 1.3) / 9.6 * TAU), c, d, d, .1); return m.done(); };
export const flower = () => { const m = new Mould(), c = rgb(0x4c9a78); m.tri([-.02, -.1, 0], [.02, -.1, 0], [0, .2, 0], c, c, c, 0); return m.petals(0, .18, 0, .02, .17, .08, 6, 0xffffff, 0xffffff, 0).petals(0, .19, 0, .01, .07, .05, 4, GOLD, 0xfff0b0, 0, .5).done(); };
// 池沿：一圈矮矮的宝石边，池壁沉到水下
export function curb(rx, rz, colors, n = 48) {
  const m = new Mould();
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, P = (t, d, y) => [Math.cos(t) * (rx + d), y, Math.sin(t) * (rz + d)], c = rgb(colors[i % colors.length]), e = rgb(colors[i % colors.length], .7);
    for (const [d0, y0, d1, y1, lo, hi] of [[-.42, -1.4, -.42, .13, e, c], [-.42, .13, .12, .13, c, c], [.12, .13, .22, -.2, c, e]]) m.quad(P(a, d0, y0), P(b, d0, y0), P(b, d1, y1), P(a, d1, y1), lo, hi, 1);
  }
  return m.done({ refine: 0 });
}

// ---------- 角峰（卷四十）：竖着的手臂一样，七宝一节一节，节像臂钏；头上七重枸栏，次序照经文 ----------
function railing(m, y, r, h, hex, n) {
  for (const [q, w] of [[.42, .05], [1, .08]]) m.lathe(0, y + h * q, 0, [[r - w, -w, hex], [r + w, -w, hex], [r + w, w, hex], [r - w, w, hex], [r - w, -w, hex]], Math.max(16, n * 2), 1);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; m.lathe(Math.cos(a) * r, y, Math.sin(a) * r, [[.075, 0, hex], [.075, h, hex], [.12, h + .1, hex], [.001, h + .3, hex, 1.06]], 5, 1); }
}
export function horn() {
  const m = new Mould(), H = HORN.height, body = H * .74, seg = body / 7, r = HORN.r, wide = (t) => r * (.98 - .4 * t + .16 * Math.sin(t * Math.PI * 1.15));
  m.lathe(0, -1.4, 0, [[r * 1.02, 0], [r * .98, 1.4, DIAMOND]], 20, .5);
  for (let i = 0; i < 7; i++) {
    const y = i * seg, hex = [LAPIS, SHELL, RUBY, TEAL, SILVER, GOLD, DIAMOND][i], a = wide(i / 7), b = wide((i + 1) / 7), rows = [[a * .96, 0, hex, .72]];
    for (let k = 1; k <= 5; k++) { const t = k / 5; rows.push([(a + (b - a) * t) * (.96 + .1 * Math.sin(t * Math.PI)), seg * t, hex, .8 + .28 * t]); }
    m.lathe(0, y, 0, rows, 22, hex === GOLD || hex === SILVER ? 1 : .5);
    const q = b * 1.06; m.lathe(0, y + seg, 0, [[q * .94, -.24], [q * 1.1, -.17, GOLD], [q * 1.14, 0, GOLD], [q * 1.1, .17, GOLD], [q * .94, .24, GOLD]], 22, 1); // 臂钏
    for (let k = 0; k < 9; k++) { const t = k / 9 * TAU, c = SEVEN[(i + k) % 7]; m.lathe(Math.cos(t) * q * 1.14, y + seg - .13, Math.sin(t) * q * 1.14, [[.001, 0], [.13, .13, c, 1.1], [.001, .26, c, 1.2]], 5, .5); }
  }
  const tier = (H - body) / 7;
  m.lathe(0, body, 0, [[wide(1), 0], [3.1, .5, GOLD], [3.1, .62, GOLD], [0, .64, SHELL]], 28, 1); m.petals(0, body + .05, 0, 1, 3.6, .75, 16, RUBY, 0xffc0c8, .3);
  SEVEN.forEach((hex, i) => { const q = 2.95 - i * .34, y = body + .62 + i * tier * .92; if (i) m.lathe(0, y - .1, 0, [[q - .5, -tier * .7], [q + .1, 0, hex], [q + .1, .1, hex], [0, .1, SHELL]], 24, .6); railing(m, y, q, tier * .62, hex, 12 - i); });
  m.lathe(0, H + .3, 0, [[.3, 0], [.55, .35, DIAMOND, 1.25], [.4, .85, DIAMOND, 1.35], [.001, 1.5, DIAMOND, 1.5]], 10, .5);
  return m.done({ refine: 0 });
}
export function falls() { // 山上的流水，落进爱见池
  const P = [], U = [], I = [], N = [];
  for (const [a, h, w] of [[1.42, 9.5, 1.3], [2.5, 7, 1], [.05, 8, 1.1], [-1.2, 7, 1], [3.9, 8, 1]]) {
    const o = P.length / 3, n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = h * (1 - t ** 1.6) - .4 * t, r = PEAK.r * .86 * (1 - Math.max(0, y) / PEAK.height) + 1.25 + .5 * t;
      for (const s of [-1, 1]) { const q = a + s * w * (.55 + .45 * t) / r; P.push(PEAK.x + Math.cos(q) * r, LANDS.peak.y + y, PEAK.z + Math.sin(q) * r); N.push(Math.cos(a), 0, Math.sin(a)); U.push(s > 0 ? 1 : 0, (1 - t) * h * .22 + .02); }
      if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1);
    }
  }
  return sheet(P, N, U, I);
}
function sheet(P, N, U, I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); return g; }

// ---------- 迦那迦牟尼佛塔（卷四十七）：「閻浮那陀金寶妙塔，真珠網覆，有七寶柱而為莊嚴，種種雜寶、種種光明」 ----------
// 塔形是设计：圆的塔身、覆钵、方龛、十三重相轮
const DOME = { y: 9.6, r: 7.7, h: 8.2 };
const domeR = (t) => DOME.r * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .16) / .84) ** 2.3)) * (t < .16 ? .955 + .045 * (t / .16) : 1);
export function stupa() {
  const m = new Mould(), s = STUPA, out = s.room + s.wall, H = 6.5, n = 60, gap = Math.asin(s.door / out), gin = Math.asin(s.door / s.room);
  m.lathe(0, 0, 0, [[12.1, -.4], [12.1, .025, GOLD], [11.3, .035, GOLD], [11.2, .035, 0x1f4fa8], [9.7, .035, 0x1f4fa8], [9.6, .035, GOLD], [0, .035, 0xd9a441]], 56, 1);
  for (const [r, w, k, a, b] of [[6.3, 3.7, 14, SHELL, 0xffd9d4], [4.1, 1.7, 10, RUBY, 0xf6a3a8], [2, .3, 8, SHELL, 0xfff3dc]]) for (let i = 0; i < k; i++) { const t = i / k * TAU, q = Math.PI / k * .9, P = (d, e, y) => [Math.cos(t + e) * d, y, Math.sin(t + e) * d], y = .045 + (7 - r) * .003; m.quad(P(w, 0, y), P((r + w) / 2, q, y), P(r, 0, y), P((r + w) / 2, -q, y), rgb(a), rgb(b), .4); } // 地上的莲花
  // 塔壁：外面金的，嵌着各色宝龛；里面留给五道的画面
  const ringAt = (r, g, i, y) => { const t = Math.PI / 2 + g + (TAU - 2 * g) * i / n; return [Math.cos(t) * r, y, Math.sin(t) * r]; };
  for (let i = 0; i < n; i++) for (const [r, y0, y1, hex, k] of [[out, 0, .5, 0x1f4fa8, .9], [out + .04, .5, .72, GOLD, 1], [out, .72, 5.6, GOLD, 1], [out + .12, 5.6, H, 0xf7cc6a, 1], [s.room, 0, .55, 0x1f4fa8, 1], [s.room - .05, .55, .7, GOLD, 1], [s.room - .05, 5.25, 5.5, GOLD, 1], [s.room, 5.5, H, 0x2a5bb4, 1]]) {
    const g = r >= out ? gap : gin; m.quad(ringAt(r, g, i, y0), ringAt(r, g, i + 1, y0), ringAt(r, g, i + 1, y1), ringAt(r, g, i, y1), rgb(hex, k * .86), rgb(hex, k), 1);
  }
  for (let i = 0; i < 13; i++) { // 外壁的宝龛
    const t = Math.PI / 2 + gap + (TAU - 2 * gap) * (i + .5) / 13, hex = SEVEN[1 + i % 6], P = (e, y, d) => [Math.cos(t + e / out) * (out + d), y, Math.sin(t + e / out) * (out + d)];
    for (const [w, d, c, k] of [[1.05, .02, SHELL, 1], [.9, .05, hex, 1.02]]) { const pts = [P(-w, 1.05 + d, d), P(w, 1.05 + d, d)]; for (let j = 0; j <= 10; j++) { const a = j / 10 * Math.PI; pts.push(P(Math.cos(a) * w, 3.6 + Math.sin(a) * w * 1.15 - d, d)); } for (let j = 1; j < pts.length - 1; j++) m.tri(pts[0], pts[j], pts[j + 1], rgb(c, k * .8), rgb(c, k), rgb(c, k * 1.05), .5); }
    for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, Q = (r, e) => P(Math.cos(a + e) * r, 3 + Math.sin(a + e) * r, .08); m.quad(Q(.1, 0), Q(.3, -.32), Q(.56, 0), Q(.3, .32), rgb(GOLD, .9), rgb(GOLD, 1.1), 1); }
  }
  for (const x of [-1, 1]) { const g = x * (s.door + .02); m.box(Math.min(g, g + x * .45), 0, 6.45, Math.max(g, g + x * .45), 5.2, 7.35, LAPIS, .5); m.box(Math.min(g, g + x * .7), 5.2, 6.35, Math.max(g, g + x * .7), 5.6, 8, GOLD); } // 门边
  m.box(-s.door - .7, 5.1, 6.4, s.door + .7, H, 8, GOLD); m.petals(0, 5.9, 8.05, .1, .8, .05, 8, RUBY, 0xffc0c8, .4);
  POSTS.forEach(([px, pz], i) => { // 七宝柱：七宝各两根
    const x = px - s.x, z = pz - s.z, hex = SEVEN[Math.min(i, 13 - i)], met = hex === GOLD || hex === SILVER ? 1 : .5;
    m.lathe(x, 0, z, [[.52, 0], [.52, .3, GOLD], [.44, .42, GOLD], [.48, .55, GOLD]], 12, 1); m.lathe(x, .55, z, [[.4, 0], [.44, 1.4, hex, .95], [.4, 2.6, hex], [.36, 4.5, hex, 1.05]], 12, met);
    m.lathe(x, 2.9, z, [[.4, 0], [.47, .08, GOLD], [.47, .2, GOLD], [.4, .28, GOLD]], 12, 1); m.lathe(x, 5.05, z, [[.36, 0], [.5, .1, GOLD], [.42, .3, GOLD], [.8, .85, GOLD], [.8, 1.05, GOLD]], 12, 1); m.petals(x, 5.3, z, .3, .8, .5, 8, RUBY, 0xffc4c0, .3);
  });
  // 藻井、檐、台
  m.lathe(0, 0, 0, [[0, H, 0x1f4a9c], [s.room, H, 0x2a5bb4]], 48, .5); m.petals(0, H - .08, 0, .6, 4.6, -.05, 16, GOLD, 0xffe9ae, 1); m.petals(0, H - .16, 0, .2, 2.4, -.05, 10, RUBY, 0xffc0c8, .4);
  m.lathe(0, 0, 0, [[out, H - .02], [9.6, 6.1, 0x2a5bb4], [11.3, 6.1, GOLD], [11.5, 6.35, GOLD], [11.5, 6.75, LAPIS], [11.9, 6.9, GOLD], [11.9, 7.2, GOLD], [10.2, 7.25, SHELL], [10.2, 7.7, TEAL], [10.4, 7.75, GOLD], [10.4, 8, GOLD], [9, 8.05, SHELL], [8.8, 8.9, RUBY], [9.1, 9, GOLD], [9.1, 9.25, GOLD], [8, 9.3, GOLD], [8, 9.6, GOLD]], 56, 1);
  m.petals(0, 9.1, 0, 7.6, 9.3, .75, 28, GOLD, 0xffe9ae, .3); m.petals(0, 6.85, 0, 11.6, 12.5, .5, 42, GOLD, 0xffdf90, .3);
  // 覆钵、方龛、相轮、宝珠
  const rows = []; for (let i = 0; i <= 16; i++) { const t = i / 16; rows.push([Math.max(1.9, domeR(t)), DOME.y + DOME.h * t, GOLD, .92 + .1 * t]); } m.lathe(0, 0, 0, rows, 44, 1);
  const top = DOME.y + DOME.h; m.box(-2.1, top - .35, -2.1, 2.1, top - .05, 2.1, GOLD); m.box(-1.7, top - .05, -1.7, 1.7, top + 1.5, 1.7, 0xf4bd4a);
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let j = 0; j < 8; j++) { const t = j / 8 * TAU, o = 1.74, Q = (r, e) => { const u = Math.cos(t + e) * r, h = top + .72 + Math.sin(t + e) * r; return a ? [a * o, h, u] : [u, h, b * o]; }; m.quad(Q(.14, 0), Q(.36, -.34), Q(.66, 0), Q(.36, .34), rgb(LAPIS), rgb(DIAMOND), .5); }
  m.box(-2.05, top + 1.5, -2.05, 2.05, top + 1.8, 2.05, GOLD); m.box(-1.55, top + 1.8, -1.55, 1.55, top + 2.05, 1.55, RUBY, .5);
  const c = s.height - 2.3, tall = c - (top + 2.05), h = tall / 13; for (let i = 0; i < 13; i++) { const r = 1.55 - i * .092; m.lathe(0, top + 2.05 + h * i, 0, [[r * .7, 0], [r, h * .25, GOLD], [r, h * .6, GOLD, 1.03], [r * .66, h, GOLD]], 18, 1); }
  m.lathe(0, c, 0, [[.3, 0], [1.7, -.15, GOLD], [1.75, .05, GOLD], [.7, .5, 0xffd470], [.3, .7, GOLD]], 24, 1); m.lathe(0, c + .7, 0, [[.3, 0], [.72, .45, DIAMOND, 1.35], [.5, 1, DIAMOND, 1.5], [.001, 1.6, DIAMOND, 1.6]], 12, .5);
  return m.done({ ground: 0, refine: .28, shortest: 1.6, shade: .42 });
}
// 真珠网：覆钵上两组斜线交织，檐下、伞盖下垂着珠串。[x, y, z, 半径]，以塔的中心为准
export function pearls(low) {
  const at = [], N = low ? 16 : 22, K = low ? 22 : 30, eaves = low ? 42 : 56;
  for (const way of [-1, 1]) for (let i = 0; i < N; i++) for (let k = 0; k <= K; k++) { const t = .02 + .9 * k / K, r = domeR(t) + .07, a = i / N * TAU + way * t * 1.25; at.push([Math.cos(a) * r, DOME.y + DOME.h * t, Math.sin(a) * r, k % 5 ? .085 : .15]); }
  for (let i = 0; i < eaves; i++) { const a = i / eaves * TAU, n = 4 + Math.round((1 - Math.abs((i % 4) - 2) / 2) * 3); for (let k = 0; k < n; k++) at.push([Math.cos(a) * 11.55, 6.2 - k * .2, Math.sin(a) * 11.55, k === n - 1 ? .13 : .075]); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; for (let k = 0; k < 6; k++) at.push([Math.cos(a) * 1.7, STUPA.height - 2.45 - k * .22, Math.sin(a) * 1.7, k === 5 ? .13 : .08]); }
  return at;
}
export function muralWall() { // 塔里面的壁：从门的西边起往北、往东，五幅（yama-mural.js）
  const s = STUPA, r = s.room - .06, gap = Math.asin(s.door / s.room) + .1, n = 60, P = [], U = [], I = [], N = [];
  for (let i = 0; i <= n; i++) { const t = Math.PI / 2 + gap + (TAU - 2 * gap) * i / n; for (const y of [.7, 5.25]) { P.push(s.x + Math.cos(t) * r, LANDS.stupa.y + y, s.z + Math.sin(t) * r); N.push(-Math.cos(t), 0, -Math.sin(t)); U.push(i / n, y > 1 ? 1 : 0); } if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
  return sheet(P, N, U, I);
}
