// 静山寺 · 天上各处共用的「收工」（#712）：倒角、圆滑法线、凹处压暗、宝石和金银的纹理、反光用的环境贴图。
// 都在程序里算，不下载；几何和压暗在建场景时算好，每格只多一两次取贴图。手机：不倒角、不细分、少取一次贴图。
// 宝光是洁净的：只有深浅、纹脉和反光的变化，没有污渍、磨损。怎么接、发布前核对什么，见 docs/sutra/finish.md。
//   const fin = createFinish({ renderer, lowPower });
//   new Mould()…box(…) { for (const f of fin.box(x0, y0, z0, x1, y1, z1)) this.quad(...f, col); }
//   const g = fin.polish(mould.done(), { ground: 0 });   // 圆滑法线 + 凹处压暗，压暗写进顶点颜色
//   const mat = fin.dress(new MeshStandardMaterial({ vertexColors: true }));  // 或在自己的着色器里用 FIN_GLSL
//   scene.environment = fin.reflections({ zenith, sky, horizon, ground }).texture;
import * as T from '../vendor/three.module.min.js';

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
function hasher() { // 整数座标 → 编号
  let cap = 4096, slot = new Int32Array(cap).fill(-1), wide = 0; const keys = [];
  const spot = (k, o) => { let h = 0; for (let i = 0; i < wide; i++) h = Math.imul(h ^ k[o + i], 0x9e3779b1) ^ (h >>> 13); return (h ^ (h >>> 16)) & (cap - 1); };
  const grow = () => { cap *= 4; slot = new Int32Array(cap).fill(-1); for (let s = 0; s < me.count; s++) { let h = spot(keys, s * wide); while (slot[h] >= 0) h = (h + 1) & (cap - 1); slot[h] = s; } };
  const me = { count: 0, id(k) {
    wide = k.length; if (me.count * 2 > cap) grow();
    for (let h = spot(k, 0); ; h = (h + 1) & (cap - 1)) { const s = slot[h]; if (s < 0) { slot[h] = me.count; keys.push(...k); return me.count++; } let i = 0; while (i < wide && keys[s * wide + i] === k[i]) i++; if (i === wide) return s; }
  } };
  return me;
}
const WAYS = 32, DIRS = Float32Array.from({ length: WAYS * 3 }, (_, i) => { const k = Math.floor(i / 3), y = 1 - (k + .5) / WAYS * 2, q = Math.sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * q, y, Math.sin(a) * q][i % 3]; });
const STEPS = [1.6, 2.7, 4, 5.8, 8, 11.5, 16]; // 几格远；后面几步查粗的格子，薄墙也不会漏
// 几何占了哪些格子，再从表面往外看几个方向挡了多少。shut(p, n) → 0 空旷 … 1 全挡住
function occlusion(P, ground, most) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  const size = hi.map((v, i) => v - lo[i]), cell = Math.max(.02, Math.cbrt((size[0] + .1) * (size[1] + .1) * (size[2] + .1) / most)), dim = size.map((v) => Math.floor(v / cell) + 3), org = lo.map((v) => v - cell);
  const fine = new Uint8Array(dim[0] * dim[1] * dim[2]), big = dim.map((v) => (v >> 2) + 1), rough = new Uint8Array(big[0] * big[1] * big[2]);
  for (let t = 0; t < P.length; t += 9) {
    const a = [P[t], P[t + 1], P[t + 2]], u = [P[t + 3] - a[0], P[t + 4] - a[1], P[t + 5] - a[2]], v = [P[t + 6] - a[0], P[t + 7] - a[1], P[t + 8] - a[2]];
    const n = Math.max(1, Math.ceil(Math.hypot(...u) / cell * 1.1)), m = Math.max(1, Math.ceil(Math.hypot(...v) / cell * 1.1));
    for (let i = 0; i <= n; i++) for (let j = 0, q = i / n; j <= m; j++) { const w = j / m; if (q + w > 1.0001) break;
      const x = Math.floor((a[0] + u[0] * q + v[0] * w - org[0]) / cell), y = Math.floor((a[1] + u[1] * q + v[1] * w - org[1]) / cell), z = Math.floor((a[2] + u[2] * q + v[2] * w - org[2]) / cell);
      const c = x + dim[0] * (y + dim[1] * z); if (!fine[c]) { fine[c] = 1; rough[(x >> 2) + big[0] * ((y >> 2) + big[1] * (z >> 2))]++; } }
  }
  const fade = STEPS.map((s) => 1 - (s / 19) ** 1.4), floor = ground === null ? -1e9 : ground - 1e-3;
  return (px, py, pz, nx, ny, nz) => {
    let sum = 0, all = 0; const X = (px - org[0]) / cell + nx * .9, Y = (py - org[1]) / cell + ny * .9, Z = (pz - org[2]) / cell + nz * .9, g = (floor - org[1]) / cell;
    for (let o = 0; o < WAYS * 3; o += 3) {
      const dx = DIRS[o], dy = DIRS[o + 1], dz = DIRS[o + 2], w = dx * nx + dy * ny + dz * nz; if (w < .22) continue; all += w;
      for (let k = 0; k < STEPS.length; k++) {
        const s = STEPS[k], y = Y + dy * s; if (y < g) { sum += w * fade[k] * .7; break; }
        const x = X + dx * s, z = Z + dz * s; if (x < 0 || y < 0 || z < 0 || x >= dim[0] || y >= dim[1] || z >= dim[2]) { if (ground === null || dy >= 0) break; continue; }
        const i = x | 0, j = y | 0, l = z | 0, hit = k < 4 ? fine[i + dim[0] * (j + dim[1] * l)] : Math.min(1, rough[(i >> 2) + big[0] * ((j >> 2) + big[1] * (l >> 2))] / 14);
        if (hit) { sum += w * fade[k] * hit; if (hit >= 1) break; }
      }
    }
    return sum / all;
  };
}
// crease：两面夹角小于它就圆滑地接（度）；大于它的留住棱。shade：最暗处压掉几成。ground：地面的高（压暗底部），没有就 null。
// refine：压暗在一条边的中间差得比这多，就把那条边切开；0 不切。颜色超过 1 的自己发光，不压；发光写在别的属性里的，用 glow: ['mat', 2] 说明是哪一个
export function polish(g, { crease = 57, shade = .78, ground = null, refine = .15, shortest = .7, voxels = 6e5, glow = null } = {}) {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position.array, n = P.length / 9, lim = Math.cos(crease * Math.PI / 180);
  const rest = Object.entries(src.attributes).filter(([k, a]) => !['position', 'normal', 'surface'].includes(k) && !a.isInstancedBufferAttribute).map(([k, a]) => ({ k, size: a.itemSize, a: a.array }));
  // 每个角：同一点上、夹角不大的那些面，照面积平均。大面的法线几乎不动，倒角那一条就从一面匀到另一面
  const F = new Float32Array(n * 3), ids = new Int32Array(n * 3), points = hasher(), next = new Int32Array(n * 3).fill(-1), first = [];
  for (let t = 0; t < n; t++) {
    const o = t * 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
    F[t * 3] = uy * vz - uz * vy; F[t * 3 + 1] = uz * vx - ux * vz; F[t * 3 + 2] = ux * vy - uy * vx;
    for (let j = 0; j < 3; j++) { const c = t * 3 + j, q = points.id([Math.round(P[o + j * 3] * 2000), Math.round(P[o + j * 3 + 1] * 2000), Math.round(P[o + j * 3 + 2] * 2000)]); ids[c] = q; next[c] = first[q] ?? -1; first[q] = c; }
  }
  const N = new Float32Array(n * 9), len = new Float32Array(n); for (let t = 0; t < n; t++) len[t] = Math.hypot(F[t * 3], F[t * 3 + 1], F[t * 3 + 2]) || 1e-12;
  const turn = new Float32Array(n * 3); // 每个角张多大：四角面切成两个三角形时，两边算得一样重
  for (let c = 0; c < n * 3; c++) { const o = (c / 3 | 0) * 9, a = o + c % 3 * 3, b = o + (c + 1) % 3 * 3, d = o + (c + 2) % 3 * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; turn[c] = Math.atan2(len[c / 3 | 0], ux * vx + uy * vy + uz * vz); }
  for (let c = 0; c < n * 3; c++) {
    const t = c / 3 | 0, a = F[t * 3], b = F[t * 3 + 1], d = F[t * 3 + 2]; let x = 0, y = 0, z = 0;
    for (let e = first[ids[c]]; e >= 0; e = next[e]) { const s = e / 3 | 0; if (F[s * 3] * a + F[s * 3 + 1] * b + F[s * 3 + 2] * d >= lim * len[s] * len[t]) { const w = turn[e]; x += F[s * 3] * w; y += F[s * 3 + 1] * w; z += F[s * 3 + 2] * w; } }
    const l = Math.hypot(x, y, z) || 1; N[c * 3] = x / l; N[c * 3 + 1] = y / l; N[c * 3 + 2] = z / l;
  }
  const shut = shade > 0 ? occlusion(P, ground, Math.min(voxels, 6e4 + n * 150)) : null;
  // 位置、法线、颜色……都一样的角并成一个顶点；压暗每个顶点只算一次
  const E = rest.reduce((k, r) => k + r.size, 0), at = (key, i = 0) => { let o = 0; for (const r of rest) { if (r.k === key) return o + i; o += r.size; } return -1; };
  const vp = [], vn = [], ve = [], vs = [], mate = [], head = new Int32Array(points.count).fill(-1), index = [], tint = at('color'), lamp = glow ? at(...glow) : -1;
  const vert = (c) => {
    const x = N[c * 3], y = N[c * 3 + 1], z = N[c * 3 + 2], q = ids[c]; let s = -1;
    find: for (let v = head[q]; v >= 0; v = mate[v]) {
      if (Math.abs(vn[v * 3] - x) + Math.abs(vn[v * 3 + 1] - y) + Math.abs(vn[v * 3 + 2] - z) > .006) continue; s = vs[v];
      let o = v * E; for (const r of rest) for (let i = 0; i < r.size; i++) if (Math.abs(ve[o++] - r.a[c * r.size + i]) > .002) continue find; return v;
    }
    const v = vs.length; vp.push(P[c * 3], P[c * 3 + 1], P[c * 3 + 2]); vn.push(x, y, z); for (const r of rest) for (let i = 0; i < r.size; i++) ve.push(r.a[c * r.size + i]);
    vs.push(s >= 0 || !shut ? Math.max(0, s) : shut(P[c * 3], P[c * 3 + 1], P[c * 3 + 2], x, y, z)); mate.push(head[q]); head[q] = v; return v;
  };
  const known = new Map(), half = (a, b) => { // 一条边的中点：差得多才切
    const dx = vp[a * 3] - vp[b * 3], dy = vp[a * 3 + 1] - vp[b * 3 + 1], dz = vp[a * 3 + 2] - vp[b * 3 + 2]; if (dx * dx + dy * dy + dz * dz < shortest * shortest) return -1;
    const k = Math.min(a, b) * 67108864 + Math.max(a, b), old = known.get(k); if (old !== undefined) return old;
    const p = [0, 1, 2].map((i) => (vp[a * 3 + i] + vp[b * 3 + i]) / 2), m = [0, 1, 2].map((i) => vn[a * 3 + i] + vn[b * 3 + i]), l = Math.hypot(...m) || 1, d = shut(...p, m[0] / l, m[1] / l, m[2] / l); let v = -1;
    if (Math.abs(d - (vs[a] + vs[b]) / 2) > refine) { v = vs.length; vp.push(...p); vn.push(m[0] / l, m[1] / l, m[2] / l); for (let i = 0; i < E; i++) ve.push((ve[a * E + i] + ve[b * E + i]) / 2); vs.push(d); mate.push(-1); }
    known.set(k, v); return v;
  };
  const cut = (a, b, c, deep) => {
    const x = deep ? half(a, b) : -1, y = deep ? half(b, c) : -1, z = deep ? half(c, a) : -1, d = deep - 1, X = x >= 0, Y = y >= 0, Z = z >= 0;
    if (X && Y && Z) { cut(a, x, z, d); cut(x, b, y, d); cut(z, y, c, d); cut(x, y, z, d); }
    else if (X && Y) { cut(x, b, y, d); cut(a, x, y, d); cut(a, y, c, d); } else if (Y && Z) { cut(y, c, z, d); cut(b, y, z, d); cut(b, z, a, d); } else if (Z && X) { cut(z, a, x, d); cut(c, z, x, d); cut(c, x, b, d); }
    else if (X) { cut(a, x, c, d); cut(x, b, c, d); } else if (Y) { cut(b, y, a, d); cut(y, c, a, d); } else if (Z) { cut(c, z, b, d); cut(z, a, b, d); }
    else index.push(a, b, c);
  };
  const deep = shut && refine ? 5 : 0; for (let t = 0; t < n; t++) cut(vert(t * 3), vert(t * 3 + 1), vert(t * 3 + 2), deep);
  if (shut && tint >= 0) for (let v = 0; v < vs.length; v++) {
    const o = v * E + tint; if (Math.max(ve[o], ve[o + 1], ve[o + 2]) > 1) continue;
    const k = 1 - shade * Math.min(1, vs[v] * 1.25) * (lamp < 0 ? 1 : Math.max(0, 1 - ve[v * E + lamp] * 2)); ve[o] *= k; ve[o + 1] *= k; ve[o + 2] *= k;
  }
  const made = new T.BufferGeometry(), count = vs.length; made.setAttribute('position', new T.BufferAttribute(new Float32Array(vp), 3)); made.setAttribute('normal', new T.BufferAttribute(new Float32Array(vn), 3));
  for (const r of rest) { const a = new Float32Array(count * r.size), o = at(r.k); for (let v = 0; v < count; v++) for (let i = 0; i < r.size; i++) a[v * r.size + i] = ve[v * E + o + i]; made.setAttribute(r.k, new T.BufferAttribute(a, r.size)); }
  made.setIndex(new T.BufferAttribute(count < 65536 ? new Uint16Array(index) : new Uint32Array(index), 1)); made.computeBoundingSphere(); made.computeBoundingBox();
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
  const t = new T.DataTexture(px, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return shared = t;
}

// 着色器里用：finTone(颜色, 世界坐标) 回传加了纹脉的颜色，并填好
//   finGold、finSilver（是不是金、银，照颜色认）、finRough（粗糙）、finBend（世界坐标里法线该偏多少）、finClear（薄处透光的强弱）
// 一次取样顾到各个朝向：三个轴斜着投到同一张图上，不用三面各取一次
export const FIN_GLSL = `
uniform sampler2D finTex; float finGold=0., finSilver=0., finRough=.4, finClear=0., finDust=0.; vec3 finBend=vec3(0.), finRim=vec3(0.);
vec2 finUV(vec3 p){ return vec2(p.x+.6*p.y,p.z+.8*p.y); }
void finSort(vec3 c){ vec3 q=c/max(max(c.r,c.g),max(c.b,.001));
  finGold=step(.999,q.r)*smoothstep(.24,.36,q.g)*(1.-smoothstep(.2,.36,q.b)); finSilver=smoothstep(.0,.05,q.b-q.r)*step(.55,q.r)*(1.-smoothstep(.3,.45,q.b-q.r)); }
vec3 finTone(vec3 c,vec3 p){
  finSort(c); vec2 uv=finUV(p); vec4 a=texture2D(finTex,uv*.137), b=a;
  #ifndef FIN_LOW
    b=texture2D(finTex,uv*.71+.37); vec2 g=(b.ba-.5)*2.; finBend=vec3(g.x,.6*g.x+.8*g.y,g.y); finDust=smoothstep(.39,.5,length(g));
  #endif
  float top=max(max(c.r,c.g),max(c.b,.001)), low=min(c.r,min(c.g,c.b))/top, metal=max(finGold,finSilver), cloud=a.r, vein=clamp(a.g*.75+b.g*.55,0.,1.);
  vec3 gem=c*(.62+.72*cloud);
  float blue=step(.999,c.b/top)*(1.-smoothstep(.2,.45,c.r/top)), red=step(.999,c.r/top)*(1.-smoothstep(.3,.6,low))*(1.-metal), pale=smoothstep(.45,.75,low)*(1.-metal);
  gem=mix(gem,gem*1.9+top*.05,vein*.55*(1.-pale));                                                 // 宝石里面的纹脉
  gem=mix(gem,vec3(.8,.52,.13),blue*finDust*smoothstep(.3,.65,cloud)*.85);                               // 琉璃里的金星
  gem*=mix(1.,.72+.5*smoothstep(-.6,.6,sin(cloud*26.+uv.y*1.7+b.r*3.)),red*.75);                   // 玛瑙、赤珠的层纹
  gem=mix(gem,c*(.77+.33*cloud)*(1.-vein*vec3(.27,.18,.12))*(1.+.07*cos(vec3(0.,2.1,4.2)+cloud*15.+b.r*4.)),pale); // 砗磲、白玉：淡纹，一点虹光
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

// 接到 three 自带的 MeshStandardMaterial 上；和别的 onBeforeCompile 可以叠着用（放在它们后面）
export function dress(material, { low = false, bump = .11, glow = .16, tag = '' } = {}) {
  const before = material.onBeforeCompile, tex = finishTexture();
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r); s.uniforms.finTex = { value: tex };
    s.vertexShader = 'varying vec3 finP; varying float finTint;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q=instanceMatrix*q;
      #endif
        finP=(modelMatrix*q).xyz; finTint=1.;
      #ifdef USE_INSTANCING
        finTint=.86+.22*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7); // 同样的构件也有明有暗
      #endif
      }`);
    s.fragmentShader = `${low ? '#define FIN_LOW\n' : ''}varying vec3 finP; varying float finTint;\n${FIN_GLSL}` + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float finLamp=max(0.,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-1.); diffuseColor.rgb=finTone(diffuseColor.rgb,finP)*finTint; float roughnessFactor=finRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(finGold,finSilver*.92)*(1.-min(1.,finLamp*2.)); diffuseColor.rgb=mix(diffuseColor.rgb,min(diffuseColor.rgb*vec3(1.22,1.16,1.),vec3(1.)),metalnessFactor);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(normal-(viewMatrix*vec4(finBend,0.)).xyz*${bump.toFixed(3)}*(.35+.65*metalnessFactor));`)
      // 薄边透光：宝石的边上亮一圈自己的颜色；宫殿自己也有一点光明
      .replace('#include <emissivemap_fragment>', `float finEdge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
        totalEmissiveRadiance+=(diffuseColor.rgb*.35+finRim*1.9*finEdge)*${glow.toFixed(3)}*finClear+diffuseColor.rgb*(finLamp*.9+.03+.15*metalnessFactor);`);
  };
  const key = material.customProgramCacheKey?.bind(material); material.customProgramCacheKey = () => `finish${low}${bump}${glow}${tag}${before ? key?.() : ''}`;
  return material;
}

// ---------- 反光：有明有暗的一圈天。金银只映得出周围，四周一片匀的话，金就成了黄漆 ----------
export function reflections(renderer, { zenith = 0x4a78bd, sky = 0xb4d3e6, horizon = 0xfff0d6, ground = 0xb98a4c, light = [-.35, .8, .5], strength = 1 } = {}) {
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
  box.add(shell); const gen = new T.PMREMGenerator(renderer), made = gen.fromScene(box, .015, .1, 100); gen.dispose(); shell.geometry.dispose(); shell.material.dispose(); return made;
}

export function createFinish({ renderer = null, lowPower = false, bevel = .035 } = {}) {
  return {
    low: lowPower, texture: finishTexture(),
    // 太小的（最短边不到 13 厘米）和手机：照旧的直角盒子，只有六面
    box: (x0, y0, z0, x1, y1, z1, r = bevel) => chamferBox(x0, y0, z0, x1, y1, z1, lowPower || Math.min(x1 - x0, y1 - y0, z1 - z0) < .13 ? 0 : r),
    polish: (g, o = {}) => polish(g, { ...o, ...(lowPower ? { refine: 0, voxels: 3e5 } : {}) }),
    dress: (m, o = {}) => dress(m, { low: lowPower, ...o }),
    reflections: (o) => (renderer ? reflections(renderer, o) : null),
  };
}
