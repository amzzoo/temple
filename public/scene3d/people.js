// 静山寺 · 3D 里的人（#30：人物）。
// - Q 版僧人：程序几何与顶点色。站姿、坐姿共享几何，画面面板可选择曲面法线。
// - 只画服务器确认过的人（S.people），位置用 posAt（和服务器、走路同一套算法）。
// - 诚实原则 2：看不到大家时（连接中、断线）不画别人；暂离的人画成半透明；离开的人淡出。
// 这个文件只依赖 shared/ 和 vendor/。
import * as THREE from '../vendor/three.module.min.js';
import { posAt, regionAt } from '../shared/room.js';
import { facing } from './geom.js';
import { part, merge } from './build.js';
import { poseAt } from './anim.js';

export const MONK = {
  robe: 0xc8873a,      // 僧袍（大家都一样）
  robeDark: 0x8e5626,  // 袈裟斜披的那一条、腰带
  skin: 0xe6bf98,      // 脸、手
  base: 0x6b5a44,      // 静坐时的蒲团
};
export const HEAD_Y = { stand: 1.08, sit: 0.74 }; // 头的中心有多高（名牌、弧线、选人用）
// V6.7.24 人物实验室的 smooth 曲面细节档。
const SMOOTH_DETAIL = [[10,7],[20,14],[28,20]];

// Q 版僧人：头大（约身高的 4 成）、圆身子、斜披的袈裟、合在胸前的手。面向 +z。
export function monkGeometry(sitting = false, detail = 0, closeHead = false) {
  const quality=SMOOTH_DETAIL[detail-1];
  const [segments,rings]=quality??[8,0];
  const head=quality
    ? new THREE.SphereGeometry(.27,closeHead?Math.max(32,segments):segments,closeHead?Math.max(24,rings):rings)
    : new THREE.IcosahedronGeometry(.27,1);
  if (!sitting) {
    return merge([
      part(new THREE.CylinderGeometry(0.2, 0.36, 0.8, segments), MONK.robe, { y: 0.4 }),                // 身子（僧袍）
      part(new THREE.BoxGeometry(0.1, 0.86, 0.06), MONK.robeDark, { y: 0.42, z: 0.2, rz: 0.5, rx: -0.2 }), // 斜披的袈裟
      part(new THREE.CylinderGeometry(0.36, 0.37, 0.06, segments), MONK.robeDark, { y: 0.03 }),         // 下摆
      part(new THREE.BoxGeometry(0.16, 0.16, 0.12), MONK.skin, { y: 0.6, z: 0.26 }),                     // 合在胸前的手
      part(head, MONK.skin, { y: HEAD_Y.stand }),                                                        // 光头
    ]);
  }
  return merge([
    part(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 10), MONK.base, { y: 0.05 }),                         // 蒲团
    part(new THREE.CylinderGeometry(0.46, 0.46, 0.16, segments), MONK.robe, { y: 0.18, sz: 0.8 }),        // 盘着的腿
    part(new THREE.CylinderGeometry(0.2, 0.32, 0.44, segments), MONK.robe, { y: 0.46 }),                  // 身子
    part(new THREE.BoxGeometry(0.1, 0.5, 0.06), MONK.robeDark, { y: 0.46, z: 0.18, rz: 0.5, rx: -0.25 }),
    part(new THREE.BoxGeometry(0.2, 0.08, 0.14), MONK.skin, { y: 0.3, z: 0.3 }),                         // 手放在腿上（定印）
    part(head, MONK.skin, { y: HEAD_Y.sit }),
  ]);
}

const FADE_MS = 1500; // 离开时淡出多久（和 app.js 删掉这个人的时间一样）

// 动作的姿势（anim.js）：以脚为轴往前倾、往下低。先转身（y）再前倾（x），所以旋转顺序是 YXZ。
// 鞠躬时转向对象：回传要面向的角度（不鞠躬、或对象不在画面上就是 null）
export function applyPose(mesh, p, pnow, S, now, base = 0) {
  mesh.rotation.order = 'YXZ';
  const pose = poseAt(p.anim, pnow);
  mesh.rotation.x = pose ? pose.tilt : 0;
  mesh.position.y = base - (pose ? pose.drop : 0); // base：脚下地面的高度（地势起伏 #73）
  if (pose && p.anim.type === 'bow' && p.anim.to) {
    const q = S.people.get(p.anim.to);
    if (q) { const a = posAt(p, now), b = posAt(q, now); if (Math.hypot(b.x - a.x, b.z - a.z) > 0.05) return facing(b.x - a.x, b.z - a.z); }
  }
  return null;
}

// 管理画面上的每一个人（不含自己：自己在 index.js 里，因为镜头和右键转身要跟着自己）
export function createPeople(scene, S, appearance={on:false,detail:1}, heightAt=()=>0) {
  const level=options=>options.on ? Math.round(options.detail) : 0;
  const make=detail=>{
    const stand=monkGeometry(false,detail),sit=monkGeometry(true,detail);
    return {stand,sit,selfStand:detail?monkGeometry(false,detail,true):stand,selfSit:detail?monkGeometry(true,detail,true):sit};
  };
  let detail=level(appearance),geo=make(detail);
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: detail===0 });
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
  function configure(next){
    const desired=level(next);
    if(desired===detail)return;
    const previous=geo;
    detail=desired;
    geo=make(detail);
    solid.flatShading=detail===0;
    for(const [id,e] of shown){
      e.mesh.geometry=S.people.get(id)?.sitting?geo.sit:geo.stand;
      if(e.mat.flatShading===solid.flatShading)continue;
      e.mat.flatShading=solid.flatShading;
      e.mat.needsUpdate=true;
    }
    for(const geometry of new Set(Object.values(previous)))geometry.dispose();
  }

  // 每一帧：now 是 Date.now()（位置），pnow 是 performance.now()（淡出）
  function update(now, pnow) {
    const visible = S.status === 'live' || S.status === 'demo' || S.status === 'watch'; // 看不到大家时不画别人（诚实原则 2）；观礼看得到山门附近真的人（#116）
    for (const id of [...shown.keys()]) if (!visible || id === S.me || !S.people.has(id)) drop(id);
    if (!visible) return;
    // 区域（#75）：和我不在同一个区域的人（只有在门口才看得到）画得淡一点，"若隐若现"
    const mp = S.people.get(S.me), mc = mp ? posAt(mp, now) : null, myRegion = mc ? regionAt(mc.x, mc.z) : null;
    for (const [id, p] of S.people) {
      if (id === S.me) continue;
      const e = meshFor(id);
      const c = posAt(p, now), ex = p.dx - c.x, ez = p.dz - c.z;
      if (Math.hypot(ex, ez) > 0.02) e.yaw = facing(ex, ez); // 走路时面向前方
      const gy = heightAt(c.x, c.z); e.mesh.position.set(c.x, gy, c.z);
      const face = applyPose(e.mesh, p, pnow, S, now, gy); // 动作的姿势；鞠躬时转向对象
      if (face !== null) e.yaw = face;
      let d = e.yaw - e.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); e.mesh.rotation.y += d * 0.25;
      const g = p.sitting ? geo.sit : geo.stand; if (e.mesh.geometry !== g) e.mesh.geometry = g;
      // 暂离：半透明；离开：淡出
      let op = p.away ? 0.35 : 1;
      if (p.leaving) op *= Math.max(0, 1 - (pnow - p.leaving) / FADE_MS);
      if (mc && regionAt(c.x, c.z) !== myRegion) op *= 0.45;
      const t = op < 1; if (e.mat.transparent !== t) { e.mat.transparent = t; e.mat.needsUpdate = true; }
      e.mat.opacity = op; e.mesh.visible = op > 0.01;
    }
  }

  // 可以选的人（画面上看得到、不是正在离开的），给镜头的光线用
  const meshes = () => [...shown.values()].filter((e) => e.mesh.visible && !S.people.get(e.mesh.userData.id)?.leaving).map((e) => e.mesh);

  return {update,meshes,configure,count:()=>shown.size,get geo(){return geo;},get flatShading(){return solid.flatShading;}};
}
