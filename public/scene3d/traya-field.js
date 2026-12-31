// 静山寺 · 忉利天的实例构件（#710）：同一种东西一份几何，照离镜头的远近换细、中、粗，镜头外的不送去画。
// 换的那几米两种照同一张网点互补地画（traya-look.js 的 SWAP），看不出跳。镜头动了一点才重排，平常不花时间。
import * as T from '../vendor/three.module.min.js';
import { gaze } from './near-far.js';
import { BAND } from './traya-look.js';

// 同一份几何给两个 mesh 用，各有各的 swap
function own(g) { if (!g.attributes.swap) return g; const o = new T.BufferGeometry(); o.index = g.index; for (const [k, a] of Object.entries(g.attributes)) if (k !== 'swap') o.setAttribute(k, a); o.boundingSphere = g.boundingSphere; return o; }

// edge：平地是多大的一块（半边，米；面在 y = 0，下面是实心的）。镜头在它下面往上看（宝阶上）时，被地的边挡住的不送去画：看过去的线穿过地面的那一点还在平地里面，就是挡住了
// tunnel：{ x0, x1, z0, z1 } 门洞（往北、往南是通的）。镜头在里面，两边是墙，外面只画从洞口看得到的
export function createField(root, edge = 0, tunnel = null) {
  const kinds = [], pose = new T.Object3D(), tone = new T.Color(), at = new T.Vector3(), lens = gaze(), { eye, box, MOVE } = lens;
  // levels：[[几何, 画到多远], ...] 由近到远，最后一个写 Infinity 就一直画；rows：[x, y, z, 转角, sx, sy, sz]；tint：每一个的颜色
  function add(name, material, levels, rows, tint = null) {
    const n = rows.length, M = new Float32Array(n * 16), R = new Float32Array(n * 4), K = new Float32Array(n * 3).fill(1), first = levels[0][0], ball = first.boundingSphere || (first.computeBoundingSphere(), first.boundingSphere);
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => {
      pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); pose.matrix.toArray(M, i * 16);
      at.copy(ball.center).applyMatrix4(pose.matrix); R.set([at.x, at.y, at.z, ball.radius * Math.max(sx, sy, sz)], i * 4); if (tint) (tint[i].length ? tone.setRGB(...tint[i]) : tone.setHex(tint[i])).toArray(K, i * 3);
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
    if (!lens.moved(camera, force)) return false;
    const ex = eye.x, ez = eye.z, ey = eye.y + MOVE, under = edge && ey < -.5; // 镜头再走一点也还挡着才算
    const sunk = (x, y, z, r) => { const t = -ey / (y + r - ey); return y + r > 0 && Math.max(Math.abs(ex + t * (x - ex)), Math.abs(ez + t * (z - ez))) < edge - r - MOVE - 2; };
    // 从镜头到那一件，在洞口那里落在 x0 到 x1 之间才看得到；镜头还会再走 MOVE 米，宽放一点
    const inside = tunnel && ex > tunnel.x0 && ex < tunnel.x1 && eye.y < tunnel.high && ez > tunnel.z0 && ez < tunnel.z1;
    const walled = (x, z, r) => { const end = z < tunnel.z0 - r ? tunnel.z0 : z > tunnel.z1 + r ? tunnel.z1 : null; if (end === null || Math.abs(end - ez) < MOVE * 2) return false; const t = (end - ez) / (z - ez), q = ex + t * (x - ex), room = MOVE + r * t * 1.6 + .5; return q < tunnel.x0 - room || q > tunnel.x1 + room; };
    for (const { M, R, K, n, meshes } of kinds) {
      const take = meshes.map(() => 0);
      for (let i = 0; i < n; i++) {
        const o = i * 4, x = R[o], y = R[o + 1], z = R[o + 2], r = R[o + 3];
        if (!lens.sees(x, y, z, r) || under && sunk(x, y, z, r) || inside && walled(x, z, r)) continue;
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
  return { add, update, refine, kinds, tunnel, sees: (b) => box.intersectsBox(b) }; // sees：这一块（Box3）在不在镜头里
}
