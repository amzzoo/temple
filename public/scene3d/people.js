// 静山寺 · 3D 里的人（#30：人物）。
// - Q 版僧人：程序生成的低多边形 + 顶点颜色（不用模型文件、不用贴图），所有人同一种颜色。站着、静坐两种姿势。
// - 只画服务器确认过的人（S.people），位置用 posAt（和服务器、走路同一套算法）。
// - 诚实原则 2：看不到大家时（连接中、断线）不画别人；暂离的人画成半透明；离开的人淡出。
// 这个文件只依赖 shared/ 和 vendor/。
import * as THREE from '../vendor/three.module.min.js';
import { posAt } from '../shared/room.js';
import { facing } from './geom.js';

export const MONK = {
  robe: 0xc8873a,      // 僧袍（大家都一样）
  robeDark: 0x8e5626,  // 袈裟斜披的那一条、腰带
  skin: 0xe6bf98,      // 脸、手
  base: 0x6b5a44,      // 静坐时的蒲团
};
export const HEAD_Y = { stand: 1.08, sit: 0.74 }; // 头的中心有多高（名牌、弧线、选人用）

// 一个零件：几何体转成不共用顶点的三角形，套上位置 / 旋转 / 缩放，涂一种颜色
function part(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = geo.toNonIndexed();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m);
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
// 几个零件合成一个几何体（一个人一次绘制）
function merge(parts) {
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const arr = new Float32Array(total * 3); let o = 0;
    for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  }
  out.computeBoundingSphere();
  return out;
}

// Q 版僧人：头大（约身高的 4 成）、圆身子、斜披的袈裟、合在胸前的手。面向 +z。
export function monkGeometry(sitting = false) {
  const head = new THREE.IcosahedronGeometry(0.27, 1);
  if (!sitting) {
    return merge([
      part(new THREE.CylinderGeometry(0.2, 0.36, 0.8, 8), MONK.robe, { y: 0.4 }),                       // 身子（僧袍）
      part(new THREE.BoxGeometry(0.1, 0.86, 0.06), MONK.robeDark, { y: 0.42, z: 0.2, rz: 0.5, rx: -0.2 }), // 斜披的袈裟
      part(new THREE.CylinderGeometry(0.36, 0.37, 0.06, 8), MONK.robeDark, { y: 0.03 }),                // 下摆
      part(new THREE.BoxGeometry(0.16, 0.16, 0.12), MONK.skin, { y: 0.6, z: 0.26 }),                     // 合在胸前的手
      part(head, MONK.skin, { y: HEAD_Y.stand }),                                                        // 光头
    ]);
  }
  return merge([
    part(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 10), MONK.base, { y: 0.05 }),                         // 蒲团
    part(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 8), MONK.robe, { y: 0.18, sz: 0.8 }),              // 盘着的腿
    part(new THREE.CylinderGeometry(0.2, 0.32, 0.44, 8), MONK.robe, { y: 0.46 }),                        // 身子
    part(new THREE.BoxGeometry(0.1, 0.5, 0.06), MONK.robeDark, { y: 0.46, z: 0.18, rz: 0.5, rx: -0.25 }),
    part(new THREE.BoxGeometry(0.2, 0.08, 0.14), MONK.skin, { y: 0.3, z: 0.3 }),                         // 手放在腿上（定印）
    part(head, MONK.skin, { y: HEAD_Y.sit }),
  ]);
}

const FADE_MS = 1500; // 离开时淡出多久（和 app.js 删掉这个人的时间一样）

// 管理画面上的每一个人（不含自己：自己在 index.js 里，因为镜头和右键转身要跟着自己）
export function createPeople(scene, S) {
  const geo = { stand: monkGeometry(false), sit: monkGeometry(true) };
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const shown = new Map(); // id -> { mesh, yaw, mat }

  function meshFor(id) {
    let e = shown.get(id);
    if (!e) {
      const mat = solid.clone(); // 每人一份，才能各自半透明、淡出
      const mesh = new THREE.Mesh(geo.stand, mat);
      mesh.userData.id = id;
      scene.add(mesh);
      e = { mesh, mat, yaw: Math.PI };
      shown.set(id, e);
    }
    return e;
  }
  function drop(id) { const e = shown.get(id); if (!e) return; scene.remove(e.mesh); e.mat.dispose(); shown.delete(id); }

  // 每一帧：now 是 Date.now()（位置），pnow 是 performance.now()（淡出）
  function update(now, pnow) {
    const visible = S.status === 'live' || S.status === 'demo'; // 看不到大家时不画别人（诚实原则 2）
    for (const id of [...shown.keys()]) if (!visible || id === S.me || !S.people.has(id)) drop(id);
    if (!visible) return;
    for (const [id, p] of S.people) {
      if (id === S.me) continue;
      const e = meshFor(id);
      const c = posAt(p, now), ex = p.dx - c.x, ez = p.dz - c.z;
      if (Math.hypot(ex, ez) > 0.02) e.yaw = facing(ex, ez); // 走路时面向前方
      let d = e.yaw - e.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); e.mesh.rotation.y += d * 0.25;
      e.mesh.position.set(c.x, 0, c.z);
      const g = p.sitting ? geo.sit : geo.stand; if (e.mesh.geometry !== g) e.mesh.geometry = g;
      // 暂离：半透明；离开：淡出
      let op = p.away ? 0.35 : 1;
      if (p.leaving) op *= Math.max(0, 1 - (pnow - p.leaving) / FADE_MS);
      const t = op < 1; if (e.mat.transparent !== t) { e.mat.transparent = t; e.mat.needsUpdate = true; }
      e.mat.opacity = op; e.mesh.visible = op > 0.01;
    }
  }

  // 可以选的人（画面上看得到、不是正在离开的），给镜头的光线用
  const meshes = () => [...shown.values()].filter((e) => e.mesh.visible && !S.people.get(e.mesh.userData.id)?.leaving).map((e) => e.mesh);

  return { update, meshes, count: () => shown.size, geo };
}
