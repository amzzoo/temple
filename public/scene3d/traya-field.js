// 静山寺 · 忉利天的实例构件（#710）：同一种东西一份几何，照离镜头的远近换细、中、粗，镜头外的不送去画。
// 换的那几米两种照同一张网点互补地画（traya-look.js 的 SWAP），看不出跳。镜头动了一点才重排，平常不花时间。
import * as T from '../vendor/three.module.min.js';
import { gaze } from './near-far.js';
import { blocker, cleave, work } from './holes.js';
import { BAND, LACY } from './traya-look.js';

const STEP = .8, EXTRA = 14, NONE = []; // STEP：人走了这么远也重排一次；EXTRA：最多多画几次
const nothing = (g) => { const o = new T.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) if (k !== 'swap') o.setAttribute(k, a); o.setIndex([]); o.boundingSphere = g.boundingSphere ?? new T.Sphere(); return o; }; // 还没有镂空的
// 同一份几何给两个 mesh 用，各有各的 swap
function own(g) { if (!g.attributes.swap) return g; const o = new T.BufferGeometry(); o.index = g.index; for (const [k, a] of Object.entries(g.attributes)) if (k !== 'swap') o.setAttribute(k, a); o.boundingSphere = g.boundingSphere; return o; }

// edge：平地是多大的一块（半边，米；面在 y = 0，下面是实心的）。镜头在它下面往上看（宝阶上）时，被地的边挡住的不送去画：看过去的线穿过地面的那一点还在平地里面，就是挡住了
// split：{ from: 会打网点的材质, to: 同一套、没有 discard 的, peek, heroes, most, others }。有的话，用 from 的每一种多两份：-solid 整件都看得见的，用 to；-lace 是它们镂空的那一点栏楯，用 from。
//   挡在镜头和人之间的、正在换细粗的、旁边换上高精度的，照旧整件用 from。多一份就多一次绘制：照能省多少像素排，加起来不超过 most 次（others()：别的东西画几次），排不上的照旧
export function createField(root, edge = 0, split = null) {
  const block = split && blocker(split.peek.value, { hole: 1.9 + 1.2 + STEP }), stood = new T.Vector3(1e9, 0, 0); let swapped = '';
  // 高精度的换到哪里了（hero.js）：那一圈里的要能淡出
  const heroic = () => { const h = split?.heroes; if (!h?.uHeroN.value) return ''; let s = ''; for (let i = 0; i < h.uHeroN.value; i++) { const a = h.uHeroAt.value[i], b = h.uHeroBox.value[i]; s += `${a.x},${a.y},${a.z},${b.x},${b.y},${b.z};`; } return s; };
  const inHero = (x, y, z) => { const h = split.heroes; for (let i = 0; i < h.uHeroN.value; i++) { const a = h.uHeroAt.value[i], b = h.uHeroBox.value[i]; if (Math.abs(x - a.x) < b.x + .1 && Math.abs(y - a.y) < b.y + .1 && Math.abs(z - a.z) < b.z + .1) return true; } return false; };
  const lacy = (g) => { const m = g.attributes.mark; return m ? (i) => LACY(m.getX(i)) : () => false; };
  const kinds = [], pose = new T.Object3D(), tone = new T.Color(), at = new T.Vector3(), lens = gaze(), { eye, box, MOVE } = lens;
  // levels：[[几何, 画到多远], ...] 由近到远，最后一个写 Infinity 就一直画；rows：[x, y, z, 转角, sx, sy, sz]；tint：每一个的颜色
  function add(name, material, levels, rows, tint = null, grow = false) { // grow：最细的一种以后才补上（refine），先留好镂空的那一份
    const n = rows.length, M = new Float32Array(n * 16), R = new Float32Array(n * 4), K = new Float32Array(n * 3).fill(1), first = levels[0][0], ball = first.boundingSphere || (first.computeBoundingSphere(), first.boundingSphere);
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => {
      pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); pose.matrix.toArray(M, i * 16);
      at.copy(ball.center).applyMatrix4(pose.matrix); R.set([at.x, at.y, at.z, ball.radius * Math.max(sx, sy, sz)], i * 4); if (tint) tone.setHex(tint[i]).toArray(K, i * 3);
    });
    // 没有颜色的也给白的：有没有这一项是两个不同的着色器（#758），乘白等于没乘
    let from = 0; const sides = [], meshes = levels.map(([shape, to], j) => {
      const apart = split && material === split.from, [body, lace] = apart ? cleave(shape, lacy(shape)) : [shape, null], label = j ? `${name}-${j === levels.length - 1 ? 'far' : 'mid'}` : name, side = apart ? { solid: null, lace: null } : null; sides.push(side);
      const one = (shape, material, label, shown) => {
        const geometry = own(shape), mesh = new T.InstancedMesh(geometry, material, n); mesh.name = label; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.instanceMatrix.array.set(M);
        mesh.instanceColor = new T.InstancedBufferAttribute(K.slice(), 3); mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        const swap = new Float32Array(n * 2); for (let i = 0; i < n; i++) { swap[i * 2] = from; swap[i * 2 + 1] = Math.min(to, 1e6); } geometry.setAttribute('swap', new T.InstancedBufferAttribute(swap, 2));
        mesh.userData = { from, to, all: n }; if (j || !shown) mesh.visible = false; if (!shown) mesh.count = 0; root.add(mesh); return mesh;
      };
      const mesh = one(shape, material, label, true); if (apart) { side.solid = one(body, split.to, label + '-solid', false); if (lace || grow && !j) side.lace = one(lace ?? nothing(shape), material, label + '-lace', false); }
      from = to; return mesh;
    });
    kinds.push({ name, M, R, K, n, meshes, sides }); eye.x = 1e9; return meshes[0]; // 后来才加的，镜头没动也要挑一次
  }
  const fill = (m, list, M, K) => {
    const n = m.count = list.length, A = m.instanceMatrix.array, C = m.instanceColor.array; m.visible = n > 0; if (!n) return;
    list.forEach((i, q) => { for (let s = 0; s < 16; s++) A[q * 16 + s] = M[i * 16 + s]; for (let s = 0; s < 3; s++) C[q * 3 + s] = K[i * 3 + s]; });
    for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }
  };
  // camera：现在的镜头。没有镜头时（测试）全部画最细的
  function update(camera, force) {
    if (split) { if (work()) force = true; const p = split.peek.value, h = heroic(); if (h !== swapped || Math.hypot(p.x - stood.x, p.y - stood.y, p.z - stood.z) > STEP) { force = true; swapped = h; stood.set(p.x, p.y, p.z); } }
    if (!lens.moved(camera, force)) return false; block?.aim(eye);
    const ex = eye.x, ez = eye.z, ey = eye.y + MOVE, under = edge && ey < -.5; // 镜头再走一点也还挡着才算
    const sunk = (x, y, z, r) => { const t = -ey / (y + r - ey); return y + r > 0 && Math.max(Math.abs(ex + t * (x - ex)), Math.abs(ez + t * (z - ez))) < edge - r - MOVE - 2; };
    const jobs = []; let draws = 0;
    for (const { M, R, K, n, meshes, sides } of kinds) {
      const all = meshes.map(() => []), free = meshes.map(() => []), area = meshes.map(() => 0);
      for (let i = 0; i < n; i++) {
        const o = i * 4, x = R[o], y = R[o + 1], z = R[o + 2], r = R[o + 3];
        if (!lens.sees(x, y, z, r) || under && sunk(x, y, z, r)) continue;
        const d = Math.hypot(M[i * 16 + 12] - eye.x, M[i * 16 + 13] - eye.y, M[i * 16 + 14] - eye.z);
        for (let j = 0; j < meshes.length; j++) {
          const m = meshes[j], { from, to } = m.userData; if (d < from - MOVE || d > to + BAND + MOVE) continue;
          if (!sides[j] || from > 0 && d < from + BAND + MOVE || d > to - MOVE || swapped && inHero(M[i * 16 + 12], M[i * 16 + 13], M[i * 16 + 14]) || block.hits(sides[j].solid.geometry, M, i, x, y, z, r)) all[j].push(i);
          else { free[j].push(i); const far = Math.max(Math.hypot(x - eye.x, y - eye.y, z - eye.z), r); area[j] += (r / far) ** 2; }
        }
      }
      meshes.forEach((m, j) => { const lace = sides[j]?.lace?.geometry.index.count ? 1 : 0; if (all[j].length || free[j].length) draws++; jobs.push({ m, side: sides[j], M, K, all: all[j], free: free[j], area: area[j], cost: free[j].length ? lace + (all[j].length ? 1 : 0) : 0, lace }); });
    }
    let room = split ? Math.min(EXTRA, split.most - split.others() - draws) : 0; for (const q of [...jobs].sort((a, b) => b.area / (b.cost || .01) - a.area / (a.cost || .01))) { if (!q.free.length) continue; if (q.cost && (q.cost > room || q.area < .02)) { q.all.push(...q.free); q.free = []; } else room -= q.cost; }
    for (const { m, side, M, K, all, free, lace } of jobs) { fill(m, all, M, K); if (side) { fill(side.solid, free, M, K); if (side.lace) fill(side.lace, lace ? free : NONE, M, K); } }
    return true;
  }
  // 先用粗的顶着，细的建好了再换上
  const change = (mesh, geometry) => { const old = mesh.geometry; geometry.setAttribute('swap', old.attributes.swap); mesh.geometry = geometry; old.dispose(); };
  const refine = (mesh, geometry) => {
    const k = kinds.find((o) => o.meshes[0] === mesh), side = k?.sides[0]; if (!side) return change(mesh, geometry); const [body, lace] = cleave(geometry, lacy(geometry)), copy = (g) => { const o = new T.BufferGeometry(); o.index = g.index; for (const [n, a] of Object.entries(g.attributes)) o.setAttribute(n, a); o.boundingSphere = g.boundingSphere; return o; };
    change(mesh, geometry); change(side.solid, copy(body)); if (side.lace) change(side.lace, lace ?? nothing(geometry)); eye.x = 1e9; // 有没有镂空变了，重新挑一次
  };
  return { add, update, refine, kinds, sees: (b) => box.intersectsBox(b) }; // sees：这一块（Box3）在不在镜头里
}
