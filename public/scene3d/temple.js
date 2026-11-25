// 静山寺 · 3D 里的寺院（#30：寺院）。佛陀时代（古印度）的样子：精舍、佛塔（窣堵坡）、塔门（陀兰那）、石栏（栏楯）、菩提树。
// - 程序生成的低多边形 + 顶点颜色，不用模型文件、不用贴图。
// - 能不能走、物件在哪里，照样只看 rules.WORLD（和服务器检查的是同一份）：
//   每个障碍（WORLD.blocks）都在它的占地上画一个样子；其他的（精舍、菩提树、石栏、石板路）都放在可走范围以外，或平铺在地上，不挡路。
// - 香炉、钟、灯台（WORLD.objects）可以点：objects 回传每个物件的 mesh，index.js 用它判断点到什么。
import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { part, merge, flatMaterial } from './build.js';

export const STONE = {
  brick: 0x9c5038, brickDark: 0x763a29, sand: 0xc4a57a, sandDark: 0x9a7f5a, white: 0xe9e3d3,
  bronze: 0x6f5a3a, wood: 0x6a4a2e, roof: 0x5b3a2a, dark: 0x2c2420, leaf: 0x4f7a3a, leafDark: 0x3b5f2c,
  flag: 0xa59a86, water: 0x46606c, flame: 0xf3c36b,
};

const cyl = (rt, rb, h, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ---------- 每个障碍 / 物件的样子（以它的中心为原点，y = 0 在地面） ----------
export const MODELS = {
  // 香炉：石座 + 铜炉 + 三层小盖
  burner: () => merge([
    part(box(1.4, 0.3, 1.4), STONE.sand, { y: 0.15 }),
    part(cyl(0.45, 0.55, 0.5, 8), STONE.sandDark, { y: 0.55 }),
    part(cyl(0.7, 0.45, 0.35, 10), STONE.bronze, { y: 0.97 }),
    part(cyl(0.35, 0.5, 0.15, 10), STONE.bronze, { y: 1.22 }),
    part(cyl(0.12, 0.28, 0.3, 8), STONE.bronze, { y: 1.44 }),
  ]),
  // 钟楼：四根木柱、四角攒尖顶、吊着的铜钟
  bell: () => {
    const ps = [];
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) ps.push(part(box(0.3, 3.4, 0.3), STONE.wood, { x, z, y: 1.7 }));
    ps.push(part(box(4.2, 0.3, 4.2), STONE.wood, { y: 3.5 }));
    ps.push(part(new THREE.ConeGeometry(3.3, 1.6, 4), STONE.roof, { y: 4.45, ry: Math.PI / 4 }));
    ps.push(part(box(0.12, 0.6, 0.12), STONE.dark, { y: 3.05 }));
    ps.push(part(cyl(0.55, 0.75, 1.3, 12), STONE.bronze, { y: 2.1 }));
    ps.push(part(box(2.6, 0.25, 2.6), STONE.sand, { y: 0.12 }));
    return merge(ps);
  },
  // 灯台：长石台，上面一排排小陶灯
  lampstand: () => {
    const ps = [part(box(3.2, 0.8, 1.2), STONE.sand, { y: 0.4 }), part(box(3.4, 0.12, 1.4), STONE.sandDark, { y: 0.86 })];
    for (let i = 0; i < 8; i++) for (const z of [-0.3, 0.3]) ps.push(part(cyl(0.09, 0.07, 0.08, 6), STONE.brickDark, { x: -1.4 + i * 0.4, z, y: 0.96 }));
    return merge(ps);
  },
  // 佛塔（窣堵坡）：圆基座、覆钵（半球）、平头（方箱）、伞盖
  pagoda: () => merge([
    part(cyl(1.75, 1.85, 0.6, 16), STONE.sand, { y: 0.3 }),
    part(cyl(1.5, 1.6, 0.25, 16), STONE.sandDark, { y: 0.72 }),
    part(new THREE.SphereGeometry(1.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), STONE.white, { y: 0.84 }),
    part(box(0.55, 0.4, 0.55), STONE.sand, { y: 2.45 }),
    part(cyl(0.05, 0.05, 1.2, 6), STONE.dark, { y: 3.1 }),
    part(cyl(0.5, 0.5, 0.06, 10), STONE.sandDark, { y: 3.0 }),
    part(cyl(0.38, 0.38, 0.06, 10), STONE.sandDark, { y: 3.3 }),
    part(cyl(0.26, 0.26, 0.06, 10), STONE.sandDark, { y: 3.6 }),
  ]),
  // 水池：石边（池水是平铺的，另外画）
  pool: () => merge([part(new THREE.TorusGeometry(1, 0.08, 6, 24), STONE.sand, { y: 0.08, rx: Math.PI / 2, sx: 2.6, sy: 1.8 })]),
  // 山门柱（塔门的两根柱子；横梁在 extras 里画，跨在两柱之间）。要够高：入寺时镜头在山门外，视线要从横梁下面过去
  gateL: () => merge([part(box(0.6, 5.2, 0.6), STONE.sand, { y: 2.6 }), part(box(0.8, 0.3, 0.8), STONE.sandDark, { y: 0.15 })]),
  gateR: () => merge([part(box(0.6, 5.2, 0.6), STONE.sand, { y: 2.6 }), part(box(0.8, 0.3, 0.8), STONE.sandDark, { y: 0.15 })]),
};
// 石灯笼：石柱 + 灯头（四个都一样）
const lantern = () => merge([
  part(box(0.4, 0.15, 0.4), STONE.sandDark, { y: 0.07 }),
  part(cyl(0.12, 0.15, 0.9, 6), STONE.sand, { y: 0.6 }),
  part(box(0.42, 0.35, 0.42), STONE.sand, { y: 1.2 }),
  part(box(0.22, 0.2, 0.43), STONE.flame, { y: 1.2 }),
  part(new THREE.ConeGeometry(0.38, 0.3, 4), STONE.sandDark, { y: 1.53, ry: Math.PI / 4 }),
]);
for (const k of Object.keys(WORLD.blocks)) if (k.startsWith('lantern')) MODELS[k] = lantern;

// 多边形的中心（摆模型用）
const center = (poly) => ({ x: poly.reduce((s, p) => s + p[0], 0) / poly.length, z: poly.reduce((s, p) => s + p[1], 0) / poly.length });

// 大殿的筒形屋顶：半个圆柱，轴沿着殿身的长边（x，16 米），半圆朝上，盖住殿身（#65 Codex 评审：原来多转了 ry，轴变成沿 z）
export const HALL = { w: 16, d: 6, roofR: 3.2 };
export function hallRoof(hz) {
  return part(new THREE.CylinderGeometry(HALL.roofR, HALL.roofR, HALL.w + 0.4, 12, 1, false, 0, Math.PI), STONE.roof, { y: 5.4, z: hz - 0.4, rz: Math.PI / 2 });
}
export const hallZ = () => Math.min(...WORLD.walk.map((p) => p[1])) - 5; // 殿身中心的 z（庭院北边再往北 5 米）

// ---------- 可走范围以外的：精舍、菩提树、塔门横梁、石栏、石板路 ----------
function extras() {
  const ps = [];
  const zN = Math.min(...WORLD.walk.map((p) => p[1]));                // 庭院北边（大殿台阶）
  const xs = WORLD.walk.map((p) => p[0]), xW = Math.min(...xs), xE = Math.max(...xs);
  const gate = WORLD.blocks.gateL && center(WORLD.blocks.gateL), gateR = WORLD.blocks.gateR && center(WORLD.blocks.gateR);

  // 精舍（大殿）：庭院北边外面，砖砌，台基 + 台阶 + 殿身 + 筒形屋顶 + 门
  const hz = zN - 5;
  ps.push(part(box(18, 0.9, 8), STONE.sandDark, { y: 0.45, z: hz }));
  for (let i = 0; i < 3; i++) ps.push(part(box(8, 0.3, 0.6), STONE.sand, { y: 0.15 + i * 0.3, z: zN - 0.3 - i * 0.6 }));
  ps.push(part(box(16, 4.2, 6), STONE.brick, { y: 3.0, z: hz - 0.4 }));
  ps.push(part(box(16.6, 0.4, 6.6), STONE.brickDark, { y: 5.2, z: hz - 0.4 }));
  ps.push(hallRoof(hz));
  ps.push(part(box(2.4, 3.0, 0.2), STONE.dark, { y: 2.4, z: hz + 2.65 }));
  for (const x of [-5.5, -2.8, 2.8, 5.5]) ps.push(part(box(1.0, 1.4, 0.2), STONE.dark, { x, y: 3.2, z: hz + 2.65 }));
  // 塔门的横梁：三道，跨在两根柱子之间，两头翘起
  if (gate && gateR) {
    const w = gateR.x - gate.x + 1.6, cx = (gate.x + gateR.x) / 2;
    for (const [i, y] of [4.0, 4.5, 5.0].entries()) {
      ps.push(part(box(w, 0.22, 0.4), STONE.sand, { x: cx, y, z: gate.z }));
      for (const s of [-1, 1]) ps.push(part(box(0.3, 0.32, 0.42), STONE.sandDark, { x: cx + s * (w / 2), y: y + 0.08, z: gate.z, rz: s * 0.4 }));
      if (i < 2) for (const dx of [-1, 0, 1]) ps.push(part(box(0.14, 0.3, 0.3), STONE.sandDark, { x: cx + dx * 0.9, y: y + 0.24, z: gate.z }));
    }
  }
  // 石栏（栏楯）：沿着庭院边缘，柱子 + 三道横条；山门和大殿台阶那里留空
  const rail = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 1.6)), ang = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i <= n; i++) ps.push(part(box(0.22, 1.1, 0.22), STONE.sand, { x: x1 + (x2 - x1) * (i / n), z: z1 + (z2 - z1) * (i / n), y: 0.55 }));
    for (const y of [0.35, 0.65, 0.95]) ps.push(part(box(0.08, 0.1, len), STONE.sandDark, { x: (x1 + x2) / 2, z: (z1 + z2) / 2, y, ry: ang }));
  };
  const o = 0.35; // 栏杆放在可走范围外面一点
  const zS = 16;
  rail(xW - o, zN, xW - o, zS + o); rail(xE + o, zN, xE + o, zS + o);
  rail(xW - o, zS + o, (gate ? gate.x : -2.5) - 0.5, zS + o); rail((gateR ? gateR.x : 2.5) + 0.5, zS + o, xE + o, zS + o);
  rail(xW - o, zN - o, -4.2, zN - o); rail(4.2, zN - o, xE + o, zN - o);
  // 菩提树：大殿西边、栏杆外面，树下一圈小石栏
  const tx = xW - 4, tz = zN - 2;
  ps.push(part(cyl(0.45, 0.7, 3.2, 8), STONE.wood, { x: tx, z: tz, y: 1.6 }));
  for (const [dx, dy, dz, r] of [[0, 4.2, 0, 2.4], [1.6, 3.6, 0.6, 1.6], [-1.5, 3.7, -0.4, 1.7], [0.3, 3.5, -1.6, 1.5], [-0.4, 3.4, 1.6, 1.5], [0.2, 5.4, 0.2, 1.4]]) {
    ps.push(part(new THREE.IcosahedronGeometry(r, 0), dy > 4 ? STONE.leaf : STONE.leafDark, { x: tx + dx, y: dy, z: tz + dz }));
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ps.push(part(box(0.18, 0.7, 0.18), STONE.sand, { x: tx + Math.cos(a) * 2, z: tz + Math.sin(a) * 2, y: 0.35 })); }
  ps.push(part(new THREE.TorusGeometry(2, 0.06, 4, 20), STONE.sandDark, { x: tx, z: tz, y: 0.62, rx: Math.PI / 2 }));
  return merge(ps);
}

// 石板路：从山门外到香炉前，平铺在地上（不挡路）
function path() {
  const ps = [];
  for (let z = 4.6; z <= 22; z += 0.9) ps.push(part(box(2.0, 0.02, 0.8), STONE.flag, { z, y: 0.012 }));
  return merge(ps);
}

// 把寺院加进场景；回传 { objects: { burner: mesh, ... }（可以点的物件）, glow（灯笼的火光，时辰决定多亮） }
export function buildTemple(scene) {
  const mat = flatMaterial();
  const objects = {};
  // 灯笼的火光：不受光照影响的材质（晚上看起来是亮的），大家共用一个，index.js 照时辰调颜色
  const glow = new THREE.MeshBasicMaterial({ color: STONE.flame });
  const glowGeo = new THREE.BoxGeometry(0.26, 0.22, 0.46);
  for (const [key, poly] of Object.entries(WORLD.blocks)) {
    const make = MODELS[key]; if (!make) continue;
    const c = key in WORLD.objects ? WORLD.objects[key] : center(poly);
    const mesh = new THREE.Mesh(make(), mat);
    mesh.position.set(c.x, 0, c.z);
    mesh.userData.object = key in WORLD.objects ? key : null;
    scene.add(mesh);
    if (mesh.userData.object) objects[key] = mesh;
    if (key.startsWith('lantern')) { const g = new THREE.Mesh(glowGeo, glow); g.position.set(c.x, 1.2, c.z); scene.add(g); }
  }
  scene.add(new THREE.Mesh(extras(), mat));
  scene.add(new THREE.Mesh(path(), mat));
  return { objects, glow };
}
