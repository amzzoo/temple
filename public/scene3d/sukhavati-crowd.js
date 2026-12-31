// 静山寺 · 极乐世界成片的东西（#794）：同一样东西几种粗细，照离访客多远换，镜头外的不送去画。
// 换的那一段（near-far.js 的 BAND）两种照同一张网点互补，看不出跳。near-far.js 的 createSwaps 只分近、远两种、不能转；这里几种都行，也能转。
import * as T from '../vendor/three.module.min.js';
import { BAND, gaze } from './near-far.js';

const STEP = 1.5; // 访客走了这么远、镜头转了几度才重排一次
export function createCrowd(root) {
  const sets = [], lens = gaze(), M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color(); let was = null;
  return {
    sets,
    // list：[{ x, y, z, turn, s }]；shapes、mats：从细到粗；edges：在几米换下一种；hex(o)：每一件的颜色；attr：每一件一个数；limit：离访客超过这么多米不画；wide：只拉长 x（栏杆）；snap：直接换，不打网点（莲花大片纯色，网点看得见）
    add(name, list, shapes, mats, edges, { hex, attr = {}, limit = Infinity, wide = false, snap = false } = {}) {
      const n = list.length, all = new Float32Array(n * 16), tint = hex && new Float32Array(n * 3); list.forEach((o, i) => { const s = o.s ?? 1; M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.turn ?? 0), wide ? S.set(s, 1, 1) : S.set(s, s, s)).toArray(all, i * 16); if (hex) C.setHex(hex(o)).toArray(tint, i * 3); });
      const levels = shapes.map((g, k) => {
        const m = new T.InstancedMesh(g, mats[k], n), own = Object.entries(attr).map(([key, from]) => { const a = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage); g.setAttribute(key, a); return { a, from }; }), swap = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage);
        g.setAttribute('swap', swap); if (hex) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.name = k ? `${name}-${k}` : name; m.frustumCulled = false; if (!g.boundingSphere) g.computeBoundingSphere(); root.add(m); return { m, own, swap, lo: k ? edges[k - 1] : 0, hi: edges[k] ?? Infinity };
      });
      sets.push({ list, all, tint, levels, limit, snap, mid: shapes[0].boundingSphere.center.y, r: shapes[0].boundingSphere.radius + Math.hypot(shapes[0].boundingSphere.center.x, shapes[0].boundingSphere.center.z) }); return levels.map((l) => l.m);
    },
    update(f, camera = null) {
      const turned = camera?.isPerspectiveCamera && lens.moved(camera); if (!turned && was && Math.hypot(f.x - was.x, f.z - was.z) < STEP) return; was = { x: f.x, z: f.z };
      for (const { list, all, tint, levels, limit, snap, mid, r } of sets) {
        const count = levels.map(() => 0);
        for (let i = 0; i < list.length; i++) {
          const o = list[i], s = o.s ?? 1, d = Math.hypot(o.x - f.x, o.z - f.z); if (d > limit || camera && !lens.sees(o.x, o.y + mid * s, o.z, r * Math.max(1, s))) continue;
          levels.forEach(({ m, own, swap, lo, hi }, k) => {
            if (snap ? d < lo || d >= hi : d < lo - STEP || d > hi + BAND + STEP) return; const n = count[k]++, out = lo && d < lo + BAND + STEP * 2;
            m.instanceMatrix.array.set(all.subarray(i * 16, i * 16 + 16), n * 16); if (tint) m.instanceColor.array.set(tint.subarray(i * 3, i * 3 + 3), n * 3); for (const { a, from } of own) a.array[n] = from[i];
            swap.array[n * 2] = out ? lo : hi === Infinity ? 0 : hi; swap.array[n * 2 + 1] = snap ? 0 : out ? 1 : hi === Infinity ? 0 : -1;
          });
        }
        levels.forEach(({ m, own, swap }, k) => { m.count = count[k]; m.visible = count[k] > 0; m.instanceMatrix.needsUpdate = swap.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; for (const { a } of own) a.needsUpdate = true; });
      }
    },
  };
}
