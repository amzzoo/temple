// 静山寺 · 兜率天八色琉璃渠、四门外涌水的宝花走近时换上的高精度件（#783 第 13 件）。形体 canal-carve.js（worker 里算），材质 canal-material.js。接线照 docs/sutra/places/tushita.md「高精度的渠和宝花」。
//   REACHES：八条渠切成一段一段；BLOOMS：四朵宝花。都是 hero.js 要的 spots。
//   loadFar(T, { low, uniforms, fade, rise }) → { meshes, dispose }：远处的八条渠，两次画完，替掉场景的 curbs、curb-beads（原来的外头是断开的，宽也对不上）；rise：{ value: 0…1 }，照网点浮出来；原来的 water 留着，中间的池、平桥底下还要它，别处压在新的水面底下；进场就加，一直在，近的换上时照 fade 淡出。
//   tuck(geometry)：原来的 water 要先过一次，收掉渠头外面的一个角。
//   load(T, { low, slots, uniforms, fade, made }) → 近的渠：两次画完（几段一起、半圆的外头）。
//   loadBloom(T, { … }) → 宝花：三次画完（花、水、随水下来的小宝花）。替 gate-flowers；原来的水帘 falls、池 fall-ponds 留着。
//   uniforms：场景共用的 peek、clock；made：worker 里先算好的 carve(low)；fade：hero.js 的交叠。
import { BASIN, CANAL, FLOWER_AT, TOWER, canalAngle } from '../shared/tushita.js';
import { BLOOM, LONG, carve, distant } from './canal-carve.js';
import { canalMaterial } from './canal-material.js';

export const WORK = ['canal-carve.js', 'carve'], REPLACES = { canal: ['curbs', 'curb-beads'], bloom: ['gate-flowers', 'gate-flowers-far'] };
const { cos, sin, hypot, max, min, PI } = Math, TAU = PI * 2;
const at = (k, r) => { const a = canalAngle(k, r); return [TOWER.x + cos(a) * r, TOWER.z + sin(a) * r]; };
// 一条渠从外往里切。每段记两头的位置、水往哪里流（长短是这一段多长）；bay：最外面那一段带着半圆的头
function cut(k) {
  const out = []; let run = 0; for (const [r1, r0] of [[CANAL.to, CANAL.gap[1]], [CANAL.gap[0], BASIN.r + .4]]) {
    const M = 400, P = Array.from({ length: M + 1 }, (_, i) => at(k, r1 + (r0 - r1) * i / M)), S = [0]; for (let i = 1; i <= M; i++) S.push(S[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const n = Math.round(S[M] / LONG), L = S[M] / n, find = (s) => { const i = S.findIndex((v) => v >= s - 1e-6), a = P[max(0, i - 1)], b = P[min(M, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [P[i], [(b[0] - a[0]) / l * L, (b[1] - a[1]) / l * L]]; };
    for (let i = 0; i < n; i++) { const [p, d] = find(i * L), [q, e] = find((i + 1) * L), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; out.push({ x, y: 0, z, k, run, from: [p[0] - x, p[1] - z, ...d], to: [q[0] - x, q[1] - z, ...e], bay: r1 === CANAL.to && i === 0, boxes: [[x, 0, z, .3, .3, .3]] }); run += L; }
  } return out;
}
export const REACHES = Array.from({ length: CANAL.n }, (_, k) => cut(k)).flat();
export const BLOOMS = FLOWER_AT.map(([x, z], i) => ({ x, y: TOWER.y - 1.4, z, turn: 0, hue: i, drop: TOWER.y - 1.4, boxes: [[x, TOWER.y - 1.4, z, .5, .5, .5]] })); // y 同场景的 flowerY

function shape(T, p) { const g = new T.BufferGeometry(), f = (a, n, unit) => new T.BufferAttribute(a, n, unit); g.setAttribute('position', f(p.position, 3)); g.setAttribute('normal', f(p.normal, 3, true)); g.setAttribute('uv', f(p.uv, 2)); g.setAttribute('aKind', f(p.kind, 4)); if (p.color) g.setAttribute('color', f(p.color, 3, true)); g.setIndex(f(p.index, 1)); return g; }
function crowd(T, name, p, n, material, extra) { const g = shape(T, p), lots = Object.fromEntries(extra.map(([k, size]) => [k, new T.InstancedBufferAttribute(new Float32Array(n * size), size)])); for (const k in lots) g.setAttribute(k, lots[k]); const m = new T.InstancedMesh(g, material, n); m.name = name; m.count = 0; m.visible = false; m.boundingSphere = new T.Sphere(); return { m, lots }; }
const sent = ({ m, lots }) => { m.instanceMatrix.needsUpdate = true; for (const a of Object.values(lots)) a.needsUpdate = true; };
const drop = (all) => { for (const { m } of all) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } };

// 场景原来的 water（canals 的几何）最外面那一排是斜着切的，有一个角伸出新的渠头：收到渠的正中去
export function tuck(g) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - TOWER.x, z = p.getZ(i) - TOWER.z; if (hypot(x, z) < CANAL.to - .5) continue; const k = Math.round((Math.atan2(z, x) - canalAngle(0, CANAL.to)) / TAU * CANAL.n), [a, b] = at(k, CANAL.to); p.setX(i, a); p.setZ(i, b); } p.needsUpdate = true; return g; }
export const loadFar = (T, { rise = { value: 1 }, uniforms, low = false, made = distant(low), ...o } = {}) => { const k = load(T, { ...o, uniforms: { ...uniforms, rise }, made, slots: REACHES.length, far: true }); k.place(REACHES); for (const m of k.meshes) m.frustumCulled = false; return k; };
export function load(T, { low = false, slots = 4, uniforms = {}, fade = null, made = carve(low), far = false } = {}) {
  const paint = canalMaterial(T, { uniforms, fade, far }), lots = [['aFrom', 4], ['aTo', 4], ['aRun', 4]], ends = far ? CANAL.n : 2, all = (far ? [['far', slots], ['farBay', ends]] : [['reach', slots], ['bay', ends]]).map(([k, n]) => crowd(T, `canal-${far ? '' : 'hero-'}${k}`, made.parts[k], n, paint, lots)), M = new T.Matrix4();
  return { meshes: all.map((c) => c.m), textures: [], place(spots) { [spots.slice(0, slots), spots.filter((s) => s.bay).slice(0, ends)].forEach((now, e) => { const c = all[e], box = [1e9, 1e9, -1e9, -1e9]; now.forEach((s, i) => { c.m.setMatrixAt(i, M.makeTranslation(s.x, s.y ?? 0, s.z)); c.lots.aFrom.setXYZW(i, ...s.from); c.lots.aTo.setXYZW(i, ...s.to); c.lots.aRun.setXYZW(i, s.k, s.run, e, 0); box[0] = min(box[0], s.x); box[1] = min(box[1], s.z); box[2] = max(box[2], s.x); box[3] = max(box[3], s.z); }); c.m.count = now.length; c.m.visible = now.length > 0; if (now.length) { c.m.boundingSphere.center.set((box[0] + box[2]) / 2, .3, (box[1] + box[3]) / 2); c.m.boundingSphere.radius = hypot(box[2] - box[0], box[3] - box[1]) / 2 + 8.5; } sent(c); }); }, dispose() { drop(all); } };
}
export function loadBloom(T, { low = false, slots = 1, uniforms = {}, fade = null, made = carve(low) } = {}) {
  const o = { uniforms, fade, lip: BLOOM.lip, foot: BLOOM.foot }, D = low ? 28 : 84, K = BLOOM.rings[0][0], all = [['flower', 1], ['jewel', D], ['water', 1]].map(([k, n]) => crowd(T, `bloom-hero-${k}`, made.parts[k], n * slots, canalMaterial(T, { ...o, part: k === 'jewel' ? 'drops' : k }), k === 'jewel' ? [['aLot', 4], ['aSeed', 1]] : [['aLot', 4]])), M = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0); all[2].m.renderOrder = 4; // 原来的水帘是 3
  return { meshes: all.map((c) => c.m), textures: [], place(spots) { const now = spots.slice(0, slots); all.forEach((c, e) => { const n = e === 1 ? D : 1; now.forEach((s, i) => { M.compose(p.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn ?? 0), one); for (let j = 0; j < n; j++) { const id = i * n + j; c.m.setMatrixAt(id, M); if (e === 1) { c.lots.aLot.setXYZW(id, j % 8, s.drop, (j % K + .5) / K * TAU, (j * .61803) % 1); c.lots.aSeed.setX(id, (j * .7549) % 1); } else c.lots.aLot.setXYZW(id, s.hue ?? 0, s.drop, 0, 0); } }); c.m.count = n * now.length; c.m.visible = now.length > 0; if (now.length) { const b = now.reduce((a, s) => [a[0] + s.x / now.length, a[1] + s.z / now.length], [0, 0]); c.m.boundingSphere.center.set(b[0], now[0].y - now[0].drop / 2 + 3, b[1]); c.m.boundingSphere.radius = 9 + now[0].drop / 2 + max(...now.map((s) => hypot(s.x - b[0], s.z - b[1]))); } sent(c); }); }, dispose() { drop(all); } };
}
