// 静山寺 · 婆罗浮屠的实例构件：看得到的才画（#778）。
// 每一件自己查：镜头外的不画；人在廊里，别的环挡在墙后面，也不画（show 由场景给）；近的画细的、远的画粗的；挡在镜头和人之间的漏孔塔换到会挖洞的那一份（cut），整座淡掉。
// 剩下的由近到远排，近的先画，后面被挡住的不用上色。看得到的没有变就不重新上传。影子要重画的那一格全部摆上（影子不管镜头看不看得到）。
import * as T from '../vendor/three.module.min.js';
import { blocks } from './ajanta-fade.js';
import { share } from './near-far.js';

const DEEP = .86, TIME = .22;
export function createCull(peek) {
  const list = [], VP = new T.Matrix4(), frustum = new T.Frustum(), eye = new T.Vector3(), s = new T.Sphere(), last = new Float32Array(36); let then = null, still = false, mode = null;
  const mesh = (name, g, material, n) => { const o = new T.InstancedMesh(g, material, n); o.name = name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); return o; };
  return {
    // items：{ m: Matrix4, tag: 属于哪一环, spot: 会挡住人的柱 }。回传要放进场景的几份
    add(name, { near, far, material, cut = null, beyond, items, shadow = 'far' }) {
      const n = items.length; near.boundingSphere ?? near.computeBoundingSphere(); const ball = items.map((it) => { s.copy(near.boundingSphere).applyMatrix4(it.m); return [s.center.x, s.center.y, s.center.z, s.radius]; }), A = mesh(name, near, material, n), B = far ? mesh(name + '-far', far, material, n) : null; let C = null, fade = null;
      if (cut) { const g = share(near); fade = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage); g.setAttribute('fade', fade); C = mesh(name + '-cut', g, cut, n); }
      const kinds = [A, B, C].map((o) => o && { o, was: new Int32Array(n).fill(-1) }); for (const k of kinds) if (k) { k.o.count = 0; k.o.visible = false; } still = false; list.push({ items, ball, kinds, beyond, fade, shadow, now: new Float32Array(n), away: new Float32Array(n), pick: [[], [], []] }); return kinds.filter(Boolean).map((k) => k.o);
    },
    run(camera, show = null, all = false, ms = performance.now()) { // show(tag) → 要不要画；all：影子要重画
      const dt = then === null ? 9 : Math.min(.1, Math.max(0, (ms - then) * .001)); then = ms; const a = camera.projectionMatrix.elements, w = camera.matrixWorld.elements; let same = still && !all && mode === show?.key;
      for (let i = 0; i < 36; i++) { const v = Math.fround(i < 16 ? a[i] : i < 32 ? w[i - 16] : peek.getComponent(i - 32)); if (last[i] !== v) { same = false; last[i] = v; } } if (same) return; mode = show?.key; still = !all;
      frustum.setFromProjectionMatrix(VP.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix)); eye.setFromMatrixPosition(camera.matrixWorld);
      for (const q of list) {
        const { items, ball, kinds, beyond, fade, now, away, pick } = q; for (const p of pick) p.length = 0;
        items.forEach((it, i) => {
          const [x, y, z, r] = ball[i], d = away[i] = Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r;
          if (kinds[2]) { const to = !all && peek.w > .5 && blocks(eye, peek, it.spot) ? 1 : 0, was = now[i]; now[i] = to > was ? Math.min(to, was + dt / TIME) : Math.max(to, was - dt / TIME); if (now[i] !== to) still = false; }
          if (!all) { if (show && !show(it.tag)) return; s.center.set(x, y, z); s.radius = r; if (!frustum.intersectsSphere(s)) return; }
          pick[now[i] > 0 ? 2 : (all && q.shadow === 'near') || d < beyond || !kinds[1] ? 0 : 1].push(i);
        });
        kinds.forEach((k, j) => {
          if (!k) return; const { o, was } = k, p = pick[j].sort((e, f) => away[e] - away[f]); if (j === 2 && p.length) { p.forEach((i, t) => { const v = now[i]; fade.array[t] = DEEP * v * v * (3 - 2 * v); }); fade.needsUpdate = true; }
          let same = p.length === o.count; for (let i = 0; same && i < p.length; i++) same = was[i] === p[i]; if (same) return; o.count = p.length; o.visible = p.length > 0; p.forEach((i, t) => { was[t] = i; items[i].m.toArray(o.instanceMatrix.array, t * 16); }); o.instanceMatrix.needsUpdate = true;
        });
      }
    },
    list,
  };
}
