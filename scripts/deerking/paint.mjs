// 静山寺 · 把毛色烤成一张贴图：node scripts/deerking/paint.mjs <工作文件夹>（先跑 build.mjs）→ public/models/deerking-coat.webp
// 从侧面、上面、前面、后面各看一次站立的鹿，毛色都照同一条式子算，网页照法线把四面混起来，接得上。左右对称，只存一边。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { V } from './sdf.mjs';
import { coat, spots } from './coat.mjs';
import { png } from './draw.mjs';
export const ATLAS = { w: 1408, h: 1280, px: 496, x0: -.92, y0: -.01, side: [0, 0, 1040, 1104], top: [0, 1104, 1040, 176], front: [1040, 0, 176, 1104], back: [1216, 0, 176, 1104] }; // px：一米多少点；每一面 [左, 上, 宽, 高]
const dir = process.argv[2], m = JSON.parse(fs.readFileSync(path.join(dir, 'raw.json'))).coat, S = spots(m), { w: W, h: H, px } = ATLAS, rgb = new Float32Array(W * H * 3), has = new Uint8Array(W * H); console.log('斑', S.list.length * 2);
const views = [['side', (p) => [(p[0] - ATLAS.x0) * px, (p[1] - ATLAS.y0) * px, p[2]], (n) => n[2]], ['top', (p) => [(p[0] - ATLAS.x0) * px, p[2] * px, p[1]], (n) => n[1]], ['front', (p) => [p[2] * px, (p[1] - ATLAS.y0) * px, p[0]], (n) => n[0]], ['back', (p) => [p[2] * px, (p[1] - ATLAS.y0) * px, -p[0]], (n) => -n[0]]];
for (const [name, to, face] of views) {
  const [X, Y, w, h] = ATLAS[name], z = new Float32Array(w * h).fill(-1e9), hit = new Array(w * h);
  for (let t = 0; t < m.ix.length; t += 3) {
    const k = [m.ix[t], m.ix[t + 1], m.ix[t + 2]], P = k.map((i) => m.p.slice(i * 3, i * 3 + 3)), N = k.map((i) => m.n.slice(i * 3, i * 3 + 3)); if (P.every((p) => p[2] < -.004) || N.every((n) => face(n) < .02)) continue; const [a, b, c] = P.map(to), ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(ar) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) { const u = ((b[0] - x - .5) * (c[1] - y - .5) - (b[1] - y - .5) * (c[0] - x - .5)) / ar, v = ((c[0] - x - .5) * (a[1] - y - .5) - (c[1] - y - .5) * (a[0] - x - .5)) / ar, s = 1 - u - v; if (u < -.01 || v < -.01 || s < -.01) continue; const d = u * a[2] + v * b[2] + s * c[2]; if (d <= z[y * w + x]) continue; z[y * w + x] = d; hit[y * w + x] = [[0, 1, 2].map((e) => P[0][e] * u + P[1][e] * v + P[2][e] * s), [0, 1, 2].map((e) => N[0][e] * u + N[1][e] * v + N[2][e] * s)]; }
  }
  for (let i = 0; i < w * h; i++) if (hit[i]) { const { col } = coat(hit[i][0], V.unit(hit[i][1]), S), o = (Y + (i / w | 0)) * W + X + i % w; rgb.set(col, o * 3); has[o] = 1; }
  // 空的地方拿旁边的颜色补满，远看缩小时不渗进底色；各面自己补，不越界
  let edge = []; const at = (x, y) => (Y + y) * W + X + x; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (has[at(x, y)]) edge.push([x, y]);
  while (edge.length) { const next = []; for (const [x, y] of edge) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = x + dx, r = y + dy; if (q < 0 || r < 0 || q >= w || r >= h || has[at(q, r)]) continue; has[at(q, r)] = 1; rgb.copyWithin(at(q, r) * 3, at(x, y) * 3, at(x, y) * 3 + 3); next.push([q, r]); } edge = next; }
}
for (let i = 0; i < W * H; i++) if (!has[i]) rgb.set([.95, .92, .86], i * 3);
const tmp = path.join(dir, 'coat.png'), out = new URL('../../public/models/deerking-coat.webp', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'); png(tmp, W, H, Uint8ClampedArray.from(rgb, (v) => 255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2)));
execFileSync('python', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],"WEBP",quality=82,method=6)', tmp, out]); console.log(out, fs.statSync(out).size >> 10, 'KB');
