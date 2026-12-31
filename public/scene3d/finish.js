// 静山寺 · 天上各处共用的「收工」（#712）：倒角、圆滑法线、凹处压暗、宝石和金银的纹理、反光用的环境贴图。
// 都在程序里算，不下载；几何和压暗在建场景时算好，每格只多一两次取贴图。手机：不倒角、不细分、少取一次贴图。
// 宝光是洁净的：只有深浅、纹脉和反光的变化，没有污渍、磨损。怎么接、发布前核对什么，见 docs/sutra/finish.md。
//   const fin = createFinish({ renderer, lowPower });
//   new Mould()…box(…) { for (const f of fin.box(x0, y0, z0, x1, y1, z1)) this.quad(...f, col); }
//   const g = fin.polish(mould.done(), { ground: 0 });   // 圆滑法线 + 凹处压暗，压暗写进顶点颜色
//   const mat = fin.dress(new MeshStandardMaterial({ vertexColors: true }));  // 或在自己的着色器里用 FIN_GLSL
//   scene.environment = (await fin.reflections({ zenith, sky, horizon, ground })).texture;
import * as T from '../vendor/three.module.min.js';
import { atOnce, pacer, rehearsed } from './warm.js';

// ---------- 倒角的盒子 ----------
// 回传一组四角面（逆时针朝外），第四点和第三点相同的是三角形。bottom = false：底面、底边不做（贴地或看不见的）
export function chamferBox(x0, y0, z0, x1, y1, z1, r, bottom = y0 > .02) {
  const lo = [x0, y0, z0], hi = [x1, y1, z1], mid = lo.map((v, i) => (v + hi[i]) / 2), out = [];
  r = Math.max(0, Math.min(r, ...lo.map((v, i) => (hi[i] - v) * .3)));
  const at = (axis, s) => s.map((k, i) => { const e = k > 0 ? hi[i] : lo[i]; return i === axis || (i === 1 && k < 0 && !bottom) ? e : e - k * r; });
  const put = (...q) => { // 照朝外的方向排
    const [a, b, c] = q, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (n.reduce((d, v, i) => d + v * (a[i] + c[i] - 2 * mid[i]), 0) < 0) q.reverse(); if (q.length === 3) q.push(q[2]); out.push(q);
  };
  const sign = (a, s, b, t, c, w) => { const v = [0, 0, 0]; v[a] = s; v[b] = t; v[c] = w; return v; };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (const s of [-1, 1]) {
      if (bottom || a !== 1 || s > 0) put(at(a, sign(a, s, b, -1, c, -1)), at(a, sign(a, s, b, 1, c, -1)), at(a, sign(a, s, b, 1, c, 1)), at(a, sign(a, s, b, -1, c, 1)));
      if (r > 0) for (const t of [-1, 1]) if (bottom || !(a === 1 && s < 0 || b === 1 && t < 0)) { const p = sign(a, s, b, t, c, -1), q = sign(a, s, b, t, c, 1); put(at(a, p), at(b, p), at(b, q), at(a, q)); }
    }
  }
  if (r > 0) for (const x of [-1, 1]) for (const y of bottom ? [-1, 1] : [1]) for (const z of [-1, 1]) put(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]));
  return out;
}

// ---------- 圆滑法线、凹处压暗 ----------
// 建场景时最贵的一段：里面不建小数组、不用 Math.hypot、Map，都是定长的数组和自己的散列表（量过，快三倍左右，见 docs/sutra/finish.md）
const WAYS = 24, DIRS = Float32Array.from({ length: WAYS * 3 }, (_, i) => { const k = Math.floor(i / 3), y = 1 - (k + .5) / WAYS * 2, q = Math.sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * q, y, Math.sin(a) * q][i % 3]; });
const STEPS = Float32Array.of(1.6, 2.7, 4, 5.8, 8, 11.5, 16), FADE = STEPS.map((s) => 1 - (s / 19) ** 1.4); // 几格远；后面几步查粗的格子，薄墙也不会漏
const mix3 = (a, b, c) => { let h = Math.imul(a, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15) ^ b, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13) ^ c, 0xc2b2ae35); return h ^ (h >>> 16); };
const roomy = (n) => { let c = 64; while (c < n) c *= 2; return c; };
// 几何占了哪些格子，再从表面往外看几个方向挡了多少。shut(p, n) → 0 空旷 … 1 全挡住
function occlusion(P, ground, most) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const cell = Math.max(.02, Math.cbrt((x1 - x0 + .1) * (y1 - y0 + .1) * (z1 - z0 + .1) / most)), per = 1 / cell; x0 -= cell; y0 -= cell; z0 -= cell;
  const dx = Math.floor((x1 - x0) * per) + 2, dy = Math.floor((y1 - y0) * per) + 2, dz = Math.floor((z1 - z0) * per) + 2, bx = (dx >> 2) + 1, by = (dy >> 2) + 1, bz = (dz >> 2) + 1;
  const fine = new Uint8Array(dx * dy * dz), rough = new Uint8Array(bx * by * bz);
  for (let t = 0; t < P.length; t += 9) {
    const ax = (P[t] - x0) * per, ay = (P[t + 1] - y0) * per, az = (P[t + 2] - z0) * per, ux = (P[t + 3] - P[t]) * per, uy = (P[t + 4] - P[t + 1]) * per, uz = (P[t + 5] - P[t + 2]) * per, vx = (P[t + 6] - P[t]) * per, vy = (P[t + 7] - P[t + 1]) * per, vz = (P[t + 8] - P[t + 2]) * per;
    const n = Math.max(1, Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz) * 1.1)), m = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) * 1.1));
    for (let i = 0; i <= n; i++) { const q = i / n, X = ax + ux * q, Y = ay + uy * q, Z = az + uz * q, end = Math.floor((1.0001 - q) * m);
      for (let j = 0; j <= end; j++) { const w = j / m, x = (X + vx * w) | 0, y = (Y + vy * w) | 0, z = (Z + vz * w) | 0, c = x + dx * (y + dy * z); if (fine[c] === 0) { fine[c] = 1; rough[(x >> 2) + bx * ((y >> 2) + by * (z >> 2))]++; } } }
  }
  const g = ground === null ? -1e9 : (ground - 1e-3 - y0) * per, open = ground === null;
  return (px, py, pz, nx, ny, nz) => {
    let sum = 0, all = 0; const X = (px - x0) * per + nx * .9, Y = (py - y0) * per + ny * .9, Z = (pz - z0) * per + nz * .9;
    for (let o = 0; o < WAYS * 3; o += 3) {
      const ex = DIRS[o], ey = DIRS[o + 1], ez = DIRS[o + 2], w = ex * nx + ey * ny + ez * nz; if (w < .22) continue; all += w;
      for (let k = 0; k < 7; k++) {
        const s = STEPS[k], y = Y + ey * s; if (y < g) { sum += w * FADE[k] * .7; break; }
        const x = X + ex * s, z = Z + ez * s; if (x < 0 || y < 0 || z < 0 || x >= dx || y >= dy || z >= dz) { if (open || ey >= 0) break; continue; }
        if (k < 4) { if (fine[(x | 0) + dx * ((y | 0) + dy * (z | 0))] === 1) { sum += w * FADE[k]; break; } }
        else { const hit = rough[(x >> 2) + bx * ((y >> 2) + by * (z >> 2))] / 14; if (hit >= 1) { sum += w * FADE[k]; break; } sum += w * FADE[k] * hit; }
      }
    }
    return sum / all;
  };
}
// 已经做好的模型（.bin）：只把凹处压暗，形体、顶点都不动。放在淡入以前做一次
export function darken(g, { shade = .75, ground = null, voxels = 1.5e5, skip = () => false } = {}) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index?.array, P = new Float32Array((ix?.length ?? p.count) * 3); for (let i = 0; i < P.length / 3; i++) { const v = ix ? ix[i] : i; P[i * 3] = p.getX(v); P[i * 3 + 1] = p.getY(v); P[i * 3 + 2] = p.getZ(v); }
  const shut = occlusion(P, ground, Math.min(voxels, 4e4 + P.length * 13));
  for (let i = 0; i < p.count; i++) if (!skip(i)) { const s = shut(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)), k = 1 - shade * Math.min(1, Math.max(0, s - .12) * 1.25); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  c.needsUpdate = true; return g;
}
// crease：两面夹角小于它就圆滑地接（度）；大于它的留住棱。shade：最暗处压掉几成。ground：地面的高（压暗底部），没有就 null。
// pack: ['shine', 0, 2]：压暗不乘进颜色，藏进这个属性（原来的数要小于第三个数），着色器里用 finUnpack 解开（#783）。没过 polish 的照样读，就是不暗。
// turned：三角形绕反了的也认（pack 都认）
// refine：压暗在一条边的中间差得比这多，就把那条边切开；0 不切。颜色超过 1 的自己发光，不压；发光写在别的属性里的，用 glow: ['mat', 2] 说明是哪一个
export const polish = (g, o) => atOnce(polishing(g, o));
function* polishing(g, { crease = 57, shade = .78, ground = null, refine = .15, shortest = .7, voxels = 3e5, glow = null, pack = null, turned = false } = {}) {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position.array, n = P.length / 9, N3 = n * 3, lim = Math.cos(crease * Math.PI / 180);
  const rest = Object.entries(src.attributes).filter(([k, a]) => !['position', 'normal', 'surface'].includes(k) && !a.isInstancedBufferAttribute).map(([k, a]) => ({ k, size: a.itemSize, a: a.array }));
  const G = pack || turned ? src.attributes.normal?.array : null, both = G && new Uint8Array(n); // 绕的方向和写的法线相反的（圆柱、花瓣常有）：法线照写的，压暗取两面里空旷的那一面，不然整根柱子都成了凹处
  // 每个角：同一点上、夹角不大的那些面，照面积平均。大面的法线几乎不动，倒角那一条就从一面匀到另一面
  const F = new Float32Array(N3), len = new Float32Array(n), turn = new Float32Array(N3), ids = new Int32Array(N3), next = new Int32Array(N3), first = new Int32Array(N3).fill(-1);
  const mask = roomy(N3 * 2) - 1, slot = new Int32Array(mask + 1).fill(-1), kx = new Int32Array(N3), ky = new Int32Array(N3), kz = new Int32Array(N3); let points = 0;
  for (let c = 0; c < N3; c++) {
    const x = Math.round(P[c * 3] * 2000), y = Math.round(P[c * 3 + 1] * 2000), z = Math.round(P[c * 3 + 2] * 2000); let h = mix3(x, y, z) & mask, q;
    while ((q = slot[h]) >= 0 && (kx[q] !== x || ky[q] !== y || kz[q] !== z)) h = (h + 1) & mask;
    if (q < 0) { q = slot[h] = points++; kx[q] = x; ky[q] = y; kz[q] = z; }
    ids[c] = q; next[c] = first[q]; first[q] = c;
  }
  for (let t = 0; t < n; t++) {
    const o = t * 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz;
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z) || 1e-12; if (G && (G[o] + G[o + 3] + G[o + 6]) * x + (G[o + 1] + G[o + 4] + G[o + 7]) * y + (G[o + 2] + G[o + 5] + G[o + 8]) * z < 0) { x = -x; y = -y; z = -z; both[t] = 1; } F[t * 3] = x; F[t * 3 + 1] = y; F[t * 3 + 2] = z; len[t] = l;
    const a = Math.atan2(l, ux * vx + uy * vy + uz * vz), b = Math.atan2(l, -(ux * wx + uy * wy + uz * wz)); turn[t * 3] = a; turn[t * 3 + 1] = b; turn[t * 3 + 2] = Math.max(0, Math.PI - a - b); // 每个角张多大：四角面切成两个三角形时，两边算得一样重
  }
  yield; const N = new Float32Array(N3 * 3);
  for (let c = 0; c < N3; c++) {
    if ((c & 16383) === 16383) yield;
    const t = (c / 3) | 0, a = F[t * 3], b = F[t * 3 + 1], d = F[t * 3 + 2], least = lim * len[t]; let x = 0, y = 0, z = 0;
    for (let e = first[ids[c]]; e >= 0; e = next[e]) { const s = (e / 3) | 0, X = F[s * 3], Y = F[s * 3 + 1], Z = F[s * 3 + 2]; if (X * a + Y * b + Z * d >= least * len[s]) { const w = turn[e]; x += X * w; y += Y * w; z += Z * w; } }
    const l = Math.sqrt(x * x + y * y + z * z) || 1; N[c * 3] = x / l; N[c * 3 + 1] = y / l; N[c * 3 + 2] = z / l;
  }
  yield; const shut = shade > 0 ? occlusion(P, ground, Math.min(voxels, 4e4 + n * 120)) : null;
  yield; // 位置、法线、颜色……都一样的角并成一个顶点；压暗每个顶点只算一次
  const E = rest.reduce((k, r) => k + r.size, 0), at = (key, i = 0) => { let o = 0; for (const r of rest) { if (r.k === key) return o + i; o += r.size; } return -1; }, X = new Float32Array(N3 * E); // 其余的属性排成一列
  { let o = 0; for (const r of rest) { for (let c = 0; c < N3; c++) for (let i = 0; i < r.size; i++) X[c * E + o + i] = r.a[c * r.size + i]; o += r.size; } }
  let cap = N3 + 256, vp = new Float32Array(cap * 3), vn = new Float32Array(cap * 3), ve = new Float32Array(cap * E), vs = new Float32Array(cap), mate = new Int32Array(cap), many = 0, index = new Uint32Array(N3 * 2), used = 0;
  const longer = (a, l) => { const b = new a.constructor(l); b.set(a); return b; }, head = new Int32Array(points).fill(-1), tint = at('color'), lamp = glow ? at(...glow) : -1, hold = pack ? at(...pack) : -1;
  const vert = (c) => {
    const x = N[c * 3], y = N[c * 3 + 1], z = N[c * 3 + 2], q = ids[c]; let s = -1;
    find: for (let v = head[q]; v >= 0; v = mate[v]) {
      if (Math.abs(vn[v * 3] - x) + Math.abs(vn[v * 3 + 1] - y) + Math.abs(vn[v * 3 + 2] - z) > .006) continue; s = vs[v];
      for (let i = 0, o = v * E, p = c * E; i < E; i++) if (Math.abs(ve[o + i] - X[p + i]) > .002) continue find; return v;
    }
    const v = many++; vp[v * 3] = P[c * 3]; vp[v * 3 + 1] = P[c * 3 + 1]; vp[v * 3 + 2] = P[c * 3 + 2]; vn[v * 3] = x; vn[v * 3 + 1] = y; vn[v * 3 + 2] = z; for (let i = 0; i < E; i++) ve[v * E + i] = X[c * E + i];
    if (s < 0 && shut) { s = shut(P[c * 3], P[c * 3 + 1], P[c * 3 + 2], x, y, z); if (both?.[(c / 3) | 0]) s = Math.min(s, shut(P[c * 3], P[c * 3 + 1], P[c * 3 + 2], -x, -y, -z)); } vs[v] = Math.max(0, s); mate[v] = head[q]; head[q] = v; return v;
  };
  const deep = shut && refine ? 5 : 0, short = shortest * shortest;
  let edges = 0, room = deep ? 4096 : 1, ea = new Int32Array(room).fill(-1), eb = new Int32Array(room), em = new Int32Array(room); // 切过、量过的边
  const spot = (a, b) => { let h = mix3(a, b, 7) & (room - 1); while (ea[h] >= 0 && (ea[h] !== a || eb[h] !== b)) h = (h + 1) & (room - 1); return h; };
  const half = (a, b) => { // 一条边的中点：差得多才切
    const ax = vp[a * 3], ay = vp[a * 3 + 1], az = vp[a * 3 + 2], bx = vp[b * 3], by = vp[b * 3 + 1], bz = vp[b * 3 + 2]; if ((ax - bx) * (ax - bx) + (ay - by) * (ay - by) + (az - bz) * (az - bz) < short) return -1;
    if (a > b) { const t = a; a = b; b = t; } let h = spot(a, b); if (ea[h] >= 0) return em[h];
    const px = (ax + bx) / 2, py = (ay + by) / 2, pz = (az + bz) / 2; let x = vn[a * 3] + vn[b * 3], y = vn[a * 3 + 1] + vn[b * 3 + 1], z = vn[a * 3 + 2] + vn[b * 3 + 2]; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
    const d = shut(px, py, pz, x, y, z); let v = -1;
    if (Math.abs(d - (vs[a] + vs[b]) / 2) > refine) {
      if (many >= cap) { cap *= 2; vp = longer(vp, cap * 3); vn = longer(vn, cap * 3); ve = longer(ve, cap * E); vs = longer(vs, cap); mate = longer(mate, cap); }
      v = many++; vp[v * 3] = px; vp[v * 3 + 1] = py; vp[v * 3 + 2] = pz; vn[v * 3] = x; vn[v * 3 + 1] = y; vn[v * 3 + 2] = z; for (let i = 0; i < E; i++) ve[v * E + i] = (ve[a * E + i] + ve[b * E + i]) / 2; vs[v] = d; mate[v] = -1;
    }
    if (++edges * 2 > room) { const oa = ea, ob = eb, om = em; room *= 4; ea = new Int32Array(room).fill(-1); eb = new Int32Array(room); em = new Int32Array(room); for (let i = 0; i < oa.length; i++) if (oa[i] >= 0) { const k = spot(oa[i], ob[i]); ea[k] = oa[i]; eb[k] = ob[i]; em[k] = om[i]; } h = spot(a, b); }
    ea[h] = a; eb[h] = b; em[h] = v; return v;
  };
  const cut = (a, b, c, deep) => {
    const x = deep ? half(a, b) : -1, y = deep ? half(b, c) : -1, z = deep ? half(c, a) : -1, d = deep - 1, X = x >= 0, Y = y >= 0, Z = z >= 0;
    if (X && Y && Z) { cut(a, x, z, d); cut(x, b, y, d); cut(z, y, c, d); cut(x, y, z, d); }
    else if (X && Y) { cut(x, b, y, d); cut(a, x, y, d); cut(a, y, c, d); } else if (Y && Z) { cut(y, c, z, d); cut(b, y, z, d); cut(b, z, a, d); } else if (Z && X) { cut(z, a, x, d); cut(c, z, x, d); cut(c, x, b, d); }
    else if (X) { cut(a, x, c, d); cut(x, b, c, d); } else if (Y) { cut(b, y, a, d); cut(y, c, a, d); } else if (Z) { cut(c, z, b, d); cut(z, a, b, d); }
    else { if (used + 3 > index.length) index = longer(index, index.length * 2); index[used++] = a; index[used++] = b; index[used++] = c; }
  };
  yield; for (let t = 0; t < n; t++) { if ((t & 511) === 511) yield; const a = vert(t * 3), b = vert(t * 3 + 1), c = vert(t * 3 + 2); if (many + 3 > cap) { cap *= 2; vp = longer(vp, cap * 3); vn = longer(vn, cap * 3); ve = longer(ve, cap * E); vs = longer(vs, cap); mate = longer(mate, cap); } cut(a, b, c, deep); }
  if (shut && hold >= 0) for (let v = 0; v < many; v++) ve[v * E + hold] += (pack[2] ?? 2) * Math.round(127 * shade * Math.min(1, vs[v] * 1.25));
  else if (shut && tint >= 0) for (let v = 0; v < many; v++) {
    const o = v * E + tint; if (Math.max(ve[o], ve[o + 1], ve[o + 2]) > 1) continue;
    const k = 1 - shade * Math.min(1, vs[v] * 1.25) * (lamp < 0 ? 1 : Math.max(0, 1 - ve[v * E + lamp] * 2)); ve[o] *= k; ve[o + 1] *= k; ve[o + 2] *= k;
  }
  yield; const made = new T.BufferGeometry(); made.setAttribute('position', new T.BufferAttribute(vp.slice(0, many * 3), 3)); made.setAttribute('normal', new T.BufferAttribute(vn.slice(0, many * 3), 3));
  for (const r of rest) { yield; const a = new Float32Array(many * r.size), o = at(r.k); for (let v = 0; v < many; v++) for (let i = 0; i < r.size; i++) a[v * r.size + i] = ve[v * E + o + i]; made.setAttribute(r.k, new T.BufferAttribute(a, r.size)); }
  made.setIndex(new T.BufferAttribute(many < 65536 ? Uint16Array.from(index.subarray(0, used)) : index.slice(0, used), 1)); made.computeBoundingSphere(); made.computeBoundingBox();
  if (src !== g) src.dispose(); g.dispose(); return made;
}

// ---------- 纹理：一张四格的图，各处共用 ----------
// 红：低频的云；绿：纹脉；蓝、alpha：细微起伏的两个方向的斜率（.5 = 平）
let shared = null;
export function finishTexture(n = 256) {
  if (shared) return shared;
  let seed = 712; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, ease = (t) => t * t * (3 - 2 * t);
  const fbm = (cell, last, keep) => { const v = new Float32Array(n * n); let sum = 0;
    for (let amp = 1; cell >= last; cell /= 2, amp *= keep) { const m = n / cell, grid = Float32Array.from({ length: m * m }, rnd); sum += amp;
      for (let y = 0; y < n; y++) { const b = Math.floor(y / cell), fy = ease(y / cell - b), r0 = b * m, r1 = ((b + 1) % m) * m; for (let x = 0; x < n; x++) { const a = Math.floor(x / cell), c = (a + 1) % m, fx = ease(x / cell - a); v[x + y * n] += amp * ((grid[a + r0] * (1 - fx) + grid[c + r0] * fx) * (1 - fy) + (grid[a + r1] * (1 - fx) + grid[c + r1] * fx) * fy); } } }
    return v.map((q) => q / sum); };
  const spread = (v) => { let a = 1, b = 0; for (const q of v) { a = Math.min(a, q); b = Math.max(b, q); } return v.map((q) => (q - a) / (b - a)); };
  const cloud = spread(fbm(128, 8, .5)), bendX = fbm(64, 8, .5), bendY = fbm(64, 8, .5), base = fbm(64, 4, .5), fine = fbm(16, 2, .62), w = (v) => ((Math.round(v) % n) + n) % n, px = new Uint8Array(n * n * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const at = (v, x, y) => v[w(x) + w(y) * n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x + y * n, v = at(base, x + (bendX[i] - .5) * 90, y + (bendY[i] - .5) * 90), vein = Math.max(0, 1 - Math.abs(v - .5) * 14) ** 1.6 + .45 * Math.max(0, 1 - Math.abs(at(base, x + 90, y + 40) - .47) * 22);
    px.set([byte(cloud[i] * 255), byte(Math.min(1, vein) * 255), byte(127.5 + (at(fine, x + 1, y) - at(fine, x - 1, y)) * 420), byte(127.5 + (at(fine, x, y + 1) - at(fine, x, y - 1)) * 420)], i * 4);
  }
  const t = new T.DataTexture(px, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return shared = t;
}

// 近处的细纹（#783）：两层，0 是上面那一张，1 是金银：一锤一锤打出来的浅窝、窝边磨亮。红：高低；绿：磨得亮不亮；蓝、alpha：斜率。
// 宝石和金银各取一层，和原来一样只取一次
let fine = null;
export function fineTexture(n = 256) {
  if (fine) return fine; const old = finishTexture(n).image.data, px = new Uint8Array(n * n * 8), h = new Float32Array(n * n); px.set(old);
  let seed = 783; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, m = 26, cell = n / m, P = Float32Array.from({ length: m * m * 2 }, rnd), byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.floor(x / cell), j = Math.floor(y / cell); let a = 9, b = 9;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const k = ((i + u + m) % m + ((j + v + m) % m) * m) * 2, dx = i + u + P[k] - x / cell, dy = j + v + P[k + 1] - y / cell, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const rim = Math.sqrt(b) - Math.sqrt(a), o = (x + y * n) * 4; h[x + y * n] = .64 - .07 * Math.min(1, rim * 1.3) ** .8 + .24 * (old[o] / 255 - .5) + .06 * (old[o + 1] / 255); // 窝底低、边上高
  }
  const at = (x, y) => h[((x + n) % n) + ((y + n) % n) * n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = x + y * n; px.set([byte(h[i] * 255), old[((x + 97) % n + ((y + 61) % n) * n) * 4], byte(127.5 + (at(x + 1, y) - at(x - 1, y)) * 480), byte(127.5 + (at(x, y + 1) - at(x, y - 1)) * 480)], (n * n + i) * 4); }
  const t = new T.DataArrayTexture(px, n, n, 2); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return fine = t;
}

// 着色器里用：finTone(颜色, 世界坐标) 回传加了纹脉的颜色，并填好
//   finGold、finSilver（是不是金、银，照颜色认）、finRough（粗糙）、finBend（世界坐标里法线该偏多少）、finClear（薄处透光的强弱）
// 一次取样顾到各个朝向：三个轴斜着投到同一张图上，不用三面各取一次
//   #define FIN_CAST：金银照铸出来的样子（#783），和高精度件（carve-material.js）同一套算法，远近换的时候颜色接得上。要有 finFine（fineTexture()）。
//     先把 finOpen 填好（1 空旷 … 0 凹处），finTone 回传的金色就已经有深有浅；再用 finMetal 上光，天要先过 finMirror。FIN_GILT 是金的底色，FIN_EARTH 是地上映回来的光
export const FIN_UNPACK = 'float finUnpack(inout float v,float s){ float k=floor(v/s+.001); v-=k*s; k=1.-k/127.; return k*mix(.55,1.,smoothstep(.3,.95,k)); }\n'; // 顶点着色器用：polish 的 pack 藏进去的压暗。空旷的照旧，檐下、柱后、龛里再沉一档
// 铸金：和 carve-material.js 的 castGold 同一条。cav 高低（0 凹处，1 最高），cloud 低频的云；凹处深褐、铸面微粗、棱上磨亮
export const CAST_GLSL = `vec3 castGold(vec3 c,float cav,float cloud,out float rough){ float patina=smoothstep(.3,.7,cloud), burn=smoothstep(.42,.8,cav)*(.45+.75*patina), k=clamp(smoothstep(.1,.62,cav)*(.66+.44*patina)+.35*burn,0.,1.);
  rough=mix(.62,.22,burn); return pow(max(c,vec3(.001)),vec3(1.45-.45*k))*mix(.30,1.12,k); }`;
// 近处的细纹：朝哪一面（finFace，世界坐标）就照哪一面铺，窝是圆的；边长先从位置算好，两面相接的那一条线上不会糊。
// 一点里有两三个细窝就开始淡，再远就没有：远处、斜看都不闪。layer 0 宝石、1 金银；顺便填好 finBend
export const DETAIL_GLSL = `uniform highp sampler2DArray finFine; vec3 finFace=vec3(0.,1.,0.);
vec4 finDetail(vec3 p,float layer){ vec3 w=abs(finFace), gx=dFdx(p)*.71, gy=dFdy(p)*.71, q=p*.71+.37; bool level=w.y>max(w.x,w.z), side=w.x>w.z; float far=max(dot(gx,gx),dot(gy,gy));
  vec4 b=vec4(mix(vec2(.454,.211),vec2(.58,.454),layer),.5,.5);
  if(far<3e-4){ vec2 u=level?q.xz:side?q.zy:q.xy; b=mix(b,textureLod(finFine,vec3(u,layer),.5*log2(far*65536.+1e-6)),1.-smoothstep(3e-5,3e-4,far)); } // 只取一次，远处不取；该取多细自己算好（65536 是 256 的平方）。写成三选一的 textureGrad 会三次都取，而且那种取法在 Intel 上特别慢
  vec2 g=(b.ba-.5)*2.; finBend=level?vec3(g.x,0.,g.y):side?vec3(0.,g.y,g.x):vec3(g,0.); return b; }`;
export const FIN_GLSL = `
uniform sampler2D finTex; float finGold=0., finSilver=0., finRough=.4, finClear=0., finDust=0.; vec3 finBend=vec3(0.), finRim=vec3(0.);
#ifdef FIN_CAST
#ifndef FIN_GILT
#define FIN_GILT vec3(1.31,.715,.215)
#endif
#ifndef FIN_EARTH
#define FIN_EARTH vec3(.30,.175,.075)
#endif
float finOpen=1.;
${DETAIL_GLSL}
${CAST_GLSL}
vec3 finCast(vec3 c,float high,float cloud){ float top=max(c.r,max(c.g,c.b)); cloud=mix(.5,cloud,.55); // 大块的深浅收一半，细的金边上才不会一段深一段浅
  c=mix(c*mix(1.12,1.31,finGold),top*FIN_GILT,.9*finGold*(1.-smoothstep(.08,.18,c.b/top))); // 太黄的才改色；已经照远看调好的（佛塔）只跟着提亮
  return castGold(c,high*mix(mix(.3,.62,finSilver),1.,smoothstep(.1,.75,finOpen)),cloud,finRough); } // 银的凹处是灰的，不发黑
// 映出来的天：地平线下是地上的暖光，天边一圈宫殿、树的暗影，遮住的地方映的是金自己
vec3 finMirror(vec3 sky,vec3 R,float rough){ float w=.05+rough*.55, t=(R.y-.05)/(.10+rough*.3); return mix(FIN_EARTH,mix(vec3(.62,.40,.17),sky,smoothstep(.15,.7,finOpen)),smoothstep(-w,w,R.y))*(1.-.55*exp(-t*t)*(1.-rough*.6)); }
// e：finMirror；amb：四周的光；lamp：灯的颜色；L：灯的方向
vec3 finMetal(vec3 c,vec3 N,vec3 V,vec3 e,vec3 amb,vec3 lamp,vec3 L){ float o=mix(finOpen,1.,.35*finSilver), h=max(dot(N,normalize(L+V)),0.), a=finRough*finRough+.02, fr=pow(1.-max(dot(N,V),0.),5.); a*=a; float d=h*h*(a-1.)+1., spec=min(a/(d*d)*.25,6.);
  vec3 soft=mix(e,vec3(dot(e,vec3(.35,.45,.2))),.68); float to=max(dot(N,L),0.); spec*=smoothstep(0.,.45,to); lamp*=to*smoothstep(.15,.7,finOpen); return c*((soft*1.05+amb*.30)*finOpen+lamp*(.22+spec*.55))+fr*.25*(1.-finRough)*e*finOpen; }
#endif
vec2 finUV(vec3 p){ return vec2(p.x+.6*p.y,p.z+.8*p.y); }
void finSort(vec3 c){ vec3 q=c/max(max(c.r,c.g),max(c.b,.001));
  finGold=step(.999,q.r)*smoothstep(.24,.36,q.g)*(1.-smoothstep(.2,.36,q.b)); finSilver=smoothstep(.0,.05,q.b-q.r)*step(.55,q.r)*(1.-smoothstep(.26,.32,q.b-q.r))*smoothstep(-.1,-.02,q.g-q.r); } // 紫的、偏青的是宝，不是银
vec3 finTone(vec3 c,vec3 p){
  #ifndef FIN_SORTED
    finSort(c);
  #endif
  vec2 uv=finUV(p); vec4 a=texture2D(finTex,uv*.137), b=a;
  #ifndef FIN_LOW
    #ifdef FIN_CAST
      b=finDetail(p,step(.5,max(finGold,finSilver)));
    #else
      b=texture2D(finTex,uv*.71+.37); vec2 g=(b.ba-.5)*2.; finBend=vec3(g.x,.6*g.x+.8*g.y,g.y);
    #endif
    finDust=smoothstep(.39,.5,length(b.ba-.5)*2.);
  #endif
  float top=max(max(c.r,c.g),max(c.b,.001)), low=min(c.r,min(c.g,c.b))/top, metal=max(finGold,finSilver), cloud=a.r, vein=clamp(a.g*.75+b.g*.55,0.,1.);
  #ifdef FIN_CAST
    #ifdef FIN_LOW
      b.r=.58;
    #endif
    if(metal>.5){ finClear=1.-metal; finRim=c; return finCast(c*(.9+.2*cloud),b.r,cloud); } // 金银不用算宝石那一大段
  #endif
  vec3 gem=c*(.62+.72*cloud);
  float blue=step(.999,c.b/top)*(1.-smoothstep(.2,.45,c.r/top)), red=step(.999,c.r/top)*(1.-smoothstep(.3,.6,low))*(1.-metal), pale=smoothstep(.45,.75,low)*(1.-metal);
  gem=mix(gem,gem*1.9+top*.05,vein*.55*(1.-pale));                                                 // 宝石里面的纹脉
  gem=mix(gem,vec3(.8,.52,.13),blue*finDust*smoothstep(.3,.65,cloud)*.85);                               // 琉璃里的金星
  if(red>0.) gem*=mix(1.,.72+.5*smoothstep(-.6,.6,sin(cloud*26.+uv.y*1.7+b.r*3.)),red*.75);                   // 玛瑙、赤珠的层纹
  if(pale>0.) gem=mix(gem,c*(.77+.33*cloud)*(1.-vein*vec3(.27,.18,.12))*(1.+.07*cos(vec3(0.,2.1,4.2)+cloud*15.+b.r*4.)),pale); // 砗磲、白玉：淡纹，一点虹光
  finRough=mix(.16+.2*b.r+.1*vein,.2+.24*b.r*a.r+.1*b.r,metal); finClear=1.-metal; finRim=mix(mix(c,vec3(top)*vec3(1.,.62,.24),blue*.6),c*vec3(1.05,.8,.82),pale); // 薄边透出的是另一色：青琉璃边金，砗磲、颇梨边红
  return mix(gem,c*(.84+.3*cloud-.1*vein*finGold),metal);
}
// 刻出来的线：h 是高低（米），n、v 是镜头座标里的法线和位置（-vViewPosition）；远了自己淡掉
vec3 finCarve(vec3 n,vec3 v,float h){ vec3 x=dFdx(v), y=dFdy(v), a=cross(y,n), b=cross(n,x); float d=dot(x,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*n-g); }
// 宝地照见身影（正法念处经卷四十「皆見自身」）：从地上的 p 往上反射出去的那条线，碰到站在 at 的访客就回传他的颜色；a = 0 是没碰到
vec4 finBody(vec3 p,vec3 at){ vec3 d=normalize(p-cameraPosition); d.y=abs(d.y); vec2 o=at.xz-p.xz; float l=dot(d.xz,d.xz)+1e-5, t=max(0.,dot(o,d.xz)/l), y=t*d.y, r=length(o-d.xz*t), w=y>1.42?.17:.31;
  return vec4(y>1.42?vec3(.62,.36,.22):vec3(.62,.13,.02),(1.-smoothstep(w*.55,w,r))*(1.-smoothstep(1.7,1.78,y))*(1.-.4*y)); }
vec3 finTurn(vec3 n,float k){ return normalize(n-(finBend-n*dot(finBend,n))*k); }
`;

// 只有一件的也写成实例，和别的宝作用同一个着色器，不必多编译一份（#758）。
// 实例会照自己站的位置有明有暗：dark+range*fract(sin(dot(xz,(12.9,78.2)))*43.7)。这一件不要明暗，就让实例偏一毫米左右、刚好算出 1，整件再移回来
export function single(geometry, material, dark, range, x = 0, y = 0, z = 0) {
  const m = new T.InstancedMesh(geometry, material, 1), off = Math.asin((1 - dark) / range / 43.7) / 12.9;
  m.setMatrixAt(0, new T.Matrix4().makeTranslation(off, 0, 0)); m.position.set(x - off, y, z); return m;
}

// cast：压暗已经乘在颜色里、花纹的凹处也画成暗金的（忉利天），就照金色暗了多少当成凹处：亮的部分还原，暗的交给铸金那一套。朝天的面（地上的花纹）不算凹处，只还原一半，花纹还在
const CAVE = `finFace=finN; { float top=max(diffuseColor.r,diffuseColor.g); finSort(diffuseColor.rgb); if(finGold>.5&&finLamp<=0.){ finOpen=max(clamp(top/.68,.12,1.),.85*smoothstep(.5,.9,finFace.y)); diffuseColor.rgb*=mix(1.,.68/max(top,.08),.8*step(top,.68)*(1.-.45*smoothstep(.5,.9,finFace.y))); } }`;
// 接到 three 自带的 MeshStandardMaterial 上；和别的 onBeforeCompile 可以叠着用（放在它们后面）
export function dress(material, { low = false, bump = .11, glow = .16, tag = '', cast = false, warm = false } = {}) { // warm：便宜的一种，多不到十个算式：金偏暖，凹处不映天，别的照旧
  const before = material.onBeforeCompile, tex = finishTexture();
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r); s.uniforms.finTex = { value: tex }; if (cast) s.uniforms.finFine = { value: fineTexture() };
    s.vertexShader = `varying vec3 finP; varying float finTint;${cast ? ' varying vec3 finN;' : ''}\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q=instanceMatrix*q;
      #endif
        finP=(modelMatrix*q).xyz; finTint=1.;${cast ? `
        finN=objectNormal;
      #ifdef USE_INSTANCING
        finN=mat3(instanceMatrix)*finN;
      #endif
        finN=mat3(modelMatrix)*finN;` : ''}
      #ifdef USE_INSTANCING
        finTint=.86+.22*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7); // 同样的构件也有明有暗
      #endif
      }`);
    s.fragmentShader = `${low ? '#define FIN_LOW\n' : ''}${cast ? '#define FIN_CAST\n#define FIN_SORTED\nvarying vec3 finN; ' : ''}varying vec3 finP; varying float finTint;\n${FIN_GLSL}` + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `float finLamp=max(0.,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-1.); ${cast ? CAVE : warm ? 'float finDeep=smoothstep(.06,.5,max(diffuseColor.r,diffuseColor.g));' : ''} diffuseColor.rgb=finTone(diffuseColor.rgb,finP)*finTint; float roughnessFactor=finRough;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(finGold,finSilver*.92)*(1.-min(1.,finLamp*2.)); ' + (cast ? '' : `diffuseColor.rgb=mix(diffuseColor.rgb,min(diffuseColor.rgb*vec3(${warm ? '1.34,1.06,.72' : '1.22,1.16,1.'}),vec3(1.)),metalnessFactor);`))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(normal-(viewMatrix*vec4(finBend,0.)).xyz*${bump.toFixed(3)}*(.35+${cast ? '1.6' : '.65'}*metalnessFactor));`)
      .replace('#include <lights_fragment_end>', cast ? '#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=mix(1.,finOpen,metalnessFactor);' : warm ? '#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=mix(1.,.35+.65*finDeep,metalnessFactor);' : '#include <lights_fragment_end>') // 凹处映不到天
      // 薄边透光：宝石的边上亮一圈自己的颜色；宫殿自己也有一点光明
      .replace('#include <emissivemap_fragment>', `float finEdge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
        totalEmissiveRadiance+=(diffuseColor.rgb*.35+finRim*1.9*finEdge)*${glow.toFixed(3)}*finClear+diffuseColor.rgb*(finLamp*.9+.03+${cast ? '.05' : '.15'}*metalnessFactor);`);
  };
  const key = material.customProgramCacheKey?.bind(material); material.customProgramCacheKey = () => `finish${low}${bump}${glow}${tag}${cast ? 'cast' : warm ? 'warm' : ''}${before ? key?.() : ''}`;
  return material;
}

// ---------- 反光：有明有暗的一圈天。金银只映得出周围，四周一片匀的话，金就成了黄漆 ----------
export async function reflections(renderer, { zenith = 0x4a78bd, sky = 0xb4d3e6, horizon = 0xfff0d6, ground = 0xb98a4c, light = [-.35, .8, .5], strength = 1 } = {}, signal) {
  const box = new T.Scene(), col = (hex) => ({ value: new T.Color(hex) });
  const shell = new T.Mesh(new T.SphereGeometry(50, 48, 32), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: col(zenith), b: col(sky), c: col(horizon), d: col(ground), l: { value: new T.Vector3(...light).normalize() }, k: { value: strength } },
    vertexShader: 'varying vec3 r; void main(){ r=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 r; uniform vec3 a,b,c,d,l; uniform float k; void main(){ vec3 v=normalize(r); float h=v.y, t=atan(v.z,v.x);
      vec3 o=mix(c*1.5,b,smoothstep(.0,.3,h)); o=mix(o,a*.8,smoothstep(.22,.8,h));
      float row=.5+.5*sin(t*9.+2.*sin(t*2.)), eave=smoothstep(-.04,.0,h)*(1.-smoothstep(.1+.08*row,.13+.08*row,h)); o=mix(o,d*mix(.25,.8,row),eave*.6);  // 天边一圈宫殿、树的暗影
      o=mix(o,d*(.4+.7*smoothstep(-1.,-.1,h)),1.-smoothstep(-.06,.0,h));                                                                    // 地上映回来的暖光
      o+=vec3(1.,.95,.84)*(7.*smoothstep(.93,.985,dot(v,l))+1.1*smoothstep(.6,.95,dot(v,l)));                                                 // 一大片柔光
      o+=vec3(1.,.93,.8)*1.6*smoothstep(.9,.97,cos(t*3.+.6))*smoothstep(.2,.3,h)*(1.-smoothstep(.5,.62,h));                                  // 三扇亮窗：转头时金面上有光走过
      gl_FragColor=vec4(o*k,1.); }` }));
  box.add(shell); const made = await environment(renderer, box, signal); shell.geometry.dispose(); shell.material.dispose(); return made;
}

// 把 box 里的天做成反光用的环境；着色器先编译好再画（warm.js）
// 反光的环境还没做好时的替身：大小一样，着色器就是同一个，可以先送去编译（#758）
export const environmentStand = () => Object.assign(new T.Texture({ width: 768, height: 1024 }), { mapping: T.CubeUVReflectionMapping });
export const environment = (renderer, box, signal) => rehearsed(renderer, (r, dry) => { const gen = new T.PMREMGenerator(r), made = gen.fromScene(box, .015, .1, 100); if (dry) return () => { made.dispose(); gen.dispose(); }; gen.dispose(); return made; }, signal);

export function createFinish({ renderer = null, lowPower = false, bevel = .035, signal } = {}) {
  const rest = pacer(signal); // 建场景中间让出主线程：await fin.rest()；一大件用 await fin.smooth(几何, …)，和 polish 做出来的一样，中间会让
  const own = (o) => ({ ...o, ...(lowPower ? { refine: 0, voxels: 1.5e5 } : {}) });
  return {
    rest, smooth: (g, o = {}) => rest.run(polishing(g, own(o))),
    low: lowPower, texture: finishTexture(), get fine() { return fineTexture(); },
    // 太小的（最短边不到 13 厘米）和手机：照旧的直角盒子，只有六面
    box: (x0, y0, z0, x1, y1, z1, r = bevel) => chamferBox(x0, y0, z0, x1, y1, z1, lowPower || Math.min(x1 - x0, y1 - y0, z1 - z0) < .13 ? 0 : r),
    polish: (g, o = {}) => polish(g, own(o)),
    dress: (m, o = {}) => dress(m, { low: lowPower, ...o }),
    reflections: async (o) => (renderer ? reflections(renderer, o, signal) : null),
  };
}
