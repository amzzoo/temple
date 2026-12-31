// 静山寺 · 做九色鹿的模型：node scripts/deerking/build.mjs <工作文件夹>。先 raw（站立的细面，三四分钟，改了形体才要重算），再减成三档、算骨头的份量和每个姿势的修正。打包在 pack.mjs。
import fs from 'node:fs';
import path from 'node:path';
import { mesh, settle, reduce, field, ball, back, apply, V } from './sdf.mjs';
import { deer, bones, POSES, onHead, eyes, EYE, lashes, J } from './deer.mjs';
export const LODS = ['near', 'mid', 'far'], SIZE = { near: { coat: 21000, hoof: 700, horn: 4200, eye: 520 }, mid: { coat: 7600, hoof: 240, horn: 1500, eye: 160 }, far: { coat: 2300, hoof: 72, horn: 500, eye: 36 }, halo: { coat: 1500 } }, FIX = ['drink', 'kneel', 'sleep', 'wade'];
import { pathToFileURL } from 'node:url';
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
const dir = process.argv[2], save = (n, o) => fs.writeFileSync(path.join(dir, n), JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
const file = path.join(dir, 'raw.json'); let raw; const redo = process.argv.find((a) => a.startsWith('raw'))?.split('=')[1]?.split(','); if (fs.existsSync(file) && !process.argv.includes('raw')) raw = JSON.parse(fs.readFileSync(file)); else {
  raw = {}; } for (const part of ['coat', 'hoof', 'horn']) if (!raw[part] || redo?.includes(part)) { const F = deer(null, part); raw[part] = settle(F, mesh(F, part === 'coat' ? .0044 : part === 'horn' ? .0036 : .004), 2); say(part, raw[part].ix.length / 3); if (part === 'horn') save('raw.json', raw); } if (process.argv.includes('only')) process.exit(0);
const e0 = onHead([.90, 1.80, 0]), eye0 = eyes[0], keep = (x, y, z) => { const d = Math.hypot(x - e0[0], y - e0[1], z), e = Math.hypot(x - eye0[0], y - eye0[1], Math.abs(z) - eye0[2]); return 1 + 9 * Math.exp(-((d / .17) ** 4)) + 60 * Math.exp(-((e / .036) ** 4)) + (y < .55 ? 2.5 : 0) + (y > 1.9 && Math.abs(z) > .07 ? 3 : 0); }, out = {};
for (const lod of [...LODS, 'halo']) { // halo：鹿身外面那一圈柔光用的粗壳，只要毛的部分
  out[lod] = {}; for (const part of ['coat', 'hoof', 'horn']) {
    if (!SIZE[lod][part]) continue; const F = deer(null, part), m = settle(F, reduce(raw[part], SIZE[lod][part], part === 'coat' ? keep : undefined), 1); m.bone = []; for (let i = 0; i < m.p.length; i += 3) m.bone.push(F.bind(m.p[i], m.p[i + 1], m.p[i + 2]).bone);
    m.fix = {}; if (part === 'coat') for (const pose of FIX) { // 骨头带过去以后，和这个姿势真正的形体差多少：差的那一点存回站立的坐标里
      const G = deer(pose, part), B = bones(POSES[pose]), D = [], p2 = [], blend = []; for (let i = 0; i < m.bone.length; i++) { const p = m.p.slice(i * 3, i * 3 + 3), r = Array(9).fill(0), q = [0, 0, 0]; for (const [b, w] of m.bone[i]) { const M = B[b], a = apply(M, p); for (let k = 0; k < 9; k++) r[k] += M.r[k] * w; for (let k = 0; k < 3; k++) q[k] += a[k] * w; } p2.push(...q); blend.push(r); }
      const s = settle(G, { p: p2.slice(), ix: [] }, 4); for (let i = 0; i < blend.length; i++) { const d = [0, 1, 2].map((k) => s.p[i * 3 + k] - p2[i * 3 + k]), l = V.len(d), g = l > .045 ? .045 / l : 1; D.push(...back(blend[i], d.map((v) => v * g))); } // 位移太大的多半贴到别的腿上去了，收住
      const nb = Array.from({ length: blend.length }, () => new Set()); for (let i = 0; i < m.ix.length; i += 3) for (let k = 0; k < 3; k++) { nb[m.ix[i + k]].add(m.ix[i + (k + 1) % 3]); nb[m.ix[i + (k + 1) % 3]].add(m.ix[i + k]); }
      let E = D; for (let n = 0; n < 3; n++) E = E.map((v, i) => { const a = i / 3 | 0, k = i % 3; let s2 = 0; for (const b of nb[a]) s2 += E[b * 3 + k]; return .5 * v + .5 * s2 / (nb[a].size || 1); }); m.fix[pose] = E;
    } out[lod][part] = m; say(lod, part, m.ix.length / 3); }
  if (lod === 'halo') continue; const E = { p: [], n: [], ix: [] }; for (const e of eyes) { const F = field([ball('head', e, EYE)]), k = settle(F, reduce(mesh(F, .0038), SIZE[lod].eye / 2)), o = E.p.length / 3; E.p.push(...k.p); E.n.push(...k.n); E.ix.push(...k.ix.map((i) => i + o)); } E.bone = Array.from({ length: E.p.length / 3 }, () => [['head', 1]]); E.fix = {}; out[lod].eye = E;
  const L = { p: [], n: [], ix: [], bone: [], fix: {} }; if (lod !== 'far') lashes().forEach(([a, b, c]) => { const o = L.p.length / 3, w = [.0019, 0, 0]; L.p.push(...V.add(a, w), ...V.sub(a, w), ...V.add(b, V.mul(w, .7)), ...V.sub(b, V.mul(w, .7)), ...c); for (let i = 0; i < 5; i++) { L.n.push(0, 1, 0); L.bone.push([['head', 1]]); } L.ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }); out[lod].lash = L;
}
save('deer.json', { J, lods: out }); say('好了');
}
