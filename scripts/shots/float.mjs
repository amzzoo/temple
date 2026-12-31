// 通用几何检查（#787）：在 Node 里建场景，拿实际三角形和实例位置找四种毛病。只报，不改场景。
// node scripts/shots/float.mjs <场景> [root=别的工作树] [top=10] [json=输出.json]
//   浮 底下 3 cm 内没有面、也不和落地的东西相碰      闪 两件的面朝同一边、叠在同一个平面上（颜色不同会闪）
//   偏 压在下件上、偏出一边太多                      缝 两个相对的面差 1–4 mm
//   埋 不落地，头上 3 m 内是一层朝上的面（整件陷在地面下）
// 一“件”＝网格里顶点连在一起的一块三角形（合并过的几何分得开），实例各算各的。会误报，名单和门槛见下面。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../../test/_browser-paths.js';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PLACES = ['nalanda', 'bamboo', 'mountain', 'sumeru', 'trayastrimsa', 'yama', 'tushita', 'nirmanarati', 'paranirmita', 'naga', 'jeta', 'gijjhakuta', 'foguang', 'samye', 'jingshansong', 'mogao', 'songyue', 'sanchi', 'ajanta', 'toshodaiji', 'borobudur', 'thaiforest', 'vimalakirti'];
export const TOL = { float: .03, size: .12, flat: .001, gap: .004, flickArea: .02, gapArea: .02, hang: .15, hangPart: .3 };
// 本来就不落地的：名字（自己和上层节点的）对上就不查“浮”，每条写理由
export const AIRBORNE = [
  [/lantern|banner|flag|chain|rope|bell(s|-)|chime|tassel|streamer|canopy|hang|drape|curtain|valance|garland|chandelier|plaque|sign/i, '挂着的'],
  [/bird|butterfly|petal|apsara|flying|flyer|feitian|float|firefl|particle|dust|smoke|flame|glow|halo|aura|spark/i, '飞着、飘着的'],
  [/sky|cloud|mist|fog|star|sun$|moon|rays|veil|billow|rainbow|heaven|palace-far|jewel-net|nets?$/i, '天上的'],
  [/^throne$/i, '龙宫师子座背光里一瓣一瓣的纹饰，故意离开底板'],
  [/^planks$/i, '莫高窟崖壁栈道的挑板，本来就悬出'],
  [/fish|water|sea|lake|pond|lotus|lil(y|ies)|wave|ripple|bubble|foam|boat/i, '水里、水面的'],
];
// 自己不查、只当别人的支撑的：远景、叶子草的卡片、光影贴片，几何不是实际形状
const SKIP = /(^|[-_])(sky|clouds?|mist|fog|far|backdrop|horizon|ridges|shadows?|ground-shadow|contact|decal|glow|rays|veils?|grass|leaves|foliage|blades|petals|dust|smoke)([-_]|$)|far-|-far|cloud-|^vista|crown|leaf|(^|-)trees/i; // 树冠是一丛丛贴片，长在细枝上，量不准

// ---- 建场景 ----
const context = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : /create.*Gradient|createPattern/.test(k) ? () => ({ addColorStop() {} }) : /getImageData|createImageData/.test(k) ? (...a) => ({ data: new Uint8ClampedArray(4 * (a.at(-1) || 1) * (a.at(-2) || 1)) }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
export async function build(name, root = HERE) {
  const load = (p) => import(pathToFileURL(path.join(root, p)).href), T = await load('public/vendor/three.module.min.js');
  globalThis.fetch = async (u) => { const s = String(u), b = readFileSync(s.startsWith('file:') ? fileURLToPath(s) : path.join(root, 'public', s.split('?')[0])); return { ok: true, status: 200, headers: new Headers(), blob: async () => new Blob([b]), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b), text: async () => String(b) }; };
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: context, addEventListener() {} }), createElementNS: () => ({ style: {}, addEventListener() {} }) };
  const scene = new T.Scene();
  if (name === 'nalanda' || name === 'bamboo') {
    const rules = await load('shared/rules.js'), { buildTemple } = await load('public/scene3d/temple.js'), { createGarden } = await load('public/scene3d/garden.js');
    rules.setWorld({ map: name }); buildTemple(scene); createGarden(scene, rules.WORLD, () => 0);
    // 庭院的地面在 index.js 里画（要开浏览器）：这里补一块同样在 0 高的地，只当支撑
    const ground = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new T.MeshBasicMaterial()); ground.name = 'backdrop-walk'; ground.position.y = -.002; scene.add(ground);
  } else if (name === 'mountain') {
    const { LAND } = await load('public/scene3d/land-list.js'), { loadParts, FIGURE_PARTS } = await load('public/scene3d/land-parts.js'), { populate } = await load('public/scene3d/landscape.js');
    const mat = new T.MeshStandardMaterial({ vertexColors: true });
    populate(scene, await loadParts(Object.keys(LAND).filter((n) => !FIGURE_PARTS.includes(n))), { mat, lake: mat.clone() });
  } else {
    const file = ['place', 'scene'].map((k) => `public/scene3d/${name}-${k}.js`).find((p) => existsSync(path.join(root, p)));
    if (!file) throw new Error(`没有场景 ${name}`);
    // 须弥山建场景时要记下 renderer 原来的设定：给一个空壳
    const renderer = name !== 'sumeru' ? null : new Proxy({ toneMapping: 0, toneMappingExposure: 1, autoClear: true, shadowMap: { enabled: false, type: 0, autoUpdate: true }, state: { buffers: { depth: { getReversed: () => false } } }, capabilities: { getMaxAnisotropy: () => 1, reversedDepthBuffer: false }, extensions: { has: () => false, get: () => null }, compileAsync: async () => {}, getDrawingBufferSize: (v) => v.set(1, 1), getSize: (v) => v.set(1, 1), getClearColor: (v) => v, getClearAlpha: () => 1, getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getPixelRatio: () => 1, getContext: () => ({ getExtension: () => null }) }, { get: (t, k) => k in t ? t[k] : () => null });
    const built = await (await load(file)).buildScene({ scene, renderer, lowPower: false });
    built?.update?.(1, new T.Vector3(0, 1.2, 0));
    if (name === 'borobudur') { // 这一处的实例是画的时候才按镜头填的：从正上方看全场填一次
      const camera = new T.PerspectiveCamera(165, 1, .1, 2000); camera.position.set(0, 90, .01); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); scene.updateMatrixWorld(true); scene.onBeforeRender(null, scene, camera);
    }
  }
  scene.updateMatrixWorld(true);
  return { T, scene };
}

// ---- 拆成一件一件 ----
const unseen = (T, m) => !m || !m.visible || m.blending === T.AdditiveBlending || (m.isShaderMaterial && m.side === T.BackSide) || m.colorWrite === false;
const card = (m) => !!(m && (m.alphaTest > 0 || m.alphaMap || (m.transparent && (m.map || m.opacity < .6))));
function islands(geo, tris) { // 顶点位置（0.5 mm 内算同一点）连起来的三角形归成一块
  const p = geo.attributes.position, ix = geo.index, key = new Map(), up = [];
  const find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const vert = (i) => { const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`; let v = key.get(k); if (v === undefined) { v = up.length; up.push(v); key.set(k, v); } return v; };
  const first = tris.map((t) => { const [a, b, c] = [0, 1, 2].map((k) => vert(ix ? ix.getX(t + k) : t + k)); up[find(b)] = find(a); up[find(c)] = find(a); return a; });
  const out = new Map(); tris.forEach((t, i) => { const r = find(first[i]); (out.get(r) || out.set(r, []).get(r)).push(t); });
  return [...out.values()];
}
export function pieces(T, scene) {
  let V = new Float32Array(9 << 16), n = 0; const list = [], v = new T.Vector3(), M = new T.Matrix4(), W = new T.Matrix4(), seen = new Set();
  const nameOf = (o) => { const chain = []; for (let q = o; q && !q.isScene; q = q.parent) if (q.name) chain.push(q.name); return chain; };
  let order = 0;
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    const at = order++;
    if (!o.isMesh || !o.geometry.attributes.position) return;
    if (o.parent?.isLOD && o.parent.levels[0]?.object !== o) return;
    if (o.userData.from > 0) return;
    const chain = nameOf(o), mats = [o.material].flat(), color = o.geometry.attributes.color;
    const label = chain[0] || `${o.isInstancedMesh ? 'inst' : 'mesh'}#${at}(${mats[0]?.color?.getHexString() || '?'})`;
    if (chain.some((c) => /-depth$/.test(c))) return; // 只写深度的替身
    const mute = chain.some((c) => SKIP.test(c));
    const geo = o.geometry, total = geo.index ? geo.index.count : geo.attributes.position.count, start = geo.drawRange.start, end = Math.min(total, start + geo.drawRange.count), tris = [], matOf = new Map();
    for (let t = start; t + 2 < end; t += 3) {
      const m = Array.isArray(o.material) ? mats[geo.groups.find((g) => t >= g.start && t < g.start + g.count)?.materialIndex] : mats[0];
      if (unseen(T, m)) continue; tris.push(t); matOf.set(t, m);
    }
    if (!tris.length) return;
    const parts = islands(geo, tris), count = o.isInstancedMesh ? o.count : 1;
    for (let q = 0; q < count; q++) {
      if (o.isInstancedMesh) { o.getMatrixAt(q, M); W.multiplyMatrices(o.matrixWorld, M); } else W.copy(o.matrixWorld);
      if (Math.abs(W.determinant()) < 1e-9) continue;
      const flip = W.determinant() < 0 ? 1 : 0, sig = `${geo.uuid}:${W.elements.map((e) => e.toFixed(3))}`; if (seen.has(sig)) continue; seen.add(sig);
      for (const part of parts) {
        if ((n + part.length) * 9 > V.length) { const bigger = new Float32Array(Math.max(V.length * 1.5 | 0, (n + part.length) * 9)); bigger.set(V); V = bigger; }
        if (n + part.length > 5e6) throw new Error('三角形超过 500 万');
        const c = { id: list.length, name: label, chain, inst: o.isInstancedMesh ? q : -1, from: n, to: n + part.length, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], card: mute || card(matOf.get(part[0])), paint: '' };
        for (const t of part) {
          for (let k = 0; k < 3; k++) {
            const s = k && flip ? 3 - k : k, i = geo.index ? geo.index.getX(t + s) : t + s; v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(W);
            V.set([v.x, v.y, v.z], n * 9 + k * 3); for (let a = 0; a < 3; a++) { const x = v.getComponent(a); if (x < c.box[a]) c.box[a] = x; if (x > c.box[a + 3]) c.box[a + 3] = x; }
          }
          n++;
        }
        const i = geo.index ? geo.index.getX(part[0]) : part[0], m = matOf.get(part[0]);
        c.paint = [m.color?.getHexString(), m.map?.uuid, (m.vertexColors || m.isShaderMaterial) && color ? [color.getX(i), color.getY(i), color.getZ(i)].map((x) => x.toFixed(2)) : '', o.instanceColor ? [0, 1, 2].map((a) => o.instanceColor.array[q * 3 + a].toFixed(2)) : ''].join('|');
        list.push(c);
      }
    }
  });
  return { V: V.subarray(0, n * 9), list };
}

// ---- 找东西 ----
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function analyse({ V, list }) {
  const n = V.length / 9, owner = new Int32Array(n), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
  for (const c of list) owner.fill(c.id, c.from, c.to);
  const tri = (t) => [0, 3, 6].map((k) => [V[t * 9 + k], V[t * 9 + k + 1], V[t * 9 + k + 2]]);
  for (let t = 0; t < n; t++) for (let a = 0; a < 3; a++) { const x = V[t * 9 + a], y = V[t * 9 + 3 + a], z = V[t * 9 + 6 + a]; lo[t * 3 + a] = Math.min(x, y, z); hi[t * 3 + a] = Math.max(x, y, z); }
  // 格子：找附近的三角形用。占格太多的大三角形另放
  const CELL = 1.5, grid = new Map(), big = [], key = (i, j, k) => ((i + 2048) * 4096 + (k + 2048)) * 4096 + (j + 2048), cell = (x) => Math.floor(x / CELL);
  let floor = 1e9;
  for (let t = 0; t < n; t++) {
    floor = Math.min(floor, lo[t * 3 + 1]);
    const a = [0, 1, 2].map((k) => cell(lo[t * 3 + k])), b = [0, 1, 2].map((k) => cell(hi[t * 3 + k]));
    if ((b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1) > 48) { big.push(t); continue; }
    for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) { const q = key(i, j, k), l = grid.get(q); if (l) l.push(t); else grid.set(q, [t]); }
  }
  const mark = new Int32Array(n); let stamp = 0;
  const near = (box, visit) => { // visit 回传 true 就停
    stamp++;
    const test = (t) => { if (mark[t] === stamp) return false; mark[t] = stamp; for (let a = 0; a < 3; a++) if (lo[t * 3 + a] > box[a + 3] || hi[t * 3 + a] < box[a]) return false; return visit(t); };
    for (let i = cell(box[0]); i <= cell(box[3]); i++) for (let j = cell(box[1]); j <= cell(box[4]); j++) for (let k = cell(box[2]); k <= cell(box[5]); k++) for (const t of grid.get(key(i, j, k)) || []) if (test(t)) return true;
    return big.some(test);
  };
  // 点到三角形的距离（先投到平面，在里面就是平面距离，否则取三条边最近的）
  const segment = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1))); return Math.hypot(...sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])); };
  const distance = (p, [a, b, c]) => { const N = cross(sub(b, a), sub(c, a)), L = Math.hypot(...N); if (L > 1e-12 && [[a, b], [b, c], [c, a]].every(([u, w]) => dot(cross(sub(w, u), sub(p, u)), N) >= 0)) return Math.abs(dot(sub(p, a), N)) / L; return Math.min(segment(p, a, b), segment(p, b, c), segment(p, c, a)); };
  const pierces = (p, q, [a, b, c]) => { const d = sub(q, p), e = sub(b, a), f = sub(c, a), h = cross(d, f), det = dot(e, h); if (Math.abs(det) < 1e-12) return false; const s = sub(p, a), u = dot(s, h) / det, w = cross(s, e), v = dot(d, w) / det, t = dot(f, w) / det; return u >= 0 && v >= 0 && u + v <= 1 && t >= 0 && t <= 1; };
  const touches = (A, B) => [0, 1, 2].some((i) => pierces(A[i], A[(i + 1) % 3], B) || pierces(B[i], B[(i + 1) % 3], A) || distance(A[i], B) <= TOL.float || distance(B[i], A) <= TOL.float);
  // 正下方最近的面离多远；没有面 → Infinity
  const drop = (p, self) => {
    let best = Infinity;
    const test = (t) => {
      if (owner[t] === self || lo[t * 3] > p[0] || hi[t * 3] < p[0] || lo[t * 3 + 2] > p[2] || hi[t * 3 + 2] < p[2] || lo[t * 3 + 1] > p[1] + TOL.float) return;
      const [a, b, c] = tri(t), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-10) return;
      const u = ((b[2] - c[2]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[2] - c[2])) / d, v = ((c[2] - a[2]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[2] - c[2])) / d, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) return;
      const y = u * a[1] + v * b[1] + w * c[1]; if (y <= p[1] + TOL.float) best = Math.min(best, Math.max(0, p[1] - y));
    };
    big.forEach(test);
    for (let j = cell(p[1] + TOL.float); j >= cell(floor) && (cell(p[1]) - j - 1) * CELL < best; j--) for (const t of grid.get(key(cell(p[0]), j, cell(p[2]))) || []) test(t);
    return best;
  };
  // 埋没埋在地里：正上方 3 m 内最近的面如果朝上（从底下看到的是地面的背面），回传它高出多少
  const roof = (p, self) => {
    let best = Infinity, up = false;
    near([p[0] - .001, p[1], p[2] - .001, p[0] + .001, p[1] + 3, p[2] + .001], (t) => { if (list[owner[t]].name !== list[self].name && !list[owner[t]].card && pierces(p, [p[0], p[1] + 3, p[2]], tri(t))) { const [a, b, c] = tri(t), N = cross(sub(b, a), sub(c, a)), d = dot(sub(a, p), N) / (N[1] || 1e-9); if (d < best) { best = d; up = N[1] > 0; } } return false; });
    return up ? best : Infinity;
  };
  const bottom = (c) => { // 最低处的点：顶点和整片在底上的三角形中心
    const out = [], seen = new Set(), low = c.box[1] + .02;
    for (let t = c.from; t < c.to; t++) {
      const T3 = tri(t);
      for (const p of T3) if (p[1] <= low) { const k = p.map((x) => x.toFixed(2)).join(); if (!seen.has(k)) { seen.add(k); out.push(p); } }
      if (T3.every((p) => p[1] <= low)) out.push([0, 1, 2].map((a) => (T3[0][a] + T3[1][a] + T3[2][a]) / 3));
    }
    const step = Math.max(1, Math.ceil(out.length / 24));
    return out.filter((_, i) => i % step === 0);
  };
  const state = new Array(list.length); // 1 底下有面 0 没有
  const below = list.map((c) => null);
  const standing = (c) => state[c.id] ??= (below[c.id] = bottom(c)).some((p) => near([p[0] - .001, p[1] - TOL.float, p[2] - .001, p[0] + .001, p[1] + TOL.float, p[2] + .001], (t) => owner[t] !== c.id && distance(p, tri(t)) <= TOL.float)) ? 1 : 0;
  const neighbours = (c, enough) => {
    const found = new Set(), step = Math.max(1, Math.ceil((c.to - c.from) / 1500));
    for (let t = c.from; t < c.to; t += step) {
      const A = tri(t), box = [0, 1, 2].map((a) => lo[t * 3 + a] - TOL.float).concat([0, 1, 2].map((a) => hi[t * 3 + a] + TOL.float));
      if (near(box, (u) => { const o = owner[u]; if (o === c.id || found.has(o) || !touches(A, tri(u))) return false; found.add(o); return enough(list[o]); })) return null;
    }
    return found;
  };
  const size = (b) => Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), mid = (b) => [(b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2].map((x) => +x.toFixed(2));
  const out = [], done = new Set();
  // 浮：从底下没面的件出发，顺着相碰的件找，找得到一个落地的就不算
  for (const c of list) {
    if (done.has(c.id) || c.card || size(c.box) < TOL.size || c.box[1] <= floor + TOL.float || c.chain.some((s) => AIRBORNE.some(([re]) => re.test(s))) || standing(c)) continue;
    const group = [c], seen = new Set([c.id]); let held = false;
    for (let i = 0; i < group.length && !held; i++) {
      const next = neighbours(group[i], (o) => size(o.box) > 12 || standing(o) === 1 || o.chain.some((s) => AIRBORNE.some(([re]) => re.test(s))));
      if (!next) held = true; else for (const id of next) if (!seen.has(id)) { seen.add(id); group.push(list[id]); }
      if (group.length > 60) held = true;
    }
    group.forEach((g) => done.add(g.id));
    if (held) continue;
    const box = group.reduce((b, g) => b.map((x, a) => a < 3 ? Math.min(x, g.box[a]) : Math.max(x, g.box[a])), [...c.box]);
    const lowest = group.reduce((a, g) => g.box[1] < a.box[1] ? g : a);
    standing(lowest);
    // 坐在碗里、套在圈里：有别的件（不比它大太多）高过它的底、从外面包住它的中心，看上去是搁住的
    const [cx, cy, cz] = mid(box); let cradled = false;
    near([box[0] - .5, cy - TOL.float, box[2] - .5, box[3] + .5, cy + TOL.float, box[5] + .5], (t) => { const o = list[owner[t]]; if (group.includes(o)) return false; const b = o.box; return cradled = b[0] < cx && b[3] > cx && b[2] < cz && b[5] > cz && b[4] >= cy - TOL.float && b[1] < cy && size(b) < 10 * size(box); });
    if (cradled) continue;
    const inside = new Set(group.map((g) => g.id)), gap = Math.min(...below[lowest.id].map((p) => drop(p, lowest.id)));
    if (gap <= TOL.float) continue;
    if (box[4] - box[1] < .08 && gap < .06) continue; // 落叶、地贴这类薄片，离地几厘米看不出
    const over = Math.min(...below[lowest.id].map((p) => roof(p, lowest.id)));
    if (over < Infinity) { out.push({ kind: '埋', ids: [...inside], name: lowest.name, inst: lowest.inst, at: mid(lowest.box), by: over, score: 3 * Math.min(over, 2) * Math.min(size(box), 4), note: `在朝上的那层面之下 ${(over * 100).toFixed(0)} cm（陷在地里），大 ${size(box).toFixed(2)} m` }); continue; }
    if (gap === Infinity && size(box) > 8) continue; // 底下什么都没有的大片：远处的地面本身
    out.push({ kind: '浮', ids: [...inside], name: lowest.name, inst: lowest.inst, at: mid(lowest.box), by: gap, score: 10 * Math.min(gap, 2) * Math.min(size(box), 4), note: `${gap === Infinity ? '下面没有面' : `离下面 ${(gap * 100).toFixed(0)} cm`}，连着 ${inside.size} 件，大 ${size(box).toFixed(2)} m` });
  }
  // 偏：整个压在别的件上（下件的顶就是它的底），水平方向偏出一边
  for (const c of list) {
    const w = c.box[3] - c.box[0], d = c.box[5] - c.box[2];
    if (c.card || size(c.box) < .3 || w > 8 || d > 8 || c.chain.some((s) => AIRBORNE.some(([re]) => re.test(s))) || !standing(c)) continue;
    const under = new Set(); let buried = false;
    near([c.box[0], c.box[1] - TOL.float, c.box[2], c.box[3], c.box[1] + TOL.float, c.box[5]], (t) => { const o = owner[t]; if (o !== c.id) under.add(o); return false; });
    if (!under.size || under.size > 6) continue;
    const s = [1e9, 1e9, -1e9, -1e9];
    for (const id of under) { const b = list[id].box; if (Math.abs(b[4] - c.box[1]) > TOL.float) buried = true; s[0] = Math.min(s[0], b[0]); s[1] = Math.min(s[1], b[2]); s[2] = Math.max(s[2], b[3]); s[3] = Math.max(s[3], b[5]); }
    if (buried) continue;
    const over = (a, b) => Math.max(0, a) - Math.max(0, b), x = Math.abs(over(c.box[3] - s[2], s[0] - c.box[0])), z = Math.abs(over(c.box[5] - s[3], s[1] - c.box[2]));
    const amount = x / w > z / d ? x : z, part = x / w > z / d ? x / w : z / d;
    if (amount > TOL.hang && part > TOL.hangPart) out.push({ kind: '偏', ids: [c.id], with: [...under], name: c.name, inst: c.inst, at: mid(c.box), by: amount, score: 8 * Math.min(amount, 2) * Math.min(size(c.box), 3), note: `偏出下件（${list[[...under][0]].name}）${(amount * 100).toFixed(0)} cm，占自身 ${(part * 100).toFixed(0)}%` });
  }
  // 闪、缝：按平面分组，同组里比重叠的面积
  const planes = new Map(), normal = new Float32Array(n * 3), offset = new Float64Array(n);
  for (let t = 0; t < n; t++) {
    const [a, b, c] = tri(t), N = cross(sub(b, a), sub(c, a)), L = Math.hypot(...N); if (L < .002) continue;
    for (let k = 0; k < 3; k++) normal[t * 3 + k] = N[k] / L;
    const m = [0, 1, 2].reduce((p, k) => Math.abs(N[k]) > Math.abs(N[p]) + 1e-9 ? k : p, 0), s = N[m] < 0 ? -1 : 1, q = N.map((x) => Math.round(x / L * s * 40));
    offset[t] = dot(N, a) / L * s;
    const k = `${q}|${Math.round(offset[t] / .008)}`; (planes.get(k) || planes.set(k, { q, at: Math.round(offset[t] / .008), m, list: [] }).get(k)).list.push(t);
  }
  const overlap = (a, b, m) => { // 投到平面上，一个三角形切另一个
    const [i, j] = [[1, 2], [0, 2], [0, 1]][m], flat = (t) => tri(t).map((p) => [p[i], p[j]]);
    let P = flat(a); const Q = flat(b), turn = Math.sign((Q[1][0] - Q[0][0]) * (Q[2][1] - Q[0][1]) - (Q[1][1] - Q[0][1]) * (Q[2][0] - Q[0][0]));
    for (let e = 0; e < 3 && P.length; e++) {
      const u = Q[e], v = Q[(e + 1) % 3], side = (p) => turn * ((v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0])), next = [];
      P.forEach((p, k) => { const r = P[(k + 1) % P.length], x = side(p), y = side(r); if (x >= 0) next.push(p); if ((x >= 0) !== (y >= 0)) next.push([p[0] + (r[0] - p[0]) * x / (x - y), p[1] + (r[1] - p[1]) * x / (x - y)]); });
      P = next;
    }
    if (P.length < 3) return null;
    let area = 0, cx = 0, cy = 0; P.forEach((p, k) => { const r = P[(k + 1) % P.length]; area += p[0] * r[1] - r[0] * p[1]; cx += p[0] / P.length; cy += p[1] / P.length; });
    return { area: Math.abs(area) / 2 / Math.max(.5, Math.abs(normal[a * 3 + m])), c: [cx, cy], i, j };
  };
  // 从重叠处往外看：3 cm 内有别的面，或者先碰到某个面的背面（点在实心里面）→ 看不见
  const hidden = (p, N, a, b) => {
    const q = [p[0] + N[0] * .002, p[1] + N[1] * .002, p[2] + N[2] * .002];
    for (const [far, back] of [[.03, false], [.8, true]]) {
      const end = [q[0] + N[0] * far, q[1] + N[1] * far, q[2] + N[2] * far], box = [0, 1, 2].map((k) => Math.min(q[k], end[k])).concat([0, 1, 2].map((k) => Math.max(q[k], end[k])));
      let best = 2, facing = 0;
      near(box, (t) => { const o = owner[t]; if (o === a || o === b) return false; const A = tri(t); if (!pierces(q, end, A)) return false; const M = cross(sub(A[1], A[0]), sub(A[2], A[0])), s = dot(sub(A[0], q), M) / (dot(sub(end, q), M) || 1e-9); if (s < best) { best = s; facing = dot(M, N); } return false; });
      if (best <= 1 && (!back || facing > 0)) return true;
    }
    return false;
  };
  const pairs = new Map();
  for (const g of planes.values()) {
    const other = planes.get(`${g.q}|${g.at + 1}`), all = other ? g.list.concat(other.list) : g.list, axis = g.m === 0 ? 2 : 0;
    all.sort((a, b) => lo[a * 3 + axis] - lo[b * 3 + axis]);
    let work = 0;
    for (let x = 0; x < all.length && work < 2e6; x++) for (let y = x + 1; y < all.length && work < 2e6; y++) {
      const a = all[x], b = all[y]; if (lo[b * 3 + axis] >= hi[a * 3 + axis]) break; work++;
      const A = owner[a], B = owner[b]; if (A === B || [0, 1, 2].some((k) => k !== g.m && (lo[b * 3 + k] >= hi[a * 3 + k] || hi[b * 3 + k] <= lo[a * 3 + k]))) continue;
      const Na = [0, 1, 2].map((k) => normal[a * 3 + k]), Nb = [0, 1, 2].map((k) => normal[b * 3 + k]), turn = dot(Na, Nb); if (Math.abs(turn) < .9995 || list[A].card || list[B].card) continue;
      const apart = dot(sub(tri(b)[0], tri(a)[0]), Na), flick = turn > 0 && Math.abs(apart) < TOL.flat, gap = turn < 0 && apart > TOL.flat && apart <= TOL.gap + 1e-4;
      if (!(flick && list[A].paint !== list[B].paint && Na[1] > -.8) && !gap) continue;
      const hit = overlap(a, b, g.m); if (!hit || hit.area < 1e-5) continue;
      const k = `${flick ? '闪' : '缝'}|${Math.min(A, B)}|${Math.max(A, B)}`; let r = pairs.get(k);
      if (!r) pairs.set(k, r = { kind: flick ? '闪' : '缝', A, B, area: 0, big: 0, apart: Math.abs(apart) });
      r.area += hit.area;
      if (hit.area > r.big) { const p = [0, 0, 0], a0 = tri(a)[0]; p[hit.i] = hit.c[0]; p[hit.j] = hit.c[1]; p[g.m] = a0[g.m] - (Na[hit.i] * (p[hit.i] - a0[hit.i]) + Na[hit.j] * (p[hit.j] - a0[hit.j])) / Na[g.m]; r.big = hit.area; r.p = p; r.N = Na; }
    }
  }
  for (const r of pairs.values()) {
    const min = r.kind === '闪' ? TOL.flickArea : TOL.gapArea; if (r.area < min || (r.kind === '闪' && hidden(r.p, r.N, r.A, r.B))) continue;
    const a = list[r.A], b = list[r.B];
    if (r.kind === '缝' && [a, b].some((c) => c.chain.some((s) => /silk|cloth|banner|drape|curtain|canopy/i.test(s)))) continue; // 一层一层的布，本来就贴着不挨着
    out.push({ kind: r.kind, ids: [r.A], with: [r.B], n: r.N.map((x) => +x.toFixed(2)), name: a.name, other: b.name, inst: a.inst, at: r.p.map((x) => +x.toFixed(2)), by: r.kind === '闪' ? r.area : r.apart, score: r.kind === '闪' ? 12 * Math.min(r.area, 4) : 3 * Math.min(r.area, 4), note: r.kind === '闪' ? `和 ${b.name} 同面重叠 ${r.area.toFixed(2)} m²` : `和 ${b.name} 差 ${(r.apart * 1000).toFixed(1)} mm（对着 ${r.area.toFixed(2)} m²）` });
  }
  return out.sort((a, b) => b.score - a.score);
}
// 同一种毛病、同一对件名只留最重的一条，记下有几处
export function group(found) {
  const by = new Map();
  for (const f of found) { const k = `${f.kind}|${f.name}|${f.other || ''}`, g = by.get(k); if (g) { g.count++; g.total += f.score; } else by.set(k, { ...f, count: 1, total: f.score }); }
  return [...by.values()].sort((a, b) => b.score * (1 + Math.log10(b.count)) - a.score * (1 + Math.log10(a.count)));
}
export const line = (scene, f) => `${f.kind} ${scene} ${f.name}${f.inst >= 0 ? `[${f.inst}]` : ''} (${f.at.join(', ')}) ${f.note}${f.count > 1 ? ` ×${f.count}` : ''}`;

// 核对用：每条画一张近景，报的那件红、对方蓝、周围灰；左边平看，右边斜上看
export async function shots(T, { V, list }, found, dir) {
  const { render, sheet, half, beside, encode } = await import('./soft.mjs');
  mkdirSync(dir, { recursive: true });
  const cells = [];
  for (const f of found) {
    const own = new Set(f.ids), with_ = new Set(f.with || []);
    const big = Math.max(...f.ids.map((id) => Math.max(...[0, 1, 2].map((a) => list[id].box[a + 3] - list[id].box[a]))));
    const R = f.kind === '闪' || f.kind === '缝' ? 2 : Math.max(.6, Math.min(8, big)) + Math.min(2, f.by || 0);
    const pos = [], col = [];
    for (const c of list) {
      if ([0, 1, 2].some((a) => c.box[a] > f.at[a] + R * 3 || c.box[a + 3] < f.at[a] - R * 3)) continue;
      const tone = own.has(c.id) ? [.8, .05, .03] : with_.has(c.id) ? [.05, .15, .8] : [.25 + (c.id % 7) * .04, .3 + (c.id % 5) * .04, .28];
      for (let i = c.from * 9; i < c.to * 9; i += 3) { pos.push(V[i], V[i + 1], V[i + 2]); col.push(...tone); }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const scene = new T.Scene(); scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))); scene.updateMatrixWorld();
    const look = { w: 640, h: 400, fov: 50, far: 2000, L: [.3, .8, .5], materials: true, clip: true, skip: () => false, sky: () => [.7, .75, .8], amb: .35, key: .6, fog: () => [0, 0] };
    for (const [x, y, z] of [[.5, .12, 1], [-.9, .8, .7]]) {
      // 平涂材质不分面，换成按法线打光
      scene.children[0].material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
      cells.push(half(render({ scene, look, view: { cam: [f.at[0] + x * R * 1.6, f.at[1] + y * R * 1.6, f.at[2] + z * R * 1.6], look: f.at, fog: false } })));
    }
  }
  for (let i = 0; i * 12 < cells.length; i++) {
    const part = cells.slice(i * 12, i * 12 + 12), pairs = [];
    for (let k = 0; k < part.length; k += 2) pairs.push(beside(part[k], part[k + 1]));
    writeFileSync(path.join(dir, `${i}.png`), encode(sheet(pairs)));
  }
}

async function main(argv) {
  const opt = Object.fromEntries(argv.filter((a) => a.includes('=')).map((a) => a.split('='))), name = argv.find((a) => !a.includes('='));
  if (!PLACES.includes(name)) { console.error(`用法：node scripts/shots/float.mjs <场景> [root=工作树] [top=10] [json=文件]\n场景：${PLACES.join(' ')}`); process.exit(2); }
  const t0 = Date.now(), { T, scene } = await build(name, opt.root ? path.resolve(opt.root) : HERE), made = pieces(T, scene), found = analyse(made), groups = group(found);
  const count = (list) => ['浮', '埋', '闪', '偏', '缝'].map((k) => `${k} ${list.filter((f) => f.kind === k).length}`).join('、');
  console.log(`${name}：${made.list.length} 件 ${made.V.length / 9} 面；处：${count(found)}；种：${count(groups)}；${((Date.now() - t0) / 1000).toFixed(0)} s，内存 ${(process.memoryUsage().rss / 1e9).toFixed(2)} GB`);
  groups.slice(0, +(opt.top || 10)).forEach((f) => console.log(line(name, f)));
  if (opt.shot) await shots(T, made, groups.slice(0, +(opt.top || 10)), opt.shot);
  if (opt.json) writeFileSync(opt.json, JSON.stringify({ scene: name, pieces: made.list.length, found: count(found), kinds: count(groups), groups: groups.slice(0, 200) }));
  process.exit(0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
