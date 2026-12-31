// 静山寺 · 谁挡在镜头和人之间（#783）：挡着的才用会打网点的材质，别的用没有 discard 的，显卡就能先比深度再上色（docs/sutra/finish.md「挖洞」）。
// 形体照 1.6 米一格记哪里有东西，沿镜头到人的那条线查；一座 38 米的台只有一角碰到线时才算碰到，不是整个外框。
// 用法：const b = blocker(peek, { hole, end }); 每次重排前 b.aim(eye)；b.hits(几何, 矩阵数组, 第几件, 圆心 x, y, z, 半径)。龙宫的在 naga-cull.js（脚边的不算，另外查）
import * as T from '../vendor/three.module.min.js';

const CELL = 1.6, known = new WeakMap(), todo = [];
// 大的一座（五万多面）要几十毫秒：先登记，每格做一点（work），做好以前都算碰到
function cells(g) {
  let c = known.get(g); if (c) return c; if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox, at = [b.min.x, b.min.y, b.min.z], n = [b.max.x - at[0], b.max.y - at[1], b.max.z - at[2]].map((v) => Math.floor(v / CELL) + 1); c = { at, n, on: new Uint8Array(n[0] * n[1] * n[2]), from: 0, done: false, g }; known.set(g, c); todo.push(c); return c;
}
function mark(c, stop) { // 每个三角形隔不到半格取一点；过了 stop 就先停
  const { at, n, on, g } = c, p = g.attributes.position, ix = g.index?.array, m = ix ? ix.length : p.count, cell = (v, d) => Math.min(n[d] - 1, Math.max(0, Math.floor((v - at[d]) / CELL)));
  for (let i = c.from; i < m; i += 3) {
    if (i % 192 === 0 && performance.now() > stop) { c.from = i; return; }
    const a = ix ? ix[i] : i, e = ix ? ix[i + 1] : i + 1, d = ix ? ix[i + 2] : i + 2, ax = p.getX(a), ay = p.getY(a), az = p.getZ(a), ux = p.getX(e) - ax, uy = p.getY(e) - ay, uz = p.getZ(e) - az, vx = p.getX(d) - ax, vy = p.getY(d) - ay, vz = p.getZ(d) - az;
    const s = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / CELL * 2));
    for (let k = 0; k <= s; k++) for (let l = 0; l <= s - k; l++) on[(cell(ay + (uy * k + vy * l) / s, 1) * n[2] + cell(az + (uz * k + vz * l) / s, 2)) * n[0] + cell(ax + (ux * k + vx * l) / s, 0)] = 1;
  }
  c.done = true; c.g = null;
}
// 每格叫一次，最多做 ms 毫秒；刚做好一座就回传 true（要重新挑一次）
export function work(ms = 1) { if (!todo.length) return false; const stop = performance.now() + ms; let any = false; while (todo.length && performance.now() < stop) { mark(todo[0], stop); if (todo[0].done) { todo.shift(); any = true; } } return any; }
const gap = (v, i) => Math.max(0, i * CELL - v, v - (i + 1) * CELL); // 离第 i 格的边多远

export function blocker(peek, { hole = 2, end = .9 } = {}) { // hole：网点最远到线多远，加上不重排时会走开的；end：那条线到人的几成为止
  const eye = new T.Vector3(), way = new T.Vector3(), mid = new T.Vector3(), spot = new T.Vector3(), inv = new T.Matrix4(); let l2 = 1, len = 0;
  return {
    aim(from) { eye.copy(from); way.set(peek.x, peek.y, peek.z).sub(eye); l2 = way.lengthSq() || 1; len = Math.sqrt(l2); },
    hits(g, matrices, i, x, y, z, r) {
      if (peek.w < .5) return false; mid.set(x - eye.x, y - eye.y, z - eye.z); const t = Math.min(end, Math.max(0, mid.dot(way) / l2)); if (mid.addScaledVector(way, -t).length() > r + hole) return false;
      const c = cells(g); if (!c.done) return true; inv.fromArray(matrices, i * 16).invert(); const q = hole * inv.getMaxScaleOnAxis(), R = Math.ceil(q / CELL), n = Math.min(60, Math.ceil(len * end / .8)), near = q + .4 * inv.getMaxScaleOnAxis(); // 沿线隔 .8 米查一点，中间的多留 .4
      for (let k = 0; k <= n; k++) {
        spot.copy(way).multiplyScalar(k / n * end).add(eye).applyMatrix4(inv); const u = spot.x - c.at[0], v = spot.y - c.at[1], w = spot.z - c.at[2], X = Math.floor(u / CELL), Y = Math.floor(v / CELL), Z = Math.floor(w / CELL), M = R + 1;
        for (let b = Math.max(0, Y - M); b <= Math.min(c.n[1] - 1, Y + M); b++) for (let d = Math.max(0, Z - M); d <= Math.min(c.n[2] - 1, Z + M); d++) for (let a = Math.max(0, X - M); a <= Math.min(c.n[0] - 1, X + M); a++) if (c.on[(b * c.n[2] + d) * c.n[0] + a] && gap(u, a) ** 2 + gap(v, b) ** 2 + gap(w, d) ** 2 < near * near) return true;
      }
      return false;
    },
  };
}

// 把镂空的三角形（lacy(第几个顶点)）和实心的分开：共用顶点，只各写一份索引。没有镂空的回传 [原来的, null]
export function cleave(g, lacy) {
  const ix = g.index?.array, n = ix ? ix.length : g.attributes.position.count, whole = [], open = [];
  for (let i = 0; i < n; i += 3) { const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2; (lacy(a) || lacy(b) || lacy(c) ? open : whole).push(a, b, c); }
  if (!open.length) return [g, null];
  const part = (list) => { const o = new T.BufferGeometry(), A = g.attributes.position.count > 65535 ? Uint32Array : Uint16Array; for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, a); o.setIndex(new T.BufferAttribute(new A(list), 1)); o.boundingSphere = g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere); return o; };
  return [part(whole), part(open)];
}

// 不拆开画的（他化自在天）：一种东西整批换材质，不多画一次。有一件碰到那条线，这一批就用会挖洞的（mesh 原来的材质），没有就用 whole（同一套、没有 discard）。
// whole 先用一个永远不出来的替身让 warm.js 在背后编译（和 prepass.js 的替身一起叫 wake），编译好以前照旧用原来的，换的那一格不会缺一块
export function createWhole(peek, { hole = 2.15, end = .9 } = {}) {
  const list = [], block = blocker(peek, { hole, end }), eye = new T.Vector3(), at = new T.Vector3(), m = new T.Matrix4(), none = () => {}, own = (value) => ({ value, writable: true, configurable: true }); let ids = 2e9;
  return {
    add(mesh, whole) {
      const twin = Object.create(mesh, { id: own(ids++), uuid: own(T.MathUtils.generateUUID()), name: own(mesh.name + '-whole'), parent: own(mesh.parent), children: own([]), userData: own({ depthOnly: true, ready: false }), material: own(whole), visible: own(false), onBeforeRender: own(none), onAfterRender: own(none), updateMatrix: own(none), updateMatrixWorld: own(none), updateWorldMatrix: own(none), dispose: own(none), raycast: own(none) });
      mesh.parent.children.push(twin); if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); list.push({ mesh, twin, whole, cut: mesh.material });
    },
    run(camera) { // 每格画之前
      if (!list.length) return; work(); block.aim(eye.setFromMatrixPosition(camera.matrixWorld));
      for (const { mesh, twin, whole, cut } of list) {
        if (!mesh.visible || !twin.userData.ready) continue; const g = mesh.geometry, A = mesh.instanceMatrix.array, { center, radius } = g.boundingSphere; let hit = false;
        for (let i = 0; i < mesh.count && !hit; i++) { m.fromArray(A, i * 16); at.copy(center).applyMatrix4(m); hit = block.hits(g, A, i, at.x, at.y, at.z, radius * m.getMaxScaleOnAxis()); }
        mesh.material = hit ? cut : whole;
      }
    },
  };
}
