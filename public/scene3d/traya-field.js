// 静山寺 · 忉利天的实例构件（#710）：同一种东西一份几何，照离镜头的远近换细、中、粗，镜头外的不送去画。
// 换的那几米两种照同一张网点互补地画（traya-look.js 的 SWAP），看不出跳。镜头动了一点才重排，平常不花时间。
import * as T from '../vendor/three.module.min.js';
import { BAND } from './traya-look.js';

const TURN = Math.cos(2.5 * Math.PI / 180), MOVE = 1.2; // 镜头转过几度、走了几米才重排；取舍时留这么多余量

// 同一份几何给两个 mesh 用，各有各的 swap
function own(g) { if (!g.attributes.swap) return g; const o = new T.BufferGeometry(); o.index = g.index; for (const [k, a] of Object.entries(g.attributes)) if (k !== 'swap') o.setAttribute(k, a); o.boundingSphere = g.boundingSphere; return o; }

export function createField(root) {
  const kinds = [], pose = new T.Object3D(), tone = new T.Color(), eye = new T.Vector3(1e9, 0, 0), look = new T.Vector3(), way = new T.Vector3(), at = new T.Vector3(), box = new T.Frustum(), wide = new T.PerspectiveCamera(), m4 = new T.Matrix4();
  let shape = '';
  // levels：[[几何, 画到多远], ...] 由近到远，最后一个写 Infinity 就一直画；rows：[x, y, z, 转角, sx, sy, sz]；tint：每一个的颜色
  function add(name, material, levels, rows, tint = null) {
    const n = rows.length, M = new Float32Array(n * 16), R = new Float32Array(n * 4), K = new Float32Array(n * 3).fill(1), first = levels[0][0], ball = first.boundingSphere || (first.computeBoundingSphere(), first.boundingSphere);
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => {
      pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); pose.matrix.toArray(M, i * 16);
      at.copy(ball.center).applyMatrix4(pose.matrix); R.set([at.x, at.y, at.z, ball.radius * Math.max(sx, sy, sz)], i * 4); if (tint) tone.setHex(tint[i]).toArray(K, i * 3);
    });
    // 没有颜色的也给白的：有没有这一项是两个不同的着色器（#758），乘白等于没乘
    let from = 0; const meshes = levels.map(([shape, to], j) => {
      const geometry = own(shape);
      const mesh = new T.InstancedMesh(geometry, material, n); mesh.name = j ? `${name}-${j === levels.length - 1 ? 'far' : 'mid'}` : name; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.instanceMatrix.array.set(M);
      { mesh.instanceColor = new T.InstancedBufferAttribute(K.slice(), 3); mesh.instanceColor.setUsage(T.DynamicDrawUsage); }
      const swap = new Float32Array(n * 2); for (let i = 0; i < n; i++) { swap[i * 2] = from; swap[i * 2 + 1] = Math.min(to, 1e6); } geometry.setAttribute('swap', new T.InstancedBufferAttribute(swap, 2));
      mesh.userData = { from, to, all: n }; from = to; if (j) mesh.visible = false; root.add(mesh); return mesh;
    });
    kinds.push({ name, M, R, K, n, meshes }); eye.x = 1e9; return meshes[0]; // 后来才加的，镜头没动也要挑一次
  }
  // camera：现在的镜头。没有镜头时（测试）全部画最细的
  function update(camera, force) {
    camera.getWorldDirection(way); at.setFromMatrixPosition(camera.matrixWorld);
    const now = `${camera.fov},${camera.aspect},${camera.view?.offsetY}`; if (!force && now === shape && at.distanceTo(eye) < MOVE && way.dot(look) > TURN) return false;
    shape = now; eye.copy(at); look.copy(way);
    wide.fov = Math.min(170, camera.fov + 7); wide.aspect = camera.aspect * 1.08; wide.near = .1; wide.view = camera.view; wide.far = camera.far; wide.updateProjectionMatrix(); box.setFromProjectionMatrix(m4.multiplyMatrices(wide.projectionMatrix, camera.matrixWorldInverse));
    const P = box.planes;
    for (const { M, R, K, n, meshes } of kinds) {
      const take = meshes.map(() => 0);
      for (let i = 0; i < n; i++) {
        const o = i * 4, x = R[o], y = R[o + 1], z = R[o + 2], r = R[o + 3] + MOVE; let out = false;
        for (let k = 0; k < 5; k++) { const p = P[k], a = p.normal; if (a.x * x + a.y * y + a.z * z + p.constant < -r) { out = true; break; } } if (out) continue;
        const d = Math.hypot(M[i * 16 + 12] - eye.x, M[i * 16 + 13] - eye.y, M[i * 16 + 14] - eye.z);
        for (let j = 0; j < meshes.length; j++) {
          const m = meshes[j], { from, to } = m.userData; if (d < from - MOVE || d > to + BAND + MOVE) continue; const q = take[j]++, A = m.instanceMatrix.array;
          for (let s = 0; s < 16; s++) A[q * 16 + s] = M[i * 16 + s]; if (K) { const C = m.instanceColor.array; C[q * 3] = K[i * 3]; C[q * 3 + 1] = K[i * 3 + 1]; C[q * 3 + 2] = K[i * 3 + 2]; }
        }
      }
      meshes.forEach((m, j) => { m.count = take[j]; m.visible = take[j] > 0; if (!take[j]) return; for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, take[j] * s); a.needsUpdate = true; } });
    }
    return true;
  }
  // 先用粗的顶着，细的建好了再换上
  const refine = (mesh, geometry) => { const old = mesh.geometry; geometry.setAttribute('swap', old.attributes.swap); mesh.geometry = geometry; old.dispose(); };
  return { add, update, refine, kinds, sees: (b) => box.intersectsBox(b) }; // sees：这一块（Box3）在不在镜头里
}
