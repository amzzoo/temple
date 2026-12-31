// 静山寺 · 净琉璃世界的地上光图：座上的光、日阁、月阁照得到哪里、照不到哪里（柱、墙、宫都挡光，影子背着光源），和墙脚柱脚的一圈暗。
// 建场景时在程序里算一次：每个光源照角度分格，先记每一格里挡着什么，再一点一点查。R 座光、G 日阁、B 月阁、A 接触暗。只从 shared/vaidurya.js 读。
import * as T from '../vendor/three.module.min.js';
import { CITY, GATE, QUE, TERRACE, PAVILION_POSTS, THRONE, HALO, PALACE, PALACES, CORNER, CORNERS, SUN, MOON, LIBRARY, GALLERY, WINGS, wingPost } from '../shared/vaidurya.js';

export const AREA = { x0: -118, x1: 74, z0: -96, z1: 96 }; // 光图盖住的一块；外面当作没有挡住
// 挡光的：方的 [x, z, 半宽 x, 半宽 z, 高]
export function walls() {
  const h = CITY.half, t = CITY.thick / 2, g = GATE, out = [[THRONE.x, 0, THRONE.hx, THRONE.hz, 3.4], [LIBRARY.x, 0, LIBRARY.hx, LIBRARY.hz, 14], [h, 0, t, h, 9.5]];
  for (const s of [-1, 1]) { out.push([0, s * h, h, t, 9.5], [-h, s * (g.hz + h) / 2, t, (h - g.hz) / 2, 9.5], [g.x, s * (g.door + g.hz) / 2, g.hx + .3, (g.hz - g.door) / 2, 11], [QUE.x, s * QUE.z, 5.2, 5.2, 24]); QUE.step.forEach((d, i) => out.push([QUE.x, s * (QUE.z + d), 3.4 - i * .6, 3.4 - i * .6, 14])); }
  for (const [x, z] of PALACES) out.push([x, z, PALACE.hx, PALACE.hz, 12]); for (const [x, z] of CORNERS) out.push([x, z, CORNER.half, CORNER.half, 14]);
  for (const [x, z] of PAVILION_POSTS) out.push([x, z, .42, .42, 12]); for (const w of WINGS) for (let i = 0; i <= GALLERY.n; i++) out.push([...wingPost(w, i), .22, .22, 5]);
  return out;
}
const towers = [SUN, MOON].map((p) => [p.x, p.z, p.r * .72, p.r * .72, 20]);
// 从 [x, z] 高 y 的光照出去：1024 格角度，每格里 [从多远, 到多远, 高]
function lamp([lx, y, lz], list) {
  const N = 1024, bins = Array.from({ length: N }, () => []);
  for (const [x, z, hx, hz, h] of list) for (let i = 0; i < N; i++) {
    const a = (i + .5) / N * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), ox = x - lx, oz = z - lz; if (Math.abs(ox) < hx && Math.abs(oz) < hz || ox * dx + oz * dz < -hx - hz) continue;
    const u = [(ox - hx) / dx, (ox + hx) / dx].sort((p, q) => p - q), v = [(oz - hz) / dz, (oz + hz) / dz].sort((p, q) => p - q), t0 = Math.max(u[0], v[0]), t1 = Math.min(u[1], v[1]); if (t1 > t0 && t0 > .2) bins[i].push(t0, t1, h);
  }
  return (px, pz) => { const dx = px - lx, dz = pz - lz, r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dz, dx) / (Math.PI * 2), b = bins[((a < 0 ? a + 1 : a) * N) | 0]; for (let i = 0; i < b.length; i += 3) if (b[i] < r && y * (1 - Math.min(r, b[i + 1]) / r) < b[i + 2]) return 0; return 1; };
}
export function* lightMap(low) {
  const n = low ? 256 : 384, { x0, x1, z0, z1 } = AREA, sx = (x1 - x0) / n, data = new Uint8Array(n * n * 4), list = walls(), wide = [-2.6, -1.3, 0, 1.3, 2.6]; yield;
  const sets = []; for (const [c, k] of [[[HALO.x - .4, HALO.y, 0], [...list, ...towers]], [[SUN.x, 6, SUN.z], [...list, towers[1]]], [[MOON.x, 6, MOON.z], [...list, towers[0]]]]) { const row = []; for (const w of wide) { row.push(lamp(c[2] ? [c[0] + w * .7, c[1], c[2] + Math.abs(w) * .3] : [c[0], c[1], w], k)); yield; } sets.push(row); }
  const feet = [...list, ...towers, [0, 0, TERRACE.half, TERRACE.half, 2]];
  for (let j = 0; j < n; j++) { if (j % 8 === 0) yield; const z = z0 + (j + .5) * sx; for (let i = 0; i < n; i++) {
    const x = x0 + (i + .5) * sx, k = (j * n + i) * 4; for (let c = 0; c < 3; c++) { let s = 0; for (const f of sets[c]) s += f(x, z); data[k + c] = s * 51; }
    let d = 9; for (const [a, b, hx, hz] of feet) { const u = Math.max(0, Math.abs(x - a) - hx), v = Math.max(0, Math.abs(z - b) - hz); if (u < d && v < d) d = Math.min(d, Math.sqrt(u * u + v * v)); } data[k + 3] = 255 * (1 - Math.exp(-d / 1.1) * .8);
  } }
  const t = new T.DataTexture(data, n, n); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
