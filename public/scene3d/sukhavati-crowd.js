// 静山寺 · 极乐世界成片的东西（#794）：同一样东西几种粗细，照离访客多远换，镜头外的不送去画。
// 换的那一段（near-far.js 的 BAND）两种照同一张网点互补，看不出跳。near-far.js 的 createSwaps 只分近、远两种、不能转；这里几种都行，也能转。
import * as T from '../vendor/three.module.min.js';
import { BAND, gaze, share } from './near-far.js';

const NEAR = 4.5; // 离「镜头到访客」这条线这么近的才可能挡在前面：挖洞的半径 2.15，加上重排之前走的一步、转的几度
const beside = (x, z, f, e) => { const a = e.x - f.x, b = e.z - f.z, k = Math.max(0, Math.min(1, ((x - f.x) * a + (z - f.z) * b) / (a * a + b * b || 1))); return Math.hypot(x - f.x - a * k, z - f.z - b * k); };
// 一样的顶点只留一份：每个顶点少算两三次
export function weld(g) {
  if (g.index) return g; const list = Object.entries(g.attributes), n = g.attributes.position.count, size = 1 << Math.ceil(Math.log2(n * 2)), slot = new Int32Array(size).fill(-1), next = new Uint32Array(n), keep = [];
  for (let i = 0; i < n; i++) { let h = 7; for (const [, a] of list) for (let c = 0; c < a.itemSize; c++) h = Math.imul(h ^ Math.round(a.array[i * a.itemSize + c] * 4096), 16777619) ^ h >>> 13; h = (h >>> 0) & size - 1;
    for (;; h = h + 1 & size - 1) { const k = slot[h]; if (k < 0) { slot[h] = keep.length; next[i] = keep.length; keep.push(i); break; } const j = keep[k]; if (list.every(([, a]) => { for (let c = 0; c < a.itemSize; c++) if (Math.abs(a.array[i * a.itemSize + c] - a.array[j * a.itemSize + c]) > 1e-4) return false; return true; })) { next[i] = k; break; } } }
  for (const [k, a] of list) { const v = new Float32Array(keep.length * a.itemSize); keep.forEach((i, q) => { for (let c = 0; c < a.itemSize; c++) v[q * a.itemSize + c] = a.array[i * a.itemSize + c]; }); g.setAttribute(k, new T.BufferAttribute(v, a.itemSize)); }
  g.setIndex(new T.BufferAttribute(keep.length < 65536 ? Uint16Array.from(next) : next, 1)); return g;
}
// 一座房子只有「镜头到访客」这条线旁边的几片要会挖洞：三角形分两段，前一段给 open（会挖洞），后一段给原来的 mesh（不会）。几何、缓冲共用
const HOLE = 2.15, SLACK = .6; // 挖洞的半径（near-far.js 的 PEEK）；挪了 SLACK 以内不重排
export function carve(mesh, material) {
  const g = mesh.geometry, ix = g.index.array, n = ix.length / 3, from = ix.slice(), p = g.attributes.position.array, ball = new Float32Array(n * 4), at = mesh.position;
  for (let i = 0; i < n; i++) { const [a, b, c] = [0, 1, 2].map((k) => from[i * 3 + k] * 3), m = [0, 1, 2].map((k) => (p[a + k] + p[b + k] + p[c + k]) / 3); ball.set([m[0] + at.x, m[1] + at.y, m[2] + at.z, Math.max(...[a, b, c].map((q) => Math.hypot(p[q] - m[0], p[q + 1] - m[1], p[q + 2] - m[2])))], i * 4); }
  g.index.setUsage(T.DynamicDrawUsage); if (!g.boundingSphere) g.computeBoundingSphere();
  const open = new T.Mesh(share(g), material), was = [1e9, 0, 0, 0, 0, 0]; open.name = mesh.name + '-open'; open.position.copy(at); open.visible = false; let cut = 0;
  return { open, update(f, e, near) {
    const now = [f.x, f.y, f.z, e.x, e.y, e.z];
    if (near && now.some((v, i) => Math.abs(v - was[i]) > SLACK / 3)) {
      now.forEach((v, i) => { was[i] = v; }); const dx = f.x - e.x, dy = f.y - e.y, dz = f.z - e.z, L = dx * dx + dy * dy + dz * dz || 1, rest = []; cut = 0;
      for (let i = 0; i < n; i++) { const x = ball[i * 4] - e.x, y = ball[i * 4 + 1] - e.y, z = ball[i * 4 + 2] - e.z, k = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / L)); if (Math.hypot(x - dx * k, y - dy * k, z - dz * k) < HOLE + SLACK + ball[i * 4 + 3]) { ix.set(from.subarray(i * 3, i * 3 + 3), cut); cut += 3; } else rest.push(i); }
      let o = cut; for (const i of rest) { ix[o++] = from[i * 3]; ix[o++] = from[i * 3 + 1]; ix[o++] = from[i * 3 + 2]; } g.index.needsUpdate = true; g.setDrawRange(cut, Infinity); open.geometry.setDrawRange(0, cut);
    } else if (!near && cut) { cut = 0; was[0] = 1e9; g.setDrawRange(0, Infinity); }
    open.visible = mesh.visible && cut > 0;
  } };
}
const STEP = 1.5; // 访客走了这么远、镜头转了几度才重排一次
export function createCrowd(root) {
  const sets = [], lens = gaze(), M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color(); let was = null;
  return {
    sets,
    // list：[{ x, y, z, turn, s }]；shapes、mats：从细到粗；edges：在几米换下一种；hex(o)：每一件的颜色；attr：每一件一个数；limit：离访客超过这么多米不画；wide：只拉长 x（栏杆）；snap：直接换，不打网点（莲花大片纯色，网点看得见）；far：这么远以外也直接换；calm：每一档「不用挖洞」的材质，离得够远、又没在换的那些用它画
    add(name, list, shapes, mats, edges, { hex, attr = {}, limit = Infinity, wide = false, snap = false, far = Infinity, calm = [] } = {}) {
      const n = list.length, all = new Float32Array(n * 16), tint = hex && new Float32Array(n * 3); list.forEach((o, i) => { const s = o.s ?? 1; M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.turn ?? 0), wide ? S.set(s, 1, 1) : S.set(s, s, s)).toArray(all, i * 16); if (hex) C.setHex(hex(o)).toArray(tint, i * 3); });
      const batch = (g, mat, name) => {
        const m = new T.InstancedMesh(g, mat, n), own = Object.entries(attr).map(([key, from]) => { const a = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage); g.setAttribute(key, a); return { a, from }; }), swap = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage);
        g.setAttribute('swap', swap); if (hex) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.name = name; m.frustumCulled = false; if (!g.boundingSphere) g.computeBoundingSphere(); root.add(m); return { m, own, swap, n: 0 };
      };
      const levels = shapes.map((g, k) => { const id = k ? `${name}-${k}` : name; weld(g); return { open: batch(g, mats[k], id), calm: calm[k] ? batch(share(g), calm[k], id + '-calm') : null, lo: k ? edges[k - 1] : 0, hi: edges[k] ?? Infinity }; }), parts = levels.flatMap((l) => (l.calm ? [l.open, l.calm] : [l.open]));
      sets.push({ list, all, tint, levels, parts, limit, snap, far, mid: shapes[0].boundingSphere.center.y, r: shapes[0].boundingSphere.radius + Math.hypot(shapes[0].boundingSphere.center.x, shapes[0].boundingSphere.center.z) }); return parts.map((l) => l.m);
    },
    update(f, camera = null) {
      const turned = camera?.isPerspectiveCamera && lens.moved(camera); if (!turned && was && Math.hypot(f.x - was.x, f.z - was.z) < STEP) return; was = { x: f.x, z: f.z };
      for (const { list, all, tint, levels, parts, limit, snap, far, mid, r } of sets) {
        for (const p of parts) p.n = 0;
        const seen = []; for (let i = 0; i < list.length; i++) { const o = list[i], s = o.s ?? 1, d = Math.hypot(o.x - f.x, o.z - f.z); if (d <= limit && (!camera || lens.sees(o.x, o.y + mid * s, o.z, r * Math.max(1, s)))) seen.push([d, i]); }
        seen.sort((a, b) => a[0] - b[0]); // 近的先画，后面被挡住的不用上色
        for (const [d, i] of seen) {
          const o = list[i], s = o.s ?? 1, clear = beside(o.x, o.z, f, camera?.position ?? f) > NEAR + r * Math.max(1, s);
          levels.forEach(({ open, calm, lo, hi }) => {
            const a = snap || lo >= far, b = snap || hi >= far; if ((a ? d < lo : d < lo - STEP) || (b ? d >= hi : d > hi + BAND + STEP)) return;
            const out = !a && lo && d < lo + BAND + STEP * 2, into = !b && d > hi - STEP, p = calm && !out && !into && clear ? calm : open, { m, own, swap } = p, n = p.n++;
            m.instanceMatrix.array.set(all.subarray(i * 16, i * 16 + 16), n * 16); if (tint) m.instanceColor.array.set(tint.subarray(i * 3, i * 3 + 3), n * 3); for (const { a, from } of own) a.array[n] = from[i];
            swap.array[n * 2] = out ? lo : b || hi === Infinity ? 0 : hi; swap.array[n * 2 + 1] = snap ? 0 : out ? 1 : b || hi === Infinity ? 0 : -1;
          });
        }
        parts.forEach(({ m, own, swap, n }) => { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = swap.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; for (const { a } of own) a.needsUpdate = true; });
      }
    },
  };
}
