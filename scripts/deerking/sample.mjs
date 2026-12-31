// 静山寺 · 九色鹿近看样张：node scripts/deerking/sample.mjs <模型文件夹> <输出 png> [小]。画的就是网页要用的近处一份（约 3 万面），毛色照 coat.mjs 逐点算
import fs from 'node:fs';
import { V } from './sdf.mjs';
import { coat, spots, HORN, HOOF, EYE_COLOR } from './coat.mjs';
import { Tris, shot, sheet } from './draw.mjs';
const [dir, file, small] = process.argv.slice(2), load = (k) => JSON.parse(fs.readFileSync(`${dir}/${k}.json`)), stand = load('stand'), S = spots(stand.far.coat.r ? stand.near.coat : stand.near.coat); console.log('斑', S.list.length * 2, [...new Set(S.list.map((s) => s.c))].join('、'));
export function scene(m) {
  const T = new Tris(); T.rest = []; const put = (g, c, kind) => { T.add(g, c, undefined, undefined, kind); for (const i of g.ix) T.rest.push(...(g.r ? g.r.slice(i * 3, i * 3 + 3) : [0, 0, 0])); }; put(m.coat, [1, 1, 1], 1); put(m.hoof, HOOF, 3); put(m.horn, HORN, 4); put(m.eye, EYE_COLOR, 2);
  const G = { p: [], n: [], ix: [] }, N = 60; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { G.p.push(i / N * 24 - 16, 0, j / N * 24 - 18); G.n.push(0, 1, 0); if (i < N && j < N) { const o = j * (N + 1) + i; G.ix.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } } put(G, [.40, .25, .16], 5); return T;
}
const paint = (T) => ({ n, kind, t, a, b, c, at }) => {
  const o = t * 9, r = [0, 1, 2].map((e) => T.rest[o + e] * a + T.rest[o + 3 + e] * b + T.rest[o + 6 + e] * c);
  if (kind === 1) { const q = coat(r, n, S), k = (q.hair - .5) * .5, m = V.unit([n[0] + q.side[0] * k, n[1] + q.side[1] * k, n[2] + k * .4]); return { col: q.col, n: m, gloss: .05 }; }
  if (kind === 2) return { gloss: 2.2, col: EYE_COLOR.map((v, i) => v + [.05, .022, .008][i] * Math.max(0, -n[1] + .35)) }; if (kind === 4) { const w = .5 + .5 * Math.sin(Math.atan2(n[2], n[0]) * 9 + r[1] * 30); return { col: HORN.map((v) => v * (.90 + .10 * w)), gloss: .25 }; } if (kind === 3) return { gloss: .3 };
  if (kind === 5) { const w = Math.sin(at[0] * 40 + 3 * Math.sin(at[2] * 23)) * Math.sin(at[2] * 37); return { col: [.40, .25, .16].map((v) => v * (1 + .10 * w)) }; }
};
const K = small ? 1 : 2, W = 940, H = 1000, T = scene(stand.near), base = { w: W, h: H, ss: K, sun: [.42, .60, .68], sm: small ? 1600 : 3600, fill: .46, paint: paint(T), sky: [[.74, .55, .42], [.86, .74, .60]], aoR: .10 };
const list = [shot(T, { ...base, eye: [2.30, 2.02, 1.66], look: [.72, 1.98, .02], fov: 31, span: 3.4, center: [.1, 1.2, 0] }), shot(T, { ...base, eye: [2.0, 1.55, 5.6], look: [-.02, 1.33, 0], fov: 29, span: 3.8, center: [0, 1.2, 0], aoR: .2 })];
sheet(file, list, 2);
