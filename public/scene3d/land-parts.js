// 山水寺院的构件：一个构件一个档（#693），走到哪里载哪里。拆档见 scripts/split-models.mjs。
import * as T from '../vendor/three.module.min.js';
import { LAND } from './land-list.js';
import { drawn, unpack } from './landscape.js';

// 山水寺院的 NPC（pilgrims.js 的 npcFigures、daily.js、mountain.js 的远近脸）用到的；访客是低模，不用这些（#709）
export const FIGURE_PARTS = ['head', 'headFar', 'robe', 'wrap', 'arm-1', 'arm1', 'leg-1', 'leg1', 'sit'];
// 地形、水面和走得到的地面：一定最先载，不让人走在空中
export const GROUND_PARTS = ['terrain', 'path', 'lake', 'court', 'entry', 'mid', 'peak', 'platform', 'forecourt', 'ascent', 'pass'];

const jobs = new Map(); // 构件 → 正在下载或已经下载好的
async function get(name, signal) {
  const r = await fetch(new URL(`../models/land-${name}.bin`, import.meta.url).href, { signal });
  if (!r.ok) throw new Error(`Land HTTP ${r.status} ${name}`);
  return unpack(await r.arrayBuffer()).get(name);
}
function one(name, signal) {
  if (signal?.aborted) return Promise.reject(signal.reason);
  let job = jobs.get(name);
  if (!job) {
    job = { users: 0, done: false, stop: new AbortController() };
    const drop = () => { if (jobs.get(name) === job) jobs.delete(name); };
    job.drop = drop;
    job.part = get(name, job.stop.signal).then((p) => { job.done = true; return p; }, (e) => { drop(); throw e; });
    jobs.set(name, job);
  }
  job.users++;
  return new Promise((resolve, reject) => {
    // 要的人都走了才真的停止下载
    const quit = () => { if (!job.done && --job.users === 0) { job.drop(); job.stop.abort(); } reject(signal.reason); };
    signal?.addEventListener('abort', quit, { once: true });
    job.part.then(resolve, reject).finally(() => signal?.removeEventListener('abort', quit));
  });
}
// 回传 Map：构件 → { geometry, x, y, z }。同一个构件只下载一次；有一个失败就整个失败，再叫一次只补没下载到的
export async function loadParts(names, { signal } = {}) {
  return new Map(await Promise.all([...new Set(names)].map(async (n) => [n, await one(n, signal)])));
}
// 离开山水时放掉内存
export function forgetLand() {
  for (const [name, job] of jobs) if (job.done) jobs.delete(name);
}

export const NEAR = 40;       // 离构件这么近就先载：走路 2.4 米/秒，约 16 秒
export const FIRST = [15, 30]; // 进门那一批：身边 15 米以内，加上看得到的 30 米以内；再远的紧接着载
const boxes = Object.entries(LAND).filter(([n]) => !FIGURE_PARTS.includes(n) && !GROUND_PARTS.includes(n))
  .map(([name, [x, ...b]]) => ({ name, x, box: new T.Box3(new T.Vector3(...b.slice(0, 3)), new T.Vector3(...b.slice(3))) }));
// 站在 focus、镜头看到 frustum 时要有的构件，近的在前（地面和人物另算）
export function wanted(focus, frustum, near = NEAR, far = Infinity) {
  const out = [];
  for (const { name, x, box } of boxes) {
    const d = Math.hypot(Math.max(box.min.x - focus.x, 0, focus.x - box.max.x), Math.max(box.min.z - focus.z, 0, focus.z - box.max.z));
    if (d < near || (d < far && drawn(name, x, focus.x) && frustum.intersectsBox(box))) out.push([name, d]);
  }
  return out.sort((a, b) => a[1] - b[1]).map(([name]) => name);
}
// 一起要的几十件分两批：正对着的那一座最大的房舍，加上小件（灯、墙），先下载；两旁的、树、草随后。一起要的话每件都只分到一点，全部挤到最后才到（#758）
const PLANTS = /^(tree|forest|scrub|bodhi|leaves|shoreReeds|ridges|pool|garden)/, size = new T.Vector3(), middle = new T.Vector3();
export function leading(names, focus, dir) { // dir：镜头看的方向
  const list = names.map((n) => boxes.find((b) => b.name === n)), look = Math.hypot(dir.x, dir.z) || 1; let best = null, most = 0;
  for (const b of list) if (!PLANTS.test(b.name)) { b.box.getSize(size); b.box.getCenter(middle); const x = middle.x - focus.x, z = middle.z - focus.z, d = Math.max(4, Math.hypot(x, z)), k = Math.max(0, (x * dir.x + z * dir.z) / d / look), s = Math.max(size.x, size.z) * size.y / d / d * k * k; if (s > most) { most = s; best = b.name; } }
  const small = (b) => { b.box.getSize(size); return size.x * size.y * size.z < 8; }, front = best ? list.filter((b) => b.name === best || small(b)).map((b) => b.name) : names; return [front, names.filter((n) => !front.includes(n))];
}
