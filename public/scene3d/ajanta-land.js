// 静山寺 · 阿旃陀的河谷：谷底的草地和小路、浅河和石头、上平台的石阶、芒果和榕、竹丛、满坡的树、岩台上垂下来的草。位置从 shared/ajanta.js 读，长相是设计。
import * as T from '../vendor/three.module.min.js';
import { ground, elevation, onTerrace, riverZ, across, WATER, STAIR, TERRACE, TREES, ROCKS, EDGE } from '../shared/ajanta.js';
import { Batch, stack, bx, place, fbm, noise, smooth, reseed, rnd, span } from './foguang-kit.js';
import { steps } from './cave-kit.js';
import { face, line, inward, ledges, LENGTH, FALL, S19, sAt, height, plateau } from './ajanta-cliff.js';

const { abs, min, max, hypot, cos, sin, PI } = Math;
export const land = (x, z) => ground(x, z) + smooth(95, 300, x) * (-3 + 4 * fbm(x * .02, z * .02));
const PATH = [[92, 7], [78, 8.5], [66, 9], [55, -3], [49, -14], [48, -19]], PATH2 = [[55, -3], [38, 6], [22, 8], [4, 14.5], [-15, 17.5], [-25, 25]], PATH3 = [[4, 14.5], [6, 21]];
const far = ([ax, az], [cx, cz], x, z) => { const dx = cx - ax, dz = cz - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return hypot(x - ax - dx * t, z - az - dz * t); };
const offPath = (x, z) => { let d = 99; for (const p of [PATH, PATH2, PATH3]) for (let i = 1; i < p.length; i++) d = min(d, far(p[i - 1], p[i], x, z)); return d; };
export const trodden = (x, z) => { const d = offPath(x, z); return 1 - smooth(.5, 1.9, d + (noise(x * .7, z * .7) - .5) * 1.2); };
const grow = (from, to, g, k) => { const out = []; for (let v = from + g; v < to; v += g *= k) out.push(v); return [...out, to]; };

const bed = (x, z) => { const y = land(x, z), w = abs(z - STAIR.z); if (onTerrace(x, z)) return min(y, 6.5); if (w > 3 || x < 26 || x > 47.6) return y; const s = elevation(max(27.6, x), STAIR.z) - .36; return w < 1.9 ? s : min(y, s); }; // 石阶底下垫平
export function* terrain(low) { // 近处一米多一格，越远越疏；颜色：r 踩出来的路、g 河滩、b 树下崖脚的暗
  const d = low ? 1.9 : 1.25, k = low ? 1.45 : 1.24, xs = [...grow(62, 150, d * 1.2, k).map((v) => -v).reverse(), ...steps(-62, 94, Math.round(156 / d)), ...grow(94, 340, d * 1.4, k)], zs = [...grow(48, 120, d * 1.3, k).map((v) => -v).reverse(), ...steps(-48, 52, Math.round(100 / d)), ...grow(52, 230, d * 1.3, k)], p = [], c = [], ix = [];
  for (const [j, z] of zs.entries()) { for (const x of xs) { const a = across(x, z), s = abs(a); let o = 1; for (const t of TREES) o *= 1 - .42 * (1 - smooth(.3, 3.2 * t.s, hypot(x - t.x, z - t.z))); p.push(x, bed(x, z), z); c.push(x < 100 && z < 40 ? trodden(x, z) : 0, 1 - smooth(4.6, 10.5, s + (fbm(x * .3, z * .3) - .5) * 4), o); } if (j % 12 === 11) yield; }
  const n = xs.length; for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; if (max(xs[i], xs[i + 1]) < -53 && zs[j] < 38 || xs[i + 1] < 26 && zs[j + 1] < -31 || [xs[i], xs[i + 1]].every((x) => [zs[j], zs[j + 1]].every((z) => onTerrace(x, z)))) continue; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } // 崖里面、平台底下看不到的不要
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
export function stream() { // 河面：uv.x 横过来几米、uv.y 顺着流多远
  const p = [], u = [], ix = []; let s = 0, last = null; steps(-69, 300, 120).forEach((x, i) => { const z = riverZ(x), dz = (riverZ(x + 1) - riverZ(x - 1)) / 2, l = hypot(1, dz), nx = -dz / l, nz = 1 / l, w = 7.4; if (last) s += hypot(x - last[0], z - last[1]); last = [x, z]; for (const q of [-w, 0, w]) { p.push(x + nx * q, WATER - .0018 * max(0, x - 60), z + nz * q); u.push(q, s); } if (i) for (const k of [0, 1]) { const a = i * 3 + k; ix.push(a - 3, a - 2, a, a - 2, a + 1, a); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g.scale(1, 1, 1);
}

// 一块玄武岩：球面上削出几个平面；法线照位置平均
const balls = new Map();
export function ball(kind, detail) {
  const key = kind + ':' + detail; if (balls.has(key)) return balls.get(key);
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), cuts = Array.from({ length: 8 }, (_, i) => new T.Vector3(cos(i * 2.4 + kind), sin(i * 1.7 + kind * 3) * .8, sin(i * 2.4 + kind)).normalize());
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let k = 1 + (fbm(v.x * 1.6 + kind * 7, v.y * 1.6 + v.z * 1.9 + 5) - .5) * .4; for (const [j, c] of cuts.entries()) { const d = v.dot(c) * k, lim = .64 + .06 * (j % 4); if (d > lim) k *= lim / d; } p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals(); const sum = new Map(), at = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(3)).join(); for (let i = 0; i < p.count; i++) { const k = at(i); if (!sum.has(k)) sum.set(k, new T.Vector3()); sum.get(k).add(v.fromBufferAttribute(n, i)); } for (let i = 0; i < p.count; i++) { const f = new T.Vector3().fromBufferAttribute(n, i); v.copy(sum.get(at(i))).normalize().lerp(f, .45).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  balls.set(key, g); return g;
}
const boulder = (b, x, y, z, sx, sy, sz, color, seed, detail = 2) => b.put(ball(seed % 6, detail), color, place(x, y, z, seed * 1.7, 0, 0, [sx, sy, sz]), { shade: (u, v) => .62 + .38 * smooth(-.5, .5, v) });
export const pebble = () => new Batch().put(ball(2, 0), 0x6a6258).build(); // 崖脚的碎石
const BASALT = [0x5a554c, 0x4b4843, 0x676056, 0x544d44];
export function* stones(b, low) { // 石阶、两边压边的石头、掉下来的大石、河里河边的石头、凿出来的碎石坡
  reseed(772); const S = STAIR; for (const f of S.flights) for (let i = 0; i < f.n; i++) { const run = (f.to - f.from) / f.n, x = f.from + run * (i + .5), y = f.y0 + (f.y1 - f.y0) * (i + 1) / f.n, m = 1; for (let k = 0; k < m; k++) { const w = S.half * 2 / m; b.put(bx(abs(run) + .05, .42, w - .012, .018), BASALT[(i * 3 + k) % 4], place(x, y - .21 + span(-.006, .006), S.z - S.half + w * (k + .5), span(-.012, .012)), { shade: (u, v) => (v > 0 ? 1.15 : .7) }); } } yield;
  const [a, c] = S.flights; b.put(bx(abs(c.from - a.to) + .1, .4, S.half * 2, .02), BASALT[2], place((c.from + a.to) / 2, a.y1 - .2, S.z)); // 中间歇脚的一块
  for (let i = 0; i < (low ? 30 : 62); i++) { const x = 47.6 - i * 20.6 / (low ? 30 : 62), y = elevation(Math.min(47.9, Math.max(27.1, x)), S.z), s = i % 2 ? 1 : -1, r = span(.3, .55); const bz = S.z + s * (S.half + .42 + r * .3); boulder(b, x, Math.min(y - .12 + r * .1, land(x, bz) + r * .4) /* 阶旁的地比阶面低的地方，石头落到地上 */, bz, r * 1.3, r * .8, r * .8, BASALT[i % 4], i, 1); } yield;
  for (const [i, r] of ROCKS.entries()) { const y = elevation(r.x, r.z); boulder(b, r.x, y + r.r * .3, r.z, r.r, r.r * .85, r.r * .95, BASALT[i % 4], i + 11, 2); for (let k = 0; k < 5; k++) { const t = k * 2.4 + i, d = r.r * span(1, 1.3), q = span(.05, .15); boulder(b, r.x + cos(t) * d, y + q * .2, r.z + sin(t) * d, q * 1.2, q, q, BASALT[k % 4], k, 0); } }
  for (let i = 0; i < (low ? 50 : 110); i++) { const x = span(-68, 96), t = rnd() < .5 ? -1 : 1, q = t * span(2.2, 6.4), z = riverZ(x) + q, r = span(.15, .6) * (abs(q) < 4 ? 1.25 : .9); if (z > 23 && z < 60) boulder(b, x, land(x, z) + r * .22, z, r * 1.35, r * .75, r, BASALT[i % 4], i, r > .66 && !low ? 2 : r < .3 ? 0 : 1); } yield;
  for (const s of steps(0, 1, low ? 22 : 46)) { const i = Math.min(EDGE.length - 2, Math.floor(s * (EDGE.length - 1))), t = s * (EDGE.length - 1) - i, x = EDGE[i][0] + (EDGE[i + 1][0] - EDGE[i][0]) * t, z = EDGE[i][1] + (EDGE[i + 1][1] - EDGE[i][1]) * t, r = span(.5, 1.2), nx = -(EDGE[i + 1][1] - EDGE[i][1]), nz = EDGE[i + 1][0] - EDGE[i][0], l = -hypot(nx, nz); boulder(b, x + nx / l * (1.1 + r * .6), TERRACE - 1.3 - r * .3, z + nz / l * (1.1 + r * .6), r * 1.3, r, r, BASALT[(i + 1) % 4], Math.floor(s * 97), 1); }
}

// ---------- 草木：都是叶片的卡片，法线从树心往外 ----------
const cards = () => ({ p: [], n: [], u: [], c: [], i: [] });
function sewn(q) { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) g.setAttribute(k, new T.Float32BufferAttribute(q[a], s)); g.setIndex(q.i); g.computeBoundingSphere(); return g; }
// 一张卡片：X、Y 两个方向，cell 是叶子图的第几格（四格横排）
const card = (q, c, X, Y, n, cell, tone, y0 = -1, low = tone) => { const k = q.p.length / 3; for (const [x, y] of [[-1, y0], [1, y0], [1, 1], [-1, 1]]) { q.p.push(...c.map((g, j) => g + X[j] * x + Y[j] * y)); q.n.push(...n); q.u.push((cell + (x + 1) / 2) / 4, (y - y0) / (1 - y0)); q.c.push(...(y > 0 ? tone : low)); } q.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
const limb = (b, a, d, ra, rb, seg, color = 0x6f6252) => { const A = new T.Vector3(...a), D = new T.Vector3(...d).sub(A), l = D.length(); b.put(stack([[0, ra], [l, rb]], seg), color, new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize()), new T.Vector3(1, 1, 1))); };
// 大树：kind 0 芒果（圆圆的浓冠）、1 榕（矮、宽、垂气根）。冠是几团叶，团里外两层卡片
export function broad(low, kind) {
  const b = new Batch(), q = cards(); reseed(300 + kind * 77); const H = kind ? 2.1 : 2.6, r0 = kind ? .52 : .34, clumps = kind ? [[0, 4.9, 0, 2.3], [2.5, 4.3, .6, 1.8], [-2.4, 4.4, -.7, 1.9], [.5, 4.2, 2.5, 1.8], [-.7, 4.3, -2.5, 1.8], [1.5, 5.7, -1.3, 1.6], [-1.4, 5.6, 1.3, 1.6]] : [[0, 6.2, 0, 2.2], [1.6, 5, .5, 1.8], [-1.5, 5.1, -.6, 1.8], [.3, 4.8, 1.7, 1.7], [-.4, 4.9, -1.7, 1.7], [.5, 7.4, .2, 1.4]];
  b.put(stack([[0, r0 * 1.45], [H * .3, r0 * 1.12], [H * .6, r0 * 1.02], [H * 1.1 + .3, r0 * .8]], low ? 7 : 10), 0x6f6252, place(0, -.3, 0)); /* 一整根，树皮的纹才是直的 */ for (let i = 0; i < 6; i++) { const a = i * 1.05 + kind; limb(b, [cos(a) * r0 * 1.5, -.25, sin(a) * r0 * 1.5], [cos(a) * r0 * .6, .75, sin(a) * r0 * .6], r0 * .34, r0 * .3, 5); }
  for (const [x, y, z, r] of clumps) { limb(b, [0, H, 0], [x * .75, y - r * .35, z * .75], r0 * .5, r0 * .14, low ? 4 : 6); if (kind && !low) for (let k = 0; k < 3; k++) { const u = x * .8 + (rnd() - .5) * r, w = z * .8 + (rnd() - .5) * r; limb(b, [u, y - r * .3, w], [u + (rnd() - .5) * .2, max(2.3, y - r - rnd() * 1.4), w], .022, .008, 3); } }
  const top = kind ? 4.6 : 5.6; for (const [x, y, z, r] of clumps) { const n = Math.round((low ? 15 : 40) * (r / 1.8) ** 2); for (let i = 0; i < n; i++) { const v = 1 - 2 * (i + .5) / n, a = i * 2.39996 + x, h = Math.sqrt(1 - v * v), k = r * (.72 + .34 * rnd()), d = [cos(a) * h, v * .82 + .1, sin(a) * h], c = [x + d[0] * k, y + d[1] * k, z + d[2] * k], s = span(.5, .78) * (low ? 1.5 : 1), th = rnd() * PI, tl = (rnd() - .5) * 1.5, o = new T.Vector3(c[0] * .9 + d[0] * 1.6, (c[1] - top) * .8 + d[1] * 1.6 + .7, c[2] * .9 + d[2] * 1.6).normalize(), dep = .42 + .58 * smooth(-1.1, 1, d[1]), w = rnd(), hue = w < .16 ? [1.25, 1.02, .62] : w < .4 ? [.86, .98, .8] : [1, 1, 1]; card(q, c, [cos(th) * s, sin(tl) * s * .5, sin(th) * s], [-sin(th) * sin(tl) * s, cos(tl) * s, cos(th) * sin(tl) * s], [o.x, o.y, o.z], kind ? 1 : 0, hue.map((g) => g * dep)); } }
  return { bark: b.build(), leaf: sewn(q) };
}
export function bamboo(low) { // 一丛竹：竿从中间往外弯下来
  const b = new Batch(), q = cards(); reseed(91); const n = low ? 9 : 16; for (let i = 0; i < n; i++) { const a = i * 2.4, r = .15 + .45 * rnd(), H = span(5.5, 8.5), bend = span(1.2, 2.6), at = (t) => [cos(a) * (r + bend * t * t), H * t * (1 - .16 * t), sin(a) * (r + bend * t * t)]; for (let k = 0; k < 3; k++) limb(b, at(k / 3), at((k + 1) / 3), .045 * (1 - k * .25), .045 * (.75 - k * .25), 4, 0x8c9a52); const m = low ? 5 : 9; for (let k = 0; k < m; k++) { const t = .32 + .68 * (k + rnd()) / m, c = at(t), s = span(.5, .85) * (low ? 1.35 : 1), th = a + (rnd() - .5) * 2, dep = .55 + .45 * t; card(q, [c[0], c[1] - s * .4, c[2]], [cos(th) * s, 0, sin(th) * s], [-sin(th) * s * .35, s, cos(th) * s * .35], new T.Vector3(c[0], 1.5, c[2]).normalize().toArray(), 2, [dep * 1.05, dep, dep * .7]); } }
  return { bark: b.build(), leaf: sewn(q) };
}
export function canopy(low) { // 坡上、崖顶远看的一棵树：一团卡片
  const q = cards(); reseed(17); const n = low ? 9 : 10; for (let i = 0; i < n; i++) { const v = 1 - 1.5 * (i + .5) / n, a = i * 2.39996, h = Math.sqrt(max(0, 1 - v * v)), c = [cos(a) * h * .62, .85 + v * .55, sin(a) * h * .62], s = span(.42, .6) * (low ? 1 : 1.16), th = a + 1.57 + (rnd() - .5), dep = .5 + .5 * smooth(-.6, .9, v); card(q, c, [cos(th) * s, 0, sin(th) * s], [-sin(th) * s * .35, s * .9, cos(th) * s * .35], new T.Vector3(c[0] * 1.3, v + .5, c[2] * 1.3).normalize().toArray(), i % 3 ? 0 : 1, [dep, dep, dep]); } return sewn(q);
}
export function tuft(kind) { // 贴地的一丛：0 草、1 蕨和矮灌木。颜色照地皮的，根那里和地一样，尖上亮一点：不然像贴上去的
  const q = cards(); reseed(5 + kind); for (let i = 0; i < (kind ? 4 : 3); i++) { const a = i * (kind ? .8 : 1.05) + kind, s = kind ? .55 : .5; card(q, [cos(a * 3) * .1, 0, sin(a * 3) * .1], [cos(a) * s, 0, sin(a) * s], [-sin(a) * .16 * (i % 2 ? 1 : -1), kind ? .75 : .62, cos(a) * .16 * (i % 2 ? 1 : -1)], [cos(a + 1.57) * .3, .95, sin(a + 1.57) * .3], kind ? 1 : 3, kind ? [1.45, 1.25, 1.35] : [1.62, 1.34, 1.75], 0, kind ? [.8, .7, .8] : [1.12, .95, 1.4]); } return sewn(q);
}
export function curtain() { // 岩台边垂下来的藤草
  const q = cards(); reseed(8); for (let i = 0; i < 3; i++) { const s = .8, x = (i - 1) * .55; card(q, [x, -.25 - .1 * i % 2, .14 + .1 * (i % 2)], [s, 0, (rnd() - .5) * .3], [0, -.85, .1], [0, .45, .9], 3, [.9, 1, .8]); } return sewn(q);
}

// ---------- 摆在哪里 ----------
export function planting(low) {
  reseed(2026); const out = { grass: [], fern: [], ledge: [], hill: [], bamboo: [] }, free = (x, z) => !onTerrace(x, z) && trodden(x, z) < .2 && !(abs(z - STAIR.z) < 2.6 && x > 26 && x < 49) && abs(across(x, z)) > 6.4;
  // 草：沿河两岸最密、最高，树下一圈，路边矮的一条，其余一片一片。最后一个数是多枯：路边踩过的黄一点
  const turf = (x, z, s, dry, worn = .2) => { if (x > -47 && x < 97 && z > -28 && !onTerrace(x, z) && trodden(x, z) < worn && !(abs(z - STAIR.z) < 2.1 && x > 26 && x < 49) && abs(across(x, z)) > 5.3) out.grass.push([x, land(x, z) - .03, z, s, dry]); }, share = (k) => Math.round((low ? 1300 : 4700) * k);
  for (let i = 0, n = share(.25); i < 20000 && out.grass.length < n; i++) { const x = span(-44, 96), side = rnd() < .66 ? -1 : 1, q = 5.35 + 5.6 * rnd() ** 1.7, z = riverZ(x) + side * q * 1.04; if (z < 62 && (q > 6.2 || noise(x * .5, side * 9) > .32)) turf(x, z, span(.38, .78) * (1.3 - .5 * smooth(5.5, 9, q)), .2 * rnd()); }
  for (let i = 0, n = share(.39); i < 20000 && out.grass.length < n; i++) { const t = TREES[i % TREES.length], a = rnd() * 6.283, r = t.s * (.75 + 3.4 * rnd() ** .8); turf(t.x + cos(a) * r, t.z + sin(a) * r, span(.24, .52), .3 * rnd()); }
  for (let i = 0, n = share(.57); i < 90000 && out.grass.length < n; i++) { const p = [PATH, PATH2, PATH3][i % 3], k = 1 + Math.floor(rnd() * (p.length - 1)), t = rnd(), [ax, az] = p[k - 1], [bx, bz] = p[k], l = hypot(bx - ax, bz - az), o = (rnd() < .5 ? -1 : 1) * span(.95, 3.1), x = ax + (bx - ax) * t - (bz - az) / l * o, z = az + (bz - az) * t + (bx - ax) / l * o, w = trodden(x, z); if (w > .02) turf(x, z, span(.15, .3) * (1.25 - w), .5 + .5 * rnd(), .55); }
  for (let i = 0, n = share(1); i < 9000 && out.grass.length < n; i++) { const x = rnd() < .38 ? span(46, 96) : span(-46, 96), z = span(-27, 34); if (across(x, z) > 0 || fbm(x * .12, z * .12) < .38 && rnd() < .7 || rnd() < .8 * smooth(6, 15, offPath(x, z))) continue; const size = span(.3, .62) * (1 + .5 * smooth(9, 2, abs(z + 22))); for (let k = 0; k < 5 && out.grass.length < n; k++) { const a = k * 2.4 + i, r = k * .17 * (1 + rnd()); turf(x + cos(a) * r, z + sin(a) * r, size * (1.1 - k * .12), .35 * rnd()); } }
  for (let i = 0, n = low ? 90 : 260; i < 9000 && out.fern.length < n; i++) { const x = span(-46, 90), z = span(-30, 40), y = land(x, z); if (free(x, z) && (y > 2.2 || abs(across(x, z)) < 9.5) && z < 38) out.fern.push([x, y - .05, z, span(.7, 1.7)]); }
  for (const [x, z, s] of [[31, -7.5, 1], [15, -10, .95], [-20, -8, 1.05], [-37, 6, .9], [80, -18, 1.1], [72, 26.6, .7], [-33, 33, .75]]) out.bamboo.push([x, land(x, z) - .1, z, s]);
  for (let i = 0, n = low ? 190 : 420; i < 9000 && out.ledge.length < n; i++) { const s = span(20, FALL + 60), y = ledges[i % 3] + span(-.2, .9), [x, z] = face(s, y), [nx, nz] = inward(s); if (abs(s - FALL) < 7 || abs(s - S19) < 7 && y < 25 || rnd() < .25 + smooth(60, 160, x) * .5) continue; out.ledge.push([x + nx * .4, height(s, y) + .1, z + nz * .4, span(.7, 1.9), Math.atan2(-nx, -nz)]); }
  // 崖顶、南坡、东边谷口的树
  for (let i = 0, n = low ? 260 : 560; i < 20000 && out.hill.length < n; i++) { const side = rnd(); if (side < .34) { const s = span(4, LENGTH - 6), d = 2.5 + 40 * rnd() ** 1.6, [x, y, z] = plateau(s, d); out.hill.push([x, y - .5, z, span(2.4, 4.8)]); } else { const x = span(-60, 270), z = span(36, 150), a = across(x, z); if (x < 0 && z < 104 + x * .3 && (a < 20 || x < -30)) continue; if (a > 12 && a < 95 && noise(x * .05, z * .05) > .22 && sAtFar(x, z)) out.hill.push([x, land(x, z) - .4, z, span(2.6, 5) * (a < 26 ? .8 : 1)]); } }
  for (let i = 0; i < (low ? 26 : 60); i++) { const x = span(100, 260), z = span(-36, 28); if (abs(across(x, z)) > 9) out.hill.push([x, land(x, z) - .4, z, span(2.4, 4.2)]); }
  return out;
}
const sAtFar = (x, z) => { const s = sAt(x, z), [lx, lz] = line(s), [nx, nz] = inward(s); return (x - lx) * nx + (z - lz) * nz < -4; };
