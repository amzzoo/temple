// 维摩丈室的白模图：不开浏览器，用 soft.mjs 的画法。node scripts/shots/vimalakirti.mjs <放图的文件夹> [six|grow|plan|each] [low]
//   six 六个机位；grow 同一机位、变大的六个时刻；each 六个机位原大。t：走到床前以后第几秒
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import '../../test/_browser-paths.js';
import { encode, half, render, sheet } from './soft.mjs';

const T = await import('../../public/vendor/three.module.min.js');
const door = { cam: [.35, 2.15, .1], look: [6, 2.55, -.05] };
export const SIX = {
  court: { cam: [-23, 3.1, 3.2], look: [-2, 2.6, -.4], t: 0 }, before: { ...door, t: 0 }, during: { ...door, t: 8.7 },
  after: { ...door, t: 13 }, flowers: { cam: [.75, 1.95, -.55], look: [4.6, 1.5, .15], t: 21 }, high: { cam: [-1 + 2, 21, 27], look: [46, 7, -26], t: 21 },
};
export const GROW = Object.fromEntries([0, 3, 4.2, 7.6, 9.4, 13].map((t) => ['t' + t, { ...door, t }]));
const PLAN = { house: { cam: [-14, 62, .1], look: [-14, 0, 0], t: 0 }, hall: { cam: [20, 78, .1], look: [20, 0, 0], t: 21 }, sage: { cam: [1.9, 1.75, .1], look: [3.75, 1.35, 1.75], t: 0 }, manjusri: { cam: [3.9, 1.85, .55], look: [3.55, 1.45, -1.65], t: 0 }, back: { cam: [30, 2.6, 0], look: [0, 2.4, 0], t: 21 }, throne: { cam: [9, 2.4, 2], look: [20, 4, 8], t: 21 } };

const [dir, set = 'six', quality] = process.argv.slice(2), low = quality === 'low', file = (u) => readFileSync(new URL('../../public' + u, import.meta.url));
globalThis.fetch = async (u) => { const b = file(u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { buildScene } = await import('../../public/scene3d/vimalakirti-scene.js'), scene = new T.Scene(), built = await buildScene({ scene, lowPower: low }), cells = []; mkdirSync(dir, { recursive: true });
// 白模：颜色只留一点点，分得出木、布、金、墙；窗是亮的
const seen = new Set(); built.root.traverse((o) => { const c = o.geometry?.attributes.color; if (!c || seen.has(c) || o.name === 'chamber') return; seen.add(c); for (let i = 0; i < c.count; i++) c.setXYZ(i, ...[c.getX(i), c.getY(i), c.getZ(i)].map((v) => (o.name === 'floor' ? .30 : o.name.startsWith('throne') ? .20 : .42) + v * (o.name.startsWith('throne') ? .62 : .34))); });
const L = new T.Vector3(-.62, .7, .36), look = { w: 960, h: 600, fov: 55, far: 1700, L: L.toArray(), materials: true, clip: true, skip: () => false, sky: (y) => [.80 - .3 * Math.max(0, y), .83 - .22 * Math.max(0, y), .87 - .1 * Math.max(0, y)], amb: .46, key: .62, fog: (s) => [Math.min(.42, s / 2600), .03] };
for (const [name, v] of Object.entries({ six: SIX, each: SIX, grow: GROW, plan: PLAN }[set])) {
  built.hold = v.t; const im = render({ scene, root: built.root, look, white: false, view: { ...v, update: (c) => { if (name === 'house') { c.position.x = -14; } built.update(0, null, c); if (name === 'hall') built.root.getObjectByName('chamber').visible = false; scene.updateMatrixWorld(); } } }); built.root.getObjectByName('chamber').visible = true;
  console.log(name, 't=' + v.t, im.count, '面'); if (set !== 'grow') writeFileSync(path.join(dir, `${name}${low ? '-low' : ''}.png`), encode(im)); cells.push(half(im));
}
writeFileSync(path.join(dir, `${set}${low ? '-low' : ''}.png`), encode(sheet(cells)));
