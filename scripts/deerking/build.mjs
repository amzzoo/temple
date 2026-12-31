// 静山寺 · 做九色鹿的模型档：node scripts/deerking/build.mjs <输出文件夹> [姿势,姿势]
// 每个姿势出近（约 3 万面）、远（约 5 千面）两份。顶点带站立时的位置（rest），毛色照它算，各个姿势的斑纹长在同一处。
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mesh, settle, reduce, field, ball, apply } from './sdf.mjs';
import { deer, bones, POSES, eyes, EYE } from './deer.mjs';

const sizes = { near: { coat: 26000, hoof: 900, horn: 3600 }, far: { coat: 3900, hoof: 160, horn: 700 } };
export function build(pose) {
  const B = bones(POSES[pose]), out = { near: {}, far: {} }, head = apply(B.head, [.93, 1.80, 0]);
  for (const part of ['coat', 'hoof', 'horn']) {
    const F = deer(pose, part), raw = settle(F, mesh(F, part === 'coat' ? .0068 : .0045), 1);
    for (const lod of ['near', 'far']) { const m = settle(F, reduce(raw, sizes[lod][part], (x, y, z) => (part === 'coat' ? 1 + 7 * Math.exp(-((Math.hypot(x - head[0], y - head[1], z - head[2]) / .17) ** 4)) : 1)), 1); m.r = []; m.bone = []; for (let i = 0; i < m.p.length; i += 3) { const b = F.bind(m.p[i], m.p[i + 1], m.p[i + 2]); m.r.push(...b.rest); m.bone.push(b.bone); } out[lod][part] = m; }
  }
  for (const lod of ['near', 'far']) { const m = { p: [], n: [], ix: [] }; for (const e of eyes) { const E = field([ball('x', apply(B.head, e), EYE)]), k = settle(E, reduce(mesh(E, .0045), lod === 'near' ? 220 : 40)), o = m.p.length / 3; m.p.push(...k.p); m.n.push(...k.n); m.ix.push(...k.ix.map((i) => i + o)); } out[lod].eye = m; }
  return out;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) for (const pose of (process.argv[3] || Object.keys(POSES).join()).split(',')) { const t = Date.now(), m = build(pose); fs.writeFileSync(path.join(process.argv[2], `${pose}.json`), JSON.stringify(m, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))); console.log(pose, Object.entries(m).map(([l, o]) => `${l} ${Object.values(o).reduce((s, g) => s + g.ix.length / 3, 0)} 面`).join('，'), `${Date.now() - t} ms`); }
