// 两版并排比（docs/COMPARE.md）。
//   node scripts/compare.mjs <文件夹>            experiments/ 里的一个：A 是它的 current.js（没有就用 MAP 那张地图），B 是它的 model.js 或 scene.js
//   node scripts/compare.mjs <A> <B>             两个文件夹、.js 或地图名（例如 yama）互相比
//   … --serve                                    再开一个只有本机能连的网页，左右同一个镜头看；Ctrl+C 关
// 印每一档的三角面、绘制次数、大小、程序字节，不开浏览器。
// 单件输出 build(T)，可以再有 buildHero(T)、buildFar(T)、views、light；整处输出 buildScene(…) 和 MAP。
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { PLACES, blank, stubs } from './build-stall.mjs'; import { setWorld } from '../shared/rules.js';
const T = await import('../public/vendor/three.module.min.js'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TIERS = ['buildHero', 'build', 'buildFar'];

export function locate(name) {
  if (Object.hasOwn(PLACES, name)) return { file: `public/scene3d/${PLACES[name]}.js`, map: name };
  const at = [name, `${name}/model.js`, `${name}/scene.js`, `experiments/${name}/model.js`, `experiments/${name}/scene.js`].map((p) => path.resolve(ROOT, p)).find((p) => p.endsWith('.js') && fs.existsSync(p));
  if (!at || !at.startsWith(ROOT + path.sep)) throw new Error('找不到：' + name);
  return { file: path.relative(ROOT, at).replaceAll('\\', '/') };
}

// 只给一个文件夹：自己找现有版和新版
export async function pairOf(name) {
  const b = locate(name), folder = path.posix.dirname(b.file), now = `${folder}/current.js`;
  if (fs.existsSync(path.join(ROOT, now))) return [{ file: now }, b];
  const { MAP } = await import(pathToFileURL(path.join(ROOT, b.file))); if (MAP) return [locate(MAP), b];
  throw new Error(`${folder} 没有 current.js。照 experiments/_example/current.js 写一个，或直接给两个名字`);
}

export function measure(root) {
  let faces = 0, draws = 0, bad = 0; root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, n = (g.index ?? p)?.count ?? 0;
    faces += n / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); draws += Array.isArray(o.material) ? Math.max(1, g.groups.length) : 1;
    if (p?.array) for (const v of p.array) if (!Number.isFinite(v)) bad++;
  });
  const s = new T.Box3().setFromObject(root).getSize(new T.Vector3());
  return { faces: Math.round(faces), draws, size: s.toArray().map((v) => +v.toFixed(2)), bad };
}

export async function weigh(at) {
  const m = await import(pathToFileURL(path.join(ROOT, at.file))), rows = [], bytes = fs.statSync(path.join(ROOT, at.file)).size;
  if (m.buildScene) for (const lowPower of [false, true]) {
    stubs(); setWorld({ map: at.map ?? m.MAP }); const scene = new T.Scene(), life = new AbortController(), t0 = performance.now(), got = await m.buildScene({ scene, renderer: blank(), lowPower, signal: life.signal });
    rows.push({ tier: lowPower ? '手机' : '一般', ms: Math.round(performance.now() - t0), ...measure(scene) }); life.abort(); try { got?.dispose?.(); } catch { /* 量完就算 */ }
  } else for (const k of TIERS) if (m[k]) { const t0 = performance.now(), g = m[k](T); rows.push({ tier: k, ms: Math.round(performance.now() - t0), ...measure(g) }); if (!g.userData.dispose) throw new Error(at.file + ' 没有 userData.dispose'); g.userData.dispose(); }
  if (!rows.length) throw new Error(at.file + ' 没有输出 build 或 buildScene');
  return { bytes, rows };
}

const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.html': 'text/html; charset=utf-8' };
// 网址 → 仓库里的档；只给画面用得到的三个文件夹
export function served(url) {
  let p; try { p = decodeURIComponent(url.split('?')[0]); } catch { return null; }
  p = p.replace(/^\/public\/shared\//, '/shared/').replace(/^\/(models|textures|vendor|scene3d)\//, '/public/$1/'); const file = path.resolve(ROOT, '.' + p);
  return ['public', 'shared', 'experiments'].some((d) => file.startsWith(path.join(ROOT, d) + path.sep)) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}
export const serve = (a, b, port = 3970) => new Promise((ok) => {
  const page = fs.readFileSync(path.join(ROOT, 'scripts/compare.html'), 'utf8').replace('/*PAIR*/', () => JSON.stringify([a, b]).replaceAll('<', '\\u003c'));
  const s = http.createServer((q, r) => { if (q.url === '/') return r.writeHead(200, { 'content-type': TYPES['.html'] }).end(page); const f = served(q.url); if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); });
  s.listen(port, '127.0.0.1', () => ok(s));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), web = args.includes('--serve'), names = args.filter((x) => x !== '--serve'); if (names.length < 1 || names.length > 2) { console.error('用法：node scripts/compare.mjs <文件夹> 或 <A> <B> [--serve]'); process.exit(2); }
  const pair = names.length === 1 ? await pairOf(names[0]) : names.map(locate);
  console.log('| 版 | 档 | 三角面 | 绘制 | 宽 × 高 × 深（米） | 建（毫秒） | 坏顶点 | 程序字节 |\n|---|---|---|---|---|---|---|---|');
  for (const [i, at] of pair.entries()) { const { bytes, rows } = await weigh(at); for (const r of rows) console.log(`| ${'AB'[i]} ${at.file.replace(/^experiments\/|^public\/scene3d\//, '')} | ${r.tier} | ${r.faces} | ${r.draws} | ${r.size.join(' × ')} | ${r.ms} | ${r.bad} | ${bytes} |`); }
  if (web) { const s = await serve(...pair); console.log(`http://127.0.0.1:${s.address().port}/`); }
}
