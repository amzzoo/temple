// 静山寺 · 白模、样张的画法（Node，不开浏览器）：三角面 + 顶点颜色，一盏太阳（软影）、天光、贴近处的暗影，出 PNG。只用来看形体，不等于网页里的画面。
import zlib from 'node:zlib';
import fs from 'node:fs';
import { V } from './sdf.mjs';
const { min, max, floor, ceil, abs, hypot } = Math;
export class Tris {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; }
  // m：{ p, n, ix, c } 或只有一个颜色；xf(p) 搬位置，tn(n) 转法线；kind：0 平常，1 毛，2 眼睛、水
  add({ p, n, ix, c }, color = [.8, .8, .8], xf = (q) => q, tn = (q) => q, kind = 0) { const N = ix ? ix.length : p.length / 3; for (let i = 0; i < N; i++) { const k = (ix ? ix[i] : i) * 3, q = xf([p[k], p[k + 1], p[k + 2]]), o = tn([n[k], n[k + 1], n[k + 2]]); this.p.push(q[0], q[1], q[2]); this.n.push(o[0], o[1], o[2]); if (c) this.c.push(c[k], c[k + 1], c[k + 2]); else this.c.push(...color); if (i % 3 === 0) this.m.push(kind); } return this; }
  get count() { return this.m.length; }
}
function raster(T, W, H, proj, frag, flat = false, keep = null) {
  const z = new Float32Array(W * H).fill(1e9), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], P = T.P;
  for (let t = 0; t < T.count; t++) {
    const o = t * 9; proj(P[o], P[o + 1], P[o + 2], a); proj(P[o + 3], P[o + 4], P[o + 5], b); proj(P[o + 6], P[o + 7], P[o + 8], c); if (!flat && (a[2] < .08 || b[2] < .08 || c[2] < .08)) continue;
    const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (abs(ar) < 1e-9) continue; const x0 = max(0, floor(min(a[0], b[0], c[0]))), x1 = min(W - 1, ceil(max(a[0], b[0], c[0]))), y0 = max(0, floor(min(a[1], b[1], c[1]))), y1 = min(H - 1, ceil(max(a[1], b[1], c[1])));
    const ia = flat ? 1 : 1 / a[2], ib = flat ? 1 : 1 / b[2], ic = flat ? 1 : 1 / c[2];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let u = ((b[0] - x - .5) * (c[1] - y - .5) - (b[1] - y - .5) * (c[0] - x - .5)) / ar, v = ((c[0] - x - .5) * (a[1] - y - .5) - (c[1] - y - .5) * (a[0] - x - .5)) / ar, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const i = y * W + x; let d; if (flat) d = u * a[2] + v * b[2] + w * c[2]; else { d = 1 / (u * ia + v * ib + w * ic); u *= ia * d; v *= ib * d; w *= ic * d; } if (d >= z[i] || keep && !keep(t, u, v, w)) continue; z[i] = d; frag?.(i, t, u, v, w); }
  } return z;
}
const crc = (b) => { let k = 0xffffffff; for (const v of b) { let c = (k ^ v) & 255; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; k = (k >>> 8) ^ c; } return (k ^ 0xffffffff) >>> 0; }, chunk = (t, d) => { const l = Buffer.alloc(4), e = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(td)); return Buffer.concat([l, td, e]); };
export function png(file, w, h, rgb) { const out = Buffer.alloc((w * 3 + 1) * h), hd = Buffer.alloc(13); for (let y = 0; y < h; y++) for (let x = 0; x < w * 3; x++) out[y * (w * 3 + 1) + 1 + x] = max(0, min(255, rgb[y * w * 3 + x])); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(out, { level: 9 })), chunk('IEND', Buffer.alloc(0))])); }

// paint(位置, 法线, 底色, kind, 站的地方) → 底色：毛、水这些在这里加；keep：叶片的镂空
export function shot(T, { eye, look, fov = 40, w = 1280, h = 720, ss = 2, sun = [-.5, .62, .6], span = 6, center = look, sm = 2600, sky = [[.80, .84, .88], [.93, .92, .89]], fill = .42, amb = [.93, .97, 1.05], warm = [1.05, 1, .92], paint = null, keep = null, fog = 0, aoR = .25, gain = 1 }) {
  T.P ||= Float32Array.from(T.p); const W = w * ss, H = h * ss, L = V.unit(sun), rt = V.unit([L[2], 0, -L[0]]), up = V.cross(L, rt), f = V.unit(V.sub(look, eye)), r = V.unit(V.cross(f, [0, 1, 0])), u = V.cross(r, f), F = 1 / Math.tan(fov * Math.PI / 360) * H / 2, tex = span / sm;
  const light = (x, y, z, o) => { const X = x - center[0], Y = y - center[1], Z = z - center[2]; o[0] = (X * rt[0] + Y * rt[1] + Z * rt[2]) / tex + sm / 2; o[1] = (X * up[0] + Y * up[1] + Z * up[2]) / tex + sm / 2; o[2] = 500 - (X * L[0] + Y * L[1] + Z * L[2]); };
  const S = raster(T, sm, sm, light, null, true, keep), q = [0, 0, 0], TAP = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, d = Math.sqrt((i + .5) / 16) * 2.6; return [Math.cos(a) * d, Math.sin(a) * d]; });
  const lit = (x, y, z) => { light(x, y, z, q); let s = 0; for (const [a, b] of TAP) { const i = floor(q[0] + a), j = floor(q[1] + b); if (i < 0 || j < 0 || i >= sm || j >= sm || S[j * sm + i] > q[2] - tex * 2.4) s++; } return s / 16; };
  const cam = (x, y, z, o) => { const X = x - eye[0], Y = y - eye[1], Z = z - eye[2], d = X * f[0] + Y * f[1] + Z * f[2]; o[0] = W / 2 + (X * r[0] + Y * r[1] + Z * r[2]) / d * F; o[1] = H / 2 - (X * u[0] + Y * u[1] + Z * u[2]) / d * F; o[2] = d; };
  const id = new Int32Array(W * H).fill(-1), bc = new Float32Array(W * H * 2), Z = raster(T, W, H, cam, (i, t, a, b) => { id[i] = t; bc[i * 2] = a; bc[i * 2 + 1] = b; }, false, keep), rgb = new Float32Array(W * H * 3);
  const DISK = Array.from({ length: 14 }, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + .5) / 14); return [Math.cos(a) * d, Math.sin(a) * d]; });
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, t = id[k], g = j / H, bg = V.mix(sky[0], sky[1], min(1, g * 1.7)); if (t < 0) { rgb.set(bg, k * 3); continue; }
    const a = bc[k * 2], b = bc[k * 2 + 1], c = 1 - a - b, o = t * 9, P = T.P, at = [0, 1, 2].map((e) => P[o + e] * a + P[o + 3 + e] * b + P[o + 6 + e] * c); let n = V.unit([0, 1, 2].map((e) => T.n[o + e] * a + T.n[o + 3 + e] * b + T.n[o + 6 + e] * c)), col = [0, 1, 2].map((e) => T.c[o + e] * a + T.c[o + 3 + e] * b + T.c[o + 6 + e] * c); const see = V.unit(V.sub(eye, at)); if (V.dot(n, see) < -.15) n = V.mul(n, -1); let gloss = 0;
    if (paint) { const s = paint({ at, n, col, kind: T.m[t], see, t, a, b, c }); if (s) { col = s.col || col; n = s.n || n; gloss = s.gloss || 0; } }
    let shut = 0, cnt = 0; const rad = min(60 * ss, aoR * F / Z[k]), spin = ((i * 12.9898 + j * 78.233) % 6.28); if (rad > 1.5) for (const [dx, dy] of DISK) { const ca = Math.cos(spin), sa = Math.sin(spin), x = floor(i + (dx * ca - dy * sa) * rad), y = floor(j + (dx * sa + dy * ca) * rad); if (x < 0 || y < 0 || x >= W || y >= H) continue; cnt++; const e = Z[y * W + x]; if (e > 1e8) continue; const sx = (x + .5 - W / 2) / F, sy = -(y + .5 - H / 2) / F, v = [0, 1, 2].map((m) => eye[m] + (f[m] + r[m] * sx + u[m] * sy) * e - at[m]), l = hypot(...v); if (l < 1e-5 || l > aoR * 2.2) continue; shut += max(0, V.dot(v, n) / l - .12) * max(0, 1 - l / (aoR * 2.2)); }
    const ao = cnt ? max(.12, 1 - 1.9 * shut / cnt) : 1, nl = max(0, V.dot(n, L)), wrap = nl > 0 ? nl * lit(at[0] + n[0] * tex * 3, at[1] + n[1] * tex * 3, at[2] + n[2] * tex * 3) : 0, hemi = (.62 + .38 * n[1]) * ao, hv = V.unit(V.add(L, see)), sp = gloss ? gloss * max(0, V.dot(n, hv)) ** 60 * (wrap > 0 ? 1 : 0) : 0, haze = fog ? 1 - Math.exp(-((Z[k] * fog) ** 1.5)) : 0;
    for (let e = 0; e < 3; e++) rgb[k * 3 + e] = (col[e] * (fill * hemi * amb[e] * 1.25 + wrap * warm[e] * .98) * gain + sp) * (1 - haze) + bg[e] * haze;
  }
  const out = new Uint8ClampedArray(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let e = 0; e < 3; e++) { let s = 0; for (let a = 0; a < ss; a++) for (let b = 0; b < ss; b++) s += min(1.15, rgb[((y * ss + a) * W + x * ss + b) * 3 + e]); s /= ss * ss; const v = s < .8 ? s : .8 + .2 * (1 - Math.exp(-(s - .8) / .2)); out[(y * w + x) * 3 + e] = 255 * Math.pow(max(0, v), 1 / 2.2); }
  return { w, h, rgb: out };
}
export function sheet(file, list, cols, gap = 8) { const w = list[0].w, h = list[0].h, rows = ceil(list.length / cols), W = cols * w + (cols + 1) * gap, H = rows * h + (rows + 1) * gap, out = new Uint8ClampedArray(W * H * 3).fill(250); list.forEach((s, i) => { const x0 = gap + (i % cols) * (w + gap), y0 = gap + floor(i / cols) * (h + gap); for (let y = 0; y < h; y++) out.set(s.rgb.subarray(y * w * 3, (y + 1) * w * 3), ((y0 + y) * W + x0) * 3); }); png(file, W, H, out); }
