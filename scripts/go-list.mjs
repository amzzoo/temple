// ?go=<地图> 直达（#745、#758）：那一处要用的程序，照 import 一层一层找出来写进 public/go.js，页面一开头就一起下载，不用等一层来了才知道下一层。
//   node scripts/go-list.mjs   改了场景的 import 要重跑（test/first-visit.test.js 会比对）
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const where = (web) => (web.startsWith('shared/') ? web : 'public/' + web); // 网址 → 档
export function graph(web, seen = new Set()) {
  if (seen.has(web) || !web.endsWith('.js') || !fs.statSync(path.join(root, where(web)), { throwIfNoEntry: false })?.isFile()) return seen; seen.add(web);
  for (const m of read(where(web)).matchAll(/^\s*(?:import|export)\b[^;'"]*?(?:from\s*)?['"](\.[^'"]+)['"]/gm)) graph(path.posix.normalize(path.posix.join(path.posix.dirname(web), m[1])).replace(/^(\.\.\/)+/, ''), seen);
  return seen;
}
export const ready = () => new Set([...read('public/index.html').matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => m[1]));
export function lists() {
  const app = read('public/app.js'), have = new Set([...ready(), ...graph('app.js')]), out = { nalanda: ['scene3d/index.js'], mountain: ['scene3d/mountain.js', 'scene3d/sutra.js'] };
  for (const m of app.matchAll(/^ {2}(\w+): \{ elevation:[\s\S]*?import\('\.\/(scene3d\/[\w-]+\.js)'\)/gm)) out[m[1]] = ['scene3d/realm.js', m[2]];
  for (const k in out) { const s = new Set(); for (const f of out[k]) graph(f, s); out[k] = [...s].filter((f) => !have.has(f)).sort(); }
  return out;
}
export const line = () => `var LISTS = ${JSON.stringify(lists())};`;
if (process.argv[1] === fileURLToPath(import.meta.url)) { const f = path.join(root, 'public/go.js'); fs.writeFileSync(f, read('public/go.js').replace(/^var LISTS = .*$/m, () => line())); console.log(Object.entries(lists()).map(([k, v]) => k + ' ' + v.length).join('  ')); }
